/* ブラウザ確認用のデータ。値の形式は Wallpaper Engine から届くものに合わせる。 */
(function (App) {
  'use strict';

  function createProperties() {
    return {
      language: { value: 'auto' },
      icalUrl: { value: '' },
      refreshMinutes: { value: 30 },
      backgroundImage: { value: '' },
      filterFade: { value: false },
      filterMono: { value: false },
      filterDim: { value: false },
      filterVignette: { value: false },
      filterGrain: { value: false },
      bgPreset: { value: 'foundry' },
      themePreset: { value: 'gunmetal' },
      panelTransparency: { value: 10 },
      panelBlur: { value: 0 },
      textShadow: { value: true },
      calendarRange: { value: 'week' },
      showClock: { value: true },
      showCalendar: { value: true },
      showMedia: { value: true },
      showHelp: { value: true },
      lockLayout: { value: false },
      resetLayout: { value: false }
    };
  }

  // 今日を基準にした日時。end は終了時刻ちょうどを含まない
  function createEvents() {
    var now = new Date();
    function at(day, hour, minute) {
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour || 0, minute || 0);
    }
    return [
      { title: '資源ごみの日', start: at(0), end: at(1), allDay: true },
      { title: '朝会', start: at(0, 9, 30), end: at(0, 9, 45), allDay: false },
      { title: '設計レビュー', start: at(0, 14), end: at(0, 15), allDay: false,
        location: '本社 3階, 会議室A', description: '<b>議題</b><br><ul><li>図面の確認</li><li>部品A &amp; Bの選定</li></ul>資料: <a href="https://example.com/">共有フォルダ</a>' },
      { title: '歯科検診', start: at(0, 14), end: at(0, 14, 30), allDay: false, location: '見本歯科クリニック' },
      { title: '第3四半期の設備更新計画と予算配分に関する関係部署合同の事前すり合わせ会議', start: at(1, 10), end: at(1, 11, 30), allDay: false,
        description: '事前に資料を読んでおくこと。\n\n' + '長い説明文の表示を確認するための文章です。'.repeat(40) },
      { title: '夜行バスで移動', start: at(1, 22, 30), end: at(2, 6, 40), allDay: false },
      { title: '京都旅行', start: at(2), end: at(5), allDay: true },
      { title: '友人と夕食', start: at(3, 19), end: at(3, 21), allDay: false },
      { title: '定例ミーティング', start: at(-22, 11), end: at(-22, 12), allDay: false, rule: 'FREQ=WEEKLY' },
      { title: '車検', start: at(11, 13), end: at(11, 14), allDay: false },
      { title: '家賃の振込', start: at(-4), end: at(-3), allDay: true },
      { title: '映画', start: at(-9, 18, 20), end: at(-9, 20, 30), allDay: false },
      // 保存する範囲（前月末〜70日先）の外にある予定
      { title: '健康診断', start: at(-60, 9), end: at(-60, 11), allDay: false },
      { title: '免許の更新', start: at(100, 10), end: at(100, 12), allDay: false }
    ];
  }

  /* ---- iCal文字列。実機と同じ解析処理を通すため、Googleカレンダーの形式に合わせる ---- */

  function pad(value) { return String(value).padStart(2, '0'); }

  function icalDate(date, allDay) {
    var day = date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate());
    return allDay ? ';VALUE=DATE:' + day : ':' + day + 'T' + pad(date.getHours()) + pad(date.getMinutes()) + '00';
  }

  function icalText(text) {
    return text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  }

  // 長い行は、次の行の先頭に空白を入れて折り返す
  function fold(line) {
    return line.replace(/(.{24})(?=.)/g, '$1\r\n ');
  }

  function createIcal(state) {
    if (state === 'offline') throw new Error('unavailable');
    if (state === 'unconfigured') throw new Error('unconfigured');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0'];
    (state === 'empty' ? [] : createEvents()).forEach(function (event, index) {
      lines.push('BEGIN:VEVENT', 'UID:mock-' + index,
        'DTSTART' + icalDate(event.start, event.allDay), 'DTEND' + icalDate(event.end, event.allDay));
      if (event.rule) lines.push('RRULE:' + event.rule);
      if (event.location) lines.push('LOCATION:' + icalText(event.location));
      if (event.description) lines.push('DESCRIPTION:' + icalText(event.description));
      lines.push('SUMMARY:' + icalText(event.title), 'END:VEVENT');
    });
    return lines.concat('END:VCALENDAR').map(fold).join('\r\n');
  }

  function createArtwork(ground, ink) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" fill="' + ground + '"/>' +
      '<g fill="none" stroke="' + ink + '" stroke-width="3">' +
      '<circle cx="62" cy="58" r="12"/><circle cx="62" cy="58" r="24"/><circle cx="62" cy="58" r="36"/></g>' +
      '<path d="M0 22h100" stroke="' + ink + '" stroke-width="8"/></svg>';
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  }

  // name: 確認用パネルの文言の名前。playback.state: 0 = 停止、1 = 再生中、2 = 一時停止
  var mediaTracks = [
    {
      name: 'playing',
      properties: { title: '夜間操業', artist: '架空電機音楽部', albumTitle: '第二工場', contentType: 'music' },
      thumbnail: { thumbnail: createArtwork('#b9472a', '#ecdfc2') },
      playback: { state: 1 },
      timeline: { position: 84, duration: 227 }
    },
    {
      name: 'pausedLong',
      properties: {
        title: '港湾地区の古い倉庫で録音された、雨音と発電機のための長い長い即興演奏 第2部（リマスター版）',
        artist: 'The Imaginary Harbour Ensemble', albumTitle: 'Field Notes', contentType: 'music'
      },
      thumbnail: { thumbnail: createArtwork('#23424a', '#d8c596') },
      playback: { state: 2 },
      timeline: { position: 1510, duration: 4215 }
    },
    {
      name: 'noArtwork',
      properties: { title: '作業用ライブ配信', artist: '見本チャンネル', albumTitle: '', contentType: 'video' },
      thumbnail: { thumbnail: '' },
      playback: { state: 1 },
      timeline: null
    },
    {
      name: 'stopped',
      properties: { title: '', artist: '', albumTitle: '', contentType: '' },
      thumbnail: { thumbnail: '' },
      playback: { state: 0 },
      timeline: null
    }
  ];

  App.mockData = {
    createProperties: createProperties,
    createIcal: createIcal,
    mediaTracks: mediaTracks
  };
})(window.WallpaperApp = window.WallpaperApp || {});
