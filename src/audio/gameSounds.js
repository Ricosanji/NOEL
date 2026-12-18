import { Howl } from 'howler';

function encodeWavUrl(samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }));
}

function synthTone({ duration = 0.4, freq = 523.25, freqEnd = null, type = 'sine', decay = 6.0, gain = 0.3 }) {
  const sr = 22050;
  const total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  let phase = 0;

  for (let i = 0; i < total; i += 1) {
    const t = i / sr;
    const f = freqEnd ? freq + (freqEnd - freq) * (t / duration) : freq;
    phase += (2 * Math.PI * f) / sr;
    let osc = Math.sin(phase);
    if (type === 'bell') {
      osc = osc * 0.68 + Math.sin(phase * 2.02) * 0.24 * Math.exp(-t * 8.0) + Math.sin(phase * 3.0) * 0.08;
    } else if (type === 'warm') {
      osc = osc * 0.78 + Math.sin(phase * 0.5) * 0.22;
    }
    const env = Math.min(1, t / 0.008) * Math.exp(-t * decay);
    out[i] = osc * env * gain;
  }
  return encodeWavUrl(out, sr);
}

function synthNoiseBurst({ duration = 0.35, color = 'white', decay = 5.0, gain = 0.22 }) {
  const sr = 22050;
  const total = Math.floor(sr * duration);
  const out = new Float32Array(total);
  let state = 4242;
  let lp = 0;

  for (let i = 0; i < total; i += 1) {
    const t = i / sr;
    state = (state * 1664525 + 1013904223) >>> 0;
    const white = (state / 4294967296) * 2 - 1;
    lp = lp * (color === 'deep' ? 0.96 : 0.78) + white * (color === 'deep' ? 0.04 : 0.22);
    const sig = color === 'crisp' ? white - lp : lp;
    const env = Math.min(1, t / 0.015) * Math.exp(-t * decay);
    out[i] = sig * env * gain;
  }
  return encodeWavUrl(out, sr);
}

function synthArpeggio(freqs, stepSec = 0.08, duration = 1.6, gain = 0.22) {
  const sr = 22050;
  const total = Math.floor(sr * duration);
  const out = new Float32Array(total);

  for (let n = 0; n < freqs.length; n += 1) {
    const start = Math.floor(n * stepSec * sr);
    const f = freqs[n];
    for (let j = 0; j < total - start; j += 1) {
      const t = j / sr;
      const env = Math.min(1, t / 0.008) * Math.exp(-t * 3.6);
      const val =
        Math.sin(2 * Math.PI * f * t) * 0.72 +
        Math.sin(2 * Math.PI * f * 2.0 * t) * 0.2 * Math.exp(-t * 6.0);
      out[start + j] += val * env * gain;
    }
  }
  return encodeWavUrl(out, sr);
}

/**
 * Âm thanh procedural riêng cho 3 mini-game (Howler WAV trong bộ nhớ, đồng bộ mute toàn cục).
 */
export class GameSFX {
  constructor() {
    this.initialized = false;
    this.urls = [];
    this.sounds = {};
    this.lastWipeAt = 0;
  }

  _register(key, url, volume = 0.45) {
    this.urls.push(url);
    this.sounds[key] = new Howl({
      src: [url],
      format: ['wav'],
      volume
    });
  }

