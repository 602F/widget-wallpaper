/*
 * スケジュール表示。今日以降の予定を時系列順に並べ、下へ進むたびに続きを読み足す。
 * 日をまたぐ予定は、始まる日（すでに始まっていれば今日）に1回だけ表示する。
 */
(function (App) {
  'use strict';

  var i18n = App.i18n;
  var PAGE_SIZE = 40; // 一度に追加する件数
  var SCROLL_RATIO = 0.85; // ボタンで進む量。前の画面の末尾を少し残す

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function formatTime(date) {
    return date.getHours() + ':' + String(date.getMinutes()).padStart(2, '0');
  }

  // day と違う日付だけを添える
  function formatPeriod(event, day) {
    if (event.allDay) {
      // 終日の予定の end は、最終日の翌日を指す
      var last = new Date(event.end.getFullYear(), event.end.getMonth(), event.end.getDate() - 1);
      return last > day ? i18n.t('allDayUntil', i18n.monthDay(last)) : i18n.t('allDay');
    }
    function part(date) {
      return (startOfDay(date).getTime() === day.getTime() ? '' : i18n.monthDay(date) + ' ') + formatTime(date);
    }
    return i18n.t('period', part(event.start), part(event.end));
  }

  /*
   * options: {
   *   today, events,
   *   until: events がどの日の手前までそろっているか。予定がまだないときは null,
   *   loadAfter(from) → { events, until }。続きを用意できなければ null,
   *   isLoading,
   *   onScroll({ day, isTop, isBottom })。day は、画面のいちばん上に見えている日
   * }
   */
  function create(options) {
    var today = options.today;
    var until = options.until;
    var items = toItems(options.events);
    var shown = 0;
    var isEnd = !until;
    var lastDay = null; // 最後に追加した日の { time, list }

    var root = el('div', 'schedule');
    var scroller = el('div', 'schedule__scroller');
    var days = el('ol', 'schedule__days');
    var end = el('p', 'schedule__end');
    end.hidden = true;
    scroller.append(days, end);
    root.append(scroller);
    scroller.addEventListener('scroll', function () {
      App.eventTooltip.hide(); // カーソルの下の予定が入れ替わる
      update();
    });

    function toItems(events) {
      return events.filter(function (event) {
        return event.end > today || event.start >= today;
      }).map(function (event) {
        return { event: event, day: event.start < today ? today : startOfDay(event.start) };
      }).sort(function (a, b) {
        return a.day - b.day || Number(b.event.allDay) - Number(a.event.allDay) || a.event.start - b.event.start;
      });
    }

    function appendItem(item) {
      var time = item.day.getTime();
      if (!lastDay || lastDay.time !== time) {
        var section = el('li', 'schedule__day' + (time === today.getTime() ? ' is-today' : ''));
        var date = el('div', 'schedule__date');
        section.dataset.day = time;
        date.append(el('span', 'schedule__number', i18n.monthDay(item.day)),
          el('span', 'schedule__weekday', i18n.weekday(item.day)));
        lastDay = { time: time, list: el('ul', 'schedule__events') };
        section.append(date, lastDay.list);
        days.append(section);
      }
      var row = el('li', 'schedule__event');
      row.dataset.end = item.event.end.getTime();
      row.append(el('span', 'schedule__time', formatPeriod(item.event, item.day)),
        el('span', 'schedule__title', item.event.title || i18n.t('untitled')));
      lastDay.list.append(App.eventTooltip.attach(row, [item.event]));
    }

    function finish(text) {
      isEnd = true;
      end.textContent = text;
      end.hidden = !text;
    }

    // 続きを追加できたら true
    function showMore() {
      if (shown === items.length && !isEnd) {
        var next = options.loadAfter(until);
        if (!next) {
          finish(options.isLoading ? '' : i18n.t('scheduleUnavailable', i18n.monthDay(until)));
        } else if (!next.events.length) {
          finish(i18n.t(items.length ? 'scheduleEnd' : 'scheduleEmpty'));
        } else {
          items = items.concat(toItems(next.events));
          until = next.until;
        }
      }
      if (shown === items.length) return false;
      items.slice(shown, shown + PAGE_SIZE).forEach(appendItem);
      shown = Math.min(items.length, shown + PAGE_SIZE);
      return true;
    }

    // 画面に入っている、いちばん上の日
    function topSection() {
      return Array.prototype.find.call(days.children, function (section) {
        return section.offsetTop + section.offsetHeight > scroller.scrollTop + 1;
      });
    }

    // 常に1画面分の余裕を持たせ、見出しとボタンの状態に使う値を伝える
    function update() {
      if (!scroller.clientHeight) return; // 非表示中。再表示時に resize から呼ばれる
      while (scroller.scrollTop + scroller.clientHeight * 2 > scroller.scrollHeight && showMore());
      var isTop = scroller.scrollTop < 1;
      var section = isTop ? null : topSection();
      options.onScroll({
        day: section ? new Date(Number(section.dataset.day)) : today,
        isTop: isTop,
        isBottom: scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1
      });
    }

    // direction: 1 で先へ、-1 で前へ、約1画面分送る。行の途中で切れないよう、日の先頭で止める
    function page(direction) {
      var from = scroller.scrollTop;
      var limit = from + direction * scroller.clientHeight * SCROLL_RATIO;
      var tops = Array.prototype.map.call(days.children, function (section) {
        return section.offsetTop;
      }).filter(function (top) {
        return direction > 0 ? top > from + 1 && top <= limit : top < from - 1 && top >= limit;
      });
      // 1日の予定が1画面より長いときは、日の途中で止める
      var target = !tops.length ? limit : direction > 0 ? tops[tops.length - 1] : tops[0];
      scroller.scrollTo({ top: target, behavior: 'smooth' });
    }

    // 終わった予定を薄くする
    function updateNow(now) {
      days.querySelectorAll('.is-today .schedule__event').forEach(function (row) {
        row.classList.toggle('is-past', Number(row.dataset.end) <= now.getTime());
      });
    }

    // 予定を取得し直しても読んでいた場所を保つための、日付と、その日の先頭からのずれ
    function getAnchor() {
      var section = scroller.scrollTop < 1 ? null : topSection();
      return section ? { day: Number(section.dataset.day), offset: scroller.scrollTop - section.offsetTop } : null;
    }

    function restore(anchor) {
      while ((!lastDay || lastDay.time <= anchor.day) && showMore());
      var section = Array.prototype.find.call(days.children, function (item) {
        return Number(item.dataset.day) >= anchor.day;
      }) || days.lastElementChild;
      if (!section) return;
      var isSameDay = Number(section.dataset.day) === anchor.day;
      var top = section.offsetTop + (isSameDay ? anchor.offset : 0);
      while (top + scroller.clientHeight > scroller.scrollHeight && showMore()); // 下が足りないと、目的の位置まで進めない
      scroller.scrollTop = top;
      update();
    }

    showMore();
    return {
      element: root, update: update, page: page, updateNow: updateNow, getAnchor: getAnchor, restore: restore
    };
  }

  App.calendarSchedule = { create: create };
})(window.WallpaperApp = window.WallpaperApp || {});
