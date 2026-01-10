// Copyright © 2023-2025 LX-Source Project.
log('# LX-Source Outer Player v250828 (r251122)');

// 接口配置
var base = ((typeof api === 'string' && api) || '../') + 'api/v0/'; // 新版接口尚未固定，目前使用兼容接口
// var icon = "../LXS_1.0_1024.ico"; // 播放器背景图与默认LOGO
var title = 'LX-Source Outer Player'; // 标题备份，用于动态更改标题

/**解析歌词时间戳和文本 */
function lrctrim(lyrics) {
  var lines = lyrics.split('\n');
  var data = [];
  lines.forEach(function (line, index) {
    var matches = line.match(/\[(\d{2}):(\d{2}[\.:]?\d*)\]/);
    if (matches) {
      var minutes = parseInt(matches[1], 10);
      var seconds = parseFloat(matches[2].replace('.', ':')) || 0;
      var timestamp = minutes * 60000 + seconds * 1000;
      var text = line.replace(/\[\d{2}:\d{2}[\.:]?\d*\]/g, '').trim();
      text = text.replace(/\s\s+/g, ' '); // Replace multiple spaces with a single space
      data.push([timestamp, index, text]);
    }
  });
  data.sort(function (a, b) {
    return a[0] - b[0];
  });
  return data;
}
/**合并原文歌词和翻译歌词 */
function lrctran(lyric, tlyric) {
  lyric = lrctrim(lyric);
  tlyric = lrctrim(tlyric);
  var len1 = lyric.length;
  var len2 = tlyric.length;
  var result = '';
  for (var i = 0, j = 0; i < len1 && j < len2; i++) {
    while (lyric[i][0] > tlyric[j][0] && j + 1 < len2) {
      j++;
    }
    if (lyric[i][0] === tlyric[j][0]) {
      tlyric[j][2] = tlyric[j][2].replace('/', '');
      if (tlyric[j][2]) {
        lyric[i][2] += ' (\u7FFB\u8BD1\uFF1A'.concat(tlyric[j][2], ')');
        // lyric[i][2] += " (" + tlyric[j][2] + ")";
      }
      j++;
    }
  }
  for (var k = 0; k < len1; k++) {
    var t = lyric[k][0];
    result += '['.concat(
      String(Math.floor(t / 60000)).padStart(2, '0'),
      ':',
      String(Math.floor((t % 60000) / 1000)).padStart(2, '0'),
      '.',
      String(t % 1000).padStart(3, '0'),
      ']',
      lyric[k][2],
      '\n',
    );
  }
  return result;
}

/**日期填充 */
function pad(d) {
  return String(d).padStart(2, '0');
}
/**
 * 格式化日期
 * @param {Date} d
 */
function formatDate(d) {
  return String(d.getFullYear()).concat(
    '-',
    pad(d.getMonth() + 1),
    '-',
    pad(d.getDate()),
    ' ',
    pad(d.getHours()),
    ':',
    pad(d.getMinutes()),
    ':',
    pad(d.getSeconds()),
  );
}

/**
 * @typedef {Object} Form 表单数据
 * @property {string} m method 方法
 * @property {lxs.Plat} s source 来源
 * @property {string} i 音乐 ID
 * @property {string} uq url 音质
 * @property {string} vq mov 画质
 */

/**
 * 接口请求
 * @param {string[]} path 请求路径
 * @param {(resp)=>void} [callback] 成功回调
 */
function request(path, callback) {
  if (callback) var index = layer.load(0);
  var req = {
    method: 'GET',
    url: base + path.join('/'),
    success: function (resp) {
      log('Response:', resp);
      if (callback) callback(resp);
    },
    error: function (xhr, status, error) {
      log('Request error:', xhr, status, error);
      // if (path[0] === 'lrc') return layui.$.Deferred().resolve(null).promise();
      var msg;
      if (xhr.responseJSON) {
        msg =
          xhr.responseJSON.code +
          ': ' +
          xhr.responseJSON.msg +
          '<br>' +
          '<pre>' +
          JSON.stringify(xhr.responseJSON, null, '  ') +
          '</pre>';
      } else {
        msg = status + ': ' + error;
      }
      layer.alert(msg, {
        title: '错误',
        icon: 2,
      });
    },
    complete: function () {
      if (callback) layer.close(index);
    },
  };
  var key = localStorage.getItem(skey);
  if (key) req.headers = { 'X-Request-Key': key };
  return layui.$.ajax(req);
}

