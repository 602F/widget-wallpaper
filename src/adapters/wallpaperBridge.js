/*
 * Wallpaper Engine 固有APIとの唯一の接点。
 * リスナーは即時登録が必要なため、このファイルは他のスクリプトより先に同期で読み込む。
 * 受信した値は正規化して保持し、購読した時点で直近の値を渡す。
 */
(function (App) {
  'use strict';

  var MEDIA_REGISTERS = {
    wallpaperRegisterMediaStatusListener: receiveMediaStatus,
    wallpaperRegisterMediaPropertiesListener: receiveMediaProperties,
    wallpaperRegisterMediaThumbnailListener: receiveMediaThumbnail,
    wallpaperRegisterMediaPlaybackListener: receiveMediaPlayback,
    wallpaperRegisterMediaTimelineListener: receiveMediaTimeline
  };

  var toText = function (value) { return value == null ? '' : String(value); };
  var toBool = function (value) { return value === true || value === 'true'; };

  function toPercent(fallback) {
    return function (value) {
      var percent = parseFloat(value);
      return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : fallback;
    };
  }

  // SPEC §5 のうち、各モジュールへ通知する設定
  var SETTING_NORMALIZERS = {
    refreshMinutes: function (value) {
      var minutes = Number(value);
      return Number.isFinite(minutes) ? Math.min(60, Math.max(15, minutes)) : 30;
    },
    backgroundImage: toFileUrl,
    filterFade: toBool,
    filterMono: toBool,
    filterDim: toBool,
    filterVignette: toBool,
    filterGrain: toBool,
    bgPreset: toText,
    themePreset: toText,
    panelTransparency: toPercent(10),
    panelBlur: toPercent(0),
    textShadow: toBool,
    calendarRange: toText,
    showClock: toBool,
    showCalendar: toBool,
    showMedia: toBool,
    showHelp: toBool,
    lockLayout: toBool
  };

  // 付属サンプルのプロパティ名はすべて小文字のため、大文字・小文字の違いを区別せずに受け取る
  var PROPERTY_NAMES = {};
  Object.keys(SETTING_NORMALIZERS).concat('icalUrl', 'resetLayout', 'language').forEach(function (name) {
    PROPERTY_NAMES[name.toLowerCase()] = name;
  });

  var listeners = {};
  var mode = null; // 'live' | 'mock' | null（起動前）
  var mockData = null;
  var mockFetchState = 'ok';
  var settings = {};
  var media = createEmptyMedia();
  var icalUrl = ''; // 秘密情報。通知、保存、ログ出力をしない
  var lastReset; // undefined は未受信
  var hasProperties = false; // 実機の設定を受信したか
  var systemLanguage = navigator.language; // Wallpaper Engine の表示言語（'ja-jp' など）。届くまではブラウザの言語
  var languageSetting = 'auto'; // 設定で選んだ言語。'auto' は systemLanguage に合わせる
  var language = ''; // 実際に使う言語。空は未通知

  function createEmptyMedia() {
    return {
      enabled: true, title: '', artist: '', album: '', thumbnail: '',
      playback: 'stopped', position: null, duration: null,
      positionAt: 0 // position が正しかった時刻（performance.now()）
    };
  }

  function toFileUrl(value) {
    var path = toText(value).replace(/\\/g, '/');
    if (!path) return '';
    return /^(file|https?|data|blob):/i.test(path) ? path : 'file:///' + path;
  }

  function emit(type, payload) {
    (listeners[type] || []).forEach(function (listener) { listener(payload); });
  }

  function subscribe(type, listener) {
    (listeners[type] = listeners[type] || []).push(listener);
    if (type === 'settings' && Object.keys(settings).length) listener(Object.assign({}, settings));
    if (type === 'media') listener(Object.assign({}, media));
    if (type === 'mode' && mode) listener(mode);
    if (type === 'language' && language) listener(language);
  }

  /* ---- 受信処理（実機・モック共通） ---- */

  function receiveProperties(properties) {
    var changed = {};
    var reset = false;
    var sourceChanged = false;

    Object.keys(properties || {}).forEach(function (receivedName) {
      var property = properties[receivedName];
      var key = PROPERTY_NAMES[receivedName.toLowerCase()];
      if (!property || !('value' in property)) return;
      var value = property.value;

      if (SETTING_NORMALIZERS.hasOwnProperty(key)) {
        changed[key] = SETTING_NORMALIZERS[key](value);
      } else if (key === 'icalUrl') {
        var nextUrl = toText(value).trim();
        sourceChanged = nextUrl !== icalUrl;
        icalUrl = nextUrl;
      } else if (key === 'resetLayout') {
        // 初回受信は基準値として覚えるだけで、以降の変化をトリガーとする
        reset = lastReset !== undefined && lastReset !== toBool(value);
        lastReset = toBool(value);
      } else if (key === 'language') {
        languageSetting = toText(value) || 'auto';
        updateLanguage();
      }
    });

    if (Object.keys(changed).length) {
      Object.assign(settings, changed);
      emit('settings', changed);
    }
    if (sourceChanged) emit('calendarSource', { isTyping: true });
    if (reset) emit('resetLayout');
  }

  function updateMedia(patch) {
    media = Object.assign({}, media, patch);
    emit('media', Object.assign({}, media));
  }

  function receiveMediaStatus(event) {
    updateMedia({ enabled: event.enabled !== false });
  }

  function receiveMediaProperties(event) {
    var next = {
      title: toText(event.title),
      artist: toText(event.artist) || toText(event.albumArtist),
      album: toText(event.albumTitle)
    };
    // 再生位置に非対応のプレーヤーでは通知が来ないため、曲が変わったら前の値を消す
    if (next.title !== media.title || next.artist !== media.artist) {
      next.position = null;
      next.duration = null;
    }
    updateMedia(next);
  }

  function receiveMediaThumbnail(event) {
    var thumbnail = toText(event.thumbnail);
    updateMedia({ thumbnail: /^data:image\//.test(thumbnail) ? thumbnail : '' });
  }

  // 再生位置は毎秒は届かないため、再生中は受信時刻からの経過時間で補う
  function currentPosition(item) {
    if (item.position === null || item.playback !== 'playing') return item.position;
    return Math.min(item.position + (performance.now() - item.positionAt) / 1000, item.duration);
  }

  function receiveMediaPlayback(event) {
    var constants = window.wallpaperMediaIntegration || {};
    var playing = 'PLAYBACK_PLAYING' in constants ? constants.PLAYBACK_PLAYING : 1;
    var paused = 'PLAYBACK_PAUSED' in constants ? constants.PLAYBACK_PAUSED : 2;
    updateMedia({
      // 切り替わる時点までの経過を確定し、停止中の時間を数えない
      position: currentPosition(media),
      positionAt: performance.now(),
      playback: event.state === playing ? 'playing' : event.state === paused ? 'paused' : 'stopped'
    });
  }

  function receiveMediaTimeline(event) {
    var duration = Number(event.duration);
    updateMedia(duration > 0
      ? {
        position: Math.min(Math.max(Number(event.position) || 0, 0), duration),
        duration: duration,
        positionAt: performance.now()
      }
      : { position: null, duration: null });
  }

  function updateLanguage() {
    var next = languageSetting === 'auto' ? systemLanguage : languageSetting;
    if (!next || next === language) return;
    language = next;
    emit('language', language);
  }

  /* ---- 実機接続 ---- */

  function goLive() {
    if (mode === 'live') return;
    var wasMock = mode === 'mock';
    mode = 'live';
    if (wasMock) {
      lastReset = undefined;
      media = createEmptyMedia();
      emit('media', Object.assign({}, media));
    }
    emit('mode', mode);
  }

  window.wallpaperPropertyListener = {
    // 起動時と、Wallpaper Engine の全体設定が変わったときに届く
    applyGeneralProperties: function (properties) {
      goLive();
      systemLanguage = toText(properties.language) || systemLanguage;
      updateLanguage();
    },
    applyUserProperties: function (properties) {
      var isFirst = !hasProperties;
      hasProperties = true;
      goLive();
      receiveProperties(properties);
      // URLが空のままなら変更の通知が出ないため、未入力の案内へ進める
      if (isFirst && !icalUrl) emit('calendarSource', { isTyping: false });
    }
  };

  Object.keys(MEDIA_REGISTERS).forEach(function (name) {
    if (typeof window[name] !== 'function') return;
    goLive();
    window[name](MEDIA_REGISTERS[name]);
  });

  /* ---- モック ---- */

  // 実機の情報が何も届いていなければ、モックで起動する
  function start(source) {
    if (mode) return;
    mode = 'mock';
    mockData = source;
    emit('mode', mode);
    receiveProperties(mockData.createProperties());
    playMockMedia(0);
  }

  function playMockMedia(index) {
    if (mode !== 'mock') return;
    var track = mockData.mediaTracks[index];
    receiveMediaStatus({ enabled: true });
    receiveMediaProperties(track.properties);
    receiveMediaThumbnail(track.thumbnail);
    receiveMediaPlayback(track.playback);
    if (track.timeline) receiveMediaTimeline(track.timeline);
  }

  /* ---- 外部データ取得の窓口 ---- */

  /*
   * 設定されたiCal URLへ接続し、Response を返す。URL自体は呼び出し元に渡さない。
   * URLが未入力なら 'unconfigured'、https でなければ 'invalid-url' を message に持つ Error で失敗する。
   */
  function requestIcal(options) {
    if (!icalUrl) return Promise.reject(new Error('unconfigured'));
    if (!/^https:\/\//i.test(icalUrl)) return Promise.reject(new Error('invalid-url'));
    return fetch(icalUrl, options);
  }

  /*
   * iCalの文字列を返す。失敗時の Error の message は次のいずれか（通信エラーはブラウザのまま）。
   * 'pending'（設定の受信前） / 'unconfigured' / 'invalid-url' / 'rejected'（URL違いなど） / 'unavailable'
   */
  function fetchIcalText(signal) {
    if (mode === 'mock') {
      return new Promise(function (resolve) { resolve(mockData.createIcal(mockFetchState)); });
    }
    if (!hasProperties) return Promise.reject(new Error('pending'));
    return requestIcal({ cache: 'no-store', credentials: 'omit', signal: signal }).then(function (response) {
      if (response.ok) return response.text();
      var isRejected = response.status >= 400 && response.status < 500 && response.status !== 429;
      throw new Error(isRejected ? 'rejected' : 'unavailable');
    });
  }

  // キャッシュの取得元を見分けるための値。URLは復元できない。未設定なら空文字
  function getIcalSourceId() {
    if (mode === 'mock') return 'mock';
    if (!icalUrl) return '';
    var hash = 0x811c9dc5;
    for (var i = 0; i < icalUrl.length; i++) hash = Math.imul(hash ^ icalUrl.charCodeAt(i), 0x01000193);
    return 'ical-' + (hash >>> 0).toString(16);
  }

  App.bridge = {
    subscribe: subscribe,
    currentPosition: currentPosition,
    start: start,
    fetchIcalText: fetchIcalText,
    getIcalSourceId: getIcalSourceId,
    requestIcal: requestIcal,
    mock: {
      // properties は applyUserProperties と同じ { key: { value } } 形式
      setProperties: function (properties) {
        if (mode === 'mock') receiveProperties(properties);
      },
      playMedia: playMockMedia,
      setFetchState: function (state) {
        if (mode !== 'mock') return;
        mockFetchState = state;
        emit('calendarSource', { isTyping: false });
      }
    }
  };
})(window.WallpaperApp = window.WallpaperApp || {});
