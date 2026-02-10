// LX-Source Poplrc Binding (test) (r260208)
var bind = (function () {
  // @ts-ignore .classList.add('ie')
  if (document.documentMode) document.documentElement.className = 'ie';
  var div = /**@type {HTMLDivElement} */ (document.getElementById('lrc')),
    bg = /**@type {HTMLDivElement} */ (document.getElementById('bg')),
    l = /**@type {HTMLParagraphElement} */ (div.children[0]),
    t = /**@type {HTMLParagraphElement} */ (div.children[1]),
    r = /**@type {HTMLParagraphElement} */ (div.children[2]),
    eBeforeunload = 'beforeunload',
    ePlay = 'play',
    ePause = 'pause',
    eSeeked = 'seeked',
    eCanplay = 'canplay',
    _close,
    _toggle;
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
  // 右键切换暗色模式
  document.body.oncontextmenu = function (e) {
    e.preventDefault();
    document.documentElement.classList.toggle('ie');
  };
  /**
   * 绑定
   * @param {HTMLAudioElement} au
   * @param {lxs.ILyricInfo} ly
   * @param {string} [img]
   */
  return function bind(au, ly, img) {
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

    // var parsed = [];
    // @ts-ignore
    // var lrc = new Lyric({
    //   onPlay: function (line, text) {
    //     // console.log(parsed[line].text + '\n' + parsed[line].extendedLyrics.join('\n'));
    //     // console.log(lrc.lines[lrc.curLineNum].time - lrc.offset - au.currentTime * 1000)
    //     // div.innerHTML = text + '<br>' + parsed[line].extendedLyrics.join('<br>');

    //     var d = parsed[line].extendedLyrics;
    //     console.log(parsed[line]);

    //     l.innerText = text;
    //     t.innerText = d[0] || '';
    //     r.innerText = d[1] || '';
    //   },
    //   onSetLyric: function (lines) {
    //     parsed = lines;
    //     console.log(lines);
    //   },
    //   lyric: ly.lyric,
    //   extendedLyrics: [ly.tlyric, ly.rlyric],
    //   offset: 0,
    //   playbackRate: au.playbackRate || 1,
    // });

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

    au.addEventListener(ePlay, _play);
    au.addEventListener(ePause, _pause);
    au.addEventListener(eSeeked, _seeked);
    au.addEventListener(eCanplay, _seeked);

    _close = function () {
      au.removeEventListener(ePlay, _play);
      au.removeEventListener(ePause, _pause);
      au.removeEventListener(eSeeked, _seeked);
      au.removeEventListener(eCanplay, _seeked);
    };
    addEventListener(eBeforeunload, _close);

    // 正在播放，同步进度
    // if (isPlay()) _play();
    _seeked();

    // if (opener) {
    //   if (opener.closed) close();

    //   // dom.oncontextmenu = function (e) {
    //   //   e.preventDefault();
    //   //   if (opener) opener.focus();
    //   // };

    //   opener.onclose = function () {
    //     close();
    //   };
    // }

    _toggle = function () {
      if (isPause()) {
        au.play();
      } else {
        au.pause();
      }
    };
  };
})();
