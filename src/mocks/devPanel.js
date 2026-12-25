/* ブラウザ確認用の切替UI。?panel=0 で非表示。文言は開いた時点のブラウザの言語で表示する。操作は実機と同じ受信経路へ流す。 */
(function (App) {
  'use strict';

  function init(root, bridge, options) {
    if (new URLSearchParams(window.location.search).get('panel') === '0') return;

    var texts = App.devPanelTexts[options.language];
    var initial = App.mockData.createProperties();
    var resetValue = initial.resetLayout.value;

    function setProperty(key, value) {
      var properties = {};
      properties[key] = { value: value };
      bridge.mock.setProperties(properties);
    }

    // values の各値を、そのまま文言の名前としても使う
    function toItems(values) {
      return values.map(function (value) { return { value: value, label: texts[value] }; });
    }

    function addSelect(label, items, value, onChange) {
      var row = document.createElement('label');
      var select = document.createElement('select');
      row.append(label, select);
      items.forEach(function (item) { select.add(new Option(item.label, item.value)); });
      select.value = value;
      select.addEventListener('change', function () { onChange(select.value); });
      body.append(row);
    }

    function addPropertySelect(label, items, key) {
      addSelect(label, items, initial[key].value, function (value) { setProperty(key, value); });
    }

    function addPropertyRange(label, key) {
      var row = document.createElement('label');
      var input = document.createElement('input');
      input.type = 'range';
      input.min = 0;
      input.max = 100;
      input.value = initial[key].value;
      input.addEventListener('input', function () { setProperty(key, Number(input.value)); });
      row.append(label, input);
      body.append(row);
    }

    // 選んだ画像はこのページ内だけで使い、再読み込みすると未選択に戻る
    function addImagePicker() {
      var row = document.createElement('div');
      var input = document.createElement('input');
      var clear = document.createElement('button');
      row.className = 'dev-panel__image';
      input.type = 'file';
      input.accept = 'image/*';
      input.setAttribute('aria-label', texts.image);
      input.addEventListener('change', function () {
        if (input.files[0]) setProperty('backgroundImage', URL.createObjectURL(input.files[0]));
      });
      clear.type = 'button';
      clear.textContent = texts.clearImage;
      clear.addEventListener('click', function () {
        input.value = '';
        setProperty('backgroundImage', '');
      });
      row.append(input, clear);
      body.append(row);
    }

    function addToggles(keys, legend) {
      var toggles = document.createElement(legend ? 'fieldset' : 'div');
      toggles.className = 'dev-panel__toggles';
      if (legend) {
        var title = document.createElement('legend');
        title.textContent = legend;
        toggles.append(title);
      }
      keys.forEach(function (key) {
        var label = document.createElement('label');
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = initial[key].value;
        input.addEventListener('change', function () { setProperty(key, input.checked); });
        label.append(input, texts[key]);
        toggles.append(label);
      });
      body.append(toggles);
    }

    var details = document.createElement('details');
    var summary = document.createElement('summary');
    var body = document.createElement('div');
    details.open = !window.matchMedia('(orientation: portrait)').matches;
    // 壁紙の言語を切り替えても、パネルの言語は変えない
    root.lang = document.documentElement.lang;
    root.setAttribute('aria-label', texts.panel);
    summary.textContent = texts.panel;
    body.className = 'dev-panel__body';
    details.append(summary, body);

    addPropertySelect(texts.language, [{ value: 'auto', label: texts.languageAuto }].concat(options.languages), 'language');
    addPropertySelect(texts.theme, toItems(options.themes), 'themePreset');
    addPropertyRange(texts.transparency, 'panelTransparency');
    addPropertyRange(texts.blur, 'panelBlur');
    addPropertySelect(texts.background, toItems(options.backgrounds), 'bgPreset');
    addImagePicker();
    addToggles(options.imageFilters, texts.filters);
    addPropertySelect(texts.range, options.ranges, 'calendarRange');
    addSelect(texts.fetch, toItems(['ok', 'empty', 'offline', 'unconfigured']), 'ok', bridge.mock.setFetchState);
    addSelect(texts.media, App.mockData.mediaTracks.map(function (track, index) {
      return { value: String(index), label: texts[track.name] };
    }), '0', function (value) { bridge.mock.playMedia(Number(value)); });

    addToggles(['showClock', 'showCalendar', 'showMedia', 'showHelp', 'lockLayout', 'textShadow']);

    var reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = texts.reset;
    reset.addEventListener('click', function () {
      resetValue = !resetValue;
      setProperty('resetLayout', resetValue);
    });

    body.append(reset);
    root.append(details);
    bridge.subscribe('mode', function (mode) { root.hidden = mode !== 'mock'; });
  }

  App.devPanel = { init: init };
})(window.WallpaperApp = window.WallpaperApp || {});
