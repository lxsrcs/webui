// LX-Source Playlist v251206
// 播放列表核心驱动，依赖 localForage

/**
 * LX-Source 到 LX-Music 类型转换
 * @param {{s:lxs.Plat,i:string}} f 来源与 ID
 * @param {lxs.IMusicInfo} s 详情
 * @returns {lxs.SchemeData}
 */
function convertLXStoLXM(f, s) {
  // return s.map(function (s) {
  /**@type {lxs.SchemeData} */
  var m = {
    name: s.name,
    singer: s.ar
      .map(function (a) {
        return a.name;
      })
      .join('、'),
    source: f.s,
    songmid: s.id,
    img: s.al.covr,
    albumId: s.al.id,
    interval: formatTime(s.dt),
    albumName: s.al.name,
    types: s.file.map(function (f) {
      /**@type {lxs.SchemeType} */
      var t = {
        type: f.qual,
        size: f.sizs || formatFileSize(f.size),
      };
      if (f.hash) t.hash = f.hash;
      return t;
    }),
  };
  if (f.s === 'kg') {
    m.hash = f.i;
  } else if (f.s === 'mg') {
    m.copyrightId = f.i;
  }
  // f.s === 'kg' ? (m.hash = f.i) : f.s === 'mg' ? (m.copyrightId = f.i) : '';
  return m;
  // });
}

