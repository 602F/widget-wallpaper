/* 予定の表示と、表示範囲の切替、前後の期間への移動。取得とキャッシュは calendarFeed、解析は icalParser、詳細表示は eventTooltip、
   スケジュール表示は calendarSchedule が担当する。 */
(function (App) {
  'use strict';

  // days: 並べる日数（前後のボタンで進む日数も同じ）、limit: 1日に表示する最大件数（タイムラインでは終日の予定の最大件数）
  var ranges = [
    { value: 'today', days: 1, limit: 2 },
    { value: '3days', days: 3, limit: 2 },
    { value: 'week', days: 7, limit: 2 },
    { value: 'month', limit: 2 },
    { value: 'schedule' }
  ];
  var i18n = App.i18n;
  var DAY_MINUTES = 24 * 60;
  var MIN_BLOCK_MINUTES = 45; // 短い予定でも確保する高さ。1行分の文字が入らないときは広げる
  var NOW_LABEL_MINUTES = 40; // 現在時刻と重なる目盛りの文字を隠す範囲。文字が大きいときは広げる
  var HOUR_STEPS = [1, 2, 3, 4, 6, 12]; // 目盛りの間隔（時間）の候補

  var parts = {};
  var options;
  var schedule = null; // スケジュール表示中だけ持つ
  var range = ranges[2];
  var page = 0; // 今日を含む期間から、いくつ先（負の値は前）を表示しているか。保存はしない
  var result = { status: 'pending', events: [], fetchedAt: null, from: null, until: null };
  var events = []; // 表示中の期間の予定
  var isIncomplete = false; // 表示中の期間に、まだ用意できない予定があるか
  var fill = null; // 描画済みの枠に、カードの高さと文字の大きさに合わせて予定を入れる関数
  var filledSize = '';
  var minBlockMinutes = MIN_BLOCK_MINUTES;
  var nowLabelMinutes = NOW_LABEL_MINUTES;
  var renderedDay = '';
  var renderedMinute = -1;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function addDays(date, count) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
  }

  // 表示中の期間の初日。月では1日
  function firstDay(today) {
    return range.days ? addDays(today, page * range.days)
      : new Date(today.getFullYear(), today.getMonth() + page, 1);
  }

  // from 以上 to 未満の予定を用意する。取得時にそろえた範囲の外は、取得済みのiCalから読み出す
  function loadEvents(from, to) {
    var isCovered = result.from && from >= result.from && to <= result.until;
    var loaded = isCovered ? null : options.loadBetween(from, to);
    events = loaded || result.events;
    isIncomplete = !isCovered && !loaded;
  }

  function formatTime(date) {
    return date.getHours() + ':' + String(date.getMinutes()).padStart(2, '0');
  }

  function eventsOn(day) {
    var next = addDays(day, 1);
    return events.filter(function (event) {
      return event.start < next && (event.end > day || event.start >= day);
    }).sort(function (a, b) {
      return Number(b.allDay) - Number(a.allDay) || a.start - b.start;
    });
  }

  function minutesOf(date) {
    return date.getHours() * 60 + date.getMinutes();
  }

  function percent(minutes) {
    return minutes / DAY_MINUTES * 100 + '%';
  }

  // rows 行に収める（0なら件数だけ）。上限を超える場合は、残りの件数を1行で示す
  function fillEvents(parent, events, rows) {
    var count = events.length <= Math.min(range.limit, rows) ? events.length
      : Math.max(0, Math.min(range.limit, rows - 1));
    parent.replaceChildren();
    events.slice(0, count).forEach(function (event) {
      parent.append(App.eventTooltip.attach(el('li', 'month__event', event.title || i18n.t('untitled')), [event]));
    });
    if (events.length > count) {
      var more = el('li', 'event-more', i18n.t(count ? 'moreEvents' : 'eventCount', events.length - count));
      parent.append(App.eventTooltip.attach(more, events.slice(count)));
    }
  }

  // 高さか文字の大きさが変わったときだけ、予定を入れ直す
  function fit() {
    var height = parts.body.clientHeight;
    if (!fill || !height) return; // 非表示中。再表示時に ResizeObserver から呼ばれる
    var text = parseFloat(getComputedStyle(parts.ranges.firstElementChild).fontSize);
    var size = height + '/' + text;
    if (size === filledSize) return;
    filledSize = size;
    App.eventTooltip.hide(); // 表示中の予定の要素が置き換わる
    fill(height, text);
    updateNow();
  }

  /* ---- 24時間のタイムライン（今日・3日間・1週間） ---- */

  // 日をまたぐ予定は、その日の範囲だけに切り詰める
  function createBlock(event, day) {
    var start = event.start < day ? 0 : minutesOf(event.start);
    var end = event.end >= addDays(day, 1) ? DAY_MINUTES : Math.max(start, minutesOf(event.end));
    var top = Math.min(start, DAY_MINUTES - minBlockMinutes);
    return { event: event, top: top, bottom: Math.max(end, top + minBlockMinutes), lane: 0, lanes: 1 };
  }

  // 時間が重なる予定は、横に並ぶ列へ割り当てる
  function assignLanes(blocks) {
    var group = [];
    var laneEnds = [];
    var groupEnd = 0;

    function closeGroup() {
      group.forEach(function (block) { block.lanes = laneEnds.length; });
      group = [];
      laneEnds = [];
    }

    blocks.sort(function (a, b) { return a.top - b.top || b.bottom - a.bottom; });
    blocks.forEach(function (block) {
      if (block.top >= groupEnd) closeGroup();
      var lane = laneEnds.findIndex(function (end) { return end <= block.top; });
      block.lane = lane < 0 ? laneEnds.length : lane;
      laneEnds[block.lane] = block.bottom;
      groupEnd = Math.max(groupEnd, block.bottom);
      group.push(block);
    });
    closeGroup();
    return blocks;
  }

  function renderBlock(block) {
    var event = block.event;
    var minutes = block.bottom - block.top;
    var isTall = minutes >= minBlockMinutes * 2; // 予定名と時刻を2行で表示できる高さ
    var node = el('li', 'block' + (isTall ? ' is-tall' : ''));
    node.style.setProperty('--lines', Math.floor(minutes / minBlockMinutes));
    node.style.top = percent(block.top);
    node.style.height = percent(minutes);
    node.style.left = block.lane / block.lanes * 100 + '%';
    node.style.width = 100 / block.lanes + '%';
    var body = el('div', 'block__body');
    body.append(
      el('span', 'block__title', event.title || i18n.t('untitled')),
      el('span', 'block__time', i18n.t('period', formatTime(event.start), formatTime(event.end)))
    );
    node.append(body);
    return App.eventTooltip.attach(node, [event]);
  }

  function renderTimeline(today) {
    var first = firstDay(today);
    var hasToday = today >= first && today < addDays(first, range.days);
    loadEvents(first, addDays(first, range.days));
    var root = el('div', 'timeline' + (range.days > 3 ? ' is-dense' : ''));
    root.style.setProperty('--days', range.days);

    var hours = el('div', 'timeline__hours');
    var lines = el('div', 'timeline__lines');
    for (var hour = 0; hour <= 24; hour++) {
      var label = el('span', 'timeline__hour', hour + ':00');
      var line = el('div', 'timeline__line');
      label.dataset.minutes = line.dataset.minutes = hour * 60;
      label.style.top = line.style.top = percent(hour * 60);
      hours.append(label);
      lines.append(line);
    }
    if (hasToday) hours.append(el('span', 'timeline__now-label'));

    var dates = [el('div')];
    var allDays = [el('div', 'timeline__all-day-label')];
    var columns = [hours, lines];
    var slots = []; // 日ごとの、予定を入れる場所
    for (var offset = 0; offset < range.days; offset++) {
      var day = addDays(first, offset);
      var next = addDays(day, 1);
      var isToday = day.getTime() === today.getTime();
      var allDayEvents = [];
      var timedEvents = [];
      eventsOn(day).forEach(function (event) {
        var fillsDay = event.allDay || (event.start <= day && event.end >= next);
        (fillsDay ? allDayEvents : timedEvents).push(event);
      });

      var date = el('div', 'timeline__date' + (isToday ? ' is-today' : ''));
      date.append(el('span', 'timeline__number', day.getDate()), el('span', 'timeline__weekday', i18n.weekday(day)));
      dates.push(date);

      var allDay = el('ul', 'timeline__all-day');
      if (allDayEvents.length) allDays[0].textContent = i18n.t('allDay');
      allDays.push(allDay);

      var column = el('ol', 'timeline__day');
      column.style.gridColumn = offset + 2;
      slots.push({ day: day, allDay: allDay, allDayEvents: allDayEvents, column: column, timedEvents: timedEvents });
      if (isToday) column.append(el('li', 'timeline__now'));
      columns.push(column);
    }
    root.append.apply(root, dates.concat(allDays, columns));
    fill = function (height, text) { fillTimeline(root, slots, height, text); };
    return root;
  }

  // 文字が時間の目盛りに対して大きいときは、目盛りを間引き、短い予定の高さを広げる
  function fillTimeline(root, slots, height, text) {
    var textRows = height / (text * 1.45);
    var allDayRows = textRows < 18 ? 1 : textRows < 26 ? 2 : 3;
    slots.forEach(function (slot) { fillEvents(slot.allDay, slot.allDayEvents, allDayRows); });

    // 終日の予定の行数が決まると、残りの高さが決まる
    var minuteHeight = Math.max(root.querySelector('.timeline__lines').clientHeight, 1) / DAY_MINUTES;
    var lineMinutes = text * 1.2 / minuteHeight;
    minBlockMinutes = Math.min(DAY_MINUTES / 4, Math.max(MIN_BLOCK_MINUTES, Math.ceil(lineMinutes + 2 / minuteHeight)));
    nowLabelMinutes = Math.max(NOW_LABEL_MINUTES, lineMinutes);
    var step = HOUR_STEPS.find(function (hours) { return hours * 60 >= lineMinutes * 1.1; }) || 12;
    root.querySelectorAll('.timeline__hour, .timeline__line').forEach(function (node) {
      node.hidden = node.dataset.minutes % (step * 60) !== 0;
    });

    slots.forEach(function (slot) {
      slot.column.querySelectorAll('.block').forEach(function (node) { node.remove(); });
      var blocks = assignLanes(slot.timedEvents.map(function (event) { return createBlock(event, slot.day); }));
      slot.column.prepend.apply(slot.column, blocks.map(renderBlock)); // 現在時刻の線を手前に残す
    });
  }

  function updateNow() {
    var now = new Date();
    renderedMinute = minutesOf(now);
    if (schedule) schedule.updateNow(now);
    var line = parts.body.querySelector('.timeline__now');
    if (!line) return;
    var label = parts.body.querySelector('.timeline__now-label');
    line.style.top = label.style.top = percent(renderedMinute);
    label.textContent = formatTime(now);
    parts.body.querySelectorAll('.timeline__hour').forEach(function (hour) {
      hour.classList.toggle('is-covered', Math.abs(hour.dataset.minutes - renderedMinute) < nowLabelMinutes);
    });
  }

  /* ---- 月 ---- */

  function renderMonth(today) {
    var grid = el('ol', 'month');
    i18n.weekdays().forEach(function (name) { grid.append(el('li', 'month__weekday', name)); });
    var first = firstDay(today);
    var last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    var cells = Math.ceil((first.getDay() + last.getDate()) / 7) * 7;
    loadEvents(addDays(first, -first.getDay()), addDays(first, cells - first.getDay()));
    var slots = [];
    for (var index = 0; index < cells; index++) {
      var day = addDays(first, index - first.getDay());
      var cell = el('li', 'month__day');
      if (day.getMonth() !== first.getMonth()) cell.classList.add('is-outside');
      if (day.getTime() === today.getTime()) cell.classList.add('is-today');
      var list = el('ul', 'month__events');
      slots.push({ list: list, events: eventsOn(day) });
      cell.append(el('span', 'month__number', day.getDate()), list);
      grid.append(cell);
    }
    fill = function (height, text) { fillMonth(grid, slots, text); };
    return grid;
  }

  // マスの残りの高さに入る行数だけ、予定名を表示する
  function fillMonth(grid, slots, text) {
    grid.classList.remove('is-compact');
    var cell = grid.querySelector('.month__day');
    var style = getComputedStyle(cell);
    var room = cell.clientHeight - parseFloat(style.paddingTop) - cell.querySelector('.month__number').offsetHeight;
    var gap = parseFloat(style.paddingTop) / 2; // 予定どうしの間隔（0.15rem）
    var rows = Math.floor(room / (text * 1.45 + gap));
    grid.classList.toggle('is-compact', rows < 1);
    slots.forEach(function (slot) { fillEvents(slot.list, slot.events, Math.max(0, rows)); });
  }

  /* ---- スケジュール ---- */

  function showHeading(day) {
    parts.heading.textContent = i18n.yearMonth(day);
  }

  function createSchedule(today) {
    return App.calendarSchedule.create({
      today: today,
      events: result.events,
      until: result.until,
      isLoading: result.status === 'loading',
      loadAfter: options.loadAfter,
      // 見出しの年月とボタンの状態を、表示中の予定に合わせる
      onScroll: function (position) {
        showHeading(position.day);
        parts.home.disabled = parts.previous.disabled = position.isTop;
        parts.next.disabled = position.isBottom;
      }
    });
  }

  function noticeText() {
    if (result.status === 'unconfigured') return i18n.t('unconfigured');
    if (result.status === 'loading') return result.events.length && !isIncomplete ? '' : i18n.t('loading');
    if (result.status !== 'offline' && result.status !== 'invalid') return '';
    var reason = i18n.t(result.status); // 'offline' か 'invalid'
    if (!result.fetchedAt) return reason;
    if (isIncomplete) return i18n.t('withIncomplete', reason);
    return i18n.t('withFetchedAt', reason, i18n.monthDay(result.fetchedAt) + ' ' + formatTime(result.fetchedAt));
  }

  // anchor: スケジュール表示で、描画後に戻す位置。省略時は今日から表示する
  function render(anchor) {
    var today = addDays(new Date(), 0);
    renderedDay = today.toDateString();
    parts.ranges.querySelectorAll('button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.value === range.value));
    });
    var isSchedule = range.value === 'schedule';
    parts.nav.classList.toggle('is-vertical', isSchedule); // 一覧が動く向きに矢印を合わせる
    parts.home.disabled = page === 0;
    parts.previous.disabled = parts.next.disabled = false; // スケジュールでは、描画後に onScroll で決まる
    showHeading(isSchedule ? today : firstDay(today));

    App.eventTooltip.hide(); // 表示中の予定の要素が置き換わる
    isIncomplete = false;
    fill = null;
    filledSize = '';
    schedule = isSchedule ? createSchedule(today) : null;
    parts.body.replaceChildren(schedule ? schedule.element
      : range.value === 'month' ? renderMonth(today) : renderTimeline(today));
    var notice = noticeText(); // 予定を用意できたかどうかは、描画すると決まる
    parts.notice.textContent = notice;
    parts.notice.hidden = !notice;
    if (schedule) {
      schedule.update();
      if (anchor) schedule.restore(anchor);
    }
    fit();
    updateNow();
  }

  function goToPage(value) {
    page = value;
    render();
  }

  // スケジュールでは一覧を送り、それ以外では前後の期間へ移る
  function move(direction) {
    if (schedule) schedule.page(direction);
    else goToPage(page + direction);
  }

  // value: { range, onRangeChange, onDayChange, loadAfter(from), loadBetween(from, to) }
  function init(root, value) {
    options = value;
    ['heading', 'nav', 'home', 'previous', 'next', 'ranges', 'notice', 'body'].forEach(function (name) {
      parts[name] = root.querySelector('[data-calendar-' + name + ']');
    });
    App.eventTooltip.init(root);
    ranges.forEach(function (item) {
      var button = el('button', 'segmented__item', i18n.t('range_' + item.value));
      button.dataset.i18n = 'range_' + item.value; // 言語が変わったら i18n が書き換える
      button.type = 'button';
      button.value = item.value;
      button.addEventListener('click', function () {
        setRange(item.value);
        options.onRangeChange(item.value);
      });
      parts.ranges.append(button);
    });
    parts.home.addEventListener('click', function () { goToPage(0); });
    parts.previous.addEventListener('click', function () { move(-1); });
    parts.next.addEventListener('click', function () { move(1); });
    setRange(options.range);
    // カードを広げたときや再表示したときに、足りない分の予定を読み足し、高さに合わせて入れ直す。
    // 中身から見た高さが同じまま文字の大きさだけが変わることもあるため、切替ボタンの大きさも見る
    var observer = new ResizeObserver(function () {
      if (schedule) schedule.update();
      else fit();
    });
    observer.observe(parts.body);
    observer.observe(parts.ranges);
    // スリープ復帰にも追従できるよう、日付と分の変化を毎秒確認し、変わったときだけ描画する
    setInterval(function () {
      var now = new Date();
      if (now.toDateString() !== renderedDay) {
        goToPage(0); // 前後の期間を開いたままでも、日付が変わったら今日へ戻す
        options.onDayChange();
      } else if (minutesOf(now) !== renderedMinute) {
        updateNow();
      }
    }, 1000);
  }

  function setRange(value) {
    range = ranges.find(function (item) { return item.value === value; }) || ranges[2];
    goToPage(0);
  }

  function setResult(next) {
    var anchor = schedule && schedule.getAnchor();
    result = next;
    render(anchor);
  }

  // 言語が変わったとき。見ていた期間と位置は保つ
  function refresh() {
    render(schedule && schedule.getAnchor());
  }

  App.calendar = { init: init, refresh: refresh, setRange: setRange, setResult: setResult, ranges: ranges };
})(window.WallpaperApp = window.WallpaperApp || {});
