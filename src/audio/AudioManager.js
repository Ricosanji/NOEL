import { Howl, Howler } from 'howler';
import { CONFIG } from '../config.js';
import {
  createBlizzardBellUrl,
  createChimeUrl,
  createLullabyLoopUrl,
  createWindLoopUrl
} from './proceduralSounds.js';

/**
 * Quản lý toàn bộ âm thanh qua Howler.js:
 * Mở khóa an toàn sau thao tác chạm đầu tiên, không tự phát gây lỗi autoplay.
 */
export class AudioManager {
  constructor(storage) {
    this.storage = storage;
    this.unlocked = false;
    this.muted = storage ? Boolean(storage.getState().muted) : false;

    this.blobUrls = [];
    this.lullaby = null;
    this.wind = null;
    this.tapChime = null;
    this.lanternChimes = [];
    this.blizzardBell = null;
    this.voiceHowl = null;

    Howler.mute(this.muted);
  }

  _initSounds() {
    if (this.lullaby) return;

    const lullabyUrl = createLullabyLoopUrl();
    const windUrl = createWindLoopUrl();
    const tapUrl = createChimeUrl(987.77);
    const blizzardUrl = createBlizzardBellUrl();
    const lanternFreqs = [659.25, 783.99, 880.0, 987.77, 1174.66];

    this.blobUrls.push(lullabyUrl, windUrl, tapUrl, blizzardUrl);

    this.lullaby = new Howl({
      src: [lullabyUrl],
      format: ['wav'],
      loop: true,
      volume: 0
    });

    this.wind = new Howl({
      src: [windUrl],
      format: ['wav'],
      loop: true,
      volume: 0
    });

    this.tapChime = new Howl({
      src: [tapUrl],
      format: ['wav'],
      volume: 0.34
    });

    this.blizzardBell = new Howl({
      src: [blizzardUrl],
      format: ['wav'],
      volume: 0.42
    });

    this.lanternChimes = lanternFreqs.map((f) => {
      const url = createChimeUrl(f);
      this.blobUrls.push(url);
      return new Howl({
        src: [url],
        format: ['wav'],
        volume: 0.42
      });
    });

    if (CONFIG.VOICE_URL && typeof CONFIG.VOICE_URL === 'string' && CONFIG.VOICE_URL.trim()) {
      this.voiceHowl = new Howl({
        src: [CONFIG.VOICE_URL.trim()],
        volume: 0.85,
        onloaderror: () => {
          this.voiceHowl = null;
        }
      });
    }
  }

  async unlock() {
    try {
      if (Howler.ctx && Howler.ctx.state === 'suspended') {
        await Howler.ctx.resume();
      }
    } catch {
      // Bỏ qua nếu trình duyệt chưa tạo ctx
    }

    this._initSounds();

    if (!this.unlocked) {
      this.unlocked = true;
      if (this.lullaby && !this.lullaby.playing()) {
        this.lullaby.play();
        this.lullaby.fade(0, 0.36, 2200);
      }
      if (this.wind && !this.wind.playing()) {
        this.wind.play();
        this.wind.fade(0, 0.14, 2400);
      }
    }
  }

  playTap() {
    if (!this.unlocked || this.muted || !this.tapChime) return;
    this.tapChime.play();
  }

  playLanternChime(index = 0) {
    if (!this.unlocked || this.muted) return;
    const chime = this.lanternChimes[index % Math.max(1, this.lanternChimes.length)];
    if (chime) chime.play();
  }

  playBlizzardSwell() {
    if (!this.unlocked || this.muted) return;
    if (this.blizzardBell) {
      this.blizzardBell.play();
    }
    if (this.wind) {
      this.wind.fade(0.14, 0.45, 420);
      setTimeout(() => {
        if (this.wind && this.unlocked) {
          this.wind.fade(0.45, 0.14, 3400);
        }
      }, 1500);
    }
  }

  playVoice() {
    if (!this.unlocked || this.muted || !this.voiceHowl) return false;
    this.voiceHowl.play();
    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    Howler.mute(this.muted);
    if (this.storage) {
      this.storage.setMuted(this.muted);
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  setBackgroundActive(active) {
    if (!this.unlocked) return;
    if (active) {
      Howler.mute(this.muted);
    } else {
      Howler.mute(true);
    }
  }

  dispose() {
    if (this.lullaby) this.lullaby.unload();
    if (this.wind) this.wind.unload();
    if (this.tapChime) this.tapChime.unload();
    if (this.blizzardBell) this.blizzardBell.unload();
    if (this.voiceHowl) this.voiceHowl.unload();
    this.lanternChimes.forEach((h) => h.unload());
    this.blobUrls.forEach((url) => URL.revokeObjectURL(url));
    this.blobUrls = [];
  }
}
