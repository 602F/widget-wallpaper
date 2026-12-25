/*
 * localStorage への保存。Wallpaper Engine では、同じモニターで使うWeb壁紙どうしが
 * 保存領域を共有するため、ほかの壁紙と重ならない名前を付ける。
 */
(function (App) {
  'use strict';

  var PREFIX = 'widget-wallpaper.clock-calendar-media.';

  // 以前の名前。ほかの壁紙のデータを取り込んだり消したりしないよう、形を確かめてから移す
  var LEGACY = {
    'layout.v1': {
      key: 'wallpaper.layout.v1',
      isOwn: function (data) { return Boolean(data.landscape && data.portrait); }
    },
    'calendar.v1': {
      key: 'wallpaper.calendar.v1',
      isOwn: function (data) { return /^(ical-|mock$)/.test(data.source) && Array.isArray(data.events); }
    }
  };

  function migrate(name) {
    var legacy = LEGACY[name];
    var text = legacy && localStorage.getItem(legacy.key);
    if (!text) return;
    var data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      return; // この壁紙のデータではない
    }
    if (!data || !legacy.isOwn(data)) return;
    if (localStorage.getItem(PREFIX + name) === null) localStorage.setItem(PREFIX + name, text);
    localStorage.removeItem(legacy.key);
  }

  // なければ null。読み込めないときは例外を投げる
  function read(name) {
    migrate(name);
    return JSON.parse(localStorage.getItem(PREFIX + name));
  }

  // 保存できないときは例外を投げる
  function write(name, value) {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  }

  App.storage = { read: read, write: write };
})(window.WallpaperApp = window.WallpaperApp || {});
