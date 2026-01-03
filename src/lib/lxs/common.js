//# LX-Source Common Package
var log = console.log;
// log('LX-Source WebUI | https://github.com/lxsrcs/ui');
log(
  '\n %c LX-Source WebUI %c https://github.com/lxsrcs/webui \n',
  'color:#030307;background:#5ed698;padding:5px 0',
  'background:#fadfa3;padding:5px 0',
);

// 接口配置
var skey = 'apipass'; // 接口密钥在 localStorage 中的键

/**
 * 格式化文件大小
 * @param {number} bytes 字节
 */
function formatFileSize(bytes) {
  if (!bytes) return '未知';
  var sizes = ['B', 'KB', 'MB', 'GB'];
  var i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
}
/**
 * 格式化歌曲时长
 * @param {number} sec 秒
 */
function formatTime(sec) {
  var min = Math.floor(sec / 60);
  sec = sec % 60;
  return String(min).padStart(2, '0').concat(':', String(sec).padStart(2, '0'));
}

// 设置密钥
function setKey() {
  layui.layer.prompt(
    // @ts-ignore
    { title: '请输入密钥', value: localStorage.getItem(skey) },
    function (value, index) {
      if (value === '') {
        localStorage.removeItem(skey);
      } else {
        localStorage.setItem(skey, value);
      }
      layui.layer.close(index); // 关闭 prompt
    },
  );
}

// 允许点击遮罩层关闭 layer
layui.layer.config({ shadeClose: true });

/**
 * 在 LX Music 播放
 * @param {{s: string, i: string}} req 来源 与 ID
 * @param {lxs.IMusicInfo&{t?:string}} res 音乐详情
 */
function showScheme(req, res) {
  // 编码 Scheme URL
  var data = {
    name: res.name,
    singer: res.ar
      .map(function (ar) {
        return ar.name;
      })
      .join('、'),
    source: req.s,
    songmid: res.id,
    img: res.al.covr,
    albumId: res.al.id,
    interval: res.t || formatTime(res.dt),
    albumName: res.al.name,
    types: res.file.map(function (fl) {
      var tp = {
        type: fl.qual,
      };
      if (fl.sizs) {
        tp['size'] = fl.sizs;
      } else {
        tp['size'] = formatFileSize(fl.size);
      }
      if (req.s === 'kg') tp['hash'] = fl.hash;
      return tp;
    }),
  };
  // 处理特定平台参数
  var src;
  switch (req.s) {
    case 'wy':
      src = 'music.163.com/song?id=';
      break;
    case 'mg':
      // 网页版不支持游客播放
      data['copyrightId'] = req.i;
      break;
    case 'kw':
      src = 'www.kuwo.cn/play_detail/';
      break;
    case 'kg':
      src = 'activity.kugou.com/share/v-98650b10/?album_audio_id='; // hash 可不传
      data['hash'] = req.i;
      break;
  }
  log('Scheme URL:', data);
  layui.layer.confirm(
    '<pre>' + JSON.stringify(res, null, '  ') + '</pre>',
    { icon: 1, title: '详情', btn: ['打开', '在 LX Music 播放', '取消'] },
    // @ts-ignore
    function () {
      if (src) open('https://' + src + res.id);
    },
    function () {
      open(
        'lxmusic://music/play?data=' + encodeURIComponent(JSON.stringify(data)),
      );
      return false;
    },
  );
}

/**创建徽章 */
function hbadge(e, c) {
  return '<span class="layui-badge' + e + '">' + c + '</span>';
}
/**定义指定背景的徽章 */
function badge(bg, c) {
  return hbadge(' layui-bg-' + bg, c);
}

/**
 * 解析版权字段
 * @param {number} f fee
 */
function parseFee(f) {
  switch (f) {
    case 0:
      return badge('green', '免费');
    case 1:
      return badge('orange', '会员');
    case 4:
      return badge('cyan', '数专');
    case 8:
      return badge('blue', '试听');
    case 16:
      return badge('gray layui-badge-rim', '版权');
    case 32:
      return badge('purple', '云盘');
    default:
      return badge('gray layui-badge-rim', '未知');
  }
}

/**
 * 创建元素
 * @type {typeof document.createElement}
 */
var h = document.createElement.bind(document);

// @ts-ignore
var $ = layui.$;
