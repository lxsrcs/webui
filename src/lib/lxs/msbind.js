var msbind = (function () {
  log('[msbind] LX-Source MediaSession Binding v260516 (r260523)');

  var // 常量
    e_playing = 'playing',
    e_pause = 'pause',
    e_update = 'timeupdate',
    e_listen = [e_playing, e_pause, 'seeked'],
    e_action = /**@type {MediaSessionAction[]} */ ([
      'play',
      e_pause,
      'seekbackward',
      'seekforward',
      'seekto',
    ]),
    m_el = 'EventListener',
    m_ael = 'add' + m_el,
    m_rel = 'remove' + m_el;

  /**
   * wrapper
   * @param {string} action
   * @param {MediaSessionActionHandler|null} handler
   */
  function mshandle(action, handler) {
    navigator.mediaSession.setActionHandler(/**@type {MediaSessionAction} */ (action), handler);
  }

  /**
   * 绑定元素
   * @param {MediaMetadataInit?} meta
   * @param {HTMLMediaElement} media
   * @param {Partial<Record<MediaSessionAction,MediaSessionActionHandler>>} [extra]
   * @returns cleanUp
   */
  return function (meta, media, extra) {
    if (!navigator.mediaSession) return;

    if (meta) navigator.mediaSession.metadata = new MediaMetadata(meta);

    function sync() {
      // log('同步时间戳:', media.currentTime);
      if (!media.duration || !isFinite(media.duration)) return;

      navigator.mediaSession.setPositionState({
        duration: media.duration,
        playbackRate: media.playbackRate,
        position: media.currentTime,
      });
    }
    var n = 0;
    function update() {
      if (n++ > 0) media[m_rel](e_update, update);
      sync();
    }

    var listens = [
      // playing
      function () {
        navigator.mediaSession.playbackState = /**@type {MediaSessionPlaybackState} */ (e_playing);
        sync();
        n = 0;
        media[m_ael](e_update, update);
      },
      // pause
      function () {
        navigator.mediaSession.playbackState = 'paused';
        sync();
      },
      // seeked
      sync,
    ];
    for (var i = 0; i < listens.length; i++) media[m_ael](e_listen[i], listens[i]);

    var handles = [
      // play
      function () {
        media.play();
      },
      // pause
      function () {
        media.pause();
      },
      // seekbackward
      function () {
        media.currentTime -= 10;
      },
      // seekforward
      function () {
        media.currentTime += 10;
      },
      // seekto
      function (/**@type {MediaSessionActionDetails} */ d) {
        if (d.seekTime) {
          if (d.fastSeek && media.fastSeek) {
            media.fastSeek(d.seekTime);
          } else {
            media.currentTime = d.seekTime;
          }
        }
      },
    ];
    for (var i = 0; i < handles.length; i++) mshandle(e_action[i], handles[i]);

    if (extra) for (var e in extra) mshandle(e, extra[e]);

    return function () {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = 'none';

      media[m_rel](e_update, update);

      for (var i = 0; i < listens.length; i++) media[m_rel](e_listen[i], listens[i]);

      for (var i = 0; i < e_action.length; i++) mshandle(e_action[i], null);

      if (extra) for (var e in extra) mshandle(e, null);
    };
  };
})();
