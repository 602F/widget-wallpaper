/* 背景画像、背景プリセット、デザインプリセット、カードの透明度、ぼかし、文字の影の反映。見た目の定義はCSS側に置く。 */
(function (App) {
  'use strict';

  var themes = [
    { value: 'gunmetal', label: 'ガンメタル' },
    { value: 'enamel', label: '琺瑯' }
  ];
  var presets = [
    { value: 'foundry', label: '鋳造所' },
    { value: 'blueprint', label: '青焼き図面' },
    { value: 'plaster', label: '古い漆喰' }
  ];
  // 背景画像だけにかけるフィルター。name は CSS の data-image-filters と対応する
  var filters = [
    { key: 'filterFade', name: 'fade', label: '色あせ' },
    { key: 'filterMono', name: 'mono', label: 'モノクロ' },
    { key: 'filterDim', name: 'dim', label: '暗く' },
    { key: 'filterVignette', name: 'vignette', label: '周辺を暗く' },
    { key: 'filterGrain', name: 'grain', label: '粒子' }
  ];
  var enabledFilters = {};
  var root;
  var layer;
  var latestImage = 0;

  // 未知の値が届いても表示が崩れないよう、先頭のプリセットに戻す
  function pick(items, value) {
    return items.some(function (item) { return item.value === value; }) ? value : items[0].value;
  }

  function showImage(url) {
    layer.style.backgroundImage = url ? 'url("' + url.replace(/"/g, '%22') + '")' : '';
    layer.classList.toggle('has-image', Boolean(url));
  }

  // 画像はプリセットより優先する。未選択または読み込めないときはプリセットを表示する
  function setImage(url) {
    var request = ++latestImage;
    if (!url) {
      showImage('');
      return;
    }
    // 読み込みが終わるまで現在の背景を残し、切替時のちらつきを防ぐ
    var image = new Image();
    image.onload = function () {
      if (request === latestImage) showImage(url);
    };
    image.onerror = function () {
      if (request !== latestImage) return;
      console.warn('背景画像を読み込めないため、背景プリセットを表示します');
      showImage('');
    };
    image.src = url;
  }

  // 変わった設定だけが届くため、ほかのフィルターの状態は保持しておく
  function setFilters(settings) {
    filters.forEach(function (filter) {
      if (filter.key in settings) enabledFilters[filter.key] = settings[filter.key];
    });
    layer.dataset.imageFilters = filters.filter(function (filter) {
      return enabledFilters[filter.key];
    }).map(function (filter) { return filter.name; }).join(' ');
  }

  // 透明度とぼかしは0〜100。文字や枠線は薄くせず、カードの背景だけに効かせる
  function setPanel(settings) {
    if ('panelTransparency' in settings) {
      root.style.setProperty('--panel-opacity', String(1 - settings.panelTransparency / 100));
    }
    if ('panelBlur' in settings) {
      root.style.setProperty('--panel-blur', String(settings.panelBlur / 100));
      root.classList.toggle('has-panel-blur', settings.panelBlur > 0);
    }
    if ('textShadow' in settings) root.classList.toggle('is-text-shadow-off', !settings.textShadow);
  }

  function init(rootElement, layerElement) {
    root = rootElement;
    layer = layerElement;
  }

  function update(settings) {
    if ('themePreset' in settings) root.dataset.theme = pick(themes, settings.themePreset);
    setPanel(settings);
    if ('bgPreset' in settings) layer.dataset.preset = pick(presets, settings.bgPreset);
    if ('backgroundImage' in settings) setImage(settings.backgroundImage);
    setFilters(settings);
  }

  App.background = { init: init, update: update, themes: themes, presets: presets, filters: filters };
})(window.WallpaperApp = window.WallpaperApp || {});
