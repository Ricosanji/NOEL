import { Howler } from 'howler';

/**
 * Bộ tổng hợp giai điệu Giáng Sinh trực tiếp bằng WebAudio API + 3 bản nhạc chuẩn theo cấp độ.
 */
export class ChristmasMelodySynth {
  constructor() {
    this.ctx = null;
  }

  ensureContext() {
    if (Howler.ctx) {
      this.ctx = Howler.ctx;
    } else if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  playNote(midi, durationSec = 0.45, gainLevel = 0.16) {
    if (Howler._muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freq = this.midiToFreq(midi);

    const oscMain = ctx.createOscillator();
    const oscOver = ctx.createOscillator();
    const gain = ctx.createGain();

    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, now);

    oscOver.type = 'triangle';
    oscOver.frequency.setValueAtTime(freq * 2.0, now);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.16, durationSec));

    oscMain.connect(gain);
    oscOver.connect(overGain);
    overGain.connect(gain);
    gain.connect(ctx.destination);

    oscMain.start(now);
    oscOver.start(now);
    oscMain.stop(now + durationSec + 0.04);
    oscOver.stop(now + durationSec + 0.04);
  }

  playLaneHit(lane, perfect = true) {
    const baseMidi = [72, 76, 79, 84][lane] || 76;
    this.playNote(baseMidi, perfect ? 0.28 : 0.18, perfect ? 0.12 : 0.08);
  }

  playLaneMiss() {
    this.playNote(45, 0.18, 0.08);
  }

  getChart(level = 1) {
    if (level === 1) {
      // Đêm Thánh Vô Cùng (Silent Night) - 96 BPM
      const notes = [
        [0, 67, 1], [1.5, 69, 2], [2.0, 67, 1], [3.0, 64, 0],
        [4.5, 67, 1], [6.0, 69, 2], [6.5, 67, 1], [7.5, 64, 0],
        [9.0, 74, 3], [10.5, 74, 3], [11.5, 71, 2],
        [13.0, 72, 2], [14.5, 72, 2], [15.5, 67, 1],
        [17.0, 69, 2], [18.5, 69, 2], [19.5, 72, 3], [20.5, 71, 2], [21.0, 69, 1],
        [22.0, 67, 1], [23.25, 69, 2], [23.75, 67, 1], [24.5, 64, 0],
        [26.0, 69, 2], [27.5, 69, 2], [28.5, 72, 3], [29.5, 71, 2], [30.0, 69, 1],
        [31.0, 67, 1], [32.25, 69, 2], [32.75, 67, 1], [33.5, 64, 0],
        [35.0, 74, 3], [36.5, 74, 3], [37.5, 77, 3], [38.5, 74, 2], [39.0, 71, 1], [40.0, 72, 2]
      ];
      return {
        title: 'Đêm Thánh Vô Cùng',
        bpm: 96,
        notes: notes.map(([beat, midi, lane]) => ({ beat: beat + 2, midi, lane, duration: 0.55 }))
      };
    }

    if (level === 2) {
      // Chuông Ngân Vang (Jingle Bells) - 124 BPM
      const notes = [
        [0, 64, 1], [1, 64, 1], [2, 64, 1],
        [4, 64, 1], [5, 64, 1], [6, 64, 1],
        [8, 64, 1], [9, 67, 2], [10, 60, 0], [11.5, 62, 0], [12, 64, 1],
        [15, 65, 2], [16, 65, 2], [17, 65, 2], [18, 65, 2],
        [19, 65, 2], [20, 64, 1], [21, 64, 1], [22, 64, 1], [22.5, 64, 1],
        [23, 64, 1], [24, 62, 0], [25, 62, 0], [26, 64, 1], [27, 62, 0], [28.5, 67, 3],
        [30, 64, 1], [31, 64, 1], [32, 64, 1],
        [34, 64, 1], [35, 64, 1], [36, 64, 1],
        [38, 64, 1], [39, 67, 2], [40, 60, 0], [41.5, 62, 0], [42, 64, 1],
        [44, 65, 2], [45, 65, 2], [46, 67, 3], [47, 67, 3], [48, 65, 2], [49, 62, 0], [50, 60, 0]
      ];
      return {
        title: 'Chuông Ngân Vang',
        bpm: 124,
        notes: notes.map(([beat, midi, lane]) => ({ beat: beat + 2, midi, lane, duration: 0.42 }))
      };
    }

    // Mức III: Khúc Chuông Tuyết (Carol of the Bells) - 144 BPM
    const notes = [];
    let b = 2;
    const motifA = [
      [0, 69, 2], [1, 67, 1], [1.5, 69, 2], [2, 65, 0]
    ];
    for (let bar = 0; bar < 4; bar += 1) {
      motifA.forEach(([off, m, l]) => notes.push({ beat: b + off, midi: m, lane: l, duration: 0.34 }));
      b += 3;
    }
    const motifClimb = [
      [0, 72, 3], [1, 71, 2], [1.5, 72, 3], [2, 69, 1],
      [3, 74, 3], [4, 72, 2], [4.5, 71, 1], [5, 69, 0],
      [6, 76, 3], [7, 74, 2], [7.5, 76, 3], [8, 72, 1],
      [9, 74, 3], [10, 72, 2], [10.5, 71, 1], [11, 69, 0]
    ];
    motifClimb.forEach(([off, m, l]) => notes.push({ beat: b + off, midi: m, lane: l, duration: 0.34 }));
    b += 12;

    for (let bar = 0; bar < 4; bar += 1) {
      const shift = bar >= 2 ? 1 : 0;
      motifA.forEach(([off, m, l]) =>
        notes.push({ beat: b + off, midi: m + shift * 5, lane: Math.min(3, l + shift), duration: 0.32 })
      );
      b += 3;
    }

    const finaleRun = [
      [0, 64, 0], [0.5, 65, 1], [1, 67, 2], [1.5, 69, 3],
      [2, 71, 2], [2.5, 72, 3], [3, 74, 3], [3.5, 76, 3],
      [4, 72, 2], [5, 69, 1], [6, 76, 3], [7, 69, 0]
    ];
    finaleRun.forEach(([off, m, l]) => notes.push({ beat: b + off, midi: m, lane: l, duration: 0.36 }));

    return {
      title: 'Khúc Chuông Tuyết',
      bpm: 144,
      notes
    };
  }
}
