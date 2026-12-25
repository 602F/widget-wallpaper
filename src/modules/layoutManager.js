/*
 * ウィジェットのドラッグ移動、サイズ変更、スナップ、クランプ、配置の保存と復元。
 *
 * 初期配置はCSSグリッドが担い、移動したウィジェットだけを transform でずらす。
 * グリッド内の場所は空けたままになるため、1つ動かしても他の初期配置は変わらない。
 *
 * 位置は横・縦で別々に、移動可能範囲（画面サイズ - ウィジェットサイズ）に対する
 * 0〜1の比率で持つ。解像度や表示内容の大きさが変わっても、画面内に収まる。
 * サイズは、初期サイズに対する横・縦それぞれの倍率で持つ。
 * 小さい方の倍率でカード全体を拡大縮小し（文字、余白、アイコンも変わる）、
 * もう一方の余りはカードの幅か高さを広げて、中身のレイアウトに使わせる。
 * 中身から見た幅と高さは初期サイズを下回らない。ただし文字だけは、画面上の最小サイズ
 * （tokens.css の --text-min）より縮めないため、縮めたときの配置はCSSと各モジュールで切り替える。
 * ただし data-scale-by="height" の要素は、高さの倍率だけで拡大縮小する。幅を狭めても
 * 文字は小さくならず、中身から見た幅が狭くなるため、入りきらない文字はCSSで省略する。
 * 折りたたみや表示範囲など、横・縦で共通の状態は flags（真偽）と values（文字列）に持ち、
 * 位置のリセットでは消さない。
 */
