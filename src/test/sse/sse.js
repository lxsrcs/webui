(function () {
  var base = ((typeof api === 'string' && api) || '../../') + 'api/v1/test/sse';
  var ele = /**@type {HTMLElement} */ (document.getElementById('log'));
  /**
   * 添加元素并刷新滚动
   * @param {HTMLElement} p
   */
  function append(p) {
    var scroll = ele.scrollHeight - ele.clientHeight <= ele.scrollTop + 30;
    ele.appendChild(p);
    if (scroll) ele.scrollTop = ele.scrollHeight;
    while (ele.children.length > 60)
      ele.removeChild(/**@type {ChildNode} */ (ele.firstChild));
  }
  /**
   * 显示字符串
   * @param {string} s
   */
  function text(s) {
    var p = document.createElement('p');
    p.classList.add('text');
    p.innerText = s;
    append(p);
  }
  /**
   * 添加日志
   * @param {MessageEvent} e
   */
  function log(e) {
    var d = JSON.parse(e.data); // ['k1','v1','k2','v2']
    if (!Array.isArray(d) || d.length % 2 !== 0) text('数据解析错误');
    var p = document.createElement('p');
    for (var i = 0; i < d.length; i++) {
      if (i !== 0) p.appendChild(document.createTextNode(' '));
      var s = document.createElement('span');
      s.classList.add(d[i]);
      s.innerHTML = d[++i]
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;')
        .replace(/ /g, '&ensp;');
      p.appendChild(s);
    }
    append(p);
  }
  /**
   * 添加字符串
   * @param {MessageEvent} e
   */
  function txt(e) {
    var p = document.createElement('pre');
    p.classList.add('text');
    p.innerText = e.data.replace(/\\r/g, '');
    append(p);
  }
  /**@param {MessageEvent} e */
  function id(e) {
    text('连接标识：' + e.data);
  }
  function onopen() {
    text('连接建立');
  }
  /**@this {EventSource} */
  function onerror() {
    text('连接丢失，双击重连');
    this.close();
  }
  /**
   * 连接日志
   * @returns {EventSource}
   */
  function connect() {
    var stream = new EventSource(base);
    text('等待连接');
    stream.addEventListener('id', id);
    stream.addEventListener('log', log);
    stream.addEventListener('txt', txt);
    stream.onopen = onopen;
    stream.onerror = onerror;
    return stream;
  }
  var stream = connect();
  ele.ondblclick = function () {
    if (stream.readyState === stream.CLOSED) stream = connect();
  };
})();
