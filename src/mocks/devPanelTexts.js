/* 確認用パネルの文言。壁紙の文言（src/modules/i18n.js）とは分け、同じ言語コードで引く。 */
(function (App) {
  'use strict';

  App.devPanelTexts = {
    'ja-jp': {
      panel: '確認用パネル',
      language: '言語', languageAuto: '自動（ブラウザの言語）',
      theme: 'テーマ', gunmetal: 'ガンメタル', enamel: '琺瑯',
      transparency: '透明度', blur: 'ぼかし',
      background: '背景', foundry: '鋳造所', blueprint: '青焼き図面', plaster: '古い漆喰',
      image: '背景画像', clearImage: '画像を解除',
      filters: '画像フィルター',
      filterFade: '色あせ', filterMono: 'モノクロ', filterDim: '暗く', filterVignette: '周辺を暗く', filterGrain: '粒子',
      range: '予定の範囲',
      fetch: '予定の取得', ok: '正常', empty: '予定0件', offline: 'オフライン', unconfigured: 'URL未入力',
      media: 'メディア',
      playing: '再生中', pausedLong: '一時停止・長い曲名', noArtwork: '画像・再生位置なし', stopped: '停止',
      showClock: '時計', showCalendar: '予定', showMedia: 'メディア', showHelp: '使い方',
      lockLayout: '配置を固定', textShadow: '文字の影',
      reset: '配置とサイズをリセット'
    },

    'en-us': {
      panel: 'Preview panel',
      language: 'Language', languageAuto: 'Automatic (browser language)',
      theme: 'Theme', gunmetal: 'Gunmetal', enamel: 'Enamel',
      transparency: 'Transparency', blur: 'Blur',
      background: 'Background', foundry: 'Foundry', blueprint: 'Blueprint', plaster: 'Old plaster',
      image: 'Background image', clearImage: 'Clear',
      filters: 'Image filters',
      filterFade: 'Faded', filterMono: 'Monochrome', filterDim: 'Darken', filterVignette: 'Vignette', filterGrain: 'Grain',
      range: 'View',
      fetch: 'Events', ok: 'Normal', empty: 'No events', offline: 'Offline', unconfigured: 'No URL',
      media: 'Media',
      playing: 'Playing', pausedLong: 'Paused, long title', noArtwork: 'No artwork or position', stopped: 'Stopped',
      showClock: 'Clock', showCalendar: 'Calendar', showMedia: 'Media', showHelp: 'How to use',
      lockLayout: 'Lock layout', textShadow: 'Text shadow',
      reset: 'Reset position and size'
    },

    'zh-chs': {
      panel: '预览面板',
      language: '语言', languageAuto: '自动（浏览器语言）',
      theme: '主题', gunmetal: '枪灰', enamel: '搪瓷',
      transparency: '透明度', blur: '模糊',
      background: '背景', foundry: '铸造厂', blueprint: '蓝图', plaster: '旧灰泥',
      image: '背景图片', clearImage: '清除图片',
      filters: '图片滤镜',
      filterFade: '褪色', filterMono: '黑白', filterDim: '变暗', filterVignette: '暗角', filterGrain: '颗粒',
      range: '显示范围',
      fetch: '获取日程', ok: '正常', empty: '无日程', offline: '离线', unconfigured: '未填写网址',
      media: '媒体',
      playing: '正在播放', pausedLong: '已暂停、长曲名', noArtwork: '无封面和播放进度', stopped: '已停止',
      showClock: '时钟', showCalendar: '日程', showMedia: '媒体', showHelp: '使用说明',
      lockLayout: '锁定布局', textShadow: '文字阴影',
      reset: '重置位置和大小'
    },

    'ko-kr': {
      panel: '확인용 패널',
      language: '언어', languageAuto: '자동(브라우저 언어)',
      theme: '테마', gunmetal: '건메탈', enamel: '법랑',
      transparency: '투명도', blur: '흐림',
      background: '배경', foundry: '주조소', blueprint: '청사진', plaster: '오래된 회벽',
      image: '배경 이미지', clearImage: '이미지 해제',
      filters: '이미지 필터',
      filterFade: '빛바램', filterMono: '흑백', filterDim: '어둡게', filterVignette: '비네팅', filterGrain: '그레인',
      range: '표시 범위',
      fetch: '일정 조회', ok: '정상', empty: '일정 없음', offline: '오프라인', unconfigured: 'URL 미입력',
      media: '미디어',
      playing: '재생 중', pausedLong: '일시정지, 긴 곡명', noArtwork: '이미지·재생 위치 없음', stopped: '정지',
      showClock: '시계', showCalendar: '일정', showMedia: '미디어', showHelp: '사용 방법',
      lockLayout: '배치 고정', textShadow: '글자 그림자',
      reset: '위치와 크기 초기화'
    }
  };
})(window.WallpaperApp = window.WallpaperApp || {});
