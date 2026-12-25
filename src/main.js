/* 初期化と、ブリッジから各モジュールへの受け渡し。 */
(function (App) {
  'use strict';

  var bridge = App.bridge;
  var widgets = {
    showClock: document.getElementById('clock'),
    showCalendar: document.getElementById('calendar'),
    showMedia: document.getElementById('media'),
    showHelp: document.getElementById('help')
  };
  var layout = App.layoutManager;
  var i18n = App.i18n;

  // Wallpaper Engineは起動のたびに全設定を送ってくる。前回と同じ値なら、
  // 壁紙上のボタンで後から選んだ表示範囲を優先する
  function receiveRange(value) {
    if (value === layout.getValue('calendarRangeProperty')) return;
    layout.setValue('calendarRangeProperty', value);
    layout.setValue('calendarRange', value);
    App.calendar.setRange(value);
  }

  function applySettings(changed) {
    App.background.update(changed);
    if ('calendarRange' in changed) receiveRange(changed.calendarRange);
    if ('refreshMinutes' in changed) App.calendarFeed.setRefreshMinutes(changed.refreshMinutes);
    if ('lockLayout' in changed) layout.setLocked(changed.lockLayout);
    Object.keys(widgets).forEach(function (key) {
      if (key in changed) widgets[key].hidden = !changed[key];
    });
  }

  function changeLanguage(language) {
    i18n.setLanguage(language);
    App.clock.refresh();
    App.calendar.refresh();
    App.media.refresh();
  }

  i18n.setLanguage(navigator.language); // ブリッジから言語が届くまでの表示用
  App.background.init(document.documentElement, document.getElementById('background'));
  App.clock.init(widgets.showClock);
  layout.init(document.getElementById('stage'), Object.values(widgets));
  App.calendar.init(widgets.showCalendar, {
    range: layout.getValue('calendarRange'),
    onRangeChange: function (value) { layout.setValue('calendarRange', value); },
    onDayChange: App.calendarFeed.refresh,
    loadAfter: App.calendarFeed.loadAfter,
    loadBetween: App.calendarFeed.loadBetween
  });
  App.calendarFeed.init({
    request: bridge.fetchIcalText,
    sourceId: bridge.getIcalSourceId,
    onResult: App.calendar.setResult
  });
  App.media.init(widgets.showMedia, {
    collapsed: layout.getFlag('mediaCollapsed'),
    currentPosition: bridge.currentPosition,
    onCollapsedChange: function (value) { layout.setFlag('mediaCollapsed', value); }
  });

  bridge.subscribe('language', changeLanguage);
  bridge.subscribe('settings', applySettings);
  bridge.subscribe('media', App.media.update);
  bridge.subscribe('resetLayout', layout.reset);
  bridge.subscribe('calendarSource', App.calendarFeed.sourceChanged);
  bridge.subscribe('mode', App.calendarFeed.sourceChanged);

  bridge.start(App.mockData);
  App.devPanel.init(document.getElementById('dev-panel'), bridge, {
    themes: App.background.themes,
    backgrounds: App.background.presets,
    imageFilters: App.background.filters.map(function (filter) { return filter.key; }),
    ranges: App.calendar.ranges.map(function (range) {
      return { value: range.value, label: i18n.t('range_' + range.value) };
    }),
    languages: i18n.languages,
    language: i18n.getLanguage() // パネルの文言に使う。この時点ではブラウザの言語
  });
})(window.WallpaperApp = window.WallpaperApp || {});
