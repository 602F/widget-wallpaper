/* ブラウザ確認用の切替UI。?panel=0 で非表示。操作は実機と同じ受信経路へ流す。 */
(function (App) {
  'use strict';

  function init(root, bridge, options) {
    if (new URLSearchParams(window.location.search).get('panel') === '0') return;

    var initial = App.mockData.createProperties();
    var resetValue = initial.resetLayout.value;

    function setProperty(key, value) {
      var properties = {};
      properties[key] = { value: value };
      bridge.mock.setProperties(properties);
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
      input.setAttribute('aria-label', '背景画像');
      input.addEventListener('change', function () {
        if (input.files[0]) setProperty('backgroundImage', URL.createObjectURL(input.files[0]));
      });
      clear.type = 'button';
      clear.textContent = '画像を解除';
      clear.addEventListener('click', function () {
        input.value = '';
        setProperty('backgroundImage', '');
      });
      row.append(input, clear);
      body.append(row);
    }

    function addToggles(items, legend) {
      var toggles = document.createElement(legend ? 'fieldset' : 'div');
      toggles.className = 'dev-panel__toggles';
      if (legend) {
        var title = document.createElement('legend');
        title.textContent = legend;
        toggles.append(title);
      }
      items.forEach(function (item) {
        var label = document.createElement('label');
        var input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = initial[item.key].value;
        input.addEventListener('change', function () { setProperty(item.key, input.checked); });
        label.append(input, item.label);
        toggles.append(label);
      });
      body.append(toggles);
    }

    var details = document.createElement('details');
    var summary = document.createElement('summary');
    var body = document.createElement('div');
    details.open = !window.matchMedia('(orientation: portrait)').matches;
    summary.textContent = '確認用パネル';
    body.className = 'dev-panel__body';
    details.append(summary, body);

    addSelect('言語', options.languages, options.language, bridge.mock.setLanguage);
    addPropertySelect('テーマ', options.themes, 'themePreset');
    addPropertyRange('透明度', 'panelTransparency');
    addPropertyRange('ぼかし', 'panelBlur');
    addPropertySelect('背景', options.backgrounds, 'bgPreset');
    addImagePicker();
    addToggles(options.imageFilters, '画像フィルター');
    addPropertySelect('予定の範囲', options.ranges, 'calendarRange');
    addSelect('予定の取得', [
      { value: 'ok', label: '正常' },
      { value: 'empty', label: '予定0件' },
      { value: 'offline', label: 'オフライン' },
      { value: 'unconfigured', label: 'URL未入力' }
    ], 'ok', bridge.mock.setFetchState);
    addSelect('メディア', App.mockData.mediaTracks.map(function (track, index) {
      return { value: String(index), label: track.label };
    }), '0', function (value) { bridge.mock.playMedia(Number(value)); });

    addToggles([
      { key: 'showClock', label: '時計' },
      { key: 'showCalendar', label: '予定' },
      { key: 'showMedia', label: 'メディア' },
      { key: 'showHelp', label: '使い方' },
      { key: 'lockLayout', label: '配置を固定' },
      { key: 'textShadow', label: '文字の影' }
    ]);

    var reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = '配置とサイズをリセット';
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
