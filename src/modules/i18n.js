/*
 * 画面に出す文言と、日付の書き方。言語コードは Wallpaper Engine の表記に合わせる。
 * 対応していない言語では英語を使う。設定画面の文言は project.json の localization に置く。
 *
 * HTMLの固定の文言は、data-i18n（本文）と data-i18n-label（aria-label）に文言の名前を書く。
 */
(function (App) {
  'use strict';

  var FALLBACK = 'en-us';

  // locale: HTMLの lang と Intl に渡す値、weekdays: 日曜から始まる短い曜日
  var languages = {
    'ja-jp': {
      name: '日本語',
      locale: 'ja',
      weekdays: ['日', '月', '火', '水', '木', '金', '土'],
      texts: {
        clock: '時計',
        calendar: '予定',
        calendarNav: '予定の移動',
        calendarPrevious: '前の予定へ',
        calendarHome: '今日へ戻る',
        calendarNext: '次の予定へ',
        calendarRanges: '表示範囲',
        media: 'メディア',

        range_today: '今日',
        range_3days: '3日間',
        range_week: '1週間',
        range_month: '月',
        range_schedule: 'スケジュール',

        period: '{0}〜{1}',
        dateWithWeekday: '{0}({1})',
        allDay: '終日',
        allDayUntil: '終日（〜{0}）',
        untitled: '（タイトルなし）',
        location: '場所: {0}',
        moreEvents: 'ほか{0}件',
        eventCount: '{0}件',

        unconfigured: 'カレンダーのURLを設定すると、予定が表示されます',
        loading: '予定を取得しています',
        invalid: 'カレンダーのURLを確認してください',
        offline: '予定を取得できません',
        withIncomplete: '{0}（この期間には、保存されていない予定があります）',
        withFetchedAt: '{0}（{1} 時点の予定を表示中）',
        scheduleUnavailable: '{0}以降の予定は、次に取得できたときに表示します',
        scheduleEnd: 'これより先の予定はありません',
        scheduleEmpty: '今日以降の予定はありません',

        playing: '再生中',
        paused: '一時停止',
        stopped: '停止',
        mediaDisabled: 'メディア連携がオフです',
        mediaDisabledHint: 'Wallpaper Engineの設定で有効にできます',
        mediaEmpty: '再生中のメディアはありません',
        mediaExpand: 'カードを展開',
        mediaCollapse: 'カードを折りたたむ',

        help: '使い方',
        helpLead: 'Wallpaper Engineの設定で変えられる項目',
        helpLanguage: '壁紙の言語',
        helpLanguageText: '壁紙に表示する言語を選びます',
        helpCalendarUrl: 'iCal URL',
        helpCalendarUrlText: 'Googleカレンダーの非公開URLを貼ると、予定が出ます',
        helpShow: '使い方を表示',
        helpShowText: 'オフにすると、このカードが消えます',
        helpWidgets: '表示するウィジェット',
        helpWidgetsText: '時計、予定、メディアを、それぞれ表示するか選びます',
        helpCalendar: '予定',
        helpCalendarText: '表示する期間と、予定を取得し直す間隔を選びます',
        helpDesign: 'ウィジェットの見た目',
        helpDesignText: 'テーマ、背景の透明度とぼかし、文字の影を変えます',
        helpBackground: '壁紙の背景',
        helpBackgroundText: '用意された背景か、好きな画像を選びます',
        helpFilters: '背景画像のフィルター',
        helpFiltersText: '自分で選んだ背景画像の色や明るさを変えます',
        helpLayout: '配置とサイズ',
        helpLayoutText: 'カードを動かないように固定するか、最初の状態に戻します',
        helpNote: '予定の内容を見られてしまうため、iCal URLはほかの人に教えないでください'
      }
    },

    'en-us': {
      name: 'English',
      locale: 'en',
      weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      texts: {
        clock: 'Clock',
        calendar: 'Calendar',
        calendarNav: 'Calendar navigation',
        calendarPrevious: 'Previous',
        calendarHome: 'Back to today',
        calendarNext: 'Next',
        calendarRanges: 'View',
        media: 'Media',

        range_today: 'Today',
        range_3days: '3 Days',
        range_week: 'Week',
        range_month: 'Month',
        range_schedule: 'Schedule',

        period: '{0} – {1}',
        dateWithWeekday: '{1}, {0}',
        allDay: 'All day',
        allDayUntil: 'All day (until {0})',
        untitled: '(No title)',
        location: 'Location: {0}',
        moreEvents: '+{0} more',
        eventCount: '({0})',

        unconfigured: 'Add your calendar URL in the settings to see your events',
        loading: 'Loading events',
        invalid: 'Check your calendar URL',
        offline: 'Could not load events',
        withIncomplete: '{0} (some events in this period are not saved)',
        withFetchedAt: '{0} (showing events as of {1})',
        scheduleUnavailable: 'Events from {0} onward will appear after the next successful update',
        scheduleEnd: 'No more events',
        scheduleEmpty: 'No upcoming events',

        playing: 'Playing',
        paused: 'Paused',
        stopped: 'Stopped',
        mediaDisabled: 'Media integration is off',
        mediaDisabledHint: 'You can turn it on in the Wallpaper Engine settings',
        mediaEmpty: 'Nothing is playing',
        mediaExpand: 'Expand card',
        mediaCollapse: 'Collapse card',

        help: 'How to use',
        helpLead: 'What you can change in the Wallpaper Engine settings',
        helpLanguage: 'Wallpaper language',
        helpLanguageText: 'Choose the language shown on the wallpaper',
        helpCalendarUrl: 'iCal URL',
        helpCalendarUrlText: 'Paste your Google Calendar secret address to show your events',
        helpShow: 'Show how to use',
        helpShowText: 'Turn this off to hide this card',
        helpWidgets: 'Widgets to show',
        helpWidgetsText: 'Choose whether to show the clock, calendar, and media',
        helpCalendar: 'Calendar',
        helpCalendarText: 'Choose the period to show and how often events are updated',
        helpDesign: 'Widget appearance',
        helpDesignText: 'Change the theme, background transparency and blur, and text shadow',
        helpBackground: 'Wallpaper background',
        helpBackgroundText: 'Choose a built-in background or your own image',
        helpFilters: 'Background image filters',
        helpFiltersText: 'Change the color and brightness of your own background image',
        helpLayout: 'Position and size',
        helpLayoutText: 'Lock the cards in place, or return them to their original state',
        helpNote: 'Keep your iCal URL private. Anyone who has it can read your events'
      }
    },

    'zh-chs': {
      name: '简体中文',
      locale: 'zh-Hans',
      weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
      texts: {
        clock: '时钟',
        calendar: '日程',
        calendarNav: '切换日期',
        calendarPrevious: '上一页',
        calendarHome: '回到今天',
        calendarNext: '下一页',
        calendarRanges: '显示范围',
        media: '媒体',

        range_today: '今天',
        range_3days: '3天',
        range_week: '1周',
        range_month: '月',
        range_schedule: '日程列表',

        period: '{0}–{1}',
        dateWithWeekday: '{0}（{1}）',
        allDay: '全天',
        allDayUntil: '全天（至{0}）',
        untitled: '（无标题）',
        location: '地点：{0}',
        moreEvents: '还有{0}项',
        eventCount: '{0}项',

        unconfigured: '在设置中填写日历网址后，即可显示日程',
        loading: '正在获取日程',
        invalid: '请检查日历网址',
        offline: '无法获取日程',
        withIncomplete: '{0}（此时间段有未保存的日程）',
        withFetchedAt: '{0}（当前显示 {1} 时的日程）',
        scheduleUnavailable: '{0}及以后的日程将在下次成功获取后显示',
        scheduleEnd: '之后没有日程了',
        scheduleEmpty: '今天及以后没有日程',

        playing: '正在播放',
        paused: '已暂停',
        stopped: '已停止',
        mediaDisabled: '媒体集成已关闭',
        mediaDisabledHint: '可在 Wallpaper Engine 的设置中开启',
        mediaEmpty: '没有正在播放的媒体',
        mediaExpand: '展开卡片',
        mediaCollapse: '折叠卡片',

        help: '使用说明',
        helpLead: '可在 Wallpaper Engine 设置中更改的项目',
        helpLanguage: '壁纸语言',
        helpLanguageText: '选择壁纸上显示的语言',
        helpCalendarUrl: 'iCal 网址',
        helpCalendarUrlText: '粘贴 Google 日历的私密地址，即可显示日程',
        helpShow: '显示使用说明',
        helpShowText: '关闭后，此卡片会隐藏',
        helpWidgets: '显示的小组件',
        helpWidgetsText: '分别选择是否显示时钟、日程和媒体',
        helpCalendar: '日程',
        helpCalendarText: '选择显示的时间范围和日程的更新间隔',
        helpDesign: '小组件外观',
        helpDesignText: '更改主题、背景透明度和模糊、文字阴影',
        helpBackground: '壁纸背景',
        helpBackgroundText: '选择内置背景或自己的图片',
        helpFilters: '背景图片滤镜',
        helpFiltersText: '更改自选背景图片的颜色和亮度',
        helpLayout: '位置和大小',
        helpLayoutText: '锁定卡片，或恢复到最初的状态',
        helpNote: '请勿将 iCal 网址告诉他人，否则对方可以看到您的日程内容'
      }
    },

    'ko-kr': {
      name: '한국어',
      locale: 'ko',
      weekdays: ['일', '월', '화', '수', '목', '금', '토'],
      texts: {
        clock: '시계',
        calendar: '일정',
        calendarNav: '일정 이동',
        calendarPrevious: '이전',
        calendarHome: '오늘로 돌아가기',
        calendarNext: '다음',
        calendarRanges: '표시 범위',
        media: '미디어',

        range_today: '오늘',
        range_3days: '3일',
        range_week: '1주',
        range_month: '월',
        range_schedule: '일정 목록',

        period: '{0}~{1}',
        dateWithWeekday: '{0}({1})',
        allDay: '종일',
        allDayUntil: '종일(~{0})',
        untitled: '(제목 없음)',
        location: '장소: {0}',
        moreEvents: '외 {0}건',
        eventCount: '{0}건',

        unconfigured: '설정에서 캘린더 URL을 입력하면 일정이 표시됩니다',
        loading: '일정을 가져오는 중입니다',
        invalid: '캘린더 URL을 확인해 주세요',
        offline: '일정을 가져올 수 없습니다',
        withIncomplete: '{0} (이 기간에는 저장되지 않은 일정이 있습니다)',
        withFetchedAt: '{0} ({1} 기준 일정 표시 중)',
        scheduleUnavailable: '{0} 이후의 일정은 다음에 가져오면 표시됩니다',
        scheduleEnd: '이후 일정이 없습니다',
        scheduleEmpty: '예정된 일정이 없습니다',

        playing: '재생 중',
        paused: '일시정지',
        stopped: '정지',
        mediaDisabled: '미디어 연동이 꺼져 있습니다',
        mediaDisabledHint: 'Wallpaper Engine 설정에서 켤 수 있습니다',
        mediaEmpty: '재생 중인 미디어가 없습니다',
        mediaExpand: '카드 펼치기',
        mediaCollapse: '카드 접기',

        help: '사용 방법',
        helpLead: 'Wallpaper Engine 설정에서 바꿀 수 있는 항목',
        helpLanguage: '배경화면 언어',
        helpLanguageText: '배경화면에 표시할 언어를 선택합니다',
        helpCalendarUrl: 'iCal URL',
        helpCalendarUrlText: 'Google 캘린더의 비공개 주소를 붙여넣으면 일정이 표시됩니다',
        helpShow: '사용 방법 표시',
        helpShowText: '끄면 이 카드가 사라집니다',
        helpWidgets: '표시할 위젯',
        helpWidgetsText: '시계, 일정, 미디어를 각각 표시할지 선택합니다',
        helpCalendar: '일정',
        helpCalendarText: '표시할 기간과 일정을 업데이트하는 간격을 선택합니다',
        helpDesign: '위젯 모양',
        helpDesignText: '테마, 배경 투명도와 흐림, 글자 그림자를 바꿉니다',
        helpBackground: '배경화면 배경',
        helpBackgroundText: '준비된 배경이나 원하는 이미지를 선택합니다',
        helpFilters: '배경 이미지 필터',
        helpFiltersText: '직접 선택한 배경 이미지의 색과 밝기를 바꿉니다',
        helpLayout: '위치와 크기',
        helpLayoutText: '카드가 움직이지 않게 고정하거나 처음 상태로 되돌립니다',
        helpNote: '다른 사람이 일정을 볼 수 있으므로 iCal URL을 알려주지 마세요'
      }
    }
  };

  var code = FALLBACK;

  // Wallpaper Engine の言語コードと、ブラウザの言語コードの両方を受け付ける
  function resolve(value) {
    var name = String(value || '').toLowerCase();
    if (languages.hasOwnProperty(name)) return name;
    if (/^ja\b/.test(name)) return 'ja-jp';
    if (/^ko\b/.test(name)) return 'ko-kr';
    if (/^zh(-cn|-sg|-hans.*)?$/.test(name)) return 'zh-chs';
    return FALLBACK;
  }

  // {0}、{1} を values の値に置き換える
  function t(key) {
    var values = Array.prototype.slice.call(arguments, 1);
    return languages[code].texts[key].replace(/\{(\d)\}/g, function (_, index) { return values[index]; });
  }

  function translate(root) {
    root.querySelectorAll('[data-i18n]').forEach(function (node) {
      node.textContent = t(node.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-label]').forEach(function (node) {
      node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    });
  }

  function setLanguage(value) {
    code = resolve(value);
    document.documentElement.lang = languages[code].locale;
    translate(document);
  }

  function weekdays() {
    return languages[code].weekdays;
  }

  function weekday(date) {
    return weekdays()[date.getDay()];
  }

  function weekdayLong(date) {
    return date.toLocaleDateString(languages[code].locale, { weekday: 'long' });
  }

  function yearMonth(date) {
    return date.toLocaleDateString(languages[code].locale, { year: 'numeric', month: 'long' });
  }

  // 英語は、日と月の順が国によって違うため、月を名前で書く
  function monthDay(date) {
    return code === 'en-us' ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : (date.getMonth() + 1) + '/' + date.getDate();
  }

  App.i18n = {
    // 確認用パネルの選択肢
    languages: Object.keys(languages).map(function (key) { return { value: key, label: languages[key].name }; }),
    getLanguage: function () { return code; },
    setLanguage: setLanguage, t: t,
    weekdays: weekdays, weekday: weekday, weekdayLong: weekdayLong, yearMonth: yearMonth, monthDay: monthDay
  };
})(window.WallpaperApp = window.WallpaperApp || {});