// 播放控制
var ap, dp; // notnull
var info = /**@type {HTMLElement}*/ (document.getElementById('info')),
  player = /**@type {HTMLElement}*/ (document.getElementById('player'));

/**
 * 写入详情
 * @param {(HTMLElement|string)[][]} d
 */
function writeInfo(d) {
  for (var i = 0; i < d.length; i++) {
    var p = h('p');
    var b = h('b');
    b.innerText = d[i][0] + '：';
    p.appendChild(b);
    for (var j = 1; j < d[i].length; j++) {
      var n = d[i][j];
      if (typeof n === 'string') {
        p.appendChild(document.createTextNode(n));
      } else {
        p.appendChild(n);
      }
    }
    info.appendChild(p);
  }
  info.appendChild(h('br'));
}
/**
 * @param {'red'|'orange'|'green'|'cyan'|'blue'|'purple'|'black'|'gray'} fg 文字颜色
 * @param {string} s innerText
 * @see https://layui.dev/docs/2/class/#font-color
 */
function font(fg, s) {
  var span = h('span');
  span.className = 'layui-font-' + fg;
  span.innerText = s;
  return span;
}
/**
 * 别名括号
 * @param {string[]} s
 */
function quote(s) {
  return font('gray', '(' + s.join('、') + ')');
}
/**
 * 链接锚点
 * @param {*} name innerHTML
 * @param {*} link href
 */
function ha(name, link) {
  var a = h('a');
  a.innerHTML = name;
  a.target = '_blank';
  a.href = link;
  a.rel = 'noopener noreferrer';
  return a;
}

/**清理播放器 */
function handleCls() {
  if (ap) {
    ap.destroy();
    ap = null;
  }
  if (dp) {
    dp.destroy();
    dp = null;
  }
  info.innerHTML = '';
  // 重置页面参数
  if (navigator.mediaSession) navigator.mediaSession.metadata = null;
  document.title = title;
}

/**
 * 合并歌词
 * @param {lxs.Resp<lxs.ILyricInfo>} res
 */
function parseLrc(res) {
  if (res && res.data && res.data.lyric) {
    if (res.data.tlyric) {
      return lrctran(res.data.lyric, res.data.tlyric);
    } else {
      return res.data.lyric;
    }
  } else {
    return '[00:00.000]暂无歌词';
  }
}
/**
 * 获取歌词
 * @param {lxs.ILyricInfo} lrc
 */
