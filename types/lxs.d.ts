/**LX-Source Next Types */
declare namespace lxs {
  // resp //

  /**基础响应 */
  type Resp<D, E = any> = {
    /**状态码 */
    code: number;
    /**提示信息 */
    msg: string;
    /**响应数据 */
    data: D;
    /**额外信息 */
    ext: E;
  };

  // types //

  //= Item 摘要 =//

  /**歌手摘要 */
  type IArtistItem = {
    /**歌手 ID */
    id: string;
    /**歌手名称 */
    name: string;
    /**歌手别名 */
    alia?: string[];
  };

  /**专辑摘要 */
  type IAlbumItem = {
    /**专辑 ID */
    id: string;
    /**专辑名称 */
    name: string;
    /**专辑别名 */
    alia?: string[];

    /**专辑封面 */
    covr: string;
  };

  //= Info 详情 =//

  /**音乐详情 */
  type IMusicInfo = {
    /**
     * 音乐 ID (另外一种 ID)
     * @example
     * MG：songId
     * KG：album_audio_id（LX 为 audio_id）
     * TX：strMediaMid
     */
    id: string;
    /**音乐名称 */
    name: string;
    /**音乐别名 */
    alia?: string[];

    /**音乐歌手 */
    ar: IArtistItem[];
    /**音乐专辑 */
    al: IAlbumItem;

    /**音乐时长（秒） */
    dt: number;
    /**视频 ID（可能为空） */
    mv: string;

    /**付费类型 */
    fee: IFee;

    /**音乐文件 */
    file: IFileInfo[];
  };

  type IMusicInfoLrc = IMusicInfo & {
    /**歌词结果（当前行带有\<b\>标签） */
    lyrics: string[]?;

    /**附加 ID（强兼）[260210] */
    m?: string;
  };

  /**付费类型 */
  enum IFee {
    /**免费 */
    Free = 0,
    /**会员 */
    Vip = 1,
    /**数专 */
    Album = 4,
    /**试听 */
    Temp = 8,
    /**版权 */
    Copy = 16,
    /**云盘 */
    Cloud = 32,
    /**未知 */
    None = 64,
  }

  /**歌词详情 */
  type ILyricInfo = {
    /**歌曲歌词 */
    lyric: string;
    /**翻译歌词 */
    tlyric: string;
    /**罗马音歌词 */
    rlyric: string;
    /**LX 逐字歌词 */
    lxlyric: string;
  };

  /**列表详情 */
  type IListInfo<T> = {
    /**列表 ID */
    id: string;
    /**列表名称 */
    name: string;
    /**列表简介 */
    desc: string;
    /**列表封面 */
    covr: string;
    /**列表内容 */
    item: T[];
  };

  /**视频详情 */
  type IMovieInfo = {
    /**视频 ID */
    id: string;
    /**视频名称 */
    name: string;
    /**视频简介 */
    desc: string;
    /**视频封面 */
    covr: string;
    /**视频文件 */
    file: IFileInfo[];
  };

  /**文件详情 */
  type IFileInfo = {
    /**文件质量 */
    qual: uQual | vQual;
    /**文件大小 */
    size: number;
    /**文件大小（已格式化） */
    sizs?: string;
    /**[KG] 音质哈希 */
    hash?: string;
  };

  /**链接详情 */
  type ILinkInfo = {
    /**文件质量 */
    qual: uQual | vQual;
    /**过期时间（UnixSec） */
    expi: number;
    /**文件链接 */
    link: string;
  };

  /**听歌识曲 */
  type IMatchInfo = (IMusicInfo & {
    /**开始时间（秒） */
    st: number;
  })[];

  // const //

  /**音质列表 */
  type uQual =
    | '064k'
    | '128k'
    | '192k'
    | '320k'
    | 'flac'
    | 'flac24bit'
    | 'dolby'
    | 'sky'
    | 'master' // 母带
    | 'temp' // 试听
    | 'orig'; // 原始（电台、云盘）

  /**画质列表 */
  type vQual = '240p' | '360p' | '480p' | '720p' | '1080p';
  /**平台列表 */
  type Plat = 'wy' | 'mg' | 'kw' | 'kg' | 'tx' | 'bi' | 'local';

  // webui //

  /**播放歌曲 */
  type SchemeData = {
    /**歌曲名，必传 */
    name: string;
    /**艺术家名，必传 */
    singer: string;
    /**源，必传 */
    source: Plat;
    /**歌曲 ID，必传 */
    songmid: string | number;
    /**歌曲图片链接，选传 */
    img: string;
    /**歌曲专辑 ID，选传 */
    albumId: string | number;
    /**格式化后的歌曲时长，选传，例：03:55 */
    interval: string;
    /**歌曲专辑名称，选传 */
    albumName: string;
    /**歌曲可用音质数组，必传 */
    types: SchemeType[];

    /**歌曲 hash，kg 源必传 */
    hash?: string;
    /**歌曲 strMediaMid，tx 源必传 */
    strMediaMid?: string;
    /**歌曲 albumMid，tx 源专用，选传 */
    albumMid?: string;
    /**歌曲 copyrightId，mg 源必传 */
    copyrightId?: string;
    /**歌曲 lrcUrl、trcUrl 与 mrcUrl，mg 源专用，选传 */
    lrcUrl?: string;
    trcUrl?: string;
    mrcUrl?: string;
  };
  type SchemeType = {
    /**音质 */
    type: string;
    /**格式化后的文件大小，选传 */
    size: string;
    /**kg 源必传 */
    hash?: string;
  };
}
