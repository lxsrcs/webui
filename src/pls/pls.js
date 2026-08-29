var ap;
layui.use(function () {
  var head = '[lxplsm]',
    table = layui.table,
    dropdown = layui.dropdown,
    upload = layui.upload,
    layer = layui.layer,
    util = layui.util,
    escape = util.escape,
    form = layui.form,
    $ = layui.$;

  log(head, 'LX-Source Playlist Manager v251206 (r260102)');

  var abase = ((typeof api === 'string' && api) || '../') + 'api/v';
  var base = abase + '0/';
  var plist = abase + '1/plist';
  var player = document.getElementById('player');
  var info = /**@type {HTMLDivElement} */ (document.getElementById('info'));

  /**
   * 写入详情
   * @param {(HTMLElement|string)[][]} d
   */
  function writeInfo(d) {
    info.innerHTML = '';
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

  upload.render({
    elem: '#upld',
    accept: 'file',
    acceptMime: '.lxmc,.json',
    exts: 'lxmc|json',
    auto: false,
    choose: function (/**@type {Layui.UploadCallbackArg} */ obj) {
      // 获取文件对象
      var /**@type {File&{ext:string}} */ fl;
      // Object.values(obj.getChooseFiles())[0];
      var fs = obj.getChooseFiles();
      for (var fk in fs) {
        // @ts-ignore
        fl = fs[fk];
        break;
      }
      // @ts-ignore
      if (!fl) return;
      // 兼容!!!
      var pm = $.Deferred();
      var fr = new FileReader();
      fr.onerror = function () {
        pm.reject(fr.error);
      };
      switch (fl.ext) {
        case 'lxmc':
          fr.onload = function () {
            pm.resolve(
              pako.ungzip(/**@type {ArrayBuffer} */ (fr.result), {
                to: 'string',
              }),
            );
          };
          fr.readAsArrayBuffer(fl);
          break;
        case 'json':
          fr.onload = function () {
            pm.resolve(/**@type {string} */ (fr.result));
          };
          fr.readAsText(fl);
          break;
        default:
          pm.reject('不支持的文件后缀');
      }
      pm.done(function (txt) {
        var ls = JSON.parse(txt);
        lxmcImp(ls);
      }).fail(function (err) {
        layer.alert(String(err), {
          title: '错误',
          icon: 2,
        });
      });
    },
  });

  // 转换 LX-Music 播放列表
  var lxmcType = 'playListPart_v2',
    lxmcConv = '转换列表数据';

  /**
   * 转换 LX-Music 播放列表
   * @param {PlayList} lxmc
   */
  function lxmcToLxs(lxmc) {
    // 解析数据
    if (lxmc.type !== lxmcType) throw '不支持的列表版本';
    /**@type {pls.TabMeta} */
    var meta = {
      id: lxmc.data.id,
      name: lxmc.data.name,
    };
    if (lxmc.data.source) meta.source = lxmc.data.source;
    if (lxmc.data.sourceListId) meta.sourceListId = lxmc.data.sourceListId;
    /**@type {pls.TabData[]} */
    var list = lxmc.data.list.map(function (it) {
      return {
        s: it.source,
        m: /**@type {string} */ (
          it.source === 'kg'
            ? // @ts-ignore
              it.meta.hash.toUpperCase()
            : it.source === 'mg'
            ? it.meta.copyrightId
            : String(it.meta.songId)
        ),
        t: it.interval,
        ref: [],

        id: /**@type {string} */ (
          it.source === 'tx' ? it.meta.strMediaMid : String(it.meta.songId)
        ),
        name: it.name,
        ar: [
          {
            id: '',
            name: it.singer,
          },
        ],
        al: {
          id: it.meta.albumId ? String(it.meta.albumId) : '',
          name: it.meta.albumName,
          covr: it.meta.picUrl,
        },
        dt: /**@type {any} */ (null),
        mv: it.meta.mv || '',
        fee: it.meta.fee !== void 0 ? it.meta.fee : 64,
        file: it.meta.qualitys.map(function (q) {
          var f = /**@type {lxs.IFileInfo} */ ({
            qual: q.type,
            sizs: q.size,
          });
          if (q.hash) f.hash = q.hash;
          return f;
        }),
      };
    });
    /**@type {[pls.TabMeta,pls.TabData[]]} */
    var o = [meta, list];
    log(head, lxmcConv, lxmc, o);
    return o;
  }

  /**
   * 导入 LX-Music 播放列表
   * @param {PlayList} data
   */
  function lxmcImp(data) {
    var o = lxmcToLxs(data);
    var meta = o[0];
    var list = o[1];
    // 导入列表
    writeInfo([
      ['列表详情'],
      ['ID', meta.id],
      ['名称', meta.name],
      [
        '创建',
        meta.id.startsWith('userlist')
          ? formatDate(new Date(Number(meta.id.slice(meta.id.indexOf('_') + 1))))
          : 'N/A',
      ],
    ]);
    renderData([list, []], -1);
  }
  /**
   * 导出 LX-Music 播放列表
   * @param {pls.TabMeta} meta
   * @param {pls.TabData[]} list
   */
  function lxmcExp(meta, list) {
    // 格式化数据
    /**@type {PlayList} */
    var data = {
      type: lxmcType,
      data: {
        id: meta.id,
        name: meta.name,
        list: list.map(function (d) {
          var _q = {},
            isMG = d.s === 'mg',
            isKG = d.s === 'kg',
            isTX = d.s === 'tx';
          /**@type {PlayListItem} */
          var o = {
            // 为了保持与 LX 的兼容性...
            // wy/mg/kw_{id}
            // kg: {id}_{hash:m}
            // tx_{id:m}
            id: (isKG ? d.id : d.s) + '_' + (isMG ? d.id : d.m),
            name: d.name,
            singer: joinAr(d.ar),
            source: d.s,
            interval: d.t || formatTime(d.dt),
            meta: {
              songId: isTX ? d.m : d.id,
              albumName: d.al.name,
              picUrl: d.al.covr,
              qualitys: d.file.map(function (f) {
                var q = {
                  size: f.sizs || formatFileSize(f.size),
                };
                if (f.hash) q.hash = f.hash;
                _q[f.qual] = q;
                return Object.assign({ type: f.qual }, q);
              }),
              _qualitys: _q, // 必需，否则无法正常导入
              // albumId: d.al.id, // 可能不存在
              // 附加数据
              // mv: d.mv, // 可能为空
              fee: d.fee,
            },
          };
          if (d.mv) o.meta.mv = d.mv;
          if (d.al.id) o.meta.albumId = d.al.id;
          if (isKG) o.meta.hash = d.m;
          else if (isMG) o.meta.copyrightId = d.m;
          else if (isTX) o.meta.strMediaMid = d.id;
          return o;
        }),
      },
    };
    if (meta.source) data.data.source = meta.source;
    if (meta.sourceListId) data.data.sourceListId = meta.sourceListId;
    log(head, lxmcConv, data);
    // 压缩文件
    var start = Date.now();
    var name = 'lx_list_part_' + meta.name;
    var buf = pako.gzip(JSON.stringify(data), {
      level: 9, // pako.constants.Z_BEST_COMPRESSION
      header: {
        // text: true, // 没有区别
        time: Math.floor(start / 1e3), // UnixSec
        os: 3, // Unix
        // name: name + '.json', // 不支持 UTF-8
        // comment: 'LX-Source Playlist Driver', // 不能显示
      },
    });
    log(head, '压缩文件耗时', Date.now() - start, 'ms');
    // 下载文件
    var a = h('a');
    a.download = name + '.lxmc';
    var blob = new Blob([buf], { type: 'application/gzip' });
    a.href = URL.createObjectURL(blob);
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }, 1e3);
  }

  // 当前页数据
  var /**@type {pls.TabMeta[]} */ mlist;
  var /**@type {pls.TabData[]} */ dlist;
  var /**@type {pls.TabSort} */ mindx;
  var /**@type {pls.TabSort} */ dindx;

  /**
   * 渲染列表
   * @param {pls.cParam<pls.TabMeta>} cp
   */
  function renderList(cp) {
    log(head, '获得列表信息', cp);

    mlist = cp[0];
    mindx = cp[1];

    var tmpl = ['<div class="layui-row layui-col-space8" style="text-align:center">'];
    for (var i = 0; i < mlist.length; i++) {
      var l = mlist[i];
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
        String(i),
        '"><span class="layui-font-black">',
        escape(l.name),
        '</span></div></div>',
      );
    }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel"><span class="layui-font-red">新建列表</span></div></div></div>',
    );

    function update() {
      renderList(cp);
    }

    var j = $('#meta');
    j.html(tmpl.join(''));
    var e = 'click contextmenu';
    j.off(e); // 清理旧回调
    j.on(e, '.layui-panel', function (e) {
      var ck = e.type === 'click';
      if (!ck) e.preventDefault();
      var id = $(this).data('id');

      if (id !== void 0) {
        var i = Number(id);
        if (!(isFinite(i) && i < mlist.length)) {
          layer.msg('数据解析异常');
          return;
        }
        var m = mlist[i];
        if (ck) {
          // 左键
          var li = layer.load(2);
          lxspls.getData(/**@type {number} */ (m.i), function (cp) {
            log(head, '获得列表数据', cp);

            layer.close(li);

            var sp = h('span');
            sp.className = 'layui-font-gray';
            sp.innerText = '(' + String(m.i) + ')';
            writeInfo([
              ['列表详情'],
              ['ID', m.id, ' ', sp],
              ['名称', m.name],
              [
                '创建',
                m.id.startsWith('userlist')
                  ? formatDate(new Date(Number(m.id.slice(m.id.indexOf('_') + 1))))
                  : 'N/A',
              ],
            ]);

            renderData(cp, i);

            // var list = cp[0];

            // var tmpl = [
            //   '<code>',
            //   m.id,
            //   '</code><br><div class="layui-fluid"><div class="layui-row layui-col-space8" style="text-align:center">',
            // ];
            // for (var i = 0; i < list.length; i++) {
            //   var l = list[i];
            //   tmpl.push(
            //     '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
            //     String(i),
            //     '"><span class="layui-font-black">',
            //     l.name,
            //     '</span></div></div>',
            //   );
            // }
            // tmpl.push('</div></div>');

            // $('#list').html(tmpl.join(''));
          });
        } else {
          // 右键
        }
      } else {
        if (ck) {
          // 左键
          lxspls.uiNewList(mlist, mindx, update);
        } else {
          // 右键
        }
      }
    });
    dropdown.render({
      elem: $('#meta .layui-panel[data-id]'),
      trigger: 'contextmenu',
      data: [
        {
          title: '重命名',
          id: 'ren',
        },
        {
          title: '调整位置',
          id: 'mov',
        },
        {
          title: '导入',
          id: 'imp',
        },
        {
          title: '导出',
          id: 'exp',
        },
        {
          title: '复制',
          id: 'dup',
        },
        {
          title: '移除',
          id: 'del',
        },
      ],
      click: function (d) {
        // @ts-ignore
        var id = this.elem.data('id');
        if (id !== void 0) {
          var i = Number(id);
          if (!(isFinite(i) && i < mlist.length)) {
            layer.msg('数据解析异常');
            return;
          }
          var m = mlist[i];

          switch (d.id) {
            case 'ren':
              // 重命名
              lxspls.uiRenList(mlist, i, update);
              break;
            case 'mov':
              // 调整位置
              layer.msg('TODO');
              break;
            case 'imp':
              // 导入
              var input = h('input');
              input.type = 'file';
              input.accept = '.lxmc';
              input.style.display = 'none';
              input.onchange = function () {
                var files = /**@type {FileList} */ (input.files);
                document.body.removeChild(input);
                if (!files.length) {
                  layer.msg('未选择文件');
                  return;
                }
                /*if (!/\.lxmc$/i.test(files[0].name)) {
                  layer.msg('请选择 .lxmc 文件');
                  return;
                }*/
                var li = layer.load(2);
                var pm = $.Deferred();
                var fr = new FileReader();
                fr.onload = function () {
                  try {
                    pm.resolve(
                      pako.ungzip(/**@type {ArrayBuffer} */ (fr.result), { to: 'string' }),
                    );
                  } catch (err) {
                    pm.reject(err);
                  }
                };
                fr.onerror = function () {
                  pm.reject(fr.error);
                };
                fr.readAsArrayBuffer(files[0]);
                pm.then(function (txt) {
                  try {
                    return lxspls.dbImport(lxmcToLxs(JSON.parse(txt)));
                  } catch (err) {
                    return $.Deferred().reject(err);
                  }
                })
                  .done(function () {
                    layer.msg('导入成功');
                    refresh();
                  })
                  .fail(function (err) {
                    layer.alert(String(err), { title: '错误', icon: 2 });
                  })
                  .always(function () {
                    layer.close(li);
                  });
              };
              document.body.appendChild(input);
              input.click();
              break;
            case 'exp':
              // 导出
              lxspls.getData(/**@type {number} */ (m.i), function (cp) {
                log(head, '获得列表数据', cp);

                lxmcExp(m, cp[0]);
              });
              break;
            case 'dup':
              // 复制
              lxspls.getData(/**@type {number} */ (m.i), function (cp) {
                lxspls.uiAddData(cp[0]);
              });
              break;
            case 'del':
              // 移除
              lxspls.uiDelList(mlist, mindx, i, update);
              break;
          }
        }
      },
    });

    // cp[0].forEach(function (m, i) {
    //   lxspls.getData(i, function (cp) {
    //     log(head, '获得列表数据', m.id, cp);
    //   });
    // });
  }

  /**
   * 来源模板
   * @param {Layui.TableColumnOptionsForTemplet&{d:pls.TabData}} d
   * @returns
   */
  function tmplSource(d) {
    switch (d.d.s) {
      case 'wy':
        return badge('red', '小芸');
      case 'mg':
        return badge('purple', '小蜜');
      case 'kw':
        return badge('orange', '小蜗');
      case 'kg':
        return badge('blue', '小枸');
      case 'tx':
        return badge('cyan', '小秋');
      case 'bi':
        return badge('pink', '小哔');
      // case 'lx':
      case 'local':
        return badge('green', '本地');
      default:
        return badge('gray layui-badge-rim', '未知');
    }
  }
  /**
   * 歌名模板
   * @param {Layui.TableColumnOptionsForTemplet&{d:pls.TabData}} d
   * @returns
   */
  function tmplName(d) {
    var tmpl = [escape(d.d.name), parseFee(d.d.fee)];
    if (d.d.mv) tmpl.push(hbadge('" lay-event="mv', '视频'));
    return tmpl.join(' ');
  }
  /**
   * 操作模板
   * @returns
   */
  function tmplTool() {
    return '<div class="layui-clear-space"><a class="layui-btn layui-btn-xs" lay-event="play"><i class="layui-icon layui-icon-play"></i>播放</a><a class="layui-btn layui-btn-xs layui-bg-blue" lay-event="more">更多</a><a class="layui-btn layui-btn-xs" lay-event="show">详情</a></div>';
  }
  /**
   * 工具模板
   */
  function tmplToolbar() {
    var tmpl = ['<div class="layui-btn-container">'];
    /**
     * @param {string} color 按钮颜色
     * @param {string} event 绑定事件
     * @param {string} title 按钮标题
     * @param {string} icon  按钮图标
     */
    function item(color, event, title, icon) {
      title += '所选数据';
      tmpl.push(
        '<button class="layui-btn layui-btn-sm layui-btn-primary layui-border-',
        color,
        '" lay-event="',
        event,
        '" title="',
        title,
        '"><i class="layui-icon layui-icon-',
        icon,
        '"></i>',
        innerWidth > 520 ? ' ' + title : '',
        '</button>',
      );
    }
    item('green', 'play', '播放', 'play');
    item('blue', 'adds', '添加', 'addition');
    item('red', 'dels', '移除', 'delete');
    item('black', 'more', '操作', 'more');
    tmpl.push('</div>');
    return tmpl.join('');
  }
  /**
   * 图标模板
   * @param {string} icon
   * @param {string} text
   * @returns
   */
  function tmplIcon(icon, text) {
    return '<i class="layui-icon layui-icon-' + icon + '"></i> ' + text;
  }

  /**
   * [Factory] 跳转接口附加密钥
   * @since 260101
   * @example
   * var withKey = newWithKey();
   * withKey(['pic', req.s, req.i, '']);
   * => base + 'pic/{s}/{i}/?jmp' (+ '&key={key}')
   */
  function newWithKey() {
    var key = localStorage.getItem(skey);
    return function (/**@type {string[]} */ p) {
      p[p.length - 1] += key ? '?jmp&key=' + encodeURIComponent(key) : '?jmp';
      return base + p.join('/');
    };
  }
  /**
   * 接口请求
   * @param {string[]} path 请求路径
   * @param {(resp:any)=>void} done 成功回调
   * @param {(msg:string)=>void} [fail] 失败回调
   */
  function request(path, done, fail) {
    var index = layer.load(0);
    var req = {
      method: 'GET',
      url: base + path.join('/'),
      success: function (resp) {
        log('Response:', resp);
        done(resp);
      },
      error: function (xhr, status, error) {
        log('Request error:', xhr, status, error);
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
        if (fail) fail(msg);
        else
          layer.alert(msg, {
            title: '错误',
            icon: 2,
          });
      },
      complete: function () {
        layer.close(index);
      },
    };
    var key = localStorage.getItem(skey);
    if (key) req.headers = { 'X-Request-Key': key };
    return $.ajax(req);
  }
  /**
   * 回落音质
   * @param {pls.TabData} mid
   */
  function fq(mid) {
    var fq;
    for (var i = mid.file.length - 1; i >= 0; i--) {
      var q = mid.file[i].qual;
      if (q === '320k') break;
      if (!fq && (q === '192k' || q === '128k')) fq = q;
    }
    return fq || '320k';
  }

  var mUrl = 'url',
    mMid = 'mid',
    mLrc = 'lrc',
    mPic = 'pic',
    _mType = 'image/jpg';

  /**
   * 渲染数据
   * @param {pls.cParam<pls.TabData>} cp
   * @param {number} mi
   * @param {Form} [pform]
   */
  function renderData(cp, mi, pform) {
    dlist = cp[0];
    dindx = cp[1];
    // if (mi != -1) layer.msg('载入「' + escape(mlist[mi].name + '」'));
    var opt = /**@type {Layui.TableOptions} */ ({
      elem: '#data',
      cols: [
        [
          { type: 'checkbox' },
          { type: 'numbers', title: '#', width: 56 },
          {
            field: 's',
            title: '来源', //<i class="layui-icon layui-icon-website"></i>
            width: 66,
            templet: /**@type {any} */ (tmplSource),
          },
          {
            field: 'i',
            title: tmplIcon('note', 'ID'),
            width: 126,
          },
          {
            title: tmplIcon('music', '歌名'),
            minWidth: 160,
            templet: /**@type {any} */ (tmplName),
          },
          {
            field: 'r',
            title: tmplIcon('username', '歌手'),
            minWidth: 160,
          },
          {
            field: 'l',
            title: tmplIcon('read', '专辑'),
            minWidth: 160,
          },
          {
            field: 't',
            title: '时长', //<i class="layui-icon layui-icon-time"></i>
            width: 66,
          },
          {
            title: tmplIcon('util', '操作'),
            width: 175,
            templet: tmplTool,
          },
        ],
      ],
      height: 520,
      toolbar: tmplToolbar(),
      defaultToolbar: ['filter'],
      // TODO: 分页后 cache 与 data 不一致，需要修改所有方法
      // page: data.length > 99,
      // limit: 100,
      // limits: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
    });
    if (pform) {
      // opt.page = true;
      opt.url = [plist, pform.s, pform.t, pform.i.trim()].join('/');
      /*opt.request = {
        pageName: 'pg',
        limitName: 'sz',
      };*/
      opt.parseData = function (/**@type {lxs.Resp<lxs.IListInfo<pls.TabData>>} */ res) {
        var out = /**@type {Layui.TableResponse} */ ({
          code: res.code,
          msg: res.msg,
        });
        if (res.code === 0) {
          var data = res.data;
          var pt = pform.s;
          var a = h('a');
          a.innerHTML = '封面';
          a.target = '_blank';
          a.href = data.covr;
          a.rel = 'noopener noreferrer';
          var b = h('span');
          b.innerHTML = '导入';
          b.onclick = function () {
            var li = layer.load(2);
            lxspls
              .dbImport([meta, data.item])
              .done(function () {
                layer.msg('导入成功');
                refresh();
              })
              .fail(function (err) {
                layer.alert(String(err), { title: '错误', icon: 2 });
              })
              .always(function () {
                layer.close(li);
              });
          };
          writeInfo([
            ['列表详情'],
            ['ID', data.id],
            ['名称', data.name],
            ['简介', data.desc],
            ['操作', a, ' ', b],
          ]);
          var isPL = pform.t === 'pl';
          /**@type {pls.TabMeta} */
          var meta = {
            id: pt + (isPL ? '__' : '_' + pform.t + '_') + data.id,
            name: data.name,
            source: pt,
            sourceListId: isPL ? data.id : pform.t + '_' + data.id,
          };
          // out.count = data.total;
          out.data = data /*.items*/.item
            .map(function (d) {
              d.s = pt;
              d.m = d.id;
              d.t = formatTime(d.dt);
              d.ref = [];
              return {
                i: d.m,
                r: joinAr(d.ar),
                l: d.al.name,
                t: d.t,
                d,
              };
            });
          log(meta, data.item);
        } else info.innerHTML = '';
        return out;
      };
      var key = localStorage.getItem(skey);
      if (key) opt.headers = { 'X-Request-Key': key };
    } else {
      var data = dlist.map(function (d) {
        return {
          /**index */
          // n: i + 1,
          /**mid */
          i: d.m,
          /**artist */
          r: joinAr(d.ar),
          /**album */
          l: d.al.name,
          /**interval */
          t: d.t || formatTime(d.dt),
          /**raw */
          d,
        };
      });
      opt.data = data;
    }
    table.render(opt);
    // 绑定事件
    table.on('tool(data)', function (obj) {
      var d = /**@type {typeof data[number]} */ (obj.data);
      // log(head, 'debug-obj:', obj);
      switch (obj.event) {
        case 'play':
          // 解析播放
          if (ap) {
            // 查找是否已在列表
            for (var i = 0; i < ap.list.audios.length; i++) {
              var v = ap.list.audios[i].v;
              if (d.i === v.i && d.d.s === v.d.s) return ap.list.switch(i);
            }

            var withKey = newWithKey();

            ap.list.add({
              name: d.d.name,
              artist: d.r + ' - ' + d.l,
              url: withKey([mUrl, d.d.s, d.i, fq(d.d)]),
              cover: withKey([mPic, d.d.s, d.i, 's']),
              lrc: withKey([mLrc, d.d.s, d.i, '']),
              v: d,
            });
            ap.list.switch(ap.list.audios.length - 1);
          } else open(['../outer/#/url', d.d.s, d.i].join('/'));
          break;
        case 'show':
          // 查看详情
          showScheme({ s: d.d.s, i: d.d.m }, d.d);
          break;
        case 'mv':
          // 视频播放
          open(['../outer/#/mov', d.d.s, d.d.mv].join('/'));
          break;
        case 'more':
          // 更多操作
          dropdown.render({
            elem: /**@type {any}.parentElement */ (this),
            show: true,
            data: [
              {
                title: '添加到...',
                id: 'add',
              },
              {
                title: '调整位置',
                id: 'sort',
              },
              {
                title: '数据补全',
                id: 'upd',
              },
              {
                title: '移除',
                id: 'del',
              },
            ],
            click: function (e) {
              switch (e.id) {
                case 'add':
                  lxspls.show(d.d);
                  break;
                case 'del':
                  function updt() {
                    var c = table.cache[obj.config.id];
                    c.splice(obj.dataCache.LAY_INDEX, 1);
                    table.renderData(obj.config.id);
                  }
                  if (mi !== -1) lxspls.uiDelData([d.d], /**@type {number} */ (mlist[mi].i), updt);
                  else updt();
                  break;
                case 'sort':
                  var ci = obj.dataCache.LAY_INDEX;
                  layer.prompt(
                    {
                      title:
                        '将「<span class="layui-font-blue">' +
                        escape(d.d.name) +
                        '</span>」的位置调整到：',
                      // value: String(ci + 1), // 好像不用原位置，还要删掉再输
                      placeholder: '请输入新的位置',
                    },
                    function (pos, li) {
                      if (pos && pos !== String(ci + 1)) {
                        var i = Number(pos);
                        if (isNaN(i)) return layer.msg('请输入数字！');

                        /**@type {typeof data} */
                        var c = table.cache[obj.config.id];
                        if (i > c.length) return layer.msg('超出列表范围 ' + String(c.length));

                        if (--i < 0) return layer.msg('序号从 1 开始哦~');

                        log(head, '移动列表元素', ci + 1, '=>', pos);
                        c.splice(i, 0, c.splice(ci, 1)[0]);

                        function updt() {
                          table.renderData(obj.config.id);
                          layer.close(li);
                        }
                        if (mi !== -1) {
                          // dlist.splice(i, 0, dlist.splice(ci, 1)[0]);
                          // dindx.splice(i, 0, dindx.splice(ci, 1)[0]);
                          // obj.config.data.splice(
                          //   i,
                          //   0,
                          //   obj.config.data.splice(ci, 1)[0],
                          // );

                          lxspls.dbSetSort(
                            c.map(function (v) {
                              return /**@type {number} */ (v.d.i);
                            }),
                            /**@type {number} */ (mlist[mi].i),
                            updt,
                          );
                        } else updt();
                      }
                    },
                  );
                  break;
                case 'upd':
                  request([mMid, d.d.s, d.d.m, ''], function (resp) {
                    function updt() {
                      layer.msg('更新成功');
                      table.renderData(obj.config.id);
                    }
                    var i = d.d.i;
                    // @ts-ignore
                    Object.assign(d.d, lxspls.mid2data({ s: d.d.s, i: d.d.m }, resp.data));
                    if (i) {
                      d.d.i = i;

                      lxspls.dbSetData(d.d, updt);
                    } else updt();
                  });
                  break;
              }
            },
            align: 'right',
          });
          break;
      }
    });
    table.on('toolbar(data)', function (obj) {
      var d = /**@type {(typeof data[number]&Layui.TableColumnOptionsForTemplet)[]} */ (
        table.checkStatus(/**@type {string} */ (obj.config.id)).dataCache
      );
      switch (obj.event) {
        case 'play':
          if (ap) {
            // 当播放器被移除时取消回调
            ap.audio.onloadstart = null;
            ap.destroy();
            ap = null;
            poplrc.exit();
          }
          if (d.length === 0) break;

          var withKey = newWithKey();

          // @ts-ignore
          ap = new APlayer({
            container: player,
            lrcType: 3,
            audio: d.map(function (v) {
              return {
                name: v.d.name,
                artist: v.r + ' - ' + v.l,
                url: withKey([mUrl, v.d.s, v.i, fq(v.d)]),
                cover: withKey([mPic, v.d.s, v.i, 's']),
                lrc: withKey([mLrc, v.d.s, v.i, '']),
                v,
              };
            }),
          });
          var au = /**@type {HTMLAudioElement} */ (ap.audio);

          au.onloadstart = function () {
            var a = ap.list.audios[ap.list.index],
              /**@type {typeof data[number]} */ v = a.v;
            var covm = withKey([mPic, v.d.s, v.i, 'm']);

            if (poplrc.ok()) {
              var lrc;
              request(
                [mLrc, v.d.s, v.i, ''],
                function (resp) {
                  lrc = resp.data;
                },
                function (msg) {
                  lrc = { lyric: '[00:00.000]' + msg };
                },
              ).always(function () {
                poplrc.then(au, lrc, covm);
              });
            }

            if (navigator.mediaSession)
              navigator.mediaSession.metadata = new MediaMetadata({
                title: v.d.name,
                artist: v.r,
                album: v.l,
                artwork: [
                  {
                    src: a.cover,
                    sizes: '256x256',
                    type: _mType,
                  },
                  {
                    src: covm,
                    sizes: '512x512',
                    type: _mType,
                  },
                  {
                    src: withKey([mPic, v.d.s, v.i, 'l']),
                    sizes: '1024x1024',
                    type: _mType,
                  },
                ],
              });

            if (au.paused) au.play();
          };

          msbind(null, au, {
            previoustrack: function () {
              ap.skipBack();
            },
            nexttrack: function () {
              ap.skipForward();
            },
          });
          // ap.play();
          break;
        case 'adds':
          if (d.length === 0) break;
          // layer.alert(JSON.stringify(d));
          lxspls.uiAddData(
            d.map(function (v) {
              return v.d;
            }),
          );
          break;
        case 'dels':
          if (d.length === 0) break;
          function updt() {
            // 获取选中的元素索引，从大到小排序
            var ids = d
              .map(function (v) {
                return v.LAY_INDEX;
              })
              .sort(function (a, b) {
                return b - a;
              });
            // 删除列表中对应元素，重新渲染列表
            var c = table.cache[/**@type {string} */ (obj.config.id)];
            for (var i = 0; i < ids.length; i++) {
              c.splice(ids[i], 1);
            }
            table.renderData(/**@type {string} */ (obj.config.id));
          }
          // 更新到数据库
          if (mi !== -1)
            lxspls.uiDelData(
              d
                .map(function (v) {
                  return v.d;
                })
                .filter(function (d) {
                  return d.i !== void 0;
                }),
              /**@type {number} */ (mlist[mi].i),
              updt,
            );
          else updt();
          break;
        case 'more':
          dropdown.render({
            elem: /**@type {any} */ (this),
            show: true,
            data: [
              {
                title: '导出所选',
                id: 'exp',
              },
              // TODO: 合并保存操作
              // {
              //   title: '排序保存',
              //   id: 'save',
              // },
              { title: '批量导入', id: 'imp' },
              { title: '浮窗歌词', id: mLrc },
            ],
            click: function (e) {
              switch (e.id) {
                case 'exp':
                  if (d.length === 0) break;
                  var now = String(Date.now());
                  lxmcExp(
                    // mi !== -1
                    //   ? mlist[mi]
                    //   : lxspls.newList('export', '范围导出'),
                    {
                      id: 'export' + '_' + now,
                      name: '范围导出_' + now,
                    },
                    d.map(function (d) {
                      return d.d;
                    }),
                  );
                  break;
                // case 'save':
                //   if (mi !== -1) {
                //     lxspls.dbSetSort(dindx, mi, function () {
                //       layer.msg('操作成功');
                //     });
                //   }
                //   break;
                case 'imp':
                  layer.prompt(
                    {
                      title: '批量导入（仅供测试）',
                      placeholder: 'wy/1999253939|2143960009',
                    },
                    function (ids, li) {
                      if (ids) {
                        var i = ids.indexOf('/');
                        if (i === -1) return layer.msg('无平台参数');

                        var s = ids.slice(0, i);
                        if (s.length !== 2) return layer.msg('参数校验失败');
                        var m = ids.slice(i + 1).split('|');
                        log(head, '歌曲批量导入', s, m);

                        var l2 = layer.load(2);
                        var ds = [];
                        var es = [];

                        var pd = m.length;
                        function final() {
                          layer.close(l2);

                          function then() {
                            layer.close(li);
                            if (ds.length !== 0) lxspls.uiAddData(ds);
                            else layer.msg('无可用数据');
                          }
                          if (es.length !== 0)
                            layer.alert(
                              es.join(''),
                              {
                                title: '错误',
                                icon: 2,
                              },
                              function (li) {
                                layer.close(li);
                                then();
                              },
                            );
                          else then();
                        }
                        function cb() {
                          if (--pd === 0) final();
                        }

                        m.forEach(function (v) {
                          request(
                            [mMid, s, v, ''],
                            function (resp) {
                              ds.push(
                                // @ts-ignore
                                lxspls.mid2data({ s, i: v }, resp.data),
                              );
                            },
                            function (msg) {
                              es.push('<b>' + v + ':</b><br>' + msg);
                            },
                          ).always(cb);
                        });
                      }
                    },
                  );
                  break;
                case mLrc:
                  if (ap) {
                    /**@type {typeof data[number]} */
                    var v = ap.list.audios[ap.list.index].v;

                    var lrc;
                    request(
                      [mLrc, v.d.s, v.i, ''],
                      function (resp) {
                        lrc = resp.data;
                      },
                      function (msg) {
                        lrc = { lyric: '[00:00.000]' + msg };
                      },
                    ).always(function () {
                      poplrc.bind(ap.audio, lrc, newWithKey()([mPic, v.d.s, v.i, 'm']));
                    });
                  }
                  break;
              }
            },
            align: 'right',
          });
          break;
      }
    });
  }

  function refresh() {
    lxspls.getList(function (cp) {
      // 读取列表
      renderList(cp);
    });
  }
  // @ts-ignore
  window.lxplsm = function () {
    log('mlist:', mlist, 'mindx:', mindx, 'dlist:', dlist, 'dindx:', dindx);
  };

  util.on({
    refresh,
    droptab: function () {
      layer.confirm('确认清空数据库？此操作不可逆！', { icon: 3, title: '警告' }, function (li) {
        lxspls.drop();
        layer.close(li);
      });
    },
    example: function () {
      var li = layer.load(2);

      var xhr = new XMLHttpRequest();
      xhr.open('GET', 'example.lxmc', true);
      xhr.responseType = 'arraybuffer';

      xhr.onload = function () {
        layer.close(li);
        if (xhr.status === 200) {
          lxmcImp(
            JSON.parse(
              pako.ungzip(xhr.response, {
                to: 'string',
              }),
            ),
          );
        }
      };
      xhr.onerror = function () {
        layer.close(li);
        layer.alert(xhr.statusText);
      };

      xhr.send();
    },
    showtip: function () {
      lxspls.tips();
    },
  });

  lxspls.use(refresh);

  /// 打开歌单 ///
  /**
   * @typedef {Object} Form 表单
   * @property {string} s 平台
   * @property {string} i 查询
   * @property {'pl'|'al'} t 类型
   */
  function fm(/**@type {Layui.LayFormData} */ data) {
    var /**@type {Form} */ field = data.field;
    log('Form:', field);

    renderData([[], []], -1, field);
  }
  form.on('submit(form)', fm);
  // @ts-ignore
  document.getElementById('fm').addEventListener('submit', function (e) {
    e.preventDefault();
    form.submit('fm', fm);
  });
  // @ts-ignore
  document.querySelector('button[type="reset"]').oncontextmenu = function (e) {
    e.preventDefault();
    info.innerHTML = '';
    var tab = document.querySelector('div[lay-table-id="data"]');
    if (tab) /**@type {ParentNode} */ (tab.parentNode).removeChild(tab);
    if (ap) {
      ap.destroy();
      ap = null;
      poplrc.exit();
    }
  };
});
