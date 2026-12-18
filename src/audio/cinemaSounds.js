import { Howl } from 'howler';

function encodeWavBlob(samples, sr = 22050) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buf);
  const wr = (o, s) => {
    for (let i = 0; i < s.length; i += 1) view.setUint8(o + i, s.charCodeAt(i));
  };
  wr(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  wr(8, 'WAVE');
  wr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  wr(36, 'data');
  view.setUint32(40, n * 2, true);

  let off = 44;
  for (let i = 0; i < n; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }
  return URL.createObjectURL(new Blob([bufferFrom(buf)], { type: 'audio/wav' }));
}

function bufferFrom(ab) {
  return ab;
}

function buildIntroRevealUrl() {
  const sr = 22050;
  const dur = 2.6;
  const out = new Float32Array(Math.floor(sr * dur));
  const notes = [174.61, 261.63, 349.23, 440.0, 523.25, 659.25, 783.99];
  for (let n = 0; n < notes.length; n += 1) {
    const f = notes[n];
    const start = Math.floor(n * 0.085 * sr);
    for (let i = 0; i < out.length - start; i += 1) {
      const t = i / sr;
      const env = Math.min(1, t / 0.06) * Math.exp(-t * 1.45);
      out[start + i] += Math.sin(2 * Math.PI * f * t) * env * 0.11;
    }
  }
  return encodeWavBlob(out, sr);
}

function buildTransitionWhooshUrl() {
  const sr = 22050;
  const dur = 0.85;
  const out = new Float32Array(Math.floor(sr * dur));
  let seed = 7331;
  let lp = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sr;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    lp = lp * 0.91 + white * 0.09;
    const env = Math.sin((Math.PI * t) / dur);
    const shimmer = Math.sin(2 * Math.PI * 1046.5 * t) * Math.exp(-t * 4.5) * 0.08;
    out[i] = (lp * 0.34 * env + shimmer * env);
  }
  return encodeWavBlob(out, sr);
}

function buildWarpDiveUrl() {
  const sr = 22050;
  const dur = 2.4;
  const out = new Float32Array(Math.floor(sr * dur));
  let phase = 0;
  let subPhase = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sr;
    const norm = t / dur;
    // Tiếng cổng không gian tăng dần tần số + âm bass trầm vang ở điểm bùng nổ
    const f = 95 + Math.pow(norm, 1.65) * 680;
    phase += (2 * Math.PI * f) / sr;
    subPhase += (2 * Math.PI * (f * 0.5)) / sr;
    const env = Math.sin(Math.PI * Math.min(1, norm));
    const swell = Math.exp(-Math.pow((norm - 0.55) * 3.8, 2));
    const chord =
      (Math.sin(2 * Math.PI * 523.25 * t) +
        Math.sin(2 * Math.PI * 659.25 * t) +
        Math.sin(2 * Math.PI * 783.99 * t)) *
      0.048 *
      swell;
    out[i] = Math.sin(phase) * env * 0.14 + Math.sin(subPhase) * swell * 0.12 + chord;
  }
  return encodeWavBlob(out, sr);
}

function buildPortalChimeUrl() {
  const sr = 22050;
  const dur = 1.6;
  const out = new Float32Array(Math.floor(sr * dur));
  const freqs = [392.0, 493.88, 587.33, 783.99, 987.77];
  for (let k = 0; k < freqs.length; k += 1) {
    const st = Math.floor(k * 0.065 * sr);
    for (let i = 0; i < out.length - st; i += 1) {
      const t = i / sr;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 2.1);
      out[st + i] += Math.sin(2 * Math.PI * freqs[k] * t) * env * 0.095;
    }
  }
  return encodeWavBlob(out, sr);
}

/**
 * Âm thanh điện ảnh cho các nhịp chuyển cảnh, mở màn và lặn vào quả cầu tuyết.
 */
export class CinemaSFX {
  constructor() {
    this.initialized = false;
    this.urls = [];
    this.sounds = {};
  }

  _reg(key, url, vol = 0.45) {
    this.urls.push(url);
    this.sounds[key] = new Howl({ src: [url], format: ['wav'], volume: vol });
  }

  ensureInit() {
    if (this.initialized) return;
    this.initialized = true;
    this._reg('introReveal', buildIntroRevealUrl(), 0.46);
    this._reg('whoosh', buildTransitionWhooshUrl(), 0.42);
    this._reg('warpDive', buildWarpDiveUrl(), 0.5);
    this._reg('portalChime', buildPortalChimeUrl(), 0.46);
  }

  playIntroReveal() {
    this.ensureInit();
    this.sounds.introReveal?.play();
  }

  playPortalChime() {
    this.ensureInit();
    this.sounds.portalChime?.play();
  }

  playTransitionWhoosh() {
    this.ensureInit();
    this.sounds.whoosh?.play();
  }

  playWarpDive() {
    this.ensureInit();
    this.sounds.warpDive?.play();
  }

  dispose() {
    Object.values(this.sounds).forEach((h) => h.unload());
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.sounds = {};
    this.urls = [];
    this.initialized = false;
  }
}
