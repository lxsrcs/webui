layui.use(function () {
  var head = '[lxplsm]',
    table = layui.table,
    dropdown = layui.dropdown,
    upload = layui.upload,
    util = layui.util;

  log(head, 'LX-Source Playlist Manager v251206 (r260102)');

  var base = ((typeof api === 'string' && api) || '../') + 'api/v0/';
  var player = document.getElementById('player');
  var ap;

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
      '<div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    for (var i = 0; i < mlist.length; i++) {
      var l = mlist[i];
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
        String(i),
        '"><span class="layui-font-black">',
        util.escape(l.name),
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
      elem: $('#meta .layui-panel[data-id]'),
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
    var tmpl = [util.escape(d.d.name), parseFee(d.d.fee)];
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
    tmpl.push('</div>');
    return tmpl.join('');
  }

  /**
   * 渲染数据
   * @param {pls.cParam<pls.TabData>} cp
   * @param {number} mi
   */
  function renderData(cp, mi) {
    dlist = cp[0];
    dindx = cp[1];
    if (mi != -1) layer.msg('载入「' + util.escape(mlist[mi].name + '」'));
    var data = dlist.map(function (d, i) {
      return {
        /**index */
        // n: i + 1,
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
          { type: 'numbers', title: '#', width: 56 },
          {
            title: '来源', //<i class="layui-icon layui-icon-website"></i>
            width: 66,
            templet: /**@type {any} */ (tmplSource),
          },
          {
            field: 'i',
            title: '<i class="layui-icon layui-icon-note"></i> ID',
            width: 126,
          },
          {
            title: '<i class="layui-icon layui-icon-music"></i> 歌名',
            minWidth: 160,
            templet: /**@type {any} */ (tmplName),
          },
          {
            field: 'r',
            title: '<i class="layui-icon layui-icon-username"></i> 歌手',
            minWidth: 160,
          },
          {
            field: 'l',
            title: '<i class="layui-icon layui-icon-read"></i> 专辑',
            minWidth: 160,
          },
          {
            field: 't',
            title: '时长', //<i class="layui-icon layui-icon-time"></i>
            width: 66,
          },
          {
            title: '<i class="layui-icon layui-icon-util"></i> 操作',
            width: 175,
            templet: tmplTool,
          },
        ],
      ],
      data: data,
      height: 518,
      toolbar: tmplToolbar(),
      defaultToolbar: ['filter', 'exports'],
    });
    // 绑定事件
    table.on('tool(data)', function (obj) {
      var d = /**@type {typeof data[number]} */ (obj.data);
      // log(head, 'debug-obj:', obj);
      switch (obj.event) {
        case 'play':
          // 解析播放
          open(['../outer/#/url', d.d.s, d.i].join('/'));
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
                  if (mi !== -1)
                    lxspls.uiDelData(
                      [d.d],
                      /**@type {number} */ (mlist[mi].i),
                      updt,
                    );
                  else updt();
                  break;
              }
            },
            align: 'right',
          });
          break;
      }
    });
    table.on('toolbar(data)', function (obj) {
      var d =
        /**@type {(typeof data[number]&Layui.TableColumnOptionsForTemplet)[]} */ (
          table.checkStatus(/**@type {string} */ (obj.config.id)).dataCache
        );
      switch (obj.event) {
        case 'play':
          if (ap) ap.destroy();
          if (d.length === 0) break;

          var key = localStorage.getItem(skey);
          function withKey(/**@type {string[]} */ p) {
            p[p.length - 1] += key
              ? '?jmp&key=' + encodeURIComponent(key)
              : '?jmp';
            return base + p.join('/');
          }
          // @ts-ignore
          ap = new APlayer({
            container: player,
            lrcType: 3,
            audio: d.map(function (v) {
              return {
                name: v.d.name,
                artist: v.r + ' - ' + v.l,
                url: withKey(['url', v.d.s, v.i, '320k']),
                cover: withKey(['pic', v.d.s, v.i, 's']),
                lrc: withKey(['lrc', v.d.s, v.i, '']),
              };
            }),
          });
          if (navigator.mediaSession) {
            ap.on('loadstart', function () {
              var v = d[ap.list.index];
              navigator.mediaSession.metadata = new MediaMetadata({
                title: v.d.name,
                artist: v.r,
                album: v.l,
                artwork: [
                  {
                    src: withKey(['pic', v.d.s, v.i, 's']),
                    sizes: '256x256',
                    type: 'image/jpg',
                  },
                  {
                    src: withKey(['pic', v.d.s, v.i, 'm']),
                    sizes: '512x512',
                    type: 'image/jpg',
                  },
                  {
                    src: withKey(['pic', v.d.s, v.i, 'l']),
                    sizes: '1024x1024',
                    type: 'image/jpg',
                  },
                ],
              });
            });
            navigator.mediaSession.setActionHandler(
              'previoustrack',
              function () {
                ap.skipBack();
              },
            );
            navigator.mediaSession.setActionHandler('nexttrack', function () {
              ap.skipForward();
            });
          }
          ap.play();
          window.ap = ap;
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
    log(mlist, mindx, dlist, dindx);
  };

  util.on({
    refresh,
    droptab: function () {
      layer.confirm(
        '确认清空数据库？此操作不可逆！',
        { icon: 3, title: '警告' },
        function (li) {
          lxspls.drop();
          layer.close(li);
        },
      );
    },
  });

  lxspls.use(refresh);
});
