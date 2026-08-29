layui.use(function () {
  console.log('LX-Source Status v260418 (r260425)');

  var base = (typeof api === 'string' && api) || '../',
    form = layui.form,
    layer = layui.layer,
    $ = layui.$;

  var ver = /**@type {HTMLSpanElement} */ (document.getElementById('ver')),
    bl = /**@type {HTMLUListElement} */ (document.getElementById('bl')).children,
    el = new Array(bl.length); // [成功请求, 失败请求, 启动时间, 稳定运行]
  for (var i = 0; i < bl.length; i++) {
    el[i] = bl[i].children[0].children[1].children[0];
  }
  el[3] = el[3].parentElement.children;

  function padTime(str) {
    str = String(str);
    if (str.length === 1) str = '0' + str;
    return str;
  }
  /**
   * 格式化日期
   * @param {Date} d
   */
  function formatDate(d) {
    return String(d.getFullYear()).concat(
      '-',
      padTime(d.getMonth() + 1),
      '-',
      padTime(d.getDate()),
      ' ',
      padTime(d.getHours()),
      ':',
      padTime(d.getMinutes()),
      ':',
      padTime(d.getSeconds()),
    );
  }
  /**
   * 更新进度条
   * @param {string} src 源
   * @param {any} a 分子
   * @param {any} b 分母
   */
  function progress(src, a, b) {
    layui.element.progress('pg-' + src, String(a) + ' / ' + String(b));
  }

  var timer;
  var skey = `apipass`;
  // 设置密钥
  function setKey() {
    layer.prompt(
      // @ts-ignore
      { title: '请输入密钥', value: localStorage.getItem(skey) },
      function (value, index) {
        if (value === '') {
          localStorage.removeItem(skey);
        } else {
          localStorage.setItem(skey, value);
        }
        layer.close(index); // 关闭 prompt
      },
    );
  }
  // @ts-ignore
  document.getElementById('sk').onclick = setKey;
  // 允许点击遮罩层关闭 layer
  layer.config({ shadeClose: true });

  function refresh() {
    $.ajax({
      url: base + 'api/v0/',
      // cache: false,
      success: function (res) {
        ver.innerText = '版本: ' + res.version;

        el[0].innerText = res.summary.Accessn;
        el[1].innerText = res.summary.Success;

        var startTime = new Date(res.summary.StartAt * 1e3);
        el[2].innerText = formatDate(startTime);

        function updateTimer() {
          var elapsed = Date.now() - startTime.getTime();
          el[3][0].innerText = padTime(Math.floor(elapsed / 864e5));
          el[3][1].innerText = padTime(Math.floor((elapsed % 864e5) / 36e5));
          el[3][2].innerText = padTime(Math.floor((elapsed % 36e5) / 6e4));
          el[3][3].innerText = padTime(Math.floor((elapsed % 6e4) / 1e3));
        }

        updateTimer();
        clearInterval(timer);
        timer = setInterval(updateTimer, 1e3);

        // 各源解析次数
        if (res.summary.count) {
          var succ = 0;
          for (var k in res.summary.count) {
            var v = res.summary.count[k];
            progress(k, v[0], v[0] + v[1]);
            succ += v[0];
          }
          progress('lx', succ, res.summary.Request);
        } else progress('lx', res.summary.Success, res.summary.Accessn);

        if (res.auth.apikey && !localStorage.getItem(skey)) setKey();
      },
      error: function (xhr, status, error) {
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
    });
  }
  /**@type {HTMLButtonElement} */ (document.getElementById('rf')).onclick = refresh;
  // 注：等待 Layui 完成解析，否则会导致进度条异常
  setTimeout(refresh, 500);

  function fm(/**@type {Layui.LayFormData} */ data) {
    var field = data.field;
    console.log(field);
    var link = base + 'api/v0/';
    switch (field.app) {
      case 'lx':
        link += 'script';
        break;
      case 'mf':
        link += 'plugins.json';
        break;
    }
    link += '?raw';
    var key = localStorage.getItem(skey);
    if (key) link += '&key=' + encodeURIComponent(key);
    if (field.app === 'mf') link += '&_=.json'; // 奇怪的结尾校验
    var a = document.createElement('a'); // 解析相对路径
    a.href = link;
    link = a.href;

    // 完成回调
    function dd() {
      layer.msg('内容已复制到剪贴板');
    }
    // 降级复制
    function fb() {
      var input = document.createElement('textarea');
      document.body.appendChild(input);
      input.value = link;
      input.select();
      if (document.execCommand('copy')) dd();
      else {
        var a = document.createElement('a');
        a.href = link;
        // a.target = '_blank';
        a.innerText = '当前环境不支持复制，请点此跳转';
        layer.open({
          success: function (layero) {
            layero[0].children[1].appendChild(a);
          },
        });
      }
      document.body.removeChild(input);
    }
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(dd).catch(fb);
    else fb();
  }
  form.on('submit(form)', fm);
  // @ts-ignore
  document.getElementById('fm').addEventListener('submit', function (e) {
    e.preventDefault();
    form.submit('fm', fm);
  });
});
