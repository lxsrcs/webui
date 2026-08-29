'use strict';
if (typeof Promise.prototype.finally !== 'function') {
  Promise.prototype.finally = function (onFinally) {
    const P = this.constructor; // 获取当前 Promise 的构造函数，保持链式调用的类型一致
    return this.then(
      //@ts-ignore  处理 fulfilled 状态
      (value) => P.resolve(onFinally()).then(() => value),
      (reason) =>
        //@ts-ignore 处理 rejected 状态
        P.resolve(onFinally()).then(() => {
          throw reason;
        }),
    );
  };
}
(() => {
  log('# LX-Source Audio Match v250927 (r260724)');
  var base = ((typeof api === 'string' && api) || '../') + 'api/v1/test/match/';
  if (!isSecureContext) layer.alert('当前处于非安全环境，可能无法正常录制！', { icon: 2 });
  var isLocal = location.protocol === 'file:';

  var eleId = (/**@type {string} */ id) => document.getElementById(id);

  var duration = 3;
  var /**@type {AudioContext} */ audioCtx;
  var /**@type {AudioWorkletNode|ScriptProcessorNode} */ recorderNode;
  var /**@type {MediaStreamAudioSourceNode?} */ micSourceNode;
  var /**@type {MediaStream} */ micStream;
  var /**@type {Float32Array?} */ audioBuffer;
  var /**@type {number} */ bufferHealth;
  var audio = /**@type {HTMLAudioElement} */ (eleId('audio'));
  var clip = /**@type {HTMLButtonElement} */ (eleId('invoke'));
  var toggle = /**@type {HTMLButtonElement} */ (eleId('toggle'));
  var canvas = /**@type {HTMLCanvasElement} */ (eleId('canvas'));
  var canvasCtx = /**@type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  var logs = /**@type {HTMLPreElement} */ (eleId('logs'));

  function wlog(/**@type {string} */ line) {
    var scroll = logs.scrollHeight - logs.clientHeight <= logs.scrollTop + 30;
    var p = document.createElement('p');
    p.innerHTML = line;
    logs.appendChild(p);
    if (scroll) logs.scrollTop = logs.scrollHeight;
    while (logs.children.length > 50) logs.removeChild(/**@type {ChildNode} */ (logs.firstChild));
  }

  function RecorderCallback(/**@type {Float32Array} */ channelL) {
    if (!channelL.some((x) => Math.abs(x) > 0.001))
      return wlog('[check] 数据为空或声音太小，请重新录制！');
    // 注：已经是每次录制重新分配缓冲区了，不用再次拷贝
    var sampleBuffer = channelL.subarray(0, duration * 8000);
    // 分平台处理
    var pt = /**@type {HTMLInputElement} */ (document.querySelector('input[name="pt"]:checked'))
      .value;
    function send(/**@type {string} */ param, /**@type {RequestInit} */ opt) {
      wlog('[index] 查询中，请稍候...');
      if (typeof AbortController === 'function') {
        var controller = new AbortController();
        var timeoutId = setTimeout(() => {
          controller.abort(); // 取消请求
        }, 1e4); // 10s
        opt.signal = controller.signal;
      }
      var key = localStorage.getItem(skey);
      if (key) {
        if (opt.headers) opt.headers['X-Request-Key'] = key;
        else opt.headers = { 'X-Request-Key': key };
      }
      fetch(base + pt + param, opt)
        .then((resp) => resp.json())
        .then((/**@type {lxs.Resp<lxs.IMatchInfo>} */ resp) => {
          clearTimeout(timeoutId); // 清除超时
          if (resp.code !== 0) return wlog('[index] 查询失败：' + resp.code + ': ' + resp.msg);
          wlog('[index] 查询完成，结果数量：' + resp.data.length);
          for (var song of resp.data)
            wlog(
              '[result] <a target="_blank" href="../outer/' +
                (isLocal ? 'index.html' : '') +
                '#/url/' +
                pt +
                '/' +
                (pt === 'kg' ? song.file[0].hash : song.id) +
                '">' +
                song.name +
                ' - ' +
                joinAr(song.ar) +
                ' - ' +
                song.al.name +
                ' (' +
                formatTime(song.st) +
                '/' +
                formatTime(song.dt) +
                ')</a>',
            );
        })
        .catch((err) => {
          if (err.name === 'AbortError') {
            wlog('[index] 查询失败：请求超时');
          } else {
            wlog('[index] 查询出错：' + err); // 其它错误
          }
        });
    }
    switch (pt) {
      case 'wy':
        // @ts-ignore
        GenerateFP(sampleBuffer)
          .then((FP) => {
            wlog('[index] 生成指纹：' + FP);
            send(
              '?' +
                new URLSearchParams({
                  duration: String(duration),
                  audioFP: FP,
                }),
              {},
            );
          })
          .catch((err) => wlog('[afp] 生成指纹：' + err));
        break;
      case 'kg':
        // 转换到 pcm_s16le
        var pcm16 = new Int16Array(sampleBuffer.length);
        for (var i = 0; i < sampleBuffer.length; i++) {
          var sample = sampleBuffer[i];
          // 快速截断
          if (sample > 1.0) sample = 1.0;
          else if (sample < -1.0) sample = -1.0;
          pcm16[i] = (sample * 32767) | 0; // 位运算截断，比 Math.floor 快
        }
        // 发送请求
        send('', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
          },
          body: pcm16.buffer,
        });
        break;
    }
  }

  async function InitAudioCtx() {
    // AFP.wasm can't do it with anything other than 8KHz
    // 注：部分设备不支持 sampleRate 参数，改为手动处理降采样
    audioCtx = new AudioContext();
    // 注：Firefox 的 AudioContext 有启动延迟，需要等待加载
    if (audioCtx.state == 'suspended') await audioCtx.resume();
    // 注：部分老设备不支持 AudioWorklet，可用 ScriptProcessor 录制，但 afp 生成失败，因此暂时禁用
    if (!isLocal && audioCtx.audioWorklet) {
      // 注：新设备强制使用 AudioWorklet，弃用 ScriptProcessor
      await audioCtx.audioWorklet.addModule('rec.js');
      recorderNode = new AudioWorkletNode(audioCtx, 'timed-recorder');
    } //throw '当前环境不支持 AudioWorklet';
    else {
      // 兼容：使用旧版 ScriptProcessor
      recorderNode = audioCtx.createScriptProcessor(512, 1, 1);
      if (!recorderNode) throw '无法创建 ScriptProcessor';

      var max_length = 0; // 最终 8kHz 样本长度
      var recbuffer = null; // Float32Array 存储 8kHz 数据
      var recording = false;
      var buf_index = 0;

      var inputRate = 48000; // 默认采样率，主线程会传
      var outputRate = 8000; // 固定 8kHz
      var downsampleRatio = 6; // inputRate / outputRate
      var accumulator = 0; // 平均法累加
      var accCount = 0;

      var pmsg = (data) => recorderNode['port'].onmessage({ data });
      recorderNode['port'] = {
        // 模拟 MessagePort：postMessage 接收，onmessage 发送
        postMessage: (data) => {
          if (data.message === 'start') {
            // 接收主线程传入的实际采样率
            inputRate = data.sampleRate || 48000;
            downsampleRatio = inputRate / outputRate;

            max_length = Math.floor(data.duration * outputRate);
            recbuffer = new Float32Array(max_length);
            buf_index = 0;
            accumulator = 0;
            accCount = 0;
            recording = true;

            pmsg({ message: '[rec.js] 录制开始' });
          }
        },
      };
      recorderNode.onaudioprocess = (e) => {
        if (!recording) return;

        var channelL = e.inputBuffer.getChannelData(0);
        if (!channelL) return;

        // 实时返回 buffer 健康度
        pmsg({
          message: 'bufferhealth',
          health: buf_index / max_length,
          recording: recbuffer,
        });

        // 平均法降采样
        for (var i = 0; i < channelL.length; i++) {
          accumulator += channelL[i];
          accCount++;

          if (accCount >= downsampleRatio) {
            if (buf_index >= max_length) {
              recording = false;
              pmsg({ message: '[rec.js] 录制结束' });
              pmsg({
                message: 'finished',
                recording: recbuffer,
              });
              break;
            }

            // 保存降采样结果
            recbuffer[buf_index++] = accumulator / accCount;
            accumulator = 0;
            accCount = 0;
          }
        }
      };
      recorderNode.connect(audioCtx.destination); // 注：有时候 ScriptProcessor 不连输出就不工作
    }
    var audioNode = audioCtx.createMediaElementSource(audio);
    audioNode.connect(recorderNode); // recorderNode doesn't output anything
    audioNode.connect(audioCtx.destination);
    recorderNode['port'].onmessage = (event) => {
      // 注：定义参考 rec.js
      switch (event.data.message) {
        case 'finished':
          RecorderCallback(event.data.recording);
          clip.innerHTML = '听歌识曲';
          clip.disabled = false;
          canvas.classList.remove('canvas-active');
          audioBuffer = null;
          break;
        case 'bufferhealth':
          clip.innerHTML = (duration * (1 - event.data.health)).toFixed(2) + 's';
          bufferHealth = event.data.health;
          audioBuffer = event.data.recording;
          break;
        default:
          wlog(event.data.message);
      }
    };
    wlog('[rec.js] 音频上下文启动成功');
  }
  async function InitMic() {
    // Attempt to get user's microphone and connect it to the AudioContext.
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        // @ts-ignore
        latency: 0,
      },
    });
    micSourceNode = audioCtx.createMediaStreamSource(micStream);
    micSourceNode.connect(recorderNode);
    toggleStat(true);
    wlog('[rec.js] 麦克风已连接');
  }

  // 麦克风开关事件
  var bg = 'layui-border-green';
  var br = 'layui-border-red';
  var micStat = false;
  function toggleStat(/**@type {boolean} */ s) {
    toggle.innerText = (s ? '关闭' : '开启') + '麦克风权限';
    toggle.classList.remove(s ? br : bg);
    toggle.classList.add(s ? bg : br);
    micStat = s;
  }
  toggle.addEventListener('click', () => {
    var li = layer.load(2);
    var ms = micStat;
    InitLazy(!ms)
      .then(() => {
        if (ms && micSourceNode) {
          // 关闭麦克风（解除占用）
          micSourceNode.disconnect(recorderNode);
          micStream.getTracks().forEach((track) => track.stop());
          micSourceNode = null;
          wlog('[rec.js] 麦克风已断开');
          toggleStat(false);
        }
      })
      .finally(() => layer.close(li));
  });
  // 文件选择器事件
  layui.upload.render({
    elem: '#upload',
    accept: 'file',
    acceptMime: 'audio/*',
    auto: false,
    choose: function (obj) {
      var /**@type {File} */ f;
      var fs = obj.getChooseFiles();
      for (var fk in fs) f = fs[fk];
      // @ts-ignore
      if (!f) return;
      if (audio.src) URL.revokeObjectURL(audio.src); // 释放旧 blob
      wlog('[index] 加载音频：' + f.name);
      audio.src = URL.createObjectURL(f);
      clip.disabled = false;
      audio.play(); // 将播放行为视为用户操作，缓解 autoplay 限制，尽管部分移动端设备仍然无法自动播放
    },
  });
  // 开始录制
  clip.addEventListener('click', () =>
    InitLazy().then(() => {
      recorderNode['port'].postMessage({
        message: 'start',
        duration: duration,
        sampleRate: audioCtx.sampleRate,
      });
      clip.disabled = true;
      canvas.classList.add('canvas-active');
      UpdateCanvas();
    }),
  );

  function UpdateCanvas() {
    var w = canvas.clientWidth;
    var h = canvas.clientHeight;
    canvas.width = w;
    canvas.height = h;
    canvasCtx.fillStyle = 'transparent'; // rgba(0,0,0,0)
    canvasCtx.fillRect(0, 0, w, h);
    if (audioBuffer) {
      // 注：兼容深色模式
      canvasCtx.fillStyle = document.documentElement.classList.contains('dark') ? 'white' : 'black';
      for (var x = 0; x < w * bufferHealth; x++) {
        var y = audioBuffer[Math.ceil((x / w) * audioBuffer.length)];
        var z = (Math.abs(y) * h) / 2;
        canvasCtx.fillRect(x, h / 2 - (y > 0 ? z : 0), 1, z);
      }
    }
    if (clip.disabled) requestAnimationFrame(UpdateCanvas);
  }

  async function InitLazy(/**@type {boolean} */ mic) {
    if (!audioCtx)
      await InitAudioCtx().catch((err) => {
        throw wlog('[rec.js] 无法启动音频上下文：' + String(err));
      });
    if (!micSourceNode && (!audio.src || mic))
      await InitMic().catch((err) => {
        throw wlog('[rec.js] 麦克风初始化失败：' + String(err));
      });
    if (!recorderNode) throw wlog('[index] 录音组件初始化失败');
  }
})();
