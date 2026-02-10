// @ts-nocheck
log('# LX-Source Audio Match v250927');
var base = ((typeof api === 'string' && api) || '../') + 'api/v1/test/match?';
if (!navigator.clipboard) layer.alert('当前处于非安全环境，无法启用麦克风！', { icon: 2 });

const duration = 3;

var audioCtx, recorderNode, micSourceNode;
let audioBuffer, bufferHealth;
let audio = document.getElementById('audio');
let file = document.getElementById('file');
let clip = document.getElementById('invoke');
let usemic = document.getElementById('usemic');
let canvas = document.getElementById('canvas');
let canvasCtx = canvas.getContext('2d');
let logs = document.getElementById('logs');
logs.write = function (line) {
  var scroll = this.scrollHeight - this.clientHeight <= this.scrollTop + 30;
  var p = document.createElement('p');
  p.innerHTML = line;
  this.appendChild(p);
  if (scroll) this.scrollTop = this.scrollHeight;
  while (this.children.length > 50) this.removeChild(this.firstChild);
  // logs.innerHTML += line + "\n";
};
const ft = (i) => formatTime(Math.floor(i / 1e3));

function RecorderCallback(channelL) {
  let sampleBuffer = new Float32Array(channelL.subarray(0, duration * 8000));
  GenerateFP(sampleBuffer).then((FP) => {
    logs.write(`[index] 生成指纹 ${FP}`);
    logs.write('[index] 查询中, 请稍候...');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort(); // 取消请求
    }, 1e4); // 10s
    var opt = { signal: controller.signal };
    var key = localStorage.getItem(skey);
    if (key) opt.headers = { 'X-Request-Key': key };
    fetch(
      base +
        new URLSearchParams({
          duration: duration,
          audioFP: FP,
        }),
      opt,
    )
      .then((resp) => resp.json())
      .then((resp) => {
        clearTimeout(timeoutId); // 清除超时
        if (!resp.data.result) {
          return logs.write('[index] 查询失败：没有结果');
        }
        logs.write('[index] 查询完成，结果数量：' + resp.data.result.length);
        for (var song of resp.data.result) {
          /*'[result] <a target="_blank" href="/outer/#/url/wy/'.concat(
            song.song.id,
            '">',
            song.song.name,
            " - ",
            song.song.artists.map((v) => v.name).join("、"),
            " - ",
            song.song.album.name,
            " (",
            song.startTime / 1000,
            "s)</a>"
          );*/
          logs.write(
            `[result] <a target="_blank" href="../outer/#/url/wy/${
              song.song.id
            }">${song.song.name} - ${song.song.artists
              .map((v) => v.name)
              .join('、')} - ${song.song.album.name} (${ft(
              song.startTime,
            )}/${ft(song.song.duration)})</a>`,
          );
        }
      })
      .catch((err) => {
        if (err.name === 'AbortError') {
          logs.write('[index] 查询失败：请求超时');
        } else {
          logs.write('[index] 查询出错：' + err); // 其他错误
        }
      });
  });
}

function InitAudioCtx() {
  // AFP.wasm can't do it with anything other than 8KHz
  audioCtx = new AudioContext({ sampleRate: 8000 });
  if (audioCtx.state == 'suspended') return false;
  let audioNode = audioCtx.createMediaElementSource(audio);
  audioCtx.audioWorklet.addModule('rec.js').then(() => {
    recorderNode = new AudioWorkletNode(audioCtx, 'timed-recorder');
    audioNode.connect(recorderNode); // recorderNode doesn't output anything
    audioNode.connect(audioCtx.destination);
    recorderNode.port.onmessage = (event) => {
      switch (event.data.message) {
        case 'finished':
          RecorderCallback(event.data.recording);
          clip.innerHTML = '听歌识曲';
          clip.disabled = false;
          canvas.classList.remove('canvas-active');
          audioBuffer = null;
          break;
        case 'bufferhealth':
          clip.innerHTML = `${(duration * (1 - event.data.health)).toFixed(
            2,
          )}s`;
          bufferHealth = event.data.health;
          audioBuffer = event.data.recording;
          break;
        default:
          logs.write(event.data.message);
      }
    };
    InitMic();
  });
  return true;
}
function InitMic() {
  // Attempt to get user's microphone and connect it to the AudioContext.
  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
        latency: 0,
      },
    })
    .then((micStream) => {
      micSourceNode = audioCtx.createMediaStreamSource(micStream);
      micSourceNode.connect(recorderNode);
      usemic.checked = true;
      logs.write('[rec.js] 麦克风已连接');
    });
}

clip.addEventListener('click', () => {
  if (!audioCtx) return InitAudio();
  if (!recorderNode) return logs.write('[index] 录音组件初始化失败');
  recorderNode.port.postMessage({
    message: 'start',
    duration: duration,
  });
  clip.disabled = true;
  canvas.classList.add('canvas-active');
  UpdateCanvas();
});
usemic.addEventListener('change', () => {
  if (!audioCtx) return InitAudio();
  if (!micSourceNode) return InitMic();
  if (!usemic.checked) micSourceNode.disconnect(recorderNode);
  else micSourceNode.connect(recorderNode);
});
file.addEventListener('change', () => {
  file.files[0].arrayBuffer().then(async (buffer) => {
    logs.write('[index] 加载音频：' + file.files[0].name);
    audio.src = window.URL.createObjectURL(new Blob([buffer]));
    clip.disabled = false;
  });
});

function UpdateCanvas() {
  let w = canvas.clientWidth,
    h = canvas.clientHeight;
  (canvas.width = w), (canvas.height = h);
  canvasCtx.fillStyle = 'rgba(0,0,0,0)';
  canvasCtx.fillRect(0, 0, w, h);
  if (audioBuffer) {
    canvasCtx.fillStyle = 'black';
    for (var x = 0; x < w * bufferHealth; x++) {
      var y = audioBuffer[Math.ceil((x / w) * audioBuffer.length)];
      var z = (Math.abs(y) * h) / 2;
      canvasCtx.fillRect(x, h / 2 - (y > 0 ? z : 0), 1, z);
    }
  }
  if (clip.disabled) requestAnimationFrame(UpdateCanvas);
}

function InitAudio() {
  try {
    if (InitAudioCtx()) {
      logs.write('[rec.js] 音频上下文启动成功');
      logs.write('[rec.js] 初始化成功，再次点击进行识曲');
    }
  } catch (_) {
    logs.write('[rec.js] 无法启动音频上下文');
  }
}
