export class MusicBoxAudio {
  #ctx = null;
  #masterGain = null;
  #compressor = null;
  #reverb = null;
  #analyserLevel = null;
  #analyserSpectrum = null;
  #levelData = null;
  #muted = false;
  #ready = false;
  #activeNodes = new Set();

  constructor() {
    // 懒初始化，resume时才创建上下文
  }

  /**
   * 恢复音频上下文，必须在用户手势内调用
   * @returns {Promise<boolean>} 是否成功ready
   */
  async resume() {
    if (this.#ready) return true;
    if (!window.AudioContext && !window.webkitAudioContext) {
      return false;
    }

    try {
      // 创建上下文
      this.#ctx = new (window.AudioContext || window.webkitAudioContext)();
      
      // 效果链
      // 主增益 → 压缩器 → 目标
      this.#masterGain = this.#ctx.createGain();
      this.#masterGain.gain.value = this.#muted ? 0 : 0.7;

      this.#compressor = this.#ctx.createDynamicsCompressor();
      this.#compressor.threshold.value = -24;
      this.#compressor.knee.value = 10;
      this.#compressor.ratio.value = 4;
      this.#compressor.attack.value = 0.003;
      this.#compressor.release.value = 0.25;

      // 混响：生成短金属混响IR
      const reverbLength = 0.8;
      const sampleRate = this.#ctx.sampleRate;
      const irBuffer = this.#ctx.createBuffer(2, sampleRate * reverbLength, sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = irBuffer.getChannelData(ch);
        for (let i = 0; i < channel.length; i++) {
          // 指数衰减的噪音
          channel[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / channel.length, 4);
        }
      }
      this.#reverb = this.#ctx.createConvolver();
      this.#reverb.buffer = irBuffer;
      const reverbGain = this.#ctx.createGain();
      reverbGain.gain.value = 0.15;

      // 电平分析器
      this.#analyserLevel = this.#ctx.createAnalyser();
      this.#analyserLevel.fftSize = 256;
      this.#analyserLevel.smoothingTimeConstant = 0.3;
      this.#levelData = new Float32Array(this.#analyserLevel.frequencyBinCount);

      // 频谱分析器
      this.#analyserSpectrum = this.#ctx.createAnalyser();
      this.#analyserSpectrum.fftSize = 128;
      this.#analyserSpectrum.smoothingTimeConstant = 0.2;

      // 连接效果链
      this.#masterGain.connect(this.#compressor);
      this.#compressor.connect(this.#reverb);
      this.#compressor.connect(this.#analyserLevel);
      this.#compressor.connect(this.#analyserSpectrum);
      this.#reverb.connect(reverbGain);
      reverbGain.connect(this.#ctx.destination);
      this.#compressor.connect(this.#ctx.destination);

      // 恢复上下文，超时避免无限等待
      if (this.#ctx.state === 'suspended') {
        try {
          await Promise.race([
            this.#ctx.resume(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Audio resume timeout')), 1000))
          ]);
        } catch (e) {
          console.warn('Audio resume failed:', e);
        }
      }

      this.#ready = this.#ctx.state === 'running';
      return this.#ready;
    } catch (e) {
      console.warn('Audio init failed:', e);
      this.#ready = false;
      return false;
    }
  }

  /**
   * 获取音频状态（E2E测试用）
   * @returns {object} { ready: boolean, contextState: 'none'|'suspended'|'running'|'closed', muted: boolean }
   */
  getState() {
    return {
      ready: this.#ready,
      contextState: this.#ctx ? this.#ctx.state : 'none',
      muted: this.#muted
    };
  }

  /**
   * 触发一个八音盒音符
   * @param {number} midi - MIDI编号
   * @param {object} options - 选项：velocity(0.6~1), pan(-0.6~0.6)
   */
  noteOn(midi, { velocity = 0.8, pan = 0 } = {}) {
    if (!this.#ready || this.#muted || midi < 48 || midi > 83) return;

    try {
      const now = this.#ctx.currentTime;
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      const vel = Math.max(0.3, Math.min(1, velocity));
      const decayTime = 0.8 + (83 - midi) * 0.02; // 低音更长衰减

      // 声像
      const panner = this.#ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.6, Math.min(0.6, pan));

      // 增益包络
      const gain = this.#ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(vel * 0.2, now + 0.005); // 快速起音
      gain.gain.exponentialRampToValueAtTime(0.001, now + decayTime); // 指数衰减

      // 振荡器组：基频 + 轻微不谐和泛音
      const osc1 = this.#ctx.createOscillator();
      osc1.frequency.value = freq;
      osc1.type = 'sine';

      const osc2 = this.#ctx.createOscillator();
      osc2.frequency.value = freq * 1.01; // 1% 失谐泛音
      osc2.type = 'triangle';
      const osc2Gain = this.#ctx.createGain();
      osc2Gain.gain.value = 0.25;

      const osc3 = this.#ctx.createOscillator();
      osc3.frequency.value = freq * 2.02; // 2倍频 2%失谐
      osc3.type = 'sine';
      const osc3Gain = this.#ctx.createGain();
      osc3Gain.gain.value = 0.15;

      // 连接
      osc1.connect(gain);
      osc2.connect(osc2Gain);
      osc2Gain.connect(gain);
      osc3.connect(osc3Gain);
      osc3Gain.connect(gain);
      gain.connect(panner);
      panner.connect(this.#masterGain);

      // 启动
      osc1.start(now);
      osc2.start(now);
      osc3.start(now);

      // 停止并清理
      const stopTime = now + decayTime + 0.1;
      osc1.stop(stopTime);
      osc2.stop(stopTime);
      osc3.stop(stopTime);

      // 记录活动节点
      const nodes = [osc1, osc2, osc3, osc2Gain, osc3Gain, gain, panner];
      nodes.forEach(n => this.#activeNodes.add(n));
      setTimeout(() => {
        nodes.forEach(n => {
          try { n.disconnect(); } catch {}
          this.#activeNodes.delete(n);
        });
      }, (decayTime + 0.2) * 1000);
    } catch (e) {
      console.warn('noteOn failed:', e);
    }
  }

  /**
   * 触发机械音效
   * @param {string} kind - 'ratchet' | 'lever' | 'thud'
   */
  click(kind = 'ratchet') {
    if (!this.#ready || this.#muted) return;

    try {
      const now = this.#ctx.currentTime;
      const gain = this.#ctx.createGain();
      let osc = null;
      let duration = 0.05;
      let volume = 0.2;

      switch (kind) {
        case 'ratchet': // 棘轮滴答
          osc = this.#ctx.createOscillator();
          osc.frequency.value = 2000 + Math.random() * 500;
          osc.type = 'square';
          gain.gain.setValueAtTime(volume, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
          duration = 0.03;
          break;
        case 'lever': // 拨杆咔哒
          osc = this.#ctx.createOscillator();
          osc.frequency.setValueAtTime(800, now);
          osc.frequency.exponentialRampToValueAtTime(200, now + 0.05);
          osc.type = 'square';
          gain.gain.setValueAtTime(volume * 1.5, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          duration = 0.06;
          break;
        case 'thud': // 闷响
          osc = this.#ctx.createOscillator();
          osc.frequency.setValueAtTime(150, now);
          osc.frequency.exponentialRampToValueAtTime(50, now + 0.1);
          osc.type = 'sine';
          gain.gain.setValueAtTime(volume * 2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
          duration = 0.11;
          break;
        default:
          return;
      }

      osc.connect(gain);
      gain.connect(this.#masterGain);
      osc.start(now);
      osc.stop(now + duration);

      setTimeout(() => {
        try { osc.disconnect(); gain.disconnect(); } catch {}
      }, duration * 1000 + 10);
    } catch (e) {
      console.warn('click failed:', e);
    }
  }

  /**
   * 设置静音，平滑过渡
   * @param {boolean} muted - 是否静音
   */
  setMuted(muted) {
    if (this.#muted === muted) return;
    this.#muted = muted;
    if (!this.#ready) return;

    const now = this.#ctx.currentTime;
    if (muted) {
      this.#masterGain.gain.linearRampToValueAtTime(0, now + 0.05);
    } else {
      this.#masterGain.gain.linearRampToValueAtTime(0.7, now + 0.05);
    }
  }

  /**
   * 获取静音状态
   * @returns {boolean}
   */
  isMuted() {
    return this.#muted;
  }

  /**
   * 获取当前RMS电平 0~1
   * @returns {number}
   */
  getLevel() {
    if (!this.#ready || this.#muted) return 0;
    try {
      this.#analyserLevel.getFloatTimeDomainData(this.#levelData);
      let sum = 0;
      for (let i = 0; i < this.#levelData.length; i++) {
        sum += this.#levelData[i] * this.#levelData[i];
      }
      const rms = Math.sqrt(sum / this.#levelData.length);
      return Math.min(1, rms * 3); // 放大3倍到0~1范围
    } catch (e) {
      return 0;
    }
  }

  /**
   * 填充频谱数据
   * @param {Uint8Array} targetUint8Array - 目标数组，长度32~64
   * @returns {boolean} 是否成功
   */
  getSpectrum(targetUint8Array) {
    if (!this.#ready || this.#muted || !(targetUint8Array instanceof Uint8Array)) {
      return false;
    }
    try {
      if (targetUint8Array.length > this.#analyserSpectrum.frequencyBinCount) {
        const temp = new Uint8Array(this.#analyserSpectrum.frequencyBinCount);
        this.#analyserSpectrum.getByteFrequencyData(temp);
        // 下采样到目标长度
        const step = temp.length / targetUint8Array.length;
        for (let i = 0; i < targetUint8Array.length; i++) {
          const idx = Math.floor(i * step);
          targetUint8Array[i] = temp[idx];
        }
      } else {
        this.#analyserSpectrum.getByteFrequencyData(targetUint8Array);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /**
   * 释放所有资源
   */
  dispose() {
    // 清理所有活动节点
    this.#activeNodes.forEach(n => {
      try { n.disconnect(); } catch {}
    });
    this.#activeNodes.clear();

    if (this.#ctx) {
      try {
        this.#ctx.close();
      } catch (e) {}
    }
    this.#ctx = null;
    this.#masterGain = null;
    this.#compressor = null;
    this.#reverb = null;
    this.#analyserLevel = null;
    this.#analyserSpectrum = null;
    this.#ready = false;
  }
}
