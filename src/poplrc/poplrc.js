/**LX-Source Popup Lyric */
var poplrc = (function () {
  var /**@type {Window} */ pl,
    head = 'poplrc',
    path = '../' + head + '/',
    name = 'bind';
  var id = Math.random().toString(36).slice(2);

  log('[' + head + ']', 'LX-Source Popup Lyric (test) (r260209)');

  /**窗口是否可用 */
  function ok() {
    return pl && !pl.closed;
  }
  /**是否未被其它窗口使用 */
  function own() {
    return ok() && (!pl[head] || pl[head] === id);
  }
  /**
   * 回调函数
   * @param {HTMLAudioElement} au
   * @param {lxs.ILyricInfo} lrc
   * @param {string} [img]
   */
  function then(au, lrc, img) {
    if (pl && pl[name]) {
      pl[head] = id; // 标记 owner
      pl[name](au, lrc, img);
      pl.focus();
    }
  }
  /**
   * 绑定播放组件
   * @param {HTMLAudioElement} au
   * @param {lxs.ILyricInfo} lrc
   * @param {string} [img]
   */
  function bind(au, lrc, img) {
    function cb() {
      then(au, lrc, img);
    }
    if (ok()) cb();
    else {
      // TODO: 动态相对目录，目前仅支持在二级目录打开
      // TS 不支持封装判空 alive()，只能标为非空
      pl = /**@type {Window} */ (open(path, head, 'popup'));
      if (pl) {
        if (pl[name]) {
          var i = setInterval(function () {
            log(ok(), Boolean(pl[name]))
            if (ok()) {
              if (pl[name]) cb();
              else return;
            }
            clearInterval(i);
          }, 300);
          // setTimeout(cb, 1000);
        } else pl.onload = cb;
      }
    }
  }
  /**
   * 尝试加载歌词
   * @param {HTMLAudioElement} au
   * @param {lxs.ILyricInfo} lrc
   * @param {string} [img]
   */
  function load(au, lrc, img) {
    if (ok()) then(au, lrc, img);
  }
  /**
   * 关闭歌词窗口
   */
  function exit() {
    if (own()) pl.close();
  }
  /**
   * 重置状态
   */
  function init() {
    if (own() && pl[name]) pl[name]();
  }

  // 关闭回调
  // addEventListener('unload', exit);
  addEventListener('beforeunload', exit);

  return {
    ok,
    own,
    then,
    bind,
    load,
    exit,
    init,
  };
})();
