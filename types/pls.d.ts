/**LX-Source Playlist API */
declare namespace pls {
  /**播放列表 */
  type Playlist = {
    /**创建时间 */
    id: number;
    /**名称 */
    name: string;
    /**数据 */
    list: lxs.SchemeData[];
  };

  /**回调函数 */
  type Callback = (l: Playlist[]) => void;

  /**获取列表 */
  function get(cb: Callback);

  /**写入列表 */
  function set(val: Playlist[], cb: Callback);

  /**
   * 更新列表
   * @param cb 更新回调，返回 true 确认写入
   * @param cb2 完成回调
   */
  function mod(cb: (l: Playlist[]) => any, cb2?: Callback);

  /**
   * 选择列表
   * @param ti 音乐标题
   * @param cb 回调索引
   */
  function pick(ti: string, cb?: (i: number) => void);

  // 数据表

  /**列表数据 */
  type TabMeta = {
    /**索引 ID */
    i?: number;
    /**
     * 索引
     * {pt/type}_{id}(_{ext})
     */
    id: string;
    /**名称 */
    name: string;
    /**来源 */
    source?: string;
    /**来源列表 ID */
    sourceListId?: string;
  };
  /**歌曲数据 */
  type TabData = lxs.IMusicInfo & {
    /**索引 ID */
    i?: number;
    /**来源 Source */
    s: string;
    /**
     * 歌曲 ID (解析用的 ID)
     * @example
     * wy/kw/tx: songId
     * mg: copyrightId
     * kg: hash
     */
    m: string;
    /**时长 Interval */
    t?: string;
    /**
     * 引用
     * 列表 ID
     */
    ref: number[];
  };
  /**索引数据 */
  type TabSort = number[];

  /**回调参数 */
  type cParam<T> = [T[], TabSort];
}
