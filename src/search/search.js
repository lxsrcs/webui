(function () {
  log('LX-Source Music Search v250921');
  var base = ((typeof api === 'string' && api) || '../') + 'api/v1/search';

  var /**@type {Layui.TableRenderReturn?} */ inst; // 列表实例，暂时没什么用

  /**
   * @template T
   * @typedef {Object} SearchRes 搜索结果（未固定）
   * @property {number} total 结果总数
   * @property {T} items 当页数据
   */
  /**
   * 解析返回数据
   * @param {lxs.Resp<SearchRes<lxs.IMusicInfoLrc[]>>} res
   */
  function parseData(res) {
    var out = {
      code: res.code, // 解析接口状态
      msg: res.msg, // 解析提示文本
    };
    if (res.code === 0) {
      out.count = res.data.total; // 解析数据长度
      out.data = res.data.items.map(function (v, i) {
        var ret = {
          // i: i + 1,
          id: v.m || v.id,
          name: v.name,
          ar: joinAr(v.ar),
          al: v.al.name,
          dt: formatTime(v.dt),
          raw: v,
        };
        if (v.lyrics) {
          ret.lyrics = v.lyrics;
        }
        return ret;
      }); // 解析数据列表
    }
    return out;
  }

  /**
   * 解析更多信息
   * @param {Layui.TableColumnOptionsForTemplet} d
   */
  function parseInfo(d) {
    var out = [layui.util.escape(d.name), parseFee(d.raw.fee)];
    if (d.raw.mv) out.push(hbadge('" lay-event="mv', '视频'));
    return out.join(' ');
  }
  /**
   * 工具栏模板
   * @param {Layui.TableColumnOptionsForTemplet} d
   */
  function toolTmpl(d) {
    return (
      '<div class="layui-clear-space"><a class="layui-btn layui-btn-xs" lay-event="play"><i class="layui-icon layui-icon-play"></i>播放</a>' +
      (d.lyrics ? '<a class="layui-btn layui-btn-xs layui-bg-blue" lay-event="lrc">歌词</a>' : '') +
      '<a class="layui-btn layui-btn-xs" lay-event="show">详情</a></div>'
    );
  }

  /**
   * @typedef {Object} Form 表单
   * @property {string} pt 平台
   * @property {string} q 查询
   * @property {string} t 类型
   */

  layui.use(function () {
    var form = layui.form,
      table = layui.table,
      layer = layui.layer;

    /**@param {Layui.LayFormData} data */
    function fm(data) {
      var /**@type {Form} */ field = data.field;
      log('Form:', field);

      var /**@type {Layui.TableOptions} */ opt = {
          // 基础属性
          elem: '#result', // 绑定元素选择器
          page: true,
          // 异步属性
          url: [base, field.pt, field.t, field.q.trim()].join('/'),
          request: {
            pageName: 'pg', // 页码的参数名称，默认：page
            limitName: 'sz', // 每页数据条数的参数名，默认：limit
          },
          parseData: parseData,
          // 表头属性
          cols: [
            [
              {
                type: 'numbers',
                field: 'i',
                title: '#',
                width: 56,
                // sort: true,
              },
              { field: 'id', title: 'ID', width: 120 },
              {
                field: 'name',
                title: '歌名',
                minWidth: 160,
                templet: parseInfo,
              },
              { field: 'ar', title: '歌手', minWidth: 160 },
              { field: 'al', title: '专辑', minWidth: 160 },
              { field: 'dt', title: '时长', width: 80 },
              {
                // fixed: "right",
                title: '操作',
                width: field.t === 'ly' ? 175 : 135,
                minWidth: 125,
                templet: toolTmpl, //#toolTmpl
              },
            ],
          ],
        };
      var key = localStorage.getItem(skey);
      if (key) opt.headers = { 'X-Request-Key': key };
      inst = table.render(opt);

      // 触发单元格工具事件
      table.on('tool(result)', function (obj) {
        // 双击 toolDouble
        var data = obj.data; // 获得当前行数据
        // console.log(obj)
        switch (obj.event) {
          case 'play':
            // 解析播放
            open(['../outer/#/url', field.pt, data.id].join('/'));
            break;
          case 'show':
            // 查看详情
            showScheme({ s: field.pt, i: data.id }, data.raw);
            break;
          case 'lrc':
            // 歌词搜索
            if (data.lyrics)
              layer.alert('<pre>' + data.lyrics.join('<br>') + '</pre>', {
                title: '歌词',
              });
            break;
          case 'mv':
            // 视频播放
            open(['../outer/#/mov', field.pt, data.raw.mv].join('/'));
            break;
        }
      });
    }
    form.on('submit(form)', fm);
    // @ts-ignore
    document.getElementById('fm').addEventListener('submit', function (e) {
      e.preventDefault();
      form.submit('fm', fm);
    });
  });
})();