(function (App) {
  'use strict';

  var STORAGE_NAME = 'layout.v1';
  var DRAG_START_PX = 4; // これ未満の動きはクリックとみなす
  // ボタンの状態が分からない環境で、離したとみなす条件。
  // 静止後に離れた位置から動き出したときか、位置によらず長く静止したとき
  var DRAG_IDLE_MS = 1000;
  var DRAG_IDLE_JUMP_PX = 24;
  var DRAG_IDLE_MAX_MS = 5000;
  var SNAP_REM = 0.8;
  var SIZE_SNAP_REM = 0.2; // 広いと意図しない大きさで止まるため、移動より弱くする
  var MIN_SCALE = 0.4;
  var MAX_SCALE = 5;
  var TALL_RATIO = 1.8; // 中身から見た高さが初期サイズのこの倍率以上なら、縦長用の配置にする
  // x / y は、外側へ広げる向き。0 はその方向のサイズを変えない
  var HANDLES = {
    n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 }, e: { x: 1, y: 0 },
    nw: { x: -1, y: -1 }, ne: { x: 1, y: -1 }, sw: { x: -1, y: 1 }, se: { x: 1, y: 1 }
  };
  var INTERACTIVE = 'button, a, input, select, textarea, summary';

  var portrait = window.matchMedia('(orientation: portrait)');
  var stage;
  var widgets = [];
  var naturals = {}; // 初期サイズ（px）。表示中に applyAll で測り直す
  var positions = createEmpty();
  var flags = {};
  var values = {};
  var drag = null;
  var reportsButtons = false; // 移動中のボタンの状態が渡される環境か。Wallpaper Engine では渡されない
  var locked = false; // 移動とサイズ変更を止める。値はユーザー設定が持つため、ここでは保存しない
  var topLayer = 0;

  function createEmpty() {
    return { landscape: {}, portrait: {} };
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  function currentPositions() {
    return positions[portrait.matches ? 'portrait' : 'landscape'];
  }

  /* ---- 保存と復元 ---- */

  function isRatio(value) {
    return Number.isFinite(value) && value >= 0 && value <= 1;
  }

  function isScale(value) {
    return Number.isFinite(value) && value >= MIN_SCALE && value <= MAX_SCALE;
  }

  // 縦横共通の scale だけを持つ、以前の保存データも読み込む
  function readScale(position, name) {
    var value = name in position ? position[name] : position.scale;
    return isScale(value) ? value : 1;
  }

  // 壊れた値は読み飛ばし、そのウィジェットだけ初期配置に戻す
  function load() {
    var loaded = createEmpty();
    try {
      var saved = App.storage.read(STORAGE_NAME) || {};
      Object.keys(loaded).forEach(function (orientation) {
        widgets.forEach(function (element) {
          var position = (saved[orientation] || {})[element.id];
          if (position && isRatio(position.x) && isRatio(position.y)) {
            loaded[orientation][element.id] = {
              x: position.x,
              y: position.y,
              scaleX: readScale(position, 'scaleX'),
              scaleY: readScale(position, 'scaleY')
            };
          }
        });
      });
      Object.keys(saved.flags || {}).forEach(function (name) {
        if (typeof saved.flags[name] === 'boolean') flags[name] = saved.flags[name];
      });
      Object.keys(saved.values || {}).forEach(function (name) {
        if (typeof saved.values[name] === 'string') values[name] = saved.values[name];
      });
    } catch (error) {
      console.warn('配置を復元できないため、初期配置で表示します', error);
    }
    return loaded;
  }

  // 保存できない環境でも、表示中の移動は続けられるようにする
  function save() {
    try {
      App.storage.write(STORAGE_NAME, Object.assign({ flags: flags, values: values }, positions));
    } catch (error) {
      console.warn('配置を保存できませんでした', error);
    }
  }

  /* ---- 配置 ---- */

  // サイズ変更を一時的に外して測る
  function measure(element) {
    element.classList.remove('is-sized');
    if (element.offsetWidth) {
      naturals[element.id] = { width: element.offsetWidth, height: element.offsetHeight };
    }
  }

  function savedScale(element) {
    var position = currentPositions()[element.id];
    return position ? { x: position.scaleX, y: position.scaleY } : { x: 1, y: 1 };
  }

  // 拡大していないものは縮めない
  function fitScale(scale, limit) {
    return Math.min(scale, Math.max(limit, Math.min(scale, 1)));
  }

  // 折りたたみ中は1行の高さを保ち、縦の倍率は文字の大きさを決めるためだけに使う
  function isCollapsed(element) {
    return element.classList.contains('is-collapsed');
  }

  // 保存した倍率は変えずに、画面に収まるサイズを求める
  function displaySize(element, scale) {
    var natural = naturals[element.id];
    var x = fitScale(scale.x, stage.clientWidth / natural.width);
    var y = fitScale(scale.y, stage.clientHeight / natural.height);
    if (isCollapsed(element)) y = Math.min(x, y);
    var scale = element.dataset.scaleBy === 'height' ? y : Math.min(x, y);
    return { width: natural.width * x, height: natural.height * y, scale: scale, isDefault: x === 1 && y === 1 };
  }

  function movableRange(size) {
    return {
      x: Math.max(0, stage.clientWidth - size.width),
      y: Math.max(0, stage.clientHeight - size.height)
    };
  }

  function applySize(element, size) {
    element.classList.toggle('is-sized', !size.isDefault);
    if (size.isDefault) return;
    var natural = naturals[element.id];
    var height = size.height / size.scale;
    element.style.setProperty('--sized-scale', size.scale);
    element.style.setProperty('--sized-width', size.width / size.scale + 'px');
    element.style.setProperty('--sized-height', height + 'px');
    // グリッド内で占める高さは初期サイズのままにし、他のウィジェットを動かさない
    element.style.setProperty('--sized-offset', natural.height - height + 'px');
    element.classList.toggle('is-tall-card', height / natural.height >= TALL_RATIO);
  }

  function apply(element) {
    if (!element.offsetWidth) return; // 非表示中。再表示時に ResizeObserver から呼ばれる
    var position = currentPositions()[element.id];
    if (!position) {
      element.classList.remove('is-sized');
      element.style.transform = '';
      return;
    }
    var size = displaySize(element, savedScale(element));
    applySize(element, size);
    var range = movableRange(size);
    // offsetLeft / offsetTop は transform の影響を受けない、グリッド上の位置
    var x = Math.round(position.x * range.x) - element.offsetLeft;
    var y = Math.round(position.y * range.y) - element.offsetTop;
    element.style.transform = 'translate(' + x + 'px, ' + y + 'px)' +
      (size.scale === 1 ? '' : ' scale(' + size.scale + ')');
  }

  function applyAll() {
    widgets.forEach(measure);
    widgets.forEach(apply);
  }

  function place(element, left, top, scale) {
    var range = movableRange(displaySize(element, scale));
    currentPositions()[element.id] = {
      x: range.x ? clamp(left, 0, range.x) / range.x : 0,
      y: range.y ? clamp(top, 0, range.y) / range.y : 0,
      scaleX: scale.x,
      scaleY: scale.y
    };
    apply(element);
  }

  /* ---- スナップ ---- */

  function snapThreshold(rem) {
    return rem * parseFloat(getComputedStyle(document.documentElement).fontSize);
  }

  function snapAxis(value, candidates, threshold) {
    var best = value;
    var distance = threshold;
    candidates.forEach(function (candidate) {
      if (Math.abs(candidate - value) < distance) {
        best = candidate;
        distance = Math.abs(candidate - value);
      }
    });
    return best;
  }

  // 画面の余白と中央、および他のウィジェットの端と隣に吸着させる
  function snap(element, left, top) {
    var style = getComputedStyle(stage);
    var margin = parseFloat(style.paddingLeft);
    var gap = parseFloat(style.columnGap);
    var threshold = snapThreshold(SNAP_REM);
    var size = displaySize(element, savedScale(element));
    var range = movableRange(size);
    var width = size.width;
    var height = size.height;
    var xs = [margin, range.x - margin, range.x / 2];
    var ys = [margin, range.y - margin, range.y / 2];

    widgets.forEach(function (other) {
      if (other === element || !other.offsetWidth) return;
      var rect = other.getBoundingClientRect();
      xs.push(rect.left, rect.right - width, rect.right + gap, rect.left - gap - width);
      ys.push(rect.top, rect.bottom - height, rect.bottom + gap, rect.top - gap - height);
    });
    return { left: snapAxis(left, xs, threshold), top: snapAxis(top, ys, threshold) };
  }

  /* ---- サイズ変更 ---- */

  function addHandles(element) {
    Object.keys(HANDLES).forEach(function (name) {
      var handle = document.createElement('div');
      handle.className = 'resize-handle resize-handle--' + (name.length > 1 ? 'corner' : 'edge') +
        ' resize-handle--' + name;
      handle.dataset.resize = name;
      element.append(handle);
    });
  }

  // 初期サイズと、表示中の他のウィジェットの幅（高さ）にそろえる
  function snapSize(element, dimension, value) {
    var candidates = [naturals[element.id][dimension]];
    widgets.forEach(function (other) {
      if (other !== element && other.offsetWidth) candidates.push(other.getBoundingClientRect()[dimension]);
    });
    return snapAxis(value, candidates, snapThreshold(SIZE_SNAP_REM));
  }

  // 1方向ぶんの、新しい倍率と左端（上端）を求める。つかんだ側の反対側を固定する
  function resizeAxis(dimension, direction, delta, start, end, stageSize, saved) {
    if (!direction) return { scale: saved, start: start };
    var natural = naturals[drag.element.id][dimension];
    var room = direction > 0 ? stageSize - start : end;
    var scale = snapSize(drag.element, dimension, end - start + direction * delta) / natural;
    scale = clamp(scale, MIN_SCALE, Math.min(MAX_SCALE, room / natural));
    return { scale: scale, start: direction > 0 ? start : end - natural * scale };
  }

  function resize(dx, dy) {
    var x = resizeAxis('width', drag.handle.x, dx, drag.left, drag.right, stage.clientWidth, drag.scale.x);
    var directionY = isCollapsed(drag.element) ? 0 : drag.handle.y;
    var y = resizeAxis('height', directionY, dy, drag.top, drag.bottom, stage.clientHeight, drag.scale.y);
    place(drag.element, x.start, y.start, { x: x.scale, y: y.scale });
  }

  /* ---- ドラッグ ---- */

  function onPointerDown(event) {
    // 離した通知を受け取れなかった前回の操作が残っていれば、ここで終える
    if (drag && event.pointerId === drag.pointerId) finishDrag();
    if (locked || drag || event.button !== 0 || event.target.closest(INTERACTIVE)) return;
    var element = event.currentTarget;
    var handle = event.target.closest('[data-resize]');
    var rect = element.getBoundingClientRect();
    drag = {
      element: element,
      handle: handle ? HANDLES[handle.dataset.resize] : null, // null は移動
      captured: handle || element, // ハンドルのカーソル形状を操作中も保つ
      scale: savedScale(element),
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      positions: currentPositions(),
      previous: currentPositions()[element.id],
      lastActiveAt: performance.now(),
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    drag.captured.setPointerCapture(event.pointerId);
  }

  // ボタンの状態が渡されない環境では、移動の通知が途切れた時間と、再開した位置で判断する。
  // 押したまま手を止めただけなら、止めた位置の近くから動き出す
  function isReleased(event) {
    var now = performance.now();
    var idle = now - drag.lastActiveAt;
    var jump = Math.hypot(event.clientX - drag.lastX, event.clientY - drag.lastY);
    drag.lastActiveAt = now;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (event.buttons & 1) reportsButtons = true;
    if (reportsButtons) return !(event.buttons & 1);
    return idle > DRAG_IDLE_MAX_MS || (idle > DRAG_IDLE_MS && jump > DRAG_IDLE_JUMP_PX);
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    // pointerup が届かないまま離されていたら、最後に動かした時点の配置で終える
    if (isReleased(event)) {
      finishDrag();
      return;
    }
    // ドラッグ中に画面の向きが変わったら、元の向きの位置を守るため中止する
    if (drag.positions !== currentPositions()) {
      cancelDrag();
      return;
    }
    var dx = event.clientX - drag.startX;
    var dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_START_PX) return;
      drag.moved = true;
      drag.element.classList.add('is-dragging');
      drag.element.style.zIndex = ++topLayer;
    }
    if (drag.handle) {
      resize(dx, dy);
      return;
    }
    var target = snap(drag.element, drag.left + dx, drag.top + dy);
    place(drag.element, target.left, target.top, savedScale(drag.element));
  }

  function endDrag() {
    var ended = drag;
    drag = null;
    ended.element.classList.remove('is-dragging');
    if (ended.captured.hasPointerCapture(ended.pointerId)) {
      ended.captured.releasePointerCapture(ended.pointerId);
    }
    return ended;
  }

  function finishDrag() {
    if (endDrag().moved) save();
  }

  function onPointerUp(event) {
    if (drag && event.pointerId === drag.pointerId) finishDrag();
  }

  // pointerup が届かなくても、mouseup だけは届く場合に備える
  function onMouseUp(event) {
    if (drag && event.button === 0) finishDrag();
  }

  function cancelDrag() {
    if (!drag) return;
    var ended = endDrag();
    if (ended.previous) ended.positions[ended.element.id] = ended.previous;
    else delete ended.positions[ended.element.id];
    apply(ended.element);
  }

  function onPointerCancel(event) {
    if (drag && event.pointerId === drag.pointerId) cancelDrag();
  }

  /* ---- 公開 ---- */

  function init(stageElement, elements) {
    stage = stageElement;
    widgets = elements;
    positions = load();

    // 画面サイズ、向き、表示内容、表示・非表示の変化をまとめて検知する
    var observer = new ResizeObserver(applyAll);
    observer.observe(stage);
    widgets.forEach(function (element) {
      addHandles(element);
      observer.observe(element, { box: 'border-box' });
      element.addEventListener('pointerdown', onPointerDown);
      element.addEventListener('pointermove', onPointerMove);
      element.addEventListener('pointerup', onPointerUp);
      element.addEventListener('pointercancel', onPointerCancel);
      element.addEventListener('lostpointercapture', onPointerCancel);
    });
    window.addEventListener('mouseup', onMouseUp, true);
    applyAll();
  }

  function getFlag(name) {
    return flags[name] === true;
  }

  function setFlag(name, value) {
    flags[name] = value;
    save();
    applyAll(); // 折りたたみなどで初期サイズが変わる
  }

  function getValue(name) {
    return values[name] || '';
  }

  function setValue(name, value) {
    values[name] = value;
    save();
  }

  function setLocked(value) {
    locked = value;
    if (locked) cancelDrag();
    stage.classList.toggle('is-layout-locked', locked);
  }

  // 横・縦の両方を初期の位置とサイズに戻す
  function reset() {
    cancelDrag();
    positions = createEmpty();
    save();
    applyAll();
    widgets.forEach(function (element) {
      element.style.zIndex = '';
      element.classList.remove('is-reset');
      void element.offsetWidth; // 連続操作でもアニメーションを再生し直す
      element.classList.add('is-reset');
    });
    topLayer = 0;
  }

  App.layoutManager = {
    init: init, reset: reset, setLocked: setLocked,
    getFlag: getFlag, setFlag: setFlag, getValue: getValue, setValue: setValue
  };
})(window.WallpaperApp = window.WallpaperApp || {});
