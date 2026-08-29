var setheme = (function () {
  var key = 'lay_theme';
  var auto = 'auto';
  var dark = 'dark';
  var msg = 'setheme:';
  var prefer = localStorage.getItem(key) || auto;
  var match = matchMedia('(prefers-color-scheme:dark)');
  function toggle(/**@type {boolean} */ isdark) {
    document.documentElement.classList[isdark ? 'add' : 'remove'](dark);
  }
  match.onchange = function (e) {
    if (prefer === auto) toggle(e.matches);
  };
  function apply(/**@type {string} */ theme) {
    toggle(theme === auto ? match.matches : theme === dark);
  }
  apply(prefer);
  addEventListener('message', function (e) {
    // 注：IE 不支持 startsWith
    if (typeof e.data === 'string' && e.data.indexOf(msg) === 0) apply(e.data.slice(8));
  });
  /**设置主题 (auto | light | dark) */
  return function (/** @type {string} */ theme, /**@type {Window[]} */ wds) {
    localStorage.setItem(key, theme);
    apply(theme);
    if (wds)
      wds.forEach(function (wd) {
        wd.postMessage(msg + theme, '*');
      });
  };
})();
