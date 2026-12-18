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
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function buildHeartMergeUrl() {
  const sr = 22050;
  const dur = 2.1;
  const out = new Float32Array(Math.floor(sr * dur));
  const freqs = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5];
  for (let k = 0; k < freqs.length; k += 1) {
    const f = freqs[k];
    const start = Math.floor(k * 0.08 * sr);
    for (let i = 0; i < out.length - start; i += 1) {
      const t = i / sr;
      const env = Math.min(1, t / 0.04) * Math.exp(-t * 1.9);
      out[start + i] += Math.sin(2 * Math.PI * f * t) * env * 0.14;
    }
  }
  return encodeWavBlob(out, sr);
}

function buildFireworkLaunchUrl() {
  const sr = 22050;
  const dur = 0.65;
  const out = new Float32Array(Math.floor(sr * dur));
  let phase = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sr;
    const f = 260 + t * 920;
    phase += (2 * Math.PI * f) / sr;
    const env = Math.sin((Math.PI * t) / dur) * 0.2;
    out[i] = Math.sin(phase) * env;
  }
  return encodeWavBlob(out, sr);
}

function buildFireworkBurstUrl() {
  const sr = 22050;
  const dur = 1.65;
  const out = new Float32Array(Math.floor(sr * dur));
  let seed = 9182;
  let lp = 0;

  for (let i = 0; i < out.length; i += 1) {
    const t = i / sr;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 4294967296) * 2 - 1;
    lp = lp * 0.92 + white * 0.08;
    const boom = Math.sin(2 * Math.PI * (78 * Math.exp(-t * 3.5)) * t) * Math.exp(-t * 5.2) * 0.55;
    const crackle = (white - lp) * (t > 0.14 && Math.random() < 0.08 ? 0.45 : 0.08) * Math.exp(-t * 2.1);
    out[i] = (boom + lp * Math.exp(-t * 2.6) * 0.65 + crackle) * 0.55;
  }
  return encodeWavBlob(out, sr);
}

function buildSimplePulseUrl(freqStart, freqEnd, dur = 0.26, gain = 0.25) {
  const sr = 22050;
  const out = new Float32Array(Math.floor(sr * dur));
  let phase = 0;
  for (let i = 0; i < out.length; i += 1) {
    const t = i / sr;
    const f = freqStart + (freqEnd - freqStart) * (t / dur);
    phase += (2 * Math.PI * f) / sr;
    const env = Math.min(1, t / 0.01) * Math.exp(-t * 8.5);
    out[i] = Math.sin(phase) * env * gain;
  }
  return encodeWavBlob(out, sr);
}

/**
 * Âm thanh bổ sung cho Game 4 (hợp nhất trái tim), Game 6 (Boss & Pháo hoa cực quang).
 */
export class BossSFX {
  constructor() {
    this.initialized = false;
    this.urls = [];
    this.sounds = {};
  }

  _reg(key, url, vol = 0.5) {
    this.urls.push(url);
    this.sounds[key] = new Howl({ src: [url], format: ['wav'], volume: vol });
  }

  ensureInit() {
    if (this.initialized) return;
    this.initialized = true;
    this._reg('heartMerge', buildHeartMergeUrl(), 0.55);
    this._reg('phaseShift', buildSimplePulseUrl(220, 660, 0.7, 0.34), 0.5);
    this._reg('bossHit', buildSimplePulseUrl(540, 320, 0.14, 0.18), 0.32);
    this._reg('grazed', buildSimplePulseUrl(340, 140, 0.35, 0.36), 0.52);
    this._reg('fwLaunch', buildFireworkLaunchUrl(), 0.36);
    this._reg('fwBurst', buildFireworkBurstUrl(), 0.56);
  }

  _play(key, rate = 1.0) {
    this.ensureInit();
    const h = this.sounds[key];
    if (!h) return;
    const id = h.play();
    if (rate !== 1.0) h.rate(rate, id);
  }

  playSyncHeartMerge() {
    this._play('heartMerge');
  }

  playBossPhaseShift() {
    this._play('phaseShift');
  }

  playBossHit() {
    this._play('bossHit', 0.92 + Math.random() * 0.18);
  }

  playPlayerGrazed() {
    this._play('grazed');
  }

  playFireworkLaunch() {
    this._play('fwLaunch', 0.9 + Math.random() * 0.2);
  }

  playFireworkBurst() {
    this._play('fwBurst', 0.88 + Math.random() * 0.24);
  }

  dispose() {
    Object.values(this.sounds).forEach((h) => h.unload());
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.sounds = {};
    this.urls = [];
    this.initialized = false;
  }
}
