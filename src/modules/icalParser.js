/*
 * iCal文字列を、指定した期間の予定の一覧に変換する。
 * 繰り返し（RRULE / RDATE）、除外日（EXDATE）、1回だけの変更（RECURRENCE-ID）に対応する。
 *
 * 繰り返しは「現地の時計の時刻」で計算し、最後に実際の時刻へ変換する。
 * 現地の時計の時刻（wall）は、その年月日時分をUTCとみなしたミリ秒で表す。
 */
(function (App) {
  'use strict';

  var DAY = 24 * 60 * 60 * 1000;
  var WEEKDAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  var LOCAL_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
  var MAX_LOCATION = 200;
  var MAX_DESCRIPTION = 500; // 繰り返しの回ごとにキャッシュへ保存するため、長い説明文は切り詰める
  var formatters = {};

  /* ---- 行の解析 ---- */

  // 例: DTSTART;TZID="Asia/Tokyo":20260101T090000
  function parseLine(line) {
    var match = /^([^:;]+)((?:;[^=:;]+=(?:"[^"]*"|[^":;]*))*):([\s\S]*)$/.exec(line);
    if (!match) return null;
    var params = {};
    (match[2].match(/;[^=]+=(?:"[^"]*"|[^;]*)/g) || []).forEach(function (part) {
      var index = part.indexOf('=');
      params[part.slice(1, index).toUpperCase()] = part.slice(index + 1).replace(/^"|"$/g, '');
    });
    return { name: match[1].toUpperCase(), params: params, value: match[3] };
  }

  // newline: 改行の代わりに入れる文字。省略時は空白にして1行にまとめる
  function parseText(value, newline) {
    return value.replace(/\\([\\;,nN])/g, function (_, character) {
      return /n/i.test(character) ? newline || ' ' : character;
    }).trim();
  }

  function truncate(text, limit) {
    var characters = Array.from(text); // 絵文字などを途中で切らない
    return characters.length > limit ? characters.slice(0, limit).join('') + '…' : text;
  }

  // Googleカレンダーの説明文はHTMLを含むことがあるため、文字だけを取り出す
  function parseDescription(value) {
    var text = parseText(value, '\n');
    if (/<\/?(?:a|b|i|u|p|br|div|span|strong|em|ul|ol|li|html-blob)\b[^>]*>|&(?:nbsp|amp|lt|gt|quot|#\d+);/i.test(text)) {
      var html = text.replace(/<br\b[^>]*>|<\/(?:p|div|li)>/gi, '\n').replace(/<li\b[^>]*>/gi, '・');
      // DOMParser で作った文書では、スクリプトの実行も画像の読み込みも起きない
      text = new DOMParser().parseFromString(html, 'text/html').body.textContent;
    }
    return truncate(text
      .replace(/\u00a0/g, ' ')
      .replace(/^-::[~:]+-[ \t]*$/gm, '') // Google Meet の案内を囲む区切り線
      .replace(/\n\s*\n/g, '\n\n').trim(), MAX_DESCRIPTION);
  }

  // 直下の行だけを集める。VALARM など入れ子の項目は読み飛ばす
  function readEvents(text) {
    var events = [];
    var current = null;
    var nested = 0;
    text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/).forEach(function (raw) {
      if (/^BEGIN:VEVENT\s*$/i.test(raw)) {
        current = { exdates: [], rdates: [] };
        nested = 0;
      } else if (!current) {
        return;
      } else if (/^END:VEVENT\s*$/i.test(raw)) {
        if (current.DTSTART) events.push(current);
        current = null;
      } else if (/^BEGIN:/i.test(raw)) {
        nested++;
      } else if (/^END:/i.test(raw)) {
        nested--;
      } else if (!nested) {
        var line = parseLine(raw);
        if (!line) return;
        if (line.name === 'EXDATE') current.exdates.push(line);
        else if (line.name === 'RDATE') current.rdates.push(line);
        else current[line.name] = line;
      }
    });
    return events;
  }

  /* ---- 日時 ---- */

  // 使えないタイムゾーン名は、このPCの時刻として扱う
  function normalizeZone(zone) {
    if (!zone || zone === LOCAL_ZONE) return '';
    if (!(zone in formatters)) {
      try {
        formatters[zone] = new Intl.DateTimeFormat('en-US', {
          timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
          hour: 'numeric', minute: 'numeric', second: 'numeric'
        });
      } catch (error) {
        formatters[zone] = null;
      }
    }
    return formatters[zone] ? zone : '';
  }

  // zone が空文字ならこのPCの時刻
  function toWall(instant, zone) {
    if (zone === 'UTC') return instant;
    if (!zone) {
      var date = new Date(instant);
      return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(),
        date.getHours(), date.getMinutes(), date.getSeconds());
    }
    var part = {};
    formatters[zone].formatToParts(instant).forEach(function (item) { part[item.type] = Number(item.value); });
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
  }

  function toInstant(wall, zone) {
    if (zone === 'UTC') return wall;
    if (!zone) {
      var date = new Date(wall);
      return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(),
        date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()).getTime();
    }
    // 夏時間の境目に備え、求めた時刻の時差でもう一度計算する
    var guess = wall - (toWall(wall, zone) - wall);
    return wall - (toWall(guess, zone) - guess);
  }

  function parseDate(value, params) {
    var match = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(value.trim());
    if (!match) throw new Error('invalid-date');
    var zone = match[7] ? 'UTC' : normalizeZone(params && params.TZID);
    return {
      wall: Date.UTC(match[1], match[2] - 1, match[3], match[4] || 0, match[5] || 0, match[6] || 0),
      zone: zone,
      isDate: match[4] === undefined
    };
  }

  function parseDuration(value) {
    var match = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value.trim());
    if (!match || match[1] === '-') return 0;
    return ((Number(match[2] || 0) * 7 + Number(match[3] || 0)) * 24 * 3600 +
      Number(match[4] || 0) * 3600 + Number(match[5] || 0) * 60 + Number(match[6] || 0)) * 1000;
  }

  /* ---- 繰り返し ---- */

  function parseRule(value, start) {
    var raw = {};
    value.trim().split(';').forEach(function (part) {
      var pair = part.split('=');
      raw[pair[0].toUpperCase()] = (pair[1] || '').toUpperCase();
    });
    function numbers(name) {
      return raw[name] ? raw[name].split(',').map(Number) : null;
    }
    var until = Infinity;
    if (raw.UNTIL) {
      var limit = parseDate(raw.UNTIL);
      if (limit.isDate) until = limit.wall + DAY - 1;
      else until = limit.zone === 'UTC' && !start.isDate ? toWall(limit.wall, start.zone) : limit.wall;
    }
    return {
      freq: raw.FREQ,
      interval: Math.max(1, parseInt(raw.INTERVAL, 10) || 1),
      count: raw.COUNT ? Number(raw.COUNT) : Infinity,
      until: until,
      weekStart: Math.max(0, raw.WKST ? WEEKDAYS.indexOf(raw.WKST) : 1),
      byMonth: numbers('BYMONTH'),
      byMonthDay: numbers('BYMONTHDAY'),
      bySetPos: numbers('BYSETPOS'),
      byDay: raw.BYDAY ? raw.BYDAY.split(',').map(function (item) {
        return { nth: parseInt(item, 10) || 0, weekday: WEEKDAYS.indexOf(item.slice(-2)) };
      }) : null
    };
  }

  // from 以上 to 未満の日のうち、BYDAY と BYMONTHDAY に合う日。「第2火曜」の順番はこの範囲内で数える
  function matchingDays(rule, from, to) {
    var days = [];
    for (var day = from; day < to; day += DAY) {
      var date = new Date(day);
      var dayOfMonth = date.getUTCDate();
      var monthLength = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      var monthDayOk = !rule.byMonthDay || rule.byMonthDay.some(function (value) {
        return value === dayOfMonth || value === dayOfMonth - monthLength - 1;
      });
      var fromHead = Math.floor((day - from) / DAY / 7) + 1;
      var fromTail = -(Math.floor((to - DAY - day) / DAY / 7) + 1);
      var weekdayOk = !rule.byDay || rule.byDay.some(function (item) {
        return item.weekday === date.getUTCDay() && (!item.nth || item.nth === fromHead || item.nth === fromTail);
      });
      if (monthDayOk && weekdayOk) days.push(day);
    }
    return days;
  }

  function monthDays(rule, year, month, fallbackDay) {
    var from = Date.UTC(year, month, 1);
    var to = Date.UTC(year, month + 1, 1);
    if (rule.byDay || rule.byMonthDay) return matchingDays(rule, from, to);
    // 31日がない月などは、その月の予定を作らない
    var day = from + (fallbackDay - 1) * DAY;
    return day < to ? [day] : [];
  }

  // index 番目の周期について、周期の先頭と、予定が入る日の一覧を返す
  function periodAt(rule, startDay, index) {
    var start = new Date(startDay);
    var year = start.getUTCFullYear();
    var month = start.getUTCMonth();
    var step = index * rule.interval;
    var head;

    if (rule.freq === 'DAILY') {
      head = startDay + step * DAY;
      return { head: head, days: matchingDays(rule, head, head + DAY) };
    }
    if (rule.freq === 'WEEKLY') {
      head = startDay - ((start.getUTCDay() - rule.weekStart + 7) % 7) * DAY + step * 7 * DAY;
      var weekdays = rule.byDay ? rule.byDay.map(function (item) { return item.weekday; }) : [start.getUTCDay()];
      var week = [0, 1, 2, 3, 4, 5, 6].map(function (offset) { return head + offset * DAY; });
      return { head: head, days: week.filter(function (day) { return weekdays.includes(new Date(day).getUTCDay()); }) };
    }
    if (rule.freq === 'MONTHLY') {
      head = Date.UTC(year, month + step, 1);
      return { head: head, days: monthDays(rule, year, month + step, start.getUTCDate()) };
    }
    if (rule.freq === 'YEARLY') {
      head = Date.UTC(year + step, 0, 1);
      if (rule.byDay && !rule.byMonth) return { head: head, days: matchingDays(rule, head, Date.UTC(year + step + 1, 0, 1)) };
      var months = rule.byMonth ? rule.byMonth.map(function (value) { return value - 1; })
        : rule.byMonthDay ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [month];
      var days = months.reduce(function (list, value) {
        return list.concat(monthDays(rule, year + step, value, start.getUTCDate()));
      }, []);
      return { head: head, days: days.sort(function (a, b) { return a - b; }) };
    }
    throw new Error('unsupported-rule');
  }

  // 繰り返しの開始時刻（wall）のうち、from 以上 to 未満のもの
  function expandRule(rule, start, from, to) {
    var timeOfDay = start.wall % DAY;
    if (timeOfDay < 0) timeOfDay += DAY;
    var startDay = start.wall - timeOfDay;
    var last = Math.min(to - 1, rule.until);
    var count = 0;
    var walls = [];

    for (var index = 0; ; index++) {
      var period = periodAt(rule, startDay, index);
      if (period.head > last) return walls;
      var days = period.days.filter(function (day) {
        return !rule.byMonth || rule.byMonth.includes(new Date(day).getUTCMonth() + 1);
      });
      if (rule.bySetPos) {
        days = days.filter(function (_, position) {
          return rule.bySetPos.includes(position + 1) || rule.bySetPos.includes(position - days.length);
        });
      }
      for (var i = 0; i < days.length; i++) {
        var wall = days[i] + timeOfDay;
        if (wall < start.wall) continue;
        if (wall > last || ++count > rule.count) return walls;
        if (wall >= from) walls.push(wall);
      }
    }
  }

  /* ---- 予定への変換 ---- */

  function listDates(lines) {
    return lines.reduce(function (list, line) {
      return list.concat(line.value.split(',').map(function (value) {
        return parseDate(value.split('/')[0], line.params);
      }));
    }, []);
  }

  // 日付だけの指定は日単位、日時の指定は実際の時刻で照合するためのキー
  function dateKey(date) {
    return date.isDate ? 'd' + date.wall : 't' + toInstant(date.wall, date.zone);
  }

  function occurrenceKeys(wall, start) {
    var day = 'd' + (wall - ((wall % DAY) + DAY) % DAY);
    return start.isDate ? [day] : [day, 't' + toInstant(wall, start.zone)];
  }

  function convert(event, excluded, from, to) {
    var start = parseDate(event.DTSTART.value, event.DTSTART.params);
    var length = start.isDate ? DAY : 0;
    if (event.DTEND) {
      var end = parseDate(event.DTEND.value, event.DTEND.params);
      length = start.isDate ? end.wall - start.wall
        : toInstant(end.wall, end.zone) - toInstant(start.wall, start.zone);
    } else if (event.DURATION) {
      length = parseDuration(event.DURATION.value);
    }
    length = Math.max(length, start.isDate ? DAY : 0);

    // 時差のぶんだけ広めに集め、最後に実際の時刻で絞り込む
    var wallFrom = toWall(from, '') - length - 2 * DAY;
    var wallTo = toWall(to, '') + 2 * DAY;
    var walls = event.RRULE
      ? expandRule(parseRule(event.RRULE.value, start), start, wallFrom, wallTo)
      : [start.wall];
    listDates(event.rdates).forEach(function (date) {
      walls.push(date.isDate || date.zone === start.zone ? date.wall : toWall(toInstant(date.wall, date.zone), start.zone));
    });
    var skipped = new Set(listDates(event.exdates).map(dateKey).concat(excluded || []));
    var title = event.SUMMARY ? parseText(event.SUMMARY.value) : ''; // 空のときの文言は、表示するときに補う

    var items = Array.from(new Set(walls)).filter(function (wall) {
      return wall >= wallFrom && wall < wallTo &&
        !occurrenceKeys(wall, start).some(function (key) { return skipped.has(key); });
    }).map(function (wall) {
      var zone = start.isDate ? '' : start.zone; // 終日の予定は、どの地域でもその日付に表示する
      var begin = toInstant(wall, zone);
      return {
        title: title,
        start: new Date(begin),
        end: new Date(start.isDate ? toInstant(wall + length, '') : begin + length),
        allDay: start.isDate
      };
    }).filter(function (item) {
      return item.start < to && (item.end > from || item.start >= from);
    });
    if (!items.length) return items; // 期間外の予定では、説明文の変換を省く
    var location = event.LOCATION ? truncate(parseText(event.LOCATION.value), MAX_LOCATION) : '';
    var description = event.DESCRIPTION ? parseDescription(event.DESCRIPTION.value) : '';
    items.forEach(function (item) {
      item.location = location;
      item.description = description;
    });
    return items;
  }

  // from 以上 to 未満（Date）に重なる予定を返す。iCalでなければ 'not-ical' で失敗する
  function parse(text, from, to) {
    if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new Error('not-ical');
    var source = readEvents(text);
    var changed = {}; // UIDごとの、個別に変更または取り消された回
    var skippedCount = 0;

    source.forEach(function (event) {
      var id = event['RECURRENCE-ID'];
      if (!id || !event.UID) return;
      try {
        (changed[event.UID.value] = changed[event.UID.value] || []).push(dateKey(parseDate(id.value, id.params)));
      } catch (error) {
        skippedCount++;
      }
    });

    var events = source.reduce(function (list, event) {
      if (event.STATUS && /^CANCELLED/i.test(event.STATUS.value)) return list;
      try {
        var excluded = !event['RECURRENCE-ID'] && event.UID ? changed[event.UID.value] : null;
        return list.concat(convert(event, excluded, from, to));
      } catch (error) {
        skippedCount++; // 1件の不正なデータで、全体の表示を止めない
        return list;
      }
    }, []);
    if (skippedCount) console.warn('読み取れない予定を' + skippedCount + '件とばしました');
    return events.sort(function (a, b) { return a.start - b.start; });
  }

  App.icalParser = { parse: parse };
})(window.WallpaperApp = window.WallpaperApp || {});
