/* AudioWorkletProcesser must be initialized as modules (i.e. seperate files)
 *  Ref : https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor
 */
class TimedRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.max_length = 0; // 最终 8kHz 样本长度
    this.recbuffer = null; // Float32Array 存储 8kHz 数据
    this.recording = false;
    this.buf_index = 0;

    this.inputRate = 48000; // 默认采样率，主线程会传
    this.outputRate = 8000; // 固定 8kHz
    this.downsampleRatio = 6; // inputRate / outputRate
    this.accumulator = 0; // 平均法累加
    this.accCount = 0;

    this.port.onmessage = (event) => {
      if (event.data.message === 'start') {
        // 接收主线程传入的实际采样率
        this.inputRate = event.data.sampleRate || 48000;
        this.downsampleRatio = this.inputRate / this.outputRate;

        this.max_length = Math.floor(event.data.duration * this.outputRate);
        this.recbuffer = new Float32Array(this.max_length);
        this.buf_index = 0;
        this.accumulator = 0;
        this.accCount = 0;
        this.recording = true;

        this.port.postMessage({ message: '[rec.js] 录制开始' });
      }
    };
  }

  process(inputs) {
    if (!this.recording) return true;

    const channelL = inputs[0]?.[0];
    if (!channelL) return true;

    // 实时返回 buffer 健康度
    this.port.postMessage({
      message: 'bufferhealth',
      health: this.buf_index / this.max_length,
      recording: this.recbuffer,
    });

    // 平均法降采样
    for (let i = 0; i < channelL.length; i++) {
      this.accumulator += channelL[i];
      this.accCount++;

      if (this.accCount >= this.downsampleRatio) {
        if (this.buf_index >= this.max_length) {
          this.recording = false;
          this.port.postMessage({ message: '[rec.js] 录制结束' });
          this.port.postMessage({
            message: 'finished',
            recording: this.recbuffer,
          });
          break;
        }

        // 保存降采样结果
        this.recbuffer[this.buf_index++] = this.accumulator / this.accCount;
        this.accumulator = 0;
        this.accCount = 0;
      }
    }

    return true;
  }
}

registerProcessor('timed-recorder', TimedRecorder);
