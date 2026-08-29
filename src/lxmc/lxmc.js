log('LX-Source Playlist Viewer v251129');

layui.use(function () {
  var upload = layui.upload;

  upload.render({
    elem: '#upld',
    accept: 'file',
    exts: 'lxmc|json',
    auto: false,
    choose: function (/**@type {Layui.UploadCallbackArg} */ obj) {
      // 获取文件对象
      var fl = /**@type {File&{ext:string}} */ (Object.values(obj.getChooseFiles())[0]);
      /**@type {Promise<string>} */
      var pm;
      switch (fl.ext) {
        case 'lxmc':
          pm = fl.arrayBuffer().then(function (buf) {
            // @ts-ignore
            return pako.ungzip(buf, { to: 'string' });
          });
          break;
        case 'json':
          pm = fl.text();
          break;
        default:
          layer.msg('不支持的文件后缀');
          return;
      }
      pm.then(function (txt) {
        var ls = JSON.parse(txt);
        parseList(ls);
      }).catch(function (err) {
        layer.alert(String(err), {
          title: '错误',
          icon: 2,
        });
      });
    },
  });
});

// 类型定义
/**
 * 播放列表
 * @typedef {Object} PlayList
 * @property {string} type 版本类型，目前支持 playListPart_v2
 * @property {PlayListInfo} data 列表信息
 */
/**
 * 播放列表信息
 * @typedef {Object} PlayListInfo
 * @property {string} id 列表 ID
 * @property {string} name 列表名称
 * @property {PlayListItem[]} list 列表数据
 * @property {string} [source] 来源
 * @property {string} [sourceListId] 来源列表 ID
 */
/**
 * 播放列表数据
 * @typedef {Object} PlayListItem
 * @property {string} id 歌曲 ID，{平台}_{ID}
 * @property {string} name 歌曲名称
 * @property {string} singer 歌曲歌手
 * @property {string} source 歌曲来源
 * @property {string} interval 歌曲时长
 * @property {PlayListMeta} meta 元信息
 */
/**
 * 播放列表元信息
 * @typedef {Object} PlayListMeta
 * @property {string|number} songId 歌曲 ID
 * @property {string} albumName 专辑名称
 * @property {string} picUrl 封面链接
 * @property {PlayListQual[]} qualitys
 * @property {Object} [_qualitys]
 * @property {string|number} [albumId] 专辑 ID
 * @property {string} [hash] [KG] 哈希 ID
 * @property {string} [copyrightId] [MG] 作品 ID
 * @property {string} [strMediaMid] [TX] 文件 ID
 * // [260103] 尝试附加数据
 * @property {string} [mv] [LXS] 视频 ID
 * @property {lxs.IFee} [fee] [LXS] 付费类型
 */
/**
 * 播放列表音质信息
 * @typedef {Object} PlayListQual
 * @property {string} type 音质类型
 * @property {string} size 音质大小
 * @property {string} [hash] [KG] 音质哈希
 */

/**
 * 解析并渲染播放列表
 * @param {PlayList} ls
 */
function parseList(ls) {
  if (ls.type !== 'playListPart_v2') {
    layer.msg('不支持的列表版本');
    return;
  }
  // 解析数据
  var data = ls.data.list.map(function (item, i) {
    return {
      i: i + 1,
      id:
        item.source === 'kg'
          ? // @ts-ignore
            item.meta.hash.toUpperCase()
          : item.source === 'mg'
          ? item.meta.copyrightId
          : String(item.meta.songId),
      name: item.name,
      singer: item.singer,
      source: item.source,
      interval: item.interval,
      albumName: item.meta.albumName,

      raw: item,
    };
  });
  // 渲染列表
  layui.table.render({
    elem: '#result',
    cols: [
      [
        { field: 'i', title: '#', width: 60, sort: true },
        { title: '来源', width: 66, templet: tmplSource },
        { field: 'id', title: 'ID', width: 126 },
        { field: 'name', title: '歌名', minWidth: 160 },
        { field: 'singer', title: '歌手', minWidth: 160 },
        { field: 'albumName', title: '专辑', minWidth: 160 },
        { field: 'interval', title: '时长', width: 66 },
        { title: '操作', width: 126, templet: tmplTool },
      ],
    ],
    data: data,
    page: true,
    title: ls.data.name.concat(' (', ls.data.id, ')'),
  });
  // 工具事件
  layui.table.on('tool(result)', function (obj) {
    var data = obj.data;
    switch (obj.event) {
      case 'play':
        // 解析播放
        open(['../outer/#/url', data.source, data.id].join('/'));
        break;
      case 'show':
        // 查看详情
        formatScheme(data.raw);
        break;
    }
  });
}

// 列表模板
function tmplSource(d) {
  switch (d.source) {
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
    case 'local':
      return badge('green', '本地');
    default:
      return badge('gray layui-badge-rim', '未知');
  }
}
function tmplTool() {
  return '<div class="layui-clear-space"><a class="layui-btn layui-btn-xs" lay-event="play"><i class="layui-icon layui-icon-play"></i>播放</a><a class="layui-btn layui-btn-xs" lay-event="show">详情</a></div>';
}

/**
 * 格式化 Scheme URL 对象
 * @param {PlayListItem} item
 */
function formatScheme(item) {
  var data = {
    name: item.name,
    singer: item.singer,
    source: item.source,
    songmid: item.meta.songId,
    img: item.meta.picUrl,
    // albumId: item.meta.albumId, // 可能为 undefined
    interval: item.interval,
    albumName: item.meta.albumName,
    types: item.meta.qualitys,
  };
  if (item.meta.albumId) {
    data.albumId = item.meta.albumId;
  }
  var src;
  switch (item.source) {
    case 'wy':
      src = 'music.163.com/song?id=';
      break;
    case 'mg':
      data['copyrightId'] = item.meta.copyrightId;
      break;
    case 'kw':
      src = 'www.kuwo.cn/play_detail/';
      break;
    case 'kg':
      src = 'activity.kugou.com/share/v-98650b10/?album_audio_id=';
      data['hash'] = item.meta.hash;
      break;
  }
  log('Scheme URL:', data);
  layui.layer.confirm(
    '<pre>' + JSON.stringify(item, null, '  ') + '</pre>',
    { icon: 1, title: '详情', btn: ['打开', '在 LX Music 播放', '取消'] },
    // @ts-ignore
    function () {
      if (src)
        open(
          'https://' +
            src +
            (item.source === 'kg'
              ? // @ts-ignore
                item.meta.hash.toUpperCase()
              : item.source === 'mg'
              ? item.meta.copyrightId
              : String(item.meta.songId)),
        );
    },
    function () {
      open('lxmusic://music/play?data=' + encodeURIComponent(JSON.stringify(data)));
      return false;
    },
  );
}
