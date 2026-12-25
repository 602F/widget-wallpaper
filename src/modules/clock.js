/* 時計表示。移動は layoutManager が担当する。 */
(function (App) {
  'use strict';

  var showDate = function () {}; // init 後に使える

  function pad(value) { return String(value).padStart(2, '0'); }

  function init(root) {
    var time = root.querySelector('[data-clock-time]');
    var date = root.querySelector('[data-clock-date]');
    var weekday = root.querySelector('[data-clock-weekday]');
    var seconds = root.querySelector('[data-clock-seconds]');

    showDate = function () {
      var now = new Date();
      date.textContent = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate());
      weekday.textContent = App.i18n.weekdayLong(now);
    };

    function tick() {
      var now = new Date();
      time.textContent = pad(now.getHours()) + ':' + pad(now.getMinutes());
      showDate();
      seconds.textContent = pad(now.getSeconds());
      // 次の秒の頭に合わせ、長時間動かしてもずれないようにする
      setTimeout(tick, 1000 - now.getMilliseconds());
    }
    tick();
  }

  // 言語が変わったとき
  function refresh() { showDate(); }

  App.clock = { init: init, refresh: refresh };
})(window.WallpaperApp = window.WallpaperApp || {});
