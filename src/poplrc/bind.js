// LX-Source Poplrc Binding (test) (r260208)
var bind = (function () {
  // @ts-ignore .classList.add('ie')
  if (document.documentMode) document.body.className = 'ie';
  var div = /**@type {HTMLDivElement} */ (document.getElementById('lrc')),
    bg = /**@type {HTMLDivElement} */ (document.getElementById('bg')),
    l = /**@type {HTMLParagraphElement} */ (div.children[0]),
    t = /**@type {HTMLParagraphElement} */ (div.children[1]),
    r = /**@type {HTMLParagraphElement} */ (div.children[2]),
    eBeforeunload = 'beforeunload',
    eUpdate = 'timeupdate',
    eListen = ['playing', 'pause', 'seeked'],
    /**@type {(()=>void)?} */ _close,
    /**@type {(()=>void)?} */ _toggle;
  // @ts-ignore
  var lrc = new Lyric({
    onPlay: function (line, text) {
      var d = lrc.lines[line].extendedLyrics;
      // console.log(lrc.lines[line]);

      l.innerText = text;
      t.innerText = d[0] || '';
      r.innerText = d[1] || '';
    },
    onSetLyric: function (lines) {
      console.log(lines);
    },
    offset: 0,
  });
  // 空格播放/暂停 (兼容版)
  var pressed = false;
  addEventListener('keydown', function (e) {
    if (e.keyCode === 32 && !pressed && _toggle) {
      e.preventDefault();
      pressed = true;
      _toggle();
    }
  });
  addEventListener('keyup', function (e) {
    if (e.keyCode === 32) {
      pressed = false;
    }
  });
  document.body.onclick = function () {
    if (_toggle) _toggle();
  };
  document.body.ondblclick = function () {
    // 双击全屏
    if (
      !(
        document.fullscreenElement ||
        // @ts-ignore
        document.webkitFullscreenElement ||
        // @ts-ignore
        document.msFullscreenElement
      )
    ) {
      var el = document.documentElement;
      if (el.requestFullscreen)
        el.requestFullscreen().then(function () {
          // @ts-ignore
          screen.orientation.lock('landscape');
        });
      // @ts-ignore
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      // @ts-ignore
      // else if (el.msRequestFullscreen) el.msRequestFullscreen();
      else if (el.msRequestFullscreen) alert('兼容性问题，请按 F11 手动全屏');
      // 注：IE 全屏接口有 BUG，会导致元素不居中。
    } else {
      if (document.exitFullscreen) document.exitFullscreen();
      // @ts-ignore
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      // @ts-ignore
      // else if (document.msExitFullscreen) document.msExitFullscreen();
    }
  };
  // 右键切换暗色模式
  document.body.oncontextmenu = function (e) {
    e.preventDefault();
    document.body.classList.toggle('ie');
  };
  // 无活动自动隐藏鼠标
  var timer = null;
  var lastMoveTime = 0;
  function resetTimer() {
    document.body.style.cursor = 'auto';
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      document.body.style.cursor = 'none';
    }, 3000);
  }
  addEventListener('mousemove', function () {
    var now = Date.now();
    if (now - lastMoveTime > 200) {
      lastMoveTime = now;
      resetTimer();
    }
  });
  resetTimer();
  /**
   * 绑定
   * @param {HTMLAudioElement} au
   * @param {lxs.ILyricInfo} ly
   * @param {string} [img]
   */
  return function (au, ly, img) {
    // 初始化
    l.innerText = document.title;
    t.innerText = r.innerText = '';
    bg.style.backgroundImage = 'none';

    // 取消绑定上个页面
    if (_close) {
      _close();
      removeEventListener(eBeforeunload, _close);
      _close = _toggle = null;
    }
    lrc.pause();
    console.log(arguments);
    if (!arguments.length) return;
    if (img) bg.style.backgroundImage = "url('" + img + "')";

    lrc.setLyric(ly.lyric, [ly.tlyric, ly.rlyric]);
    // lrc.setPlaybackRate(au.playbackRate);

    // function isPlay() {
    //   return !au.paused && !au.ended && au.currentTime > 0;
    // }
    function isPause() {
      return au.paused || au.ended; //|| au.currentTime === 0;
    }

    function _play() {
      lrc.play(au.currentTime * 1000);
    }
    function _pause() {
      lrc.pause();
    }
    function _seeked() {
      _play();
      // if (!isPlay()) _pause();
      if (isPause()) _pause();
    }
    var n = 0;
    function _update() {
      if (n++ > 0) au.removeEventListener(eUpdate, _update);
      _seeked();
    }

    var listens = [
      // playing
      function () {
        _play();
        n = 0;
        au.addEventListener(eUpdate, _update);
      },
      // pause
      _pause,
      // seeked
      _seeked,
    ];
    for (var i = 0; i < listens.length; i++) au.addEventListener(eListen[i], listens[i]);

    _close = function () {
      au.removeEventListener(eUpdate, _update);

      for (var i = 0; i < listens.length; i++) au.removeEventListener(eListen[i], listens[i]);
    };
    addEventListener(eBeforeunload, _close);

    _seeked(); // 同步进度

    _toggle = function () {
      if (isPause()) {
        au.play();
      } else {
        au.pause();
      }
    };
  };
})();
