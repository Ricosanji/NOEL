import { KalmanPitchTracker } from './advancedLogic.js';
import { clamp, damp } from './math.js';

/**
 * Nhận diện cao độ giọng ngân nga theo thời gian thực bằng thuật toán Autocorrelation
 * kết hợp bộ lọc Kalman 1D + Median 5 mẫu để giữ cao độ ổn định mượt mà.
 */
export class PitchDetector {
  constructor(sensors) {
    this.sensors = sensors;
    this.active = false;
    this.ownStream = null;
    this.audioCtx = null;
    this.analyser = null;
    this.buffer = new Float32Array(2048);

    this.tracker = new KalmanPitchTracker();
    this.pitchHz = 0;
    this.smoothHz = 0;
    this.confidence = 0;
    this.activeLane = -1;
    this.minMidi = 50; // D3
    this.maxMidi = 67; // G4
  }

  async start() {
    if (this.active) return true;

    try {
      // Tái sử dụng stream mic nếu SensorManager đã mở, hoặc xin mới khi cần
      if (this.sensors && this.sensors.micEnabled && this.sensors.micStream && this.sensors.audioCtx) {
        this.audioCtx = this.sensors.audioCtx;
        if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();
        const src = this.audioCtx.createMediaStreamSource(this.sensors.micStream);
        this.analyser = this.audioCtx.createAnalyser();
        this.analyser.fftSize = 2048;
        src.connect(this.analyser);
        this.active = true;
        return true;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        return false;
      }

      this.ownStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      this.audioCtx = new AudioCtor();
      if (this.audioCtx.state === 'suspended') await this.audioCtx.resume();

      const src = this.audioCtx.createMediaStreamSource(this.ownStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 2048;
      src.connect(this.analyser);
      this.active = true;
      return true;
    } catch {
      this.active = false;
      return false;
    }
  }

  _detectAutocorrelation(buf, sampleRate) {
    const size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i += 1) {
      rms += buf[i] * buf[i];
    }
    rms = Math.sqrt(rms / size);
    if (rms < 0.014) return { freq: 0, conf: 0 };

    const minLag = Math.floor(sampleRate / 920);
    const maxLag = Math.min(Math.floor(size / 2), Math.floor(sampleRate / 85));

    let bestLag = -1;
    let bestCorr = 0;
    const corrs = new Float32Array(maxLag + 2);

    for (let lag = minLag; lag <= maxLag; lag += 1) {
      let num = 0;
      let denA = 0;
      let denB = 0;
      for (let i = 0; i < size - lag; i += 2) {
        const a = buf[i];
        const b = buf[i + lag];
        num += a * b;
        denA += a * a;
        denB += b * b;
      }
      const denom = Math.sqrt(denA * denB);
      const corr = denom > 1e-6 ? num / denom : 0;
      corrs[lag] = corr;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestLag = lag;
      }
    }

    if (bestLag <= minLag || bestCorr < 0.62) {
      return { freq: 0, conf: bestCorr };
    }

    // Nội suy parabol quanh đỉnh để lấy tần số mượt
    const cPrev = corrs[bestLag - 1] || bestCorr;
    const cNext = corrs[bestLag + 1] || bestCorr;
    const denom = 2 * (2 * bestCorr - cPrev - cNext);
    const shift = Math.abs(denom) > 1e-6 ? (cNext - cPrev) / denom : 0;
    const refinedLag = bestLag + clamp(shift, -0.5, 0.5);

    return {
      freq: sampleRate / refinedLag,
      conf: bestCorr
    };
  }

  update(dt) {
    if (!this.active || !this.analyser || !this.audioCtx) {
      this.activeLane = -1;
      this.pitchHz = 0;
      return;
    }

    this.analyser.getFloatTimeDomainData(this.buffer);
    const { freq, conf } = this._detectAutocorrelation(this.buffer, this.audioCtx.sampleRate);
    this.confidence = conf;

    if (freq > 80 && freq < 950) {
      const filtered = this.tracker.update(freq, conf, dt);
      this.pitchHz = filtered > 0 ? filtered : freq;
      this.smoothHz = this.pitchHz;
      const midi = 69 + 12 * Math.log2(this.smoothHz / 440);

      // Mở rộng nhẹ dải âm nếu người chơi hát cao/thấp hơn mặc định
      if (midi < this.minMidi) this.minMidi = damp(this.minMidi, midi, 1.5, dt);
      if (midi > this.maxMidi) this.maxMidi = damp(this.maxMidi, midi, 1.5, dt);

      this.activeLane = this.tracker.getStableLane(this.minMidi, this.maxMidi);
    } else {
      this.tracker.update(0, 0, dt);
      this.pitchHz = 0;
      this.activeLane = -1;
    }
  }

  getPitchHz() {
    return Math.round(this.pitchHz);
  }

  getActiveLane() {
    return this.activeLane;
  }

  dispose() {
    this.active = false;
    this.tracker.reset();
    if (this.ownStream) {
      this.ownStream.getTracks().forEach((t) => t.stop());
      this.ownStream = null;
    }
    if (this.audioCtx && (!this.sensors || this.audioCtx !== this.sensors.audioCtx)) {
      if (this.audioCtx.state !== 'closed') {
        this.audioCtx.close().catch(() => {});
      }
    }
    this.audioCtx = null;
    this.analyser = null;
  }
}
