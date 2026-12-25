/* メディアカードの表示と折りたたみ。 */
(function (App) {
  'use strict';

  var t = App.i18n.t;

  var parts = {};
  var timelineTimer = 0;
  var currentPosition = null; // 現在の再生位置（秒）を求める関数
  var collapsed = false;
  var latest = null; // 最後に受け取った内容

  function formatTime(total) {
    var hours = Math.floor(total / 3600);
    var minutes = Math.floor(total % 3600 / 60);
    var seconds = String(Math.floor(total % 60)).padStart(2, '0');
    return hours
      ? hours + ':' + String(minutes).padStart(2, '0') + ':' + seconds
      : minutes + ':' + seconds;
  }

  function showItem(item, playback) {
    parts.root.dataset.playback = playback;
    parts.state.textContent = t(playback);
    parts.title.textContent = item.title;
    parts.artist.textContent = [item.artist, item.album].filter(Boolean).join(' / ');
    parts.art.style.backgroundImage = item.thumbnail ? 'url("' + item.thumbnail + '")' : '';
  }

  function showTimeline(item) {
    clearTimeout(timelineTimer);
    var visible = Boolean(item) && item.duration !== null;
    parts.timeline.hidden = !visible;
    if (!visible) return;
    var position = currentPosition(item);
    parts.bar.style.transform = 'scaleX(' + position / item.duration + ')';
    parts.position.textContent = formatTime(position);
    parts.duration.textContent = formatTime(item.duration);
    // 再生中は、次に秒の表示が変わる時点で描き直す
    if (item.playback === 'playing' && position < item.duration) {
      timelineTimer = setTimeout(function () { showTimeline(item); }, (1 - position % 1) * 1000);
    }
  }

  function update(item) {
    latest = item;
    if (!item.enabled) {
      showItem({ title: t('mediaDisabled'), artist: t('mediaDisabledHint') }, 'stopped');
      showTimeline(null);
    } else {
      showItem(item.title ? item : { title: t('mediaEmpty') }, item.playback);
      showTimeline(item.title ? item : null);
    }
  }

  function setCollapsed(value) {
    collapsed = value;
    parts.root.classList.toggle('is-collapsed', collapsed);
    parts.toggle.setAttribute('aria-expanded', String(!collapsed));
    parts.toggle.setAttribute('aria-label', t(collapsed ? 'mediaExpand' : 'mediaCollapse'));
  }

  // options: { collapsed, onCollapsedChange, currentPosition }
  function init(root, options) {
    currentPosition = options.currentPosition;
    ['state', 'art', 'title', 'artist', 'timeline', 'bar', 'position', 'duration', 'toggle'].forEach(function (name) {
      parts[name] = root.querySelector('[data-media-' + name + ']');
    });
    parts.root = root;
    parts.toggle.addEventListener('click', function () {
      setCollapsed(!collapsed);
      options.onCollapsedChange(collapsed);
    });
    setCollapsed(options.collapsed);
  }

  // 言語が変わったとき
  function refresh() {
    if (latest) update(latest);
    setCollapsed(collapsed);
  }

  App.media = { init: init, update: update, refresh: refresh };
})(window.WallpaperApp = window.WallpaperApp || {});
