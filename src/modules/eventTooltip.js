/*
 * 予定にカーソルを合わせたときの詳細表示。
 * カードの拡大縮小や見切れの影響を受けないよう、カードの外（body直下）に置く。
 */
(function (App) {
  'use strict';

  var i18n = App.i18n;
  var targets = new WeakMap(); // 要素 → 予定の配列
  var tooltip;
  var current = null;

  function line(className, text) {
    var node = document.createElement('p');
    node.className = className;
    node.textContent = text;
    return node;
  }

  function formatDate(date) {
    return i18n.t('dateWithWeekday', i18n.monthDay(date), i18n.weekday(date));
  }

  function formatTime(date) {
    return date.getHours() + ':' + String(date.getMinutes()).padStart(2, '0');
  }

  function formatPeriod(event) {
    var start = formatDate(event.start);
    if (event.allDay) {
      // 終日の予定の end は、最終日の翌日を指す
      var last = new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate() - 1);
      return (last > event.start ? i18n.t('period', start, formatDate(last)) : start) + ' ' + i18n.t('allDay');
    }
    var isSameDay = event.start.toDateString() === event.end.toDateString();
    return i18n.t('period', start + ' ' + formatTime(event.start),
      (isSameDay ? '' : formatDate(event.end) + ' ') + formatTime(event.end));
  }

  function findTarget(node, root) {
    while (node && node !== root) {
      if (targets.has(node)) return node;
      node = node.parentElement;
    }
    return null;
  }

  // カーソルの右下に置き、画面からはみ出す側だけ反対へ回す
  function place(x, y) {
    var gap = parseFloat(getComputedStyle(document.documentElement).fontSize);
    var width = tooltip.offsetWidth;
    var height = tooltip.offsetHeight;
    var left = x + gap + width > window.innerWidth ? x - gap - width : x + gap;
    var top = y + gap + height > window.innerHeight ? y - gap - height : y + gap;
    tooltip.style.left = Math.max(0, left) + 'px';
    tooltip.style.top = Math.max(0, top) + 'px';
  }

  function hide() {
    current = null;
    if (tooltip) tooltip.hidden = true;
  }

  function onPointerMove(event) {
    // ボタンを押している間は、カードの移動やサイズ変更を優先する
    var target = event.buttons ? null : findTarget(event.target, event.currentTarget);
    if (!target) {
      hide();
      return;
    }
    if (target !== current) {
      current = target;
      tooltip.replaceChildren();
      var items = targets.get(target);
      tooltip.classList.toggle('is-list', items.length > 1);
      items.forEach(function (item) {
        tooltip.append(line('event-tooltip__title', item.title || i18n.t('untitled')), line('event-tooltip__time', formatPeriod(item)));
        if (item.location) tooltip.append(line('event-tooltip__location', i18n.t('location', item.location)));
        if (item.description) tooltip.append(line('event-tooltip__description', item.description));
      });
      tooltip.hidden = false;
    }
    place(event.clientX, event.clientY);
  }

  function init(root) {
    tooltip = document.createElement('div');
    tooltip.className = 'event-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltip.hidden = true;
    document.body.append(tooltip);
    root.addEventListener('pointermove', onPointerMove);
    root.addEventListener('pointerleave', hide);
    root.addEventListener('pointerdown', hide);
  }

  // node にカーソルを合わせたときに events を表示する。node を返す
  function attach(node, events) {
    targets.set(node, events);
    return node;
  }

  App.eventTooltip = { init: init, attach: attach, hide: hide };
})(window.WallpaperApp = window.WallpaperApp || {});