function handleLrc(lrc) {
  handleCls();
  // lrc = lrc.data;
  var sp = h('span');
  sp.innerHTML = hbadge('gray layui-badge-rim', '原始');
  sp.onclick = function () {
    handleMsg(lrc);
  };
  info.appendChild(sp);
  info.appendChild(document.createTextNode('提示：双击歌词内容完整复制'));
  // https://layui.dev/docs/2/tab/#default
  var tab = h('div');
  tab.className = 'layui-tab';
  var title = h('ul');
  title.className = 'layui-tab-title';
  var content = h('div');
  content.className = 'layui-tab-content';
  if (lrc.lyric) {
    var label = h('li');
    label.className = 'layui-this';
    label.innerText = '普通歌词';
    title.appendChild(label);
    var item = h('div');
    item.className = 'layui-tab-item layui-show';
    item.innerText = lrc.lyric;
    item.ondblclick = setCopy(item);
    content.appendChild(item);
    if (lrc.tlyric) {
      label = h('li');
      label.innerText = '翻译歌词';
      title.appendChild(label);
      item = h('div');
      item.className = 'layui-tab-item';
      item.innerText = lrc.tlyric;
      item.ondblclick = setCopy(item);
      content.appendChild(item);

      label = h('li');
      label.innerText = '合并歌词';
      title.appendChild(label);
      item = h('div');
      item.className = 'layui-tab-item';
      item.innerText = lrctran(lrc.lyric, lrc.tlyric);
      item.ondblclick = setCopy(item);
      content.appendChild(item);
    }
    if (lrc.rlyric) {
      label = h('li');
      label.innerText = '罗马歌词';
      title.appendChild(label);
      item = h('div');
      item.className = 'layui-tab-item';
      item.innerText = lrc.rlyric;
      item.ondblclick = setCopy(item);
      content.appendChild(item);
    }
    if (lrc.lxlyric) {
      label = h('li');
      label.innerText = '逐字歌词';
      title.appendChild(label);
      item = h('div');
      item.className = 'layui-tab-item';
      item.innerText = lrc.lxlyric;
      item.ondblclick = setCopy(item);
      content.appendChild(item);
    }
  }
  tab.appendChild(title);
  tab.appendChild(content);
  info.appendChild(tab);
  layui.element.render('tab', layui.$(tab));
}
/**
 * 显示歌曲详情
 * @param {Form} req
 * @param {lxs.IMusicInfo} mid
 * @since 251115
 */
function showInfo(req, mid) {
  var /**@type {(string | HTMLElement)[]} */ id = ['ID', mid.id];
  if (mid.id !== req.i) id.push(' ', quote([req.i]));

  var /**@type {(string | HTMLElement)[]} */ nm = ['歌名', mid.name];
  if (mid.alia && mid.alia.length !== 0) nm.push(' ', quote(mid.alia));

  var /**@type {(string | HTMLElement)[]} */ ar = ['歌手'];
  for (var i = 0; i < mid.ar.length; i++) {
    var v = mid.ar[i];
    if (i !== 0) ar.push('、');
    ar.push(v.name);
    if (v.alia && v.alia.length !== 0) ar.push(' ', quote(v.alia));
  }

  var /**@type {(string | HTMLElement)[]} */ al = ['专辑', mid.al.name];
  if (mid.al.alia && mid.al.alia.length !== 0) al.push(' ', quote(mid.al.alia));

  var sp = h('span');
  sp.innerHTML = parseFee(mid.fee);
  var tg = ['标签', sp];
  if (mid.mv) {
    sp = h('span');
    sp.innerHTML = hbadge('', '视频');
    sp.onclick = function () {
      open(['#/mov', req.s, mid.mv].join('/'));
    };
    tg.push(' ', sp);
  }
  sp = h('span');
  sp.innerHTML = hbadge('gray layui-badge-rim', '原始');
  sp.onclick = function () {
    showScheme(req, mid);
  };
  tg.push(' ', sp);
  sp = h('span');
  sp.innerHTML = hbadge('gray layui-badge-rim', '收藏');
  sp.onclick = function () {
    lxspls.show(lxspls.mid2data(req, mid));
  };
  tg.push(' ', sp);

  var /**@type {(string | HTMLElement)[]} */ fl = ['质量'];
  for (var i = 0; i < mid.file.length; i++) {
    var sp = h('span');
    var f = mid.file[i];
    var sz = f.sizs;
    if (!sz) sz = formatFileSize(f.size);
    sp.innerHTML = badge('black', f.qual + '@' + sz);
    // 解决 q 值作用域问题
    (function (q) {
      sp.onclick = function () {
        location.hash = ['/url', req.s, req.i, q].join('/');
      };
    })(f.qual);
    if (i !== 0) fl.push(' ');
    fl.push(sp);
  }

  writeInfo([
    ['歌曲详情'],
    id,
    nm,
    ar,
    al,
    ['时长', formatTime(mid.dt)],
    tg,
    fl,
  ]);
}
/**
 * 音乐详情
 * @param {Form} req 表单
 * @param {lxs.IMusicInfo} mid
 */