  ensureInit() {
    if (this.initialized) return;
    this.initialized = true;

    this._register('frostWipe', synthNoiseBurst({ duration: 0.14, color: 'crisp', decay: 14.0, gain: 0.16 }), 0.28);

    const starNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    this.starSteps = starNotes.map((f, idx) => {
      const key = `star_${idx}`;
      this._register(key, synthTone({ duration: 0.55, freq: f, type: 'bell', decay: 4.8, gain: 0.28 }), 0.42);
      return key;
    });

    this._register('error', synthTone({ duration: 0.28, freq: 196, freqEnd: 138, type: 'warm', decay: 8.5, gain: 0.34 }), 0.45);
    this._register('windGust', synthNoiseBurst({ duration: 1.15, color: 'soft', decay: 1.8, gain: 0.34 }), 0.38);
    this._register('flameWhoosh', synthNoiseBurst({ duration: 0.24, color: 'soft', decay: 7.0, gain: 0.2 }), 0.3);
    this._register('flameOut', synthNoiseBurst({ duration: 0.45, color: 'deep', decay: 4.5, gain: 0.38 }), 0.5);
    this._register('lanternLit', synthArpeggio([587.33, 739.99, 880.0, 1174.66], 0.055, 1.35, 0.24), 0.48);

    this._register('skiCollect', synthTone({ duration: 0.36, freq: 1046.5, freqEnd: 1318.5, type: 'bell', decay: 6.2, gain: 0.28 }), 0.42);
    this._register('skiBoost', synthArpeggio([783.99, 1046.5, 1318.5, 1567.98], 0.045, 0.9, 0.22), 0.46);
    this._register('skiHit', synthNoiseBurst({ duration: 0.32, color: 'deep', decay: 6.5, gain: 0.55 }), 0.55);
    this._register('avalanche', synthNoiseBurst({ duration: 1.8, color: 'deep', decay: 1.1, gain: 0.6 }), 0.55);
    this._register('beatDown', synthTone({ duration: 0.14, freq: 130, freqEnd: 58, type: 'warm', decay: 18.0, gain: 0.36 }), 0.38);
    this._register('beatUp', synthNoiseBurst({ duration: 0.07, color: 'crisp', decay: 32.0, gain: 0.2 }), 0.22);

    this._register('win1', synthArpeggio([523.25, 659.25, 783.99, 1046.5], 0.09, 1.5, 0.22), 0.48);
    this._register('win2', synthArpeggio([523.25, 659.25, 783.99, 987.77, 1318.5], 0.08, 1.75, 0.22), 0.5);
    this._register('win3', synthArpeggio([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0], 0.07, 2.1, 0.22), 0.52);
    this._register('defeat', synthArpeggio([440.0, 392.0, 329.63, 261.63], 0.14, 1.4, 0.24), 0.44);
  }

  _play(key, rate = 1.0) {
    this.ensureInit();
    const h = this.sounds[key];
    if (!h) return;
    const id = h.play();
    if (rate !== 1.0) h.rate(rate, id);
  }

  playFrostWipe() {
    const now = performance.now();
    if (now - this.lastWipeAt < 110) return;
    this.lastWipeAt = now;
    this._play('frostWipe', 0.92 + Math.random() * 0.22);
  }

  playStarConnect(stepIndex = 0) {
    this.ensureInit();
    const idx = stepIndex % this.starSteps.length;
    this._play(this.starSteps[idx]);
  }

  playError() {
    this._play('error');
  }

  playWindGust() {
    this._play('windGust');
  }

  playFlameWhoosh() {
    this._play('flameWhoosh', 0.95 + Math.random() * 0.15);
  }

  playFlameOut() {
    this._play('flameOut');
  }

  playLanternLit() {
    this._play('lanternLit');
  }

  playSkiCollect(combo = 0) {
    const rate = Math.min(1.45, 1.0 + combo * 0.045);
    this._play('skiCollect', rate);
  }

  playSkiBoost() {
    this._play('skiBoost');
  }

  playSkiHit() {
    this._play('skiHit');
  }

  playAvalancheRumble() {
    this._play('avalanche');
  }

  playBeatTick(isDownbeat = false) {
    this._play(isDownbeat ? 'beatDown' : 'beatUp');
  }

  playVictory(stars = 3) {
    const key = stars >= 3 ? 'win3' : stars === 2 ? 'win2' : 'win1';
    this._play(key);
  }

  playDefeat() {
    this._play('defeat');
  }

  dispose() {
    Object.values(this.sounds).forEach((h) => h.unload());
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.sounds = {};
    this.urls = [];
    this.initialized = false;
  }
}
