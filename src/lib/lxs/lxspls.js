// [251220] 原生驱动 (*v*)!
/**LX-Source Playlist Driver */
var lxspls = (function () {
  // 常量
  var id = 'lxspls',
    idx = 'i',
    head = '[' + id + ']',
    impl = '未实现的方法';
  var // 表名
    tab_meta = 'pls_meta',
    tab_data = 'pls_data',
    tab_sort = 'pls_sort';
  var // 常量
    /**@type {IDBTransactionMode} */ RO = 'readonly',
    /**@type {IDBTransactionMode} */ RW = 'readwrite';

  log(head, 'LX-Source Playlist Driver v251220 (r260102)');

  var /**@type {IDBDatabase?} */ db;
  var /**@type {JQuery.Deferred<IDBDatabase>} */ pm = $.Deferred(); // 兼容!!!

  /**关闭连接 */
  function close() {
    // use(function (db) {
    if (db) {
      db.close();
      db = null;
    }
    // });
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
      db = op.result;
      log(head, '已连接数据库');
      if (cb) cb(db);
      pm.resolve(db);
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
    };
    // 阻塞
    op.onblocked = function () {
      close();
      layer.msg('数据库被阻塞，请尝试关闭其它标签页，刷新重试');
    };
  }
  // 连接数据库
  // @ts-ignore
  if (indexedDB && !(typeof plsfallback === 'boolean')) {
    init();
  } else {
    log(head, '正在使用兼容实现，可能导致性能下降');
    pm.reject();
  }

  /**
   * 异步连接
   * 适用于初始化阶段，不确定是否连接完成的场景
   * @param {(db:IDBDatabase?)=>void} cb
   */
  function use(cb) {
    // 部分环境没有 finally
    pm.always(function () {
      cb(db);
    });
  }

  /**删库跑路 */
  function drop() {
    if (db) {
      // IndexedDB
      close();
      var op = indexedDB.deleteDatabase(id);
      op.onsuccess = function () {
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
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
      );
      var c = m && m.ref && m.ref.includes(/**@type {number} */ (l.i));
      if (c) tmpl.push('#');
      tmpl.push(
        String(i),
        '"><span class="layui-font-',
        c ? 'gray' : 'black',
        '">',
        layui.util.escape(l.name),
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
      '<div class="layui-fluid"><div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    for (var i = 0; i < list.length; i++) {
      var l = list[i];
      var c = m && m.ref && m.ref.includes(l.i);
      // 自增索引从 1 开始，负值表示已存在
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
        String(c ? -l.i : l.i),
        '"><span class="layui-font-',
        c ? 'gray' : 'black',
        '">',
        layui.util.escape(l.name),
        '</span></div></div>',
      );
    }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel"><span class="layui-font-red">新建列表</span></div></div></div></div>',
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
   * 添加歌曲到列表
   * @param {pls.TabData} mid
   */
  function show(mid) {
    if (db) {
      // 查询阶段只读
      var tx = db.transaction([tab_meta, tab_data, tab_sort], RO);

      var meta = tx.objectStore(tab_meta);
      var data = tx.objectStore(tab_data);
      var sort = tx.objectStore(tab_sort);

      // var /**@type {pls.TabData} */ d;

      // 检索记录是否存在
      var r1 = data.index(idx).get([mid.m, mid.s]);
      // 列出播放列表
      var r2 = meta.getAll();
      // var v0 = [];
      // if (typeof meta.getAll === 'function') {
      //   var r2 = meta.getAll();
      //   r2.onsuccess = function () {
      //     var o = r2.result;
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
      // 获取列表顺序
      var r3 = sort.get(0);

      tx.oncomplete = function () {
        // 列表排序
        var /**@type {pls.TabData} */ item = r1.result;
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
          title:
            '添加 <span class="layui-font-blue">' +
            layui.util.escape(mid.name) +
            '</span> 到...',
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
                  layer.confirm(
                    '你真的想要移除 <b>所有列表</b> 吗？',
                    { icon: 3 },
                    function (li) {
                      errImpl();
                      layer.close(li);
                    },
                  );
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
    layer.prompt(
      { title: '新建播放列表', placeholder: '你想起啥名...' },
      function (name, li) {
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
      },
    );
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
    layer.confirm(
      '你真的想要移除「' + layui.util.escape(il.name) + '」吗？',
      { icon: 3 },
      function (li) {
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
      },
    );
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
    layer.confirm(
      '确认删除「' + layui.util.escape(il.name) + '」吗？',
      { icon: 3 },
      function (li) {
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
      },
    );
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
      var didx = data.index(idx);
      ds.forEach(function (d, i) {
        var d = ds[i];
        // 按索引查询数据
        function byIdx() {
          var r1 = didx.get([d.m, d.s]);
          r1.onsuccess = function () {
            // TODO: 智能补全
            if (r1.result) ds[i] = r1.result;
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
            (ds.length === 1
              ? layui.util.escape(ds[0].name)
              : '已选的 ' + String(ds.length) + ' 首歌曲') +
            '</span> 到...',
          area: ['420px', '240px'],
          success: function (lo, li) {
            if (innerWidth < 768) layer.full(li);
            // 获取 layui-layer-content 元素
            var lc = lo[0].children[1];
            // log(lc, ds);

            // 更新/渲染视图
            function update() {
              rende2(list, ds.length === 1 ? ds[0] : null, lc);
            }
            update();

            $(lc).on('click', '.layui-panel', function () {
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
        (ds.length === 1
          ? layui.util.escape(ds[0].name)
          : '已选的 ' + String(ds.length) + ' 首歌曲') +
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
    show,
    mid2data,
    drop,
    // Test
    sortList,
    getList,
    getData,
    uiNewList,
    uiDelList,
    uiRenList,
    uiDelData,
    uiAddData,
  };
})();