function handleMid(req, mid) {
  handleCls();
  showInfo(req, mid);
}
/**
 * 选中元素
 * @param {HTMLElement} el
 */
function selectElement(el) {
  layer.msg('当前环境不支持，请手动复制');

  var selection = window.getSelection();
  if (selection) {
    selection.removeAllRanges(); // 清空已有选择

    var range = document.createRange();
    range.selectNodeContents(el); // 只选中该元素内容
    selection.addRange(range);
  }
}
/**
 * 复制回调
 * @param {HTMLElement} el
 * @param {string} [data]
 */
function setCopy(el, data) {
  return function () {
    // 剪贴板仅 HTTPS 环境可用
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(data || el.innerText)
        .then(function () {
          layer.msg('内容已复制到剪贴板');
        })
        .catch(function () {
          selectElement(el);
        });
    } else {
      // 降级方案：全选内容手动复制
      selectElement(el);
    }
  };
}
/**
 * 播放音乐
 * @param {Form} req 表单
 * @param {lxs.IMusicInfo} mid 详情
 */
function handleUrl(req, mid) {
  handleCls();
  showInfo(req, mid);
  // [251122] 合并异步请求，防止移动端卡顿
  // 先获取歌曲详情，确保歌曲存在，之后异步获取链接与歌词
  if (mid.fee === 4 || mid.fee === 16) {
    layer.msg('当前歌曲不支持获取');
    return;
  }
  var index = layer.load(0);
  layui.$.when(
    request(['url', req.s, req.i, req.uq]),
    request(['lrc', req.s, req.i, '']),
  ).always(function (url, lrc) {
    layer.close(index);
    url = url[0]; // [ data, statusText, jqXHR ]
    lrc = parseLrc(lrc[0]);
    var ar = mid.ar
      .map(function (v) {
        return v.name;
      })
      .join('、');
    // 文件名称：截取前 45 字符（待优化：避免截断歌手名称）
    var name = (mid.name + ' - ' + ar).substring(0, 45);
    document.title = name + ' - ' + title; // 同步标题
    var nm = h('span');
    nm.innerText = name;
    nm.onclick = setCopy(nm, name);

    var lr = h('span');
    lr.innerText = '合并歌词';
    lr.onclick = function () {
      var a = h('a');
      a.download = name + '.lrc';
      var blob = new Blob([lrc], { type: 'text/plain;charset=utf-8' });
      a.href = URL.createObjectURL(blob);
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    };

    // [260101] 跳转附加密钥
    var key = localStorage.getItem(skey);
    function withKey(/**@type {string[]} */ p) {
      p[p.length - 1] += key ? '?jmp&key=' + encodeURIComponent(key) : '?jmp';
      return base + p.join('/'); //= base + withKey(['pic', req.s, req.i, '']).join('/')
    }

    writeInfo([
      ['文件详情'],
      ['名称', nm],
      ['音质', url.ext.qual],
      ['过期', formatDate(new Date(url.ext.expi * 1e3))],
      [
        '链接',
        ha('点击跳转', url.data),
        ' ',
        ha('封面', withKey(['pic', req.s, req.i, ''])),
        ' ',
        ha('歌词', withKey(['lrc', req.s, req.i, 's'])),
        ' ',
        lr,
      ],
    ]);
    // @ts-ignore
    ap = new APlayer({
      container: player,
      lrcType: 1,
      audio: [
        {
          name: mid.name,
          artist: ar,
          url: url.data,
          cover: withKey(['pic', req.s, req.i, 's']),
          lrc: lrc,
        },
      ],
    });
    // var lec = document.getElementsByClassName("aplayer-lrc-contents")[0];
    // lec.innerHTML = lec.innerHTML.replace(/ \(\u7FFB\u8BD1\uFF1A/g, "<br>(");
    ap.play();

    // 状态显示
    if (navigator.mediaSession) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: mid.name,
        artist: ar,
        album: mid.al.name,
        artwork: [
          {
            src: withKey(['pic', req.s, req.i, 's']),
            sizes: '256x256',
            type: 'image/jpg',
          },
          {
            src: withKey(['pic', req.s, req.i, 'm']),
            sizes: '512x512',
            type: 'image/jpg',
          },
          {
            src: withKey(['pic', req.s, req.i, 'l']),
            sizes: '1024x1024',
            type: 'image/jpg',
          },
        ],
      });
      // var au = /**@type {HTMLAudioElement} */ (ap.audio);
      // au.ontimeupdate = function () {
      //   navigator.mediaSession.setPositionState({
      //     duration: isFinite(au.duration) ? au.duration : void 0,
      //     position: au.currentTime || 0,
      //     playbackRate: au.playbackRate || 1,
      //   });
      // };
      // navigator.mediaSession.setActionHandler('play', function () {
      //   ap.play();
      // });
      // navigator.mediaSession.setActionHandler('pause', function () {
      //   ap.pause();
      // });
      // navigator.mediaSession.setActionHandler('stop', function () {
      //   ap.destroy();
      // });
      // navigator.mediaSession.setActionHandler('seekto', function (d) {
      //   if (d.seekTime) {
      //     if (d.fastSeek) {
      //       au.fastSeek(d.seekTime);
      //     } else {
      //       au.currentTime = d.seekTime;
      //     }
      //   }
      // });
    }
  });
}
/**
 * 播放视频（新版）
 * @param {Form} req 表单
 * @param {lxs.IMovieInfo} vid 响应
 * @since 2026-01-10
 */
