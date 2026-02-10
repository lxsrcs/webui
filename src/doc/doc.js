layui.use(function () {
  var base = (typeof api === 'string' && api) || '../';
  base = base.substring(0, base.length - 1);

  var key = localStorage.getItem('apipass');
  if (key) key = 'key=' + encodeURIComponent(key);

  // 动态渲染跳转地址
  lay('a').each(function (_, a) {
    var h = a.getAttribute('href'); // 这样取原始数据
    if (h && h[0] === '/') {
      a.innerHTML = '<pre><code>GET ' + h + (a.getAttribute('after') || '') + '</code></pre>';
      a.href = base + (key ? h + (h.includes('?') ? '&' : '?') + key : h);
    }
  });

  // 固定条（默认回到顶部）
  layui.util.fixbar({});
});
