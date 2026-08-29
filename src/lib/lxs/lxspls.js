// IE Polyfill
if (!IDBObjectStore.prototype.getAll)
  // @ts-ignore
  IDBObjectStore.prototype.getAll = function (query, count) {
    var out = {};
    var cur = this.openCursor(query !== void 0 ? query : null);
    var all = [];
    cur.onsuccess = function () {
      var res = cur.result;
      if (res) {
        all.push(res.value);
        // !(count && all.length >= count))
        if (!count || all.length < count) return res.continue();
      }
      out.result = all;
      if (out.onsuccess) out.onsuccess();
    };
    cur.onerror = function () {
      out.error = cur.error;
      if (out.onerror) out.onerror();
    };
    return out;
  };

// [251220] 原生驱动 (*v*)!
/**LX-Source Playlist Driver */
var lxspls = (function () {
  var // 常量
    id = 'lxspls',
    idx = 'i',
    head = '[' + id + ']',
    impl = '误入兼容模式，请尝试刷新页面';
  var // 表名
    tab_meta = 'pls_meta',
    tab_data = 'pls_data',
    tab_sort = 'pls_sort';
  var // 常量
    /**@type {IDBTransactionMode} */ RO = 'readonly',
    /**@type {IDBTransactionMode} */ RW = 'readwrite';
  var // 别名（便于压缩）
    escape = layui.util.escape,
    layer = layui.layer;

  log(head, 'LX-Source Playlist Driver v251220 (r260124)');

  var /**@type {IDBDatabase?} */ db;
  var /**@type {JQuery.Deferred<IDBDatabase?>} */ pm; // 兼容!!!

  // 状态
  //
  // !pm ?
  //   未调用懒加载（r260124+ 必须使用 use 加载）
  // :
  // resolve(db|null):
  //   初始化完成
  //   db ?
  //     使用 IndexedDB 数据库
  //   : 使用 LocalStorage 兼容模式（暂未实现）
  //
  // reject(err|null):
  //   无法继续使用的错误
  //
  //   case 'closed':
  //     数据库已关闭，需要刷新页面重新加载
  //   default:
  //     初始化错误
  //

  /**关闭连接 */
  function close() {
    if (db) {
      db.close();
      db = null;
      pm = $.Deferred().reject('closed');
    }
  }

  /**
   * 初始化连接
   * @param {(db:IDBDatabase?)=>void} [cb]
   */
  function init(cb) {
    var op = indexedDB.open(id);

    // 失败
    op.onerror = function () {
      // layer.msg(head + ' 无法连接数据库: ' + String(op.error));
      layer.alert(head + ' 无法连接数据库: ' + String(op.error), {
        title: '错误',
        icon: 2,
      });
      pm.reject(op.error);
    };
    // 成功
    op.onsuccess = function () {
      log(head, '已连接数据库');
      // 非首次加载
      if (!db) {
        db = op.result;
        if (cb) cb(db);
        pm.resolve(db);
      }
    };
    // 建表
    op.onupgradeneeded = function (ev) {
      db = op.result;

      if (ev.oldVersion === 0) {
        // TABLE 'pls_meta'
        // 播放列表信息
        var meta = db.createObjectStore(tab_meta, {
          keyPath: idx,
          autoIncrement: true,
        });
        // TABLE 'pls_data'
        // 所有歌曲数据
        var data = db.createObjectStore(tab_data, {
          keyPath: idx,
          autoIncrement: true,
        });
        // TABLE 'pls_sort'
        // 列表歌曲排序
        db.createObjectStore(tab_sort);

        meta.createIndex(idx, 'id', { unique: true });
        data.createIndex(idx, ['m', 's'], { unique: true });
      }

      log(head, '数据表初始化完成');

      // 同步啊同步 X_X
      var pd = 0;
      function end() {
        if (pd) return pd--;
        dbNewList(
          newList('userlist', '默认收藏'),
          function () {
            if (cb) cb(db);
            pm.resolve(db);
          },
          function (err) {
            pm.reject(err);
          },
        );
      }
      // 先显示教程提示，关闭后再执行回调操作
      layer.alert(
        '<b>看来是新用户呢 (≧∇≦)ﾉ<br>推荐阅读教程以获得最佳使用体验</b><br>LX-Source Playlist 本地列表系统',
        { title: '提示', icon: 3, end },
        function () {
          pd++; // 注：cancel 事件在 点击空白区域 或 互斥关闭 时不会触发，只能用 end 手动同步
          tips(end);
        },
      );
    };
    // 阻塞
    op.onblocked = function () {
      close();
      layer.msg('数据库被阻塞，请尝试关闭其它标签页，刷新重试');
    };
  }

  /**
   * 使用教程
   * @param {Layui.LayerCallbackEnd} [end]
   */
  function tips(end) {
    layer.alert(
      '🐛 <b>LX-Source Playlist 本地列表系统</b><br><br>&emsp;一个<del>高性能</del>、高度兼容 LX-Music 的 <b>本地</b> 播放列表系统，让您可以随时播放喜欢的音乐并在多端之间快速迁移。<br><br><b>日常使用：</b><br>&emsp;Outer 解析链接或详情时 点击标签中的 <span class="layui-badgegray layui-badge-rim">收藏</span> 就可以将当前歌曲添加到列表啦！<br><br><b>列表管理：</b><br>&emsp;认准 <a href="../pls/" target="_blank"><code>/pls/</code></a> 路径，多数操作都要在这里进行<br><br>——Zxwy 2026-01-24',
      { title: '使用教程', end },
    );
  }

  /**
   * 异步连接
   * 适用于初始化阶段，不确定是否连接完成的场景
   * @param {(db:IDBDatabase?)=>void} cb
   */
  function use(cb) {
    if (pm) {
      // 部分环境没有 finally
      if (cb)
        pm.done(function () {
          cb(db);
        }).fail(function (err) {
          layer.alert(head + ' 数据库异常: ' + String(err), {
            title: '错误',
            icon: 2,
          });
        });
    } else {
      // 懒加载连接数据库
      pm = $.Deferred();
      // @ts-ignore
      if (indexedDB && !(typeof plsfallback === 'boolean')) {
        init(cb);
      } else {
        log(head, '正在使用兼容实现，可能导致性能下降');
        pm.resolve();
      }
    }
  }

  /**删库跑路 */
  function drop() {
    if (db) {
      // IndexedDB
      close();
      var li = layer.load(2);
      var op = indexedDB.deleteDatabase(id);
      op.onsuccess = function () {
        layer.close(li);
        layer.msg('缓存清除成功，刷新页面重新载入！');
        // pm = $.Deferred();
        // init();
      };
      op.onerror = function () {
        layer.msg(head + ' 无法删除数据库: ' + String(op.error));
      };
    } else {
      // LocalStorage
      [tab_meta, tab_data, tab_sort].forEach(function (tab) {
        localStorage.removeItem(tab);
      });
    }
  }

  function errImpl() {
    layer.msg(impl);
  }

  // 功能区

  /**
   * 列表排序
   * @param {{i:number}[]} list
   * @param {number[]} indx
   */
  function sortList(list, indx) {
    if (list.length > 1) {
      var map = {};
      for (var i = 0; i < indx.length; i++) {
        map[indx[i]] = i;
      }
      list.sort(function (a, b) {
        var ia = map.hasOwnProperty(a.i) ? map[a.i] : Number.POSITIVE_INFINITY;
        var ib = map.hasOwnProperty(b.i) ? map[b.i] : Number.POSITIVE_INFINITY;
        return ia - ib;
      });
    }
    // 不同步时重建索引（以 list 为主）
    if (list.length !== indx.length) {
      // indx.length = 0;
      // indx.push(
      //   ...list.map(function (v) {
      //     return v.i;
      //   }),
      // );

      indx.length = list.length;
      for (var i = 0; i < list.length; i++) {
        indx[i] = list[i].i;
      }

      // indx.push.apply(
      //   indx,
      //   list.map(function (v) {
      //     return v.i;
      //   }),
      // );
    }
    return [list, indx];
  }

  /**
   * 获取列表信息
   * typedef {[pls.TabMeta[],pls.TabSort]} p
   * @param {(cp:pls.cParam<pls.TabMeta>)=>void} cb
   */
  function getList(cb) {
    /**@param {pls.cParam<pls.TabMeta>} v */
    function mod(v) {
      // 列表排序
      // @ts-ignore
      sortList(v[0], v[1]);
      cb(v);
    }
    if (db) {
      // IndexedDB
      var tx = db.transaction([tab_meta, tab_sort], RO);

      var meta = tx.objectStore(tab_meta);
      var sort = tx.objectStore(tab_sort);

      var r1 = meta.getAll();
      // var v0 = [];
      // if (typeof meta.getAll === 'function') {
      //   var r1 = meta.getAll();
      //   r1.onsuccess = function () {
      //     var o = r1.result;
      //     if (o) v0 = o;
      //   };
      // } else {
      //   var r0 = meta.openCursor();
      //   r0.onsuccess = function () {
      //     var c = r0.result;
      //     if (c) {
      //       v0.push(c.value);
      //       c.continue();
      //     }
      //   };
      // }
      // 注：自增主键从 1 开始，所以用 0 作为元数据的键
      var r2 = sort.get(0);

      tx.oncomplete = function () {
        var v = [r1.result || [], r2.result || []];
        // @ts-ignore
        mod(v);
      };
      withErr(tx);
    } else {
      // LocalStorage
      errImpl();

      // var tab = [tab_meta, tab_sort].map(function (tab) {
      //   var v = localStorage.getItem(tab);
      //   return (v && JSON.parse(v)) || [];
      // });
      // // 注入伪索引
      // tab[0].map(function (v, i) {
      //   v.i = i;
      //   return v;
      // });
      // // @ts-ignore
      // mod(tab);
    }
  }

  var nullMid = {
    s: 'lx',
    m: '-',
    ref: [],

    id: '-',
    name: '数据丢失',
    ar: [
      {
        id: '-',
        name: '数据丢失',
      },
    ],
    al: {
      id: '-',
      name: '数据丢失',
      covr: '',
    },
    dt: 0,
    mv: '',
    fee: 64,
    file: [],
  };

  /**
   * 获取列表数据
   * @param {number} i 列表索引
   * @param {(cp:pls.cParam<pls.TabData>)=>void} cb
   */
  function getData(i, cb) {
    if (db) {
      var tx = db.transaction([tab_data, tab_sort], RO);

      var data = tx.objectStore(tab_data);
      var sort = tx.objectStore(tab_sort);

      var /**@type {pls.TabSort} */ indx;
      var /**@type {pls.TabData[]} */ list;

      var r1 = sort.get(i);
      r1.onsuccess = function () {
        indx = r1.result || [];
        list = new Array(indx.length);
        if (indx.length === 0) return;

        // 数据量过大时使用范围查询
        if (indx.length > 30) {
          // 0. 构建反查映射 [Key]Index
          var map = {};
          for (var i = 0; i < indx.length; i++) {
            map[indx[i]] = i;
          }

          // 1. splitToRanges 合并范围
          var sorted = indx.slice().sort(function (a, b) {
            return a - b;
          });
          var ranges = /**@type {([number,number]|number)[]} */ ([]);

          var start = sorted[0];
          var prev = sorted[0];

          for (var i = 1; i < sorted.length; i++) {
            var k = sorted[i];
            if (k === prev + 1) {
              // still continuous
              prev = k;
            } else {
              // break range
              if (start === prev) ranges.push(prev);
              else ranges.push([start, prev]);
              start = k;
              prev = k;
            }
          }
          if (start === prev) ranges.push(prev);
          else ranges.push([start, prev]);
          // log(head, 'debug-range', ranges);

          // 2. 查询
          ranges.forEach(function (v) {
            var range = Array.isArray(v) ? IDBKeyRange.bound(v[0], v[1]) : IDBKeyRange.only(v);

            var r2 = data.getAll(range);
            r2.onsuccess = function () {
              (r2.result || []).forEach(function (/**@type {pls.TabData} */ d) {
                list[map[d.i]] = d;
              });
            };
          });

          // 3. 补全
          // for (var i = 0; i < list.length; i++) {
          //   if (!list[i]) list[i] = nullMid;
          // }
        } else
          indx.forEach(function (v, j) {
            var r2 = data.get(v);
            r2.onsuccess = function () {
              // midNull
              list[j] = r2.result || nullMid;
            };
          });
      };

      tx.oncomplete = function () {
        // 好像不用排了
        cb([list, indx]);
        // @ts-ignore
        // cb(sortList(list, indx));
      };
      withErr(tx);
    } else errImpl();
  }

  /**
   * 新建列表
   * @param {string} type
   * @param {string} name
   * @returns {pls.TabMeta}
   */
  function newList(type, name) {
    return {
      id: type + '_' + String(Date.now()),
      name,
      // list: [],
    };
  }

  /**
   * 错误处理
   * @param {IDBTransaction} tx
   */
  function withErr(tx) {
    tx.onerror = function () {
      layer.msg('事务失败：' + String(tx.error));
    };
    // tx.commit();
  }

  /**
   * 渲染列表
   * @param {pls.TabMeta[]} list
   * @param {pls.TabData} [m]
   */
  function render(list, m) {
    var tmpl = [
      '<div class="layui-fluid"><div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      tmpl.push('<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="');
      var c = m && m.ref && m.ref.includes(/**@type {number} */ (l.i));
      if (c) tmpl.push('#');
      tmpl.push(
        String(i),
        '"><span class="layui-font-',
        c ? 'gray' : 'black',
        '">',
        escape(l.name),
        '</span></div></div>',
      );
    }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel"><span class="layui-font-red">新建列表</span></div></div></div></div>',
    );
    $('#' + id).html(tmpl.join(''));
  }
  /**
   * 渲染列表
   * @param {(pls.TabMeta&{i:number})[]} list
   * @param {pls.TabData?} m
   * @param {Element} e
   */
  function rende2(list, m, e) {
    var tmpl = [
      '<div class="layui-fluid plist"><div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      var c = m && m.ref && m.ref.includes(l.i);
      // 自增索引从 1 开始，负值表示已存在
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><button data-id="',
        String(c ? -l.i : l.i),
        '" class="layui-btn layui-btn-sm layui-btn-primary layui-btn-fluid layui-font-black',
        c ? ' layui-btn-disabled' : '',
        '">',
        escape(l.name),
        '</button></div>',
      );
    }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><button class="layui-btn layui-btn-sm layui-btn-primary layui-btn-fluid layui-font-red">新建列表</button></div></div></div>',
    );
    e.innerHTML = tmpl.join('');
  }

  /**
   * 数据合并
   * @param {{s:lxs.Plat,i:string}} f
   * @param {lxs.IMusicInfo} mid
   * @returns {pls.TabData}
   */
  function mid2data(f, mid) {
    return Object.assign(
      {
        s: f.s,
        m: f.i,
        t: formatTime(mid.dt),
        ref: [],
      },
      mid,
    );
  }

  /**
   * 添加歌曲到列表（弃用）
   * @param {pls.TabData} mid
   */
  function show(mid) {
    if (db) {
      // 查询阶段只读
      var tx = db.transaction([tab_meta, tab_data, tab_sort], RO);

      var meta = tx.objectStore(tab_meta);
      var data = tx.objectStore(tab_data);
      var sort = tx.objectStore(tab_sort);

      var /**@type {pls.TabData} */ item;

      // 检索记录是否存在
      if (layer.ie) {
        // 兼容 IE: 游标查找
        var r0 = data.openCursor();
        r0.onsuccess = function () {
          var c = r0.result;
          if (c) {
            var v = c.value;
            if (v && v.m === mid.m && v.s === mid.s) {
              item = v;
            } else c.continue();
          }
        };
      } else {
        var r1 = data.index(idx).get([mid.m, mid.s]);
        r1.onsuccess = function () {
          item = r1.result;
        };
      }
      // 列出播放列表
      var r2 = meta.getAll();
      // 获取列表顺序
      var r3 = sort.get(0);

      tx.oncomplete = function () {
        // 列表排序
        var /**@type {pls.TabMeta[]} */ list = r2.result;
        var /**@type {pls.TabSort} */ indx = r3.result;
        if (list) {
          if (indx && list.length === indx.length) {
            if (indx.length > 1) {
              var map = {};
              for (var i = 0; i < list.length; i++) {
                map[list[i].i] = i;
                // var v = list[i];
                // map[v.i] = v;
              }
              list = indx.map(function (i) {
                return list[map[i]];
              });
            }
          } else {
            // 未同步重建排序
            indx = list.map(function (v) {
              return /**@type {number} */ (v.i);
            });
          }
        } else {
          list = [];
        }

        function update() {
          render(list, item);
        }

        // 弹窗选择
        layer.open({
          type: 1,
          title: '添加 <span class="layui-font-blue">' + escape(mid.name) + '</span> 到...',
          area: ['420px', '240px'],
          id,
          success: function (_, li) {
            if (innerWidth < 520) layer.full(li);
            render(list, item);
            $('#' + id).on('click contextmenu', '.layui-panel', function (e) {
              var ck = e.type === 'click';
              if (!ck) e.preventDefault();
              var id = $(this).data('id');
              // if (ck) {
              //   // 左键
              //   if (id !== void 0) {
              //   }
              // } else {
              //   // 右键
              //   if (id !== void 0) {
              //   }
              // }
              if (id !== void 0) {
                // console.log(head, `debug-id:`, id, typeof id);
                var x = String(id).startsWith('#');
                var i = Number(x ? id.substring(1) : id);
                if (!(isFinite(i) && i < list.length)) {
                  layer.msg('数据解析异常');
                  return;
                }
                // 普通列表
                if (ck) {
                  // 左键添加
                  if (db) {
                    if (x) {
                      layer.msg('数据已存在');
                      return;
                    }
                    var il = /**@type {number} */ (list[i].i);

                    var tx = db.transaction([tab_data, tab_sort], RW);
                    var data = tx.objectStore(tab_data);
                    var sort = tx.objectStore(tab_sort);

                    // if (item) {
                    //   item.ref.push(il);
                    // } else {
                    //   item = mid;
                    //   item.ref = [il];
                    // }
                    if (!item) {
                      item = mid;
                    }
                    item.ref.push(il);

                    var r1 = data.put(item);
                    r1.onsuccess = function () {
                      item.i = /**@type {number} */ (r1.result);

                      var r2 = sort.get(il);
                      r2.onsuccess = function () {
                        var /**@type {pls.TabSort} */ indx = r2.result || [];
                        indx.unshift(/**@type {any} */ (item.i));

                        sort.put(indx, il);
                      };
                    };

                    uiBind(tx, li, update);
                  } else errImpl();
                } else {
                  // 右键删除
                  uiDelList(list, indx, i, update);
                }
              } else {
                // 新建列表
                if (ck) {
                  // 左键新建
                  uiNewList(list, indx, update);
                } else {
                  // 右键清空
                  layer.confirm('你真的想要移除 <b>所有列表</b> 吗？', { icon: 3 }, function (li) {
                    errImpl();
                    layer.close(li);
                  });
                }
              }
            });
          },
        });
      };
      withErr(tx);
    } else errImpl();
  }

  /**
   * 绑定完成事件
   * @param {IDBTransaction} tx
   * @param {number} li
   * @param {()=>void} cb
   */
  function uiBind(tx, li, cb) {
    tx.oncomplete = function () {
      cb();
      layer.close(li);
      layer.msg('操作成功');
    };
    withErr(tx);
  }

  /**
   * 新建列表
   * @param {pls.TabMeta[]} list
   * @param {pls.TabSort} indx
   * @param {()=>void} cb
   */
  function uiNewList(list, indx, cb) {
    layer.prompt({ title: '新建播放列表', placeholder: '你想起啥名...' }, function (name, li) {
      if (name) {
        if (db) {
          var tx = db.transaction([tab_meta, tab_sort], RW);

          var meta = tx.objectStore(tab_meta);
          var sort = tx.objectStore(tab_sort);

          var nl = newList('userlist', name);
          var r1 = meta.add(nl);
          r1.onsuccess = function () {
            nl.i = /**@type {number} */ (r1.result);
            list.push(nl);
            indx.push(/**@type {number} */ (nl.i));

            sort.put(indx, 0);
          };

          uiBind(tx, li, cb);
        } else errImpl();
      }
    });
  }
  /**
   * 删除列表
   * @param {pls.TabMeta[]} list
   * @param {pls.TabSort} indx
   * @param {number} i 要删除的列表索引（非 ID）
   * @param {()=>void} cb 通常为渲染函数
   */
  function uiDelList(list, indx, i, cb) {
    var il = list[i];
    layer.confirm('你真的想要移除「' + escape(il.name) + '」吗？', { icon: 3 }, function (li) {
      if (db) {
        var tx = db.transaction([tab_meta, tab_data, tab_sort], RW);

        var meta = tx.objectStore(tab_meta);
        var data = tx.objectStore(tab_data);
        var sort = tx.objectStore(tab_sort);

        // 清理缓存
        list.splice(i, 1);
        indx.splice(i, 1);
        // 删除列表
        meta.delete(/**@type {number} */ (il.i));
        sort.put(indx, 0);
        // 清理数据
        var r1 = sort.get(/**@type {number} */ (il.i));
        r1.onsuccess = function () {
          var /**@type {pls.TabSort} */ indx = r1.result || [];
          indx.forEach(function (dk) {
            var r2 = data.get(dk);
            r2.onsuccess = function () {
              var /**@type {pls.TabData} */ item = r2.result;
              if (item) {
                // 检查引用
                for (var k = item.ref.length - 1; k >= 0; k--) {
                  if (
                    !list.some(function (m) {
                      return m.i === item.ref[k];
                    })
                  ) {
                    item.ref.splice(k, 1);
                  }
                }
                // 删除空引用的数据
                if (item.ref.length === 0) data.delete(dk);
                else data.put(item); // 记得回写
              }
            };
          });
          sort.delete(/**@type {number} */ (il.i));
        };

        uiBind(tx, li, cb);
      } else errImpl();
    });
  }
  /**
   * 重命名列表
   * @param {pls.TabMeta[]} list
   * @param {number} i 要删除的列表索引（非 ID）
   * @param {()=>void} cb 通常为渲染函数
   */
  function uiRenList(list, i, cb) {
    var il = list[i];
    layer.prompt(
      { title: '重命名列表', value: il.name, placeholder: il.name },
      function (name, li) {
        if (name && name !== il.name) {
          if (db) {
            var tx = db.transaction(tab_meta, RW);

            var meta = tx.objectStore(tab_meta);

            il.name = name;
            meta.put(il);

            uiBind(tx, li, cb);
          } else errImpl();
        }
      },
    );
  }
  /**
   * 删除数据
   * @param {pls.TabMeta[]} mlist
   * @param {number} mi 元数据索引
   * @param {pls.TabData[]} dlist
   * @param {pls.TabSort} dindx
   * @param {number} di 要删除的数据索引（非 ID）
   * @param {()=>void} cb 通常为渲染函数
   */
  function _uiDelData(mlist, mi, dlist, dindx, di, cb) {
    // log('ml', mlist, 'mi', mi, 'dl', dlist, 'dix', dindx, 'di', di);
    var il = dlist[di];
    layer.confirm('确认删除「' + escape(il.name) + '」吗？', { icon: 3 }, function (li) {
      if (mi !== -1) {
        if (db) {
          var tx = db.transaction([tab_data, tab_sort], RW);

          var data = tx.objectStore(tab_data);
          var sort = tx.objectStore(tab_sort);

          // 清理缓存
          dlist.splice(di, 1);
          dindx.splice(di, 1);
          // 删除索引
          var im = /**@type {number} */ (mlist[mi].i);
          sort.put(dindx, im);
          // 清理数据
          if (il.i !== void 0) {
            // fixref
            for (var k = il.ref.length - 1; k >= 0; k--) {
              if (
                !mlist.some(function (m) {
                  return m.i === il.ref[k];
                }) ||
                il.ref[k] === im // 从当前列表中解除引用
              ) {
                il.ref.splice(k, 1);
              }
            }
            // 删除空引用的数据
            if (il.ref.length === 0) data.delete(/**@type {number} */ (il.i));
            else data.put(il); // 记得回写
          }

          uiBind(tx, li, cb);
        } else errImpl();
      } else {
        // layer.msg('超出边界外，不在列表中');
        dlist.splice(di, 1);
        cb();
      }
    });
  }
  /**
   * 添加数据
   * @param {pls.TabData[]} ds
   */
  function uiAddData(ds) {
    if (db) {
      var li = layer.load(2);
      var tx = db.transaction([tab_meta, tab_data, tab_sort], RO);

      var meta = tx.objectStore(tab_meta);
      var data = tx.objectStore(tab_data);
      var sort = tx.objectStore(tab_sort);

      // 检索已有数据
      if (layer.ie) {
        // IE 兼容索引模式，遍历查找
        var /**@type {Record<string,number>} */ map = {};
        // for (var i = 0; i < ds.length; i++) {
        //   var d = ds[i];
        //   map[d.m + d.s] = i;
        // }

        var p0 = 0; // Key 查找计数
        var pd = 0; // Map 元素计数

        function byIdx() {
          // var pd = ds.length;
          // log(head, 'debug-ie-pd', pd);
          var r0 = data.openCursor();
          r0.onsuccess = function () {
            var c = r0.result;
            if (c) {
              var /**@type {pls.TabData} */ d = c.value;
              if (d) {
                var i = map[d.m + d.s];
                if (i !== void 0) {
                  // log(head, 'debug-ie-idx', i, d);
                  var w = ds[i];
                  w.i = d.i;
                  w.ref = d.ref;
                  mergeData(w, d);
                  pd--;
                }
              }
              if (pd) c.continue();
            }
          };
        }
        // 优化：先按 Key 查找
        ds.forEach(function (d, i) {
          if (d.i) {
            p0++;
            var r0 = data.get(d.i);
            r0.onsuccess = function () {
              // if (r0.result) ds[i] = r0.result;
              // log(head, 'debug-ie-each', i, r0.result);
              if (!r0.result) {
                d.i = void 0; // 数据库中已删除，置空 Key
                map[d.m + d.s] = i; // 放入待查找索引
                pd++;
              }
              // p0-1=0 && pd!=0 继续索引查找
              if (!--p0 && pd) byIdx();
            };
          } else {
            map[d.m + d.s] = i;
            pd++;
          }
        });
        if (!p0 && pd) byIdx(); // 考虑全部没有 Key 的情况
      } else {
        var didx = data.index(idx);
        ds.forEach(function (d, i) {
          // 按索引查询数据
          function byIdx() {
            var r1 = didx.get([d.m, d.s]);
            r1.onsuccess = function () {
              // 智能补全
              var v = /**@type {pls.TabData} */ (r1.result);
              if (v) {
                var w = ds[i];
                w.i = v.i;
                w.ref = v.ref;
                mergeData(w, v);
              }
            };
          }
          if (d.i) {
            // 验证 Key 是否存在
            var r0 = data.getKey(d.i);
            r0.onsuccess = function () {
              if (!r0.result) {
                d.i = void 0;
                byIdx();
              }
            };
          } else byIdx();
        });
      }
      // 列出播放列表
      var r2 = meta.getAll();
      // 获取列表顺序
      var r3 = sort.get(0);

      tx.oncomplete = function () {
        layer.close(li);
        // 列表排序
        var /**@type {(pls.TabMeta&{i:number})[]} */ list = r2.result || [];
        var /**@type {pls.TabSort} */ indx = r3.result || [];
        sortList(list, indx);

        // 弹窗提示
        layer.open({
          type: 1,
          title:
            '添加 <span class="layui-font-blue">' +
            (ds.length === 1 ? escape(ds[0].name) : '已选的 ' + String(ds.length) + ' 首歌曲') +
            '</span> 到...',
          area: ['420px', '240px'],
          success: function (lo, li) {
            if (innerWidth < 520) layer.full(li);
            // 获取 layui-layer-content 元素
            var lc = lo[0].children[1];
            // log(lc, ds);

            // 更新/渲染视图
            function update() {
              rende2(list, ds.length === 1 ? ds[0] : null, lc);
            }
            update();

            $(lc).on('click', 'button', function () {
              var did = $(this).attr('data-id');
              // log(head, 'debug:', '', k);

              if (did !== void 0) {
                var k = Number(did);
                if (!isFinite(k)) {
                  layer.msg('数据解析异常');
                  return;
                }
                if (k < 0) {
                  layer.msg('数据已存在');
                  return;
                }

                if (db) {
                  // 添加/过滤列表引用
                  var /**@type {pls.TabData[]} */ df = [];
                  for (var i = 0; i < ds.length; i++) {
                    var d = ds[i];
                    // 排除已存在数据
                    if (!d.ref.includes(k)) {
                      d.ref.push(k);
                      df.push(d);
                    }
                  }
                  if (df.length === 0) {
                    layer.msg('无可添加数据');
                    return;
                  }

                  var l2 = layer.load(2);
                  var tx = db.transaction([tab_data, tab_sort], RW);

                  var data = tx.objectStore(tab_data);
                  var sort = tx.objectStore(tab_sort);

                  // WaitGroup 手动计数
                  var pending = df.length;

                  function final() {
                    // 获取列表索引
                    var r2 = sort.get(k);
                    r2.onsuccess = function () {
                      // 添加列表索引
                      var /**@type {pls.TabSort} */ indx = r2.result || [];
                      indx.unshift.apply(
                        indx,
                        df.map(function (d) {
                          return d.i;
                        }),
                      );

                      sort.put(indx, k); // 记得回写
                    };
                  }

                  // 添加到数据库
                  df.forEach(function (d) {
                    var r1 = data.put(d);
                    r1.onsuccess = function () {
                      d.i = /**@type {number} */ (r1.result);

                      if (--pending === 0) final();
                    };
                  });

                  uiBind(tx, li, function () {
                    layer.close(l2);
                  });
                } else errImpl();
              } else uiNewList(list, indx, update);
            });
          },
        });
      };
      withErr(tx);
    } else errImpl();
  }
  /**
   * 删除数据
   * @param {pls.TabData[]} ds 请确保所有传入数据包含 i 字段
   * @param {number} k 所在列表 Key
   * @param {()=>void} [cb] 完成回调
   */
  function uiDelData(ds, k, cb) {
    layer.confirm(
      '确认移除 <span class="layui-font-blue">' +
        (ds.length === 1 ? escape(ds[0].name) : '已选的 ' + String(ds.length) + ' 首歌曲') +
        '</span> 吗？',
      { icon: 3 },
      function (li) {
        if (db) {
          var l2 = layer.load(2);
          var tx = db.transaction([tab_data, tab_sort], RW);

          var data = tx.objectStore(tab_data);
          var sort = tx.objectStore(tab_sort);

          // 更新列表引用
          ds.forEach(function (d) {
            if (!d.i) return;
            // 解除列表引用
            var i = d.ref.indexOf(k);
            if (i !== -1) {
              d.ref.splice(i, 1);

              // 清除无引用数据
              if (d.ref.length === 0) data.delete(d.i);
              else data.put(d); // 记得回写
            }
          });

          // 获取列表索引
          var r2 = sort.get(k);
          r2.onsuccess = function () {
            // 删除列表索引
            var /**@type {pls.TabSort} */ indx = r2.result || [];
            var ids = ds
              .map(function (d) {
                return indx.indexOf(/**@type {number} */ (d.i));
              })
              .filter(function (i) {
                return i !== -1;
              })
              .sort(function (a, b) {
                return b - a;
              });
            if (ids.length === 0) return;
            for (var i = 0; i < ids.length; i++) {
              indx.splice(ids[i], 1); // 倒序删除
            }

            sort.put(indx, k); // 记得回写
          };

          uiBind(tx, li, function () {
            layer.close(l2);
            if (cb) cb();
          });
        } else errImpl();
      },
    );
  }
  /**
   * 更新索引
   * @param {pls.TabSort} ds 索引数据
   * @param {number} k 所在列表 Key
   * @param {()=>void} cb 完成回调
   */
  function dbSetSort(ds, k, cb) {
    if (db) {
      var tx = db.transaction(tab_sort, RW);

      var sort = tx.objectStore(tab_sort);

      var r1 = sort.get(k);
      r1.onsuccess = function () {
        // 长度检查防止未刷新丢数据还是很有必要的
        var s = r1.result;
        if (s) {
          if (s.length === ds.length) sort.put(ds, k);
          else layer.msg('数据长度有误，请重载列表再试！');
        } else layer.msg('列表不存在，请刷新重试！');
      };

      tx.oncomplete = function () {
        cb();
      };
      withErr(tx);
    } else errImpl();
  }
  /**
   * 更新数据（慎用）
   * @param {pls.TabData} d 原始数据（需自行处理索引）
   * @param {()=>void} cb 完成回调
   */
  function dbSetData(d, cb) {
    if (db) {
      var tx = db.transaction(tab_data, RW);

      var data = tx.objectStore(tab_data);

      var r1 = data.get(/**@type {number} */ (d.i));
      r1.onsuccess = function () {
        var /**@type {pls.TabData} */ s = r1.result;
        if (s) {
          d.ref = s.ref;
          data.put(d);
        } else layer.msg('数据不存在，请刷新重试！');
      };

      tx.oncomplete = function () {
        cb();
      };
      withErr(tx);
    } else errImpl();
  }
  /**
   * 导入数据
   * @param {[pls.TabMeta,pls.TabData[]]} d 列表数据
   */
  function dbImport(d) {
    return $.Deferred(function (pm) {
      if (db) {
        var d_meta = d[0];
        var d_list = d[1];
        var d_sort = /**@type {pls.TabSort} */ ([]);

        // Step1 查询列表是否已存在
        var tx = db.transaction([tab_meta, tab_sort], RO);
        var meta = tx.objectStore(tab_meta);
        var sort = tx.objectStore(tab_sort);
        var cur = meta.openCursor();
        cur.onsuccess = function () {
          var e = cur.result;
          if (e) {
            var /**@type {pls.TabMeta} */ v = e.value;
            if (v) {
              if (v.id === d_meta.id) {
                d_meta.i = v.i;
                // 取列表索引
                var r1 = sort.get(/**@type {number} */ (v.i));
                r1.onsuccess = function () {
                  d_sort = r1.result || [];
                };
              } else e.continue();
            }
          }
        };
        tx.oncomplete = function () {
          if (db) {
            function step3() {
              if (db) {
                // 创建索引
                var /**@type {Record<string,number>} */ map = {};
                for (var i = 0; i < d_list.length; i++) {
                  var v = d_list[i];
                  map[v.m + v.s] = i;
                }
                var pending = d_list.length;
                // 需要添加到列表头部的数据
                var ext = /**@type {pls.TabSort} */ ([]);

                // Step3 匹配合并数据
                var tx = db.transaction(tab_data, RW);

                var data = tx.objectStore(tab_data);

                function step4() {
                  // Step4 添加数据

                  // 此时剩余的未添加数据
                  for (var k in map) {
                    var v = d_list[map[k]];
                    if (v.i !== void 0) {
                      // 数据存在，但不在当前列表中
                      ext.push(v.i);
                    } else {
                      // 数据不存在
                      v.ref.push(/**@type {number} */ (d_meta.i));
                      var r = data.add(v);
                      var i = ext.push(-1) - 1; // 占位符
                      (function (v, r, i) {
                        r.onsuccess = function () {
                          v.i = /**@type {number} */ (r.result);
                          ext[i] = /**@type {number} */ (v.i);
                        };
                      })(v, r, i);
                    }
                  }
                }

                if (pending === 0) step4();
                else {
                  var r0 = data.openCursor();
                  r0.onsuccess = function () {
                    var cr = r0.result;
                    if (cr) {
                      var /**@type {pls.TabData} */ d = cr.value;
                      if (d) {
                        var k = d.m + d.s;
                        var i = map[k];
                        if (i !== void 0) {
                          // 差异补全，本地数据优先
                          mergeData(d, d_list[i]);
                          // 就地更新
                          if (
                            d.ref.some(function (v) {
                              return v === d_meta.i;
                            })
                          ) {
                            // 列表中已存在，从索引中删除
                            delete map[k];
                          } else {
                            // 列表中不存在，添加索引序号
                            d_list[i].i = d.i;
                            d.ref.push(/**@type {number} */ (d_meta.i));
                          }
                          cr.update(d);
                          if (--pending === 0) return step4();
                        }
                        cr.continue();
                      }
                    } else step4();
                  };
                }
                tx.oncomplete = function () {
                  if (ext.length) {
                    if (db) {
                      // Step5 保存索引
                      var tx = db.transaction(tab_sort, RW);

                      var sort = tx.objectStore(tab_sort);

                      d_sort.unshift.apply(d_sort, ext);
                      sort.put(d_sort, d_meta.i);

                      tx.oncomplete = function () {
                        pm.resolve();
                      };
                      tx.onerror = function () {
                        pm.reject(tx.error);
                      };
                    } else pm.reject(impl);
                  } else pm.resolve();
                };
                tx.onerror = function () {
                  pm.reject(tx.error);
                };
              } else pm.reject(impl);
            }
            // Step2 列表不存在时创建
            if (d_meta.i === void 0) {
              dbNewList(d_meta, step3, function () {
                pm.reject(tx.error);
              });
            } else step3();
          } else pm.reject(impl);
        };
        tx.onerror = function () {
          pm.reject(tx.error);
        };
      } else pm.reject(impl);
    });
  }
  /**
   * 创建列表
   * @param {pls.TabMeta} l_meta 列表信息
   * @param {(indx:pls.TabSort)=>void} done 成功回调（列表顺序）
   * @param {(err:any)=>void} fail 失败回调
   */
  function dbNewList(l_meta, done, fail) {
    if (db) {
      var tx = db.transaction([tab_meta, tab_sort], RW);

      var meta = tx.objectStore(tab_meta);
      var sort = tx.objectStore(tab_sort);

      var r1 = meta.add(l_meta);
      r1.onsuccess = function () {
        l_meta.i = /**@type {number} */ (r1.result);

        // 更新索引
        var r2 = sort.get(0);
        r2.onsuccess = function () {
          var indx = /**@type {pls.TabSort} */ (r2.result || []);
          indx.push(/**@type {number} */ (l_meta.i));

          var r3 = sort.put(indx, 0);
          r3.onsuccess = function () {
            done(indx);
          };
        };
      };

      tx.onerror = function () {
        fail(tx.error);
      };
    } else fail(impl);
  }
  /**
   * 合并数据
   * @param {pls.TabData} dst 目标
   * @param {pls.TabData} src 来源
   */
  function mergeData(dst, src) {
    if ((!dst.alia || !dst.alia.length) && src.alia) dst.alia = src.alia;
    if (dst.ar.length === 1 && src.ar.length > 1) dst.ar = src.ar;
    else
      for (var i = 0; i < src.ar.length; i++) {
        var v = src.ar[i];
        for (var j = 0; j < dst.ar.length; j++) {
          var w = dst.ar[j];
          if ((!w.id || w.id === '0') && v.id && v.id !== '0' && w.name === v.name) w.id = v.id;
        }
      }
    if ((!dst.al.id || dst.al.id === '0') && src.al.id && src.al.id !== '0') dst.al.id = src.al.id;
    if ((!dst.al.alia || !dst.al.alia.length) && src.al.alia) dst.al.alia = src.al.alia;
    if (!dst.dt && src.dt) dst.dt = src.dt;
    if (!dst.mv && src.mv) dst.mv = src.mv;
    if (dst.fee === 64 && src.fee !== 64) dst.fee = src.fee;
    for (var i = 0; i < src.file.length; i++) {
      var x = src.file[i];
      for (var j = 0; j < dst.file.length; j++) {
        var y = dst.file[j];
        if (x.qual === y.qual) {
          if (!y.size && x.size) y.size = x.size;
          if (!y.hash && x.hash) y.hash = x.hash;
        }
      }
    }
  }

  return {
    // Getter
    db: function () {
      return db;
    },
    pm: function () {
      return pm;
    },
    // Function
    use,
    /**
     * @type {typeof show}
     * @deprecated 260205
     * @see uiAddData
     */
    show: function (mid) {
      return uiAddData([mid]);
    },
    mid2data,
    drop,
    newList,
    tips,
    // Test
    sortList,
    getList,
    getData,
    // UI
    uiNewList,
    uiDelList,
    uiRenList,
    uiDelData,
    uiAddData,
    // DB
    dbSetSort,
    dbSetData,
    dbImport,
  };
})();
