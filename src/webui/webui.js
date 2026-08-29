// LX-Source WebUI (iframe) v260201 (r260204)
// Copyright © 2023-2026 LX-Source Project.
layui.use(function () {
  var lxswebui = 'lxswebui',
    isLocal = location.protocol === 'file:',
    $ = layui.$,
    title = document.title,
    element = layui.element,
    layer = layui.layer,
    form = layui.form;

  if (isLocal) layer.msg('直接打开 HTML 文件会导致权限受限，部分功能不可用！');

  // hash 双向绑定 (测试版)
  // 逻辑不明，能运行就最好别动 >^<

  element.on('tab(t)', function (data) {
    var iframe = data.elem.find('.layui-tab-item').eq(data.index).find('iframe');
    // if (!iframe.length) return;

    var src = iframe.attr('src');
    var /**@type {string|undefined} */ hash;
    var /**@type {Window|undefined?} */ ifrw;

    var ifr = iframe.get(0);
    if (ifr) {
      if (!ifr.onload) {
        var li = layer.load(1);
        ifr.onload = function () {
          layer.close(li);
          if (ifr) {
            ifrw = ifr.contentWindow;
            try {
              // 注入初始化
              if (ifrw && typeof ifrw[lxswebui] !== 'number') {
                ifrw.addEventListener('hashchange', function () {
                  var /**@type {Window} */ ifrw = this;

                  // [兼容] 忽略不以 / 开头的 hash
                  // if (ifrw.location.hash[1] !== '/') return;

                  var hash = '/' + data.id + ifrw.location.hash.substring(1);
                  // console.log('debug-ifrw:', ifrw[lxswebui], hash);

                  if (ifrw[lxswebui] === 1) {
                    hState = 2;
                    location.hash = hash;
                  } else ifrw[lxswebui] = 1;
                });
                ifrw[lxswebui] = 1;

                // TODO: 内部多窗口
                function ropen(url) {
                  if (sets.open && arguments.length === 1) {
                    // 解析 outer 跳转
                    if (
                      typeof url === 'string' && // 注：没有加载 polyfill，无法使用 includes
                      (url.indexOf('outer') !== -1 || (data.id === 'outer' && url[0] === '#'))
                    ) {
                      var i = url.indexOf('#');
                      if (i !== -1) {
                        location.hash = '/outer' + url.substring(i + 1);
                        return;
                      }
                    }
                  }
                  return open.apply(window, arguments);
                }
                ifrw.open = ropen;
                // a 标签兼容
                if (data.id === 'match' || data.id === 'lxs')
                  $(ifrw.document).on('click', 'a', function (e) {
                    var href = $(this).attr('href');
                    if (href && href.indexOf('outer/') !== -1) {
                      e.preventDefault();
                      ropen(href);
                    }
                  });
                if (sets.title) document.title = ifrw.document.title + ' - ' + title;
              }
            } catch (_) {}
          }
        };
      }
      if (src) ifrw = ifr.contentWindow;
    }
    if (sets.title) document.title = ifrw ? ifrw.document.title + ' - ' + title : title;

    if (hData) {
      // [首次载入/手动修改]

      hash = hData[1];
      hData = null;

      if (hash && ifrw) {
        ifrw[lxswebui] = 2;
        ifrw.location.hash = hash;

        // hState = 1;
        return;
      }
      // 手动修改
      // if (hs === 2) {
      // } else hs = 1;
    } else {
      // [点击切换]

      if (ifrw) {
        // 取内部 hash
        try {
          hash = ifrw.location.hash.substring(1);
        } catch (_) {}
      }
      // 设置外部 hash
      var ohash = '/' + data.id;
      if (hash) ohash += hash;
      location.hash = ohash;

      hState = 2;
    }

    // iframe 懒加载
    if (src && !hash) return; // 已加载过

    var realSrc = iframe.attr('data-src');
    if (!realSrc) return;
    if (isLocal) realSrc += 'index.html';
    if (hash) realSrc += '#' + hash;
    // if (hash && ifr) ifr.src = realSrc + '#' + hash;
    iframe.attr('src', realSrc); // 首次加载
  });

  // @ts-ignore
  document.getElementById('m').onclick = function () {
    element.tabChange('t', 'lxs');
  };

  // hash 地址定位 #/{tab}/{*hash}
  function hParse() {
    var hash = location.hash;
    var i = 0;
    if (hash[0] === '#') {
      if (hash[1] === '/') i++;
      hash = hash.substring(++i);
    }
    i = hash.indexOf('/');
    if (i !== -1) {
      return [hash.substring(0, i), hash.substring(i)];
    }
    return [hash, ''];
  }

  var /**@type {string[]?} */ hData;
  var hState = 0;

  function hChange() {
    // console.log('debug-change:', hState);
    hData = hParse();
    var tab = hData[0];
    if (tab) element.tabChange('t', tab);
    // 无效 tab 自动重置状态
    // TODO: use state
    // setTimeout(function () {
    // 同步回调无需等待 https://github.com/layui/layui/blob/aa27f049a76f0e8176a1f7aae7123ed326cf6e48/src/modules/element.js#L85
    if (hData) {
      hData = null;
      element.tabChange('t', 'status');
    }
    // }, 100);
  }

  // 手动切换
  addEventListener('hashchange', function () {
    if (hState) hState = 0;
    else hChange();
  });

  // 框架设置
  var sets = { open: 1, title: 0 };

  var setc = localStorage.getItem(lxswebui);
  if (setc) {
    sets = JSON.parse(setc);
  }
  sets.theme = localStorage.getItem('lay_theme') || 'auto';

  form.val('f', sets);

  form.on('submit(s)', function (data) {
    sets = data.field;
    // console.log('debug-field:', sets);

    localStorage.setItem(lxswebui, JSON.stringify(sets));
    layer.msg('保存成功');
  });

  // 初始切换
  // if (location.hash) hChange();
  // else element.tabChange('t', 'status');
  hChange();

  // 切换主题
  form.on('radio(t)', function (data) {
    var ifs = document.querySelectorAll('iframe');
    var ifw = new Array(ifs.length);
    // 注：IE 没有 forEach 方法
    for (var i = 0; i < ifs.length; i++) {
      ifw[i] = ifs.item(i).contentWindow;
    }
    setheme(data.value, ifw);
    // @ts-ignore IE 刷新背景
    if (document.documentMode) {
      location.reload(); // 注：有时候重绘不生效，暂时强制刷新
      // document.body.style.display = 'none';
      // document.body.offsetHeight; // 触发重绘
      // document.body.style.display = '';
    }
  });
});
