layui.use(function () {
  var head = '[lxplsm]',
    table = layui.table,
    dropdown = layui.dropdown,
    upload = layui.upload;

  log(head, 'LX-Source Playlist Manager v251206 (r260102)');

  upload.render({
    elem: '#upld',
    accept: 'file',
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
   * 导入 LX-Music 播放列表
   * @param {PlayList} data
   */
  function lxmcImp(data) {
    // 解析数据
    if (data.type !== lxmcType) {
      layer.msg('不支持的列表版本');
      return;
    }
    /**@type {pls.TabMeta} */
    var meta = {
      id: data.data.id,
      name: data.data.name,
    };
    /**@type {pls.TabData[]} */
    var list = data.data.list.map(function (it) {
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

        id: String(it.meta.songId),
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
          if (it.source === 'kg') f.hash = q.hash;
          return f;
        }),
      };
    });
    log(head, lxmcConv, [meta, list]);
    // 导入列表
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
          var _q = {};
          /**@type {PlayListItem} */
          var o = {
            id: d.s === 'kg' ? d.id + '_' + d.m : d.s + '_' + d.id,
            name: d.name,
            singer: d.ar
              .map(function (ar) {
                return ar.name;
              })
              .join('、'),
            source: d.s,
            interval: d.t || formatTime(d.dt),
            meta: {
              songId: d.id,
              albumName: d.al.name,
              picUrl: d.al.covr,
              qualitys: d.file.map(function (f) {
                var q = {
                  type: f.qual,
                  size: f.sizs || formatFileSize(f.size),
                };
                if (d.s === 'kg') q.hash = f.hash;
                _q[f.qual] = q;
                return q;
              }),
              _qualitys: _q, // 必需，否则无法正常导入
              // albumId: d.al.id, // 可能不存在
              // 附加数据
              mv: d.mv,
              fee: d.fee,
            },
          };
          if (d.al.id) o.meta.albumId = d.al.id;
          if (d.s === 'kg') o.meta.hash = d.m;
          else if (d.s === 'mg') o.meta.copyrightId = d.m;
          // TODO: TX
          // else if (d.s === 'tx') o.meta.strMediaMid = d.id;
          return o;
        }),
      },
    };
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
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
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

    var tmpl = [
      '<div class="layui-fluid"><div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    for (var i = 0; i < mlist.length; i++) {
      var l = mlist[i];
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
        String(i),
        '"><span class="layui-font-black">',
        l.name,
        '</span></div></div>',
      );
    }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel"><span class="layui-font-red">新建列表</span></div></div></div></div>',
    );

    function update() {
      renderList(cp);
    }

    var j = $('#show');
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
          lxspls.getData(/**@type {number} */ (m.i), function (cp) {
            log(head, '获得列表数据', cp);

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
      elem: $('#show .layui-panel[data-id]'),
      trigger: 'contextmenu',
      data: [
        {
          title: '重命名',
          id: 'ren',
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
            case 'imp':
              // 导入
              layer.msg('暂不支持，请在上方打开后手动导入');
              break;
            case 'exp':
              // 导出
              lxspls.getData(/**@type {number} */ (m.i), function (cp) {
                log(head, '获得列表数据', cp);

                lxmcExp(m, cp[0]);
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
    var tmpl = [layui.util.escape(d.d.name), parseFee(d.d.fee)];
    if (d.d.mv) tmpl.push(hbadge('" lay-event="mv', '视频'));
    return tmpl.join(' ');
  }
  /**
   * 工具模板
   * @returns
   */
  function tmplTool() {
    return '<div class="layui-clear-space"><a class="layui-btn layui-btn-xs" lay-event="play"><i class="layui-icon layui-icon-play"></i>播放</a><a class="layui-btn layui-btn-xs layui-bg-blue" lay-event="more">更多</a><a class="layui-btn layui-btn-xs" lay-event="show">详情</a></div>';
  }

  /**
   * 渲染数据
   * @param {pls.cParam<pls.TabData>} cp
   * @param {number} mi
   */
  function renderData(cp, mi) {
    dlist = cp[0];
    dindx = cp[1];
    if (mi != -1) layer.msg('进入列表：' + mlist[mi].name);
    var data = dlist.map(function (d, i) {
      return {
        /**index */
        n: i + 1,
        /**mid */
        i: d.m,
        /**artist */
        r: d.ar
          .map(function (ar) {
            return ar.name;
          })
          .join('、'),
        /**album */
        l: d.al.name,
        /**interval */
        t: d.t || formatTime(d.dt),
        /**raw */
        d,
      };
    });
    table.render({
      elem: '#data',
      cols: [
        [
          { type: 'checkbox' },
          { field: 'n', title: '#', width: 60, sort: true },
          {
            title: '来源', //<i class="layui-icon layui-icon-website"></i>
            width: 66,
            templet: /**@type {any} */ (tmplSource),
          },
          { field: 'i', title: 'ID', width: 126 },
          {
            title: '歌名',
            minWidth: 160,
            templet: /**@type {any} */ (tmplName),
          },
          { field: 'r', title: '歌手', minWidth: 160 },
          { field: 'l', title: '专辑', minWidth: 160 },
          { field: 't', title: '时长', width: 66 },
          { title: '操作', width: 175, templet: tmplTool },
        ],
      ],
      data: data,
      page: true,
    });
    // 绑定事件
    table.on('tool(data)', function (obj) {
      var d = /**@type {typeof data[number]} */ (obj.data);
      switch (obj.event) {
        case 'play':
          // 解析播放
          open(['../outer/#/url', d.d.s, d.i].join('/'));
          return;
        case 'show':
          // 查看详情
          showScheme({ s: d.d.s, i: d.d.m }, d.d);
          return;
        case 'mv':
          // 视频播放
          open(['../outer/#/mov', d.d.s, d.d.mv].join('/'));
          return;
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
                title: '移除',
                id: 'del',
              },
            ],
            click: function (e) {
              switch (e.id) {
                case 'add':
                  lxspls.show(d.d);
                  return;
                case 'del':
                  lxspls.uiDelData(
                    mlist,
                    mi,
                    dlist,
                    dindx,
                    d.n - 1,
                    function () {
                      renderData(cp, mi);
                    },
                  );
                  return;
              }
            },
            align: 'right',
          });
          return;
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
  window.refresh = refresh;
  // @ts-ignore
  window.lxplsm = function () {
    log(mlist, mindx, dlist, dindx);
  };

  lxspls.use(refresh);
});