function handleVid(req, vid) {
  handleCls();

  var key = localStorage.getItem(skey);
  function withKey(/**@type {string[]} */ p) {
    p[p.length - 1] += key ? '?jmp&key=' + encodeURIComponent(key) : '?jmp';
    return base + p.join('/');
  }

  var i = vid.file.findIndex(function (v) {
    return v.qual === req.vq;
  });

  if (typeof DPlayer === 'function') {
    dp = new DPlayer({
      container: player,
      video: {
        quality: vid.file.map(function (v) {
          return {
            name: v.qual,
            url: withKey(['mov', req.s, req.i, v.qual]),
          };
        }),
        defaultQuality: i === -1 ? vid.file.length - 1 : i,
        pic: vid.covr || '../statics/bg2.png',
      },
    });
    dp.play();
  } else {
    var v = h('video');
    v.controls = true;
    v.src = withKey([
      'mov',
      req.s,
      req.i,
      i === -1 ? vid.file[vid.file.length - 1].qual : req.vq,
    ]);
    player.appendChild(v);
    v.play();
    dp = {
      destroy: function () {
        player.removeChild(v);
      },
    };
  }
}
/**
 * 播放视频
 * @param {Form} req 表单
 * @param {lxs.ILinkInfo} mov 响应

function handleMov(req, mov) {
  handleCls();
  if (typeof DPlayer === 'function') {
    dp = new DPlayer({
      container: player,
      video: {
        url: mov.link,
        quality: [
          {
            name: req.i + '@' + mov.qual,
            url: mov.link,
          },
        ],
        defaultQuality: 0,
        pic: '../statics/bg2.png',
      },
    });
    dp.play();
  } else {
    var v = h('video');
    v.src = mov.link;
    v.play();
    dp = {
      destroy: function () {
        player.innerHTML = '';
      },
    };
  }
}*/
/**
 * 直接显示
 * @param {*} res 响应
 */
function handleMsg(res) {
  layer.alert('<pre>' + JSON.stringify(res, null, '  ') + '</pre>', {
    icon: 1,
  });
}

/**音乐 ID 验证：纯数字且首位不为 0 */
var numreg = /^(?!0)\d+$/;
/**
 * 提取音乐 ID [TMD 不会自行提取吗？非要把整个链接粘贴过来！——爱来自演示站日志]
 * param {string} url
 * param {string} src
 * @param {Form} field
 * @since 251122
 */
