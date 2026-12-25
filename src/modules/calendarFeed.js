/*
 * 予定の定期取得とキャッシュ。通信そのものは init で渡された request に任せる。
 *
 * onResult へ渡す値: { status, events, fetchedAt, from, until }
 *   status: 'ok' | 'loading' | 'offline' | 'invalid' | 'unconfigured' | 'pending'
 *   from, until: events が from 以降、until の手前までそろっていることを示す。予定がなければ null
 * 取得できないときも、同じカレンダーの前回の予定があれば events に入れる。
 */
(function (App) {
  'use strict';

  var CACHE_NAME = 'calendar.v1';
  var MINUTE = 60 * 1000;
  var TIMEOUT_MS = 30 * 1000;
  var SETTLE_MS = 800; // URLの入力中に、途中の文字列へ接続しないための待ち時間
  var RETRY_MINUTES = [1, 5, 15]; // 失敗が続くほど間隔を空ける
  var DAYS_AHEAD = 70; // 通信できない日が続いても、翌月まで表示できる範囲。範囲外は loadAfter と loadBetween で読み足す
  var STATUS_BY_ERROR = {
    unconfigured: 'unconfigured', pending: 'pending',
    'invalid-url': 'invalid', rejected: 'invalid', 'not-ical': 'invalid'
  };

  var options;
  var refreshMinutes = 30;
  var timer = 0;
  var controller = null;
  var failures = 0;
  var sourceText = ''; // 直前に取得したiCal。範囲外の予定を読み足すために、保存はせずに持っておく
  var isUpToDate = false; // 取得に成功し、次の定期取得を待っている間だけ true

  // 取得した時点で events に含める範囲の始まり。月表示に入る前月末から残す
  function fromOf(fetchedAt) {
    return fetchedAt && new Date(fetchedAt.getFullYear(), fetchedAt.getMonth(), -6);
  }

  // 取得した時点で events に含める範囲の終わり
  function untilOf(fetchedAt) {
    return fetchedAt && new Date(fetchedAt.getFullYear(), fetchedAt.getMonth(), fetchedAt.getDate() + DAYS_AHEAD);
  }

  function publish(status, events, fetchedAt) {
    options.onResult({
      status: status, events: events, fetchedAt: fetchedAt, from: fromOf(fetchedAt), until: untilOf(fetchedAt)
    });
  }

  /* ---- キャッシュ ---- */

  // 別のカレンダーの予定を出さないよう、取得元が一致するときだけ使う
  function readCache() {
    var empty = { events: [], fetchedAt: null };
    try {
      var saved = App.storage.read(CACHE_NAME);
      if (!saved || !saved.source || saved.source !== options.sourceId()) return empty;
      return {
        fetchedAt: new Date(saved.fetchedAt),
        events: saved.events.map(function (item) {
          return {
            title: String(item[0]), start: new Date(item[1]), end: new Date(item[2]), allDay: item[3] === true,
            location: String(item[4] || ''), description: String(item[5] || '') // 以前の保存データにはない
          };
        }).filter(function (event) { return !isNaN(event.start) && !isNaN(event.end); })
      };
    } catch (error) {
      console.warn('保存した予定を読み込めませんでした', error);
      return empty;
    }
  }

  function writeCache(events, fetchedAt) {
    try {
      App.storage.write(CACHE_NAME, {
        source: options.sourceId(),
        fetchedAt: fetchedAt.getTime(),
        events: events.map(function (event) {
          return [event.title, event.start.getTime(), event.end.getTime(), event.allDay,
            event.location, event.description];
        })
      });
    } catch (error) {
      console.warn('予定を保存できませんでした', error);
    }
  }

  /* ---- 取得 ---- */

  function schedule(minutes) {
    clearTimeout(timer);
    timer = setTimeout(refresh, minutes * MINUTE);
  }

  function publishFailure(error) {
    var status = STATUS_BY_ERROR[error.message] || 'offline';
    var isWaitingForInput = status === 'unconfigured' || status === 'pending' || error.message === 'invalid-url';
    var cache = isWaitingForInput ? { events: [], fetchedAt: null } : readCache();
    publish(status, cache.events, cache.fetchedAt);
    if (isWaitingForInput) return; // 設定が変わったときに sourceChanged から再開する
    schedule(Math.min(refreshMinutes, RETRY_MINUTES[Math.min(failures, RETRY_MINUTES.length - 1)]));
    failures++;
  }

  function refresh() {
    isUpToDate = false;
    clearTimeout(timer);
    if (controller) controller.abort();
    var own = controller = new AbortController();
    var timeout = setTimeout(function () { own.abort(); }, TIMEOUT_MS);

    options.request(own.signal).then(function (text) {
      if (own !== controller) return;
      var now = new Date();
      var events = App.icalParser.parse(text, fromOf(now), untilOf(now));
      sourceText = text;
      failures = 0;
      isUpToDate = true;
      writeCache(events, now);
      publish('ok', events, now);
      schedule(refreshMinutes);
    }).catch(function (error) {
      if (own === controller) publishFailure(error); // 新しい取得に置き換わった分は捨てる
    }).finally(function () { clearTimeout(timeout); });
  }

  // 取得元が変わったとき。保存済みの予定をすぐ表示してから取得する
  function sourceChanged(change) {
    isUpToDate = false;
    clearTimeout(timer);
    if (controller) controller.abort();
    controller = null;
    failures = 0;
    sourceText = '';
    var cache = readCache();
    if (options.sourceId()) publish('loading', cache.events, cache.fetchedAt);
    if (change && change.isTyping) timer = setTimeout(refresh, SETTLE_MS);
    else refresh();
  }

  /*
   * from（日の始まり）以降に始まる予定の続きを { events, until } で返す。
   * 1年分ずつ調べ、なければさらに10年先まで探す。それでもなければ events は空。
   * 起動後に一度も取得できていなければ null。
   */
  function loadAfter(from) {
    if (!sourceText) return null;
    var next = { events: [], until: from };
    [1, 10].forEach(function (years) {
      if (next.events.length) return;
      var start = next.until;
      next.until = new Date(start.getFullYear() + years, start.getMonth(), start.getDate());
      next.events = App.icalParser.parse(sourceText, start, next.until).filter(function (event) {
        return event.start >= start; // 前の範囲から続いている予定は、すでに渡している
      });
    });
    return next;
  }

  // from 以上 to 未満に重なる予定を返す。起動後に一度も取得できていなければ null
  function loadBetween(from, to) {
    return sourceText ? App.icalParser.parse(sourceText, from, to) : null;
  }

  function setRefreshMinutes(minutes) {
    if (minutes === refreshMinutes) return;
    refreshMinutes = minutes;
    // それ以外のときは、次の予約から新しい間隔を使う
    if (isUpToDate) schedule(minutes);
  }

  // options: { request(signal) → Promise<string>, sourceId(), onResult(result) }
  function init(value) {
    options = value;
  }

  App.calendarFeed = {
    init: init, refresh: refresh, sourceChanged: sourceChanged, setRefreshMinutes: setRefreshMinutes,
    loadAfter: loadAfter, loadBetween: loadBetween
  };
})(window.WallpaperApp = window.WallpaperApp || {});