(function () {
  localforage.config({ name: 'lxsrcs' });
  var key = 'playlist';
  var $ = layui.$;

  /**
   * @typedef {Object} Playlist 播放列表
   * @property {number} id 创建时间
   * @property {string} name 名称
   * @property {lxs.SchemeData[]} list 数据
   */

  /**
   * 新建列表
   * @param {string} name
   * @returns {Playlist}
   */
  function newList(name) {
    return {
      id: Date.now(),
      name: name,
      list: [],
    };
  }

  /**
   * 渲染列表
   * @param {Playlist[]} l
   */
  function render(l) {
    var tmpl = [
      '<div class="layui-fluid"><div class="layui-row layui-col-space8" style="text-align:center">',
    ];
    // if (l === null) {
    //   tmpl.push(
    //     '<div class="layui-panel"><span class="layui-font-black">竟然是空的</span></div>',
    //   );
    // } else if (Array.isArray(l)) {
    l.forEach(function (/**@type {Playlist} */ l, i) {
      // [251207] TODO: 判断是否存在并渲染
      l.list.some(function (d) {
        return d.songmid === '';
      });
      tmpl.push(
        '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="',
        String(i),
        '"><span class="layui-font-black">',
        l.name,
        '</span></div></div>',
      );
    });
    // }
    tmpl.push(
      '<div class="layui-col-sm6 layui-col-md4"><div class="layui-panel" data-id="-"><span class="layui-font-red">',
      '新建列表',
      '</span></div></div>',
    );
    tmpl.push('</div></div>');
    $('#pls').html(tmpl.join(''));
    // return tmpl.join('');
  }

  // var /**@type {JQuery} */ obj;

  /**刷新列表 */
  function refresh() {
    localforage.getItem(key, function (err, value) {
      // obj.html(render(value));
      render(value);
    });
  }

  /**
   * 更新列表
   * @param {(err,value:Playlist[]?)=>any} fn
   * @param {(err,value:Playlist[]?)=>void} [fn2]
   */
  function modify(fn, fn2) {
    localforage.getItem(key, function (err, value) {
      if ((value = fn(err, value))) {
        render(value);
        localforage.setItem(key, value, function () {
          layer.msg('更新完成');
        });
      }
    });
    // get(function (l) {
    //   if ((l = fn(l))) {
    //   }
    // });
    mod(
      function (l) {
        return true;
      },
      function () {
        layer.msg('更新完成');
      },
    );
  }

  /**
   * 获取列表
   * @param {(l:Playlist[])=>void} cb
   */
  function get(cb) {
    localforage.getItem(key, function (_err, value) {
      if (!Array.isArray(value)) value = [];
      cb(value);
    });
  }

  /**
   * 写入列表
   * @param {Playlist[]} val
   * @param {(l:Playlist[])=>void} [cb]
   */
  function set(val, cb) {
    localforage.setItem(key, val, function (_err, value) {
      if (cb) cb(value);
    });
  }

  /**
   * 更新列表
   * @param {(l:Playlist[])=>any} cb 更新回调，返回 true 确认写入
   * @param {(l:Playlist[])=>void} [cb2] 完成回调
   */
  function mod(cb, cb2) {
    get(function (l) {
      if (cb(l)) set(l, cb2);
    });
  }

  /**
   * 显示列表
   * @param {string} ti 标题
   * @param {(i:number)=>void} [cb]
   */
  function show(ti, cb) {
    get(function (l) {
      layer.open({
        type: 1,
        title: '添加 <span class="layui-font-blue">' + ti + '</span> 到...',
        area: ['420px', '240px'],
        id: 'pls',
        success: function (_, i) {
          if (innerWidth < 520) layer.full(i);
          // if (layui.device().mobile) layer.full(i);
          render(l);
          $('#pls')
            // 左键
            .on('click', '.layui-panel', function () {
              var id = $(this).data('id');
              if (id !== void 0) {
                if (id === '-') {
                  // 新建
                  layer.prompt({ title: '新建播放列表' }, function (name, i) {
                    if (name) {
                      mod(
                        function (l) {
                          return l.push(newList(name));
                        },
                        function (l) {
                          render(l);
                          layer.close(i);
                        },
                      );
                    }
                  });
                } else {
                  if (cb) cb(Number(id));
                  layer.close(i);
                } /*if (cb) {
                  cb(Number(id));
                  layer.close(i);
                }*/
              }
            })
            // 右键
            .on('contextmenu', '.layui-panel', function (e) {
              e.preventDefault();
              var id = $(this).data('id');
              if (id !== void 0) {
                layer.confirm('确认删除列表？', { icon: 3 }, function (i) {
                  mod(
                    function (l) {
                      if (id === '-') {
                        // 清空
                        return l.splice(0, l.length);
                      } else {
                        return l.splice(Number(id), 1);
                      }
                    },
                    function (l) {
                      render(l);
                      layer.close(i);
                    },
                  );
                  return true;
                });
              }
            });
        },
      });
    });
  }

  // 导出
  Object.assign(globalThis, {
    pls: {
      init: function () {
        mod(
          function (l) {
            if (l.length === 0) {
              layer.msg('数据已存在');
              return false;
            }
            var d = new Array(10);
            for (var i = 0; i < d.length; i++) {
              d[i] = newList('测试列表_' + String(i));
            }
            l.push(...d);
            return true;
          },
          function () {
            layer.msg('初始化完成');
          },
        );
        // localforage.getItem(key, function (err, value) {
        //   if (value === null) {
        //     var d = new Array(10);
        //     for (var i = 0; i < d.length; i++) {
        //       d[i] = { name: '测试列表_' + String(i) };
        //     }
        //     localforage.setItem(key, d, function () {
        //       layer.msg('初始化完成');
        //     });
        //   } else {
        //     layer.msg('数据已存在');
        //   }
        // });
      },
      show: function () {
        show('测试歌曲', function (i) {
          get(function (l) {
            layer.msg(String(i) + ': ' + l[i].name);
          });
        });
      },
      pick: show,
      // modi: modify,
      get,
      set,
      mod,
    },
  });
})();

// @ts-ignore
// pls.show();
// pls.pick('^_^', function (i) {
//   pls.get(function (l) {
//     layer.msg(l[i].name);
//   });
//   // pls.mod(function (l) {
//   //   l[i].list.push(convertLXStoLXM(null, null));
//   // });
// });