function parseId(field) {
  var url = field.i;
  if (url.includes('/')) {
    if (url.includes('163.com')) {
      // WY 小芸
      var i = url.indexOf('id=');
      if (i !== -1) {
        url = url.substring(i + 3);
        i = url.indexOf('&');
        if (i !== -1) {
          url = url.substring(0, i);
        }
      } else {
        i = url.lastIndexOf('/');
        if (i !== -1) {
          url = url.substring(i + 1);
          i = url.indexOf('?');
          if (i !== -1) {
            url = url.substring(0, i);
          }
        }
      }
      field.s = 'wy';
    } else if (url.includes('kuwo.cn')) {
      // KW 小蜗
      var i = url.lastIndexOf('/');
      if (i !== -1) {
        url = url.substring(i + 1);
        i = url.indexOf('?');
        if (i !== -1) {
          url = url.substring(0, i);
        }
      }
      field.s = 'kw';
    } else {
      throw '无法提取音乐ID';
    }
    if (!numreg.test(url)) {
      throw '音乐ID校验失败';
    }
    field.i = url;
    layui.form.val('fm', field); // 更新表单
  }
  // return [url, src];
}

// 绑定事件
layui.use(function () {
  var form = layui.form,
    $ = layui.$;
  // 刷新表单
  function rf(m) {
    $('.q').hide();
    switch (m) {
      case 'url':
        $('#uq').show();
        break;
      case 'mov':
        $('#vq').show();
        break;
    }
  }
  form.on('radio(m)', function (data) {
    // log(data);
    rf(data.value);
  });
  // 处理提交
  function fm(/**@type {Layui.LayFormData} */ data) {
    var field = /**@type {Form} */ (data.field);
    log('Form:', field);
    try {
      // ID 提取 [#>_<]!!!
      parseId(field);
    } catch (err) {
      layer.msg(String(err));
      return;
    }
    var fp = [field.m, field.s, field.i, ''];
    var cb;
    switch (field.m) {
      case 'url':
        fp[0] = 'mid';
        cb = function (/** @type {lxs.Resp<lxs.IMusicInfo>} */ mid) {
          handleUrl(field, mid.data);
        };
        break;
      case 'lrc':
        cb = function (/** @type {lxs.Resp<lxs.ILyricInfo>} */ lrc) {
          handleLrc(lrc.data);
        };
        break;
      case 'mov':
        fp[0] = 'vid';
        // fp[3] = field.vq;
        // cb = function (/** @type {lxs.Resp<lxs.ILinkInfo>} */ mov) {
        //   handleMov(field, mov.data);
        // };
        cb = function (/** @type {lxs.Resp<lxs.IMovieInfo>} */ vid) {
          handleVid(field, vid.data);
        };
        break;
      case 'mid':
        cb = function (/** @type {lxs.Resp<lxs.IMusicInfo>} */ mid) {
          // info.innerHTML = "";
          handleMid(field, mid.data);
          // showScheme(field, mid.data);
        };
        break;
      default:
        cb = handleMsg;
    }
    request(fp, cb);
  }
  form.on('submit(form)', fm);
  // @ts-ignore
  document.getElementById('fm').addEventListener('submit', function (e) {
    e.preventDefault();
    form.submit('fm', fm);
  });
  // 路由解析 #/{s}/{i}
  function hc() {
    var sep = location.hash.split('/');
    if (sep.length > 1) {
      var obj = {};
      if (sep[1]) obj['m'] = sep[1];
      if (sep[2]) obj['s'] = sep[2];
      if (sep[3]) obj['i'] = sep[3];
      if (sep[4])
        switch (sep[1]) {
          case 'url':
            obj['uq'] = sep[4];
            break;
          case 'mov':
            obj['vq'] = sep[4];
            break;
        }
      form.val('fm', obj);
      rf(sep[1]);
      // form.submit("fm", fm);
      layer.msg('参数装填完毕！点击提交开始解析');
    }
  }
  if (location.hash) hc();
  addEventListener('hashchange', hc);
});
