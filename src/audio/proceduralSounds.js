/**
 * Bộ tổng hợp âm thanh procedural 16-bit PCM WAV trong bộ nhớ (0 asset nặng).
 */
function encodeWavBlobUrl(samples, sampleRate = 22050) {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

/**
 * Tạo vòng lặp nhạc hộp âm nhạc / celesta mùa đông 16 giây liền mạch
 */
export function createLullabyLoopUrl() {
  const sampleRate = 22050;
  const duration = 16.0;
  const total = Math.floor(sampleRate * duration);
  const samples = new Float32Array(total);

  // Hợp âm Fmaj9 -> Dm9 -> Bbmaj7 -> C9sus4 (mỗi hợp âm 4 giây)
  const chords = [
    [174.61, 261.63, 329.63, 392.0, 523.25], // Fmaj9
    [146.83, 220.0, 261.63, 329.63, 440.0], // Dm9
    [116.54, 233.08, 293.66, 349.23, 440.0], // Bbmaj7
    [130.81, 261.63, 349.23, 392.0, 587.33] // C9sus4
  ];

  // Nốt celesta rải nhẹ
  const melody = [
    { t: 0.25, f: 698.46, d: 2.2 },
    { t: 1.25, f: 880.0, d: 2.0 },
    { t: 2.25, f: 783.99, d: 2.2 },
    { t: 3.25, f: 1046.5, d: 2.4 },
    { t: 4.25, f: 659.25, d: 2.2 },
    { t: 5.25, f: 880.0, d: 2.0 },
    { t: 6.25, f: 698.46, d: 2.2 },
    { t: 7.25, f: 783.99, d: 2.4 },
    { t: 8.25, f: 587.33, d: 2.2 },
    { t: 9.25, f: 698.46, d: 2.0 },
    { t: 10.25, f: 880.0, d: 2.2 },
    { t: 11.25, f: 783.99, d: 2.4 },
    { t: 12.25, f: 659.25, d: 2.0 },
    { t: 13.25, f: 587.33, d: 2.0 },
    { t: 14.25, f: 783.99, d: 2.5 },
    { t: 15.1, f: 698.46, d: 1.8 }
  ];

  // Warm pad nền dịu nhẹ
  for (let i = 0; i < total; i += 1) {
    const t = i / sampleRate;
    const chordFloat = (t / 4.0) % chords.length;
    const idxA = Math.floor(chordFloat);
    const idxB = (idxA + 1) % chords.length;
    const localT = chordFloat - idxA;
    const blend = Math.max(0, Math.min(1, (localT - 0.72) / 0.28));
    const smoothBlend = blend * blend * (3 - 2 * blend);

    let pad = 0;
    const chordA = chords[idxA];
    const chordB = chords[idxB];
    for (let k = 0; k < chordA.length; k += 1) {
      const fA = chordA[k];
      const fB = chordB[k];
      const sA = Math.sin(2 * Math.PI * fA * t) * (1 - smoothBlend);
      const sB = Math.sin(2 * Math.PI * fB * t) * smoothBlend;
      pad += (sA + sB) * (k === 0 ? 0.14 : 0.075);
    }

    // LFO thở chậm 0.125 Hz (khớp chu kỳ 16s để nối vòng hoàn hảo)
    const breathe = 0.75 + 0.25 * Math.sin(2 * Math.PI * (t / duration) * 2.0);
    samples[i] = pad * breathe * 0.42;
  }

  // Cộng thêm tiếng celesta mềm mại (hỗ trợ wrap sang đầu vòng)
  for (let m = 0; m < melody.length; m += 1) {
    const note = melody[m];
    const startIdx = Math.floor(note.t * sampleRate);
    const len = Math.floor(note.d * sampleRate);
    for (let j = 0; j < len; j += 1) {
      const nt = j / sampleRate;
      const env = Math.min(1, nt / 0.015) * Math.exp(-nt * 2.4);
      const tone =
        Math.sin(2 * Math.PI * note.f * nt) * 0.72 +
        Math.sin(2 * Math.PI * note.f * 2.0 * nt) * 0.18 * Math.exp(-nt * 4.5);
      const targetIdx = (startIdx + j) % total;
      samples[targetIdx] += tone * env * 0.16;
    }
  }

  return encodeWavBlobUrl(samples, sampleRate);
}

/**
 * Gió tuyết bắc cực êm dịu 6 giây nối vòng không khựng
 */
export function createWindLoopUrl() {
  const sampleRate = 22050;
  const duration = 6.0;
  const total = Math.floor(sampleRate * duration);
  const raw = new Float32Array(total);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let state = 1337;
  for (let i = 0; i < total; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const white = (state / 4294967296) * 2 - 1;
    b0 = 0.996 * b0 + white * 0.045;
    b1 = 0.97 * b1 + b0 * 0.08;
    b2 = 0.92 * b2 + b1 * 0.12;
    const t = i / sampleRate;
    const swell = 0.65 + 0.35 * Math.sin((2 * Math.PI * t) / duration);
    raw[i] = b2 * swell * 0.45;
  }

  // Crossfade 0.5s cuối vào đầu để loop hoàn toàn mượt
  const fadeSamples = Math.floor(sampleRate * 0.5);
  const out = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    out[i] = raw[i];
  }
  for (let i = 0; i < fadeSamples; i += 1) {
    const k = i / fadeSamples;
    out[i] = raw[i] * k + raw[total - fadeSamples + i] * (1 - k);
  }

  return encodeWavBlobUrl(out, sampleRate);
}

/**
 * Tiếng chuông pha lê tinh tế khi chạm đèn lồng hoặc UI
 */
export function createChimeUrl(baseFreq = 880) {
  const sampleRate = 22050;
  const duration = 1.45;
  const total = Math.floor(sampleRate * duration);
  const samples = new Float32Array(total);

  const partials = [1.0, 2.0, 2.98, 4.02];
  const weights = [0.65, 0.25, 0.12, 0.05];

  for (let i = 0; i < total; i += 1) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.008);
    let sum = 0;
    for (let p = 0; p < partials.length; p += 1) {
      const decay = Math.exp(-t * (2.6 + p * 1.4));
      sum += Math.sin(2 * Math.PI * baseFreq * partials[p] * t) * weights[p] * decay;
    }
    samples[i] = sum * attack * 0.38;
  }

  return encodeWavBlobUrl(samples, sampleRate);
}

/**
 * Chuỗi chuông lấp lánh khi lắc bão tuyết
 */
export function createBlizzardBellUrl() {
  const sampleRate = 22050;
  const duration = 2.4;
  const total = Math.floor(sampleRate * duration);
  const samples = new Float32Array(total);
  const freqs = [1046.5, 1318.5, 1567.98, 1760.0, 2093.0, 1567.98, 2349.3];

  for (let n = 0; n < freqs.length; n += 1) {
    const startIdx = Math.floor(n * 0.095 * sampleRate);
    const freq = freqs[n];
    for (let j = 0; j < total - startIdx; j += 1) {
      const t = j / sampleRate;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 3.8);
      const tone =
        Math.sin(2 * Math.PI * freq * t) * 0.65 +
        Math.sin(2 * Math.PI * freq * 2.5 * t) * 0.25 * Math.exp(-t * 6.0);
      samples[startIdx + j] += tone * env * 0.18;
    }
  }

  return encodeWavBlobUrl(samples, sampleRate);
}
