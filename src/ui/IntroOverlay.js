import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { normalizeNameForStars } from '../utils/constellationBuilder.js';
import { Haptics } from './Haptics.js';

function formatVietnameseDate(isoDate) {
  try {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return 'Đêm Giáng Sinh';
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  } catch {
    return 'Đêm Giáng Sinh';
  }
}

export class IntroOverlay {
  constructor(root, { audio, cinemaSfx, transition, sensors, onStagePermissions, onComplete }) {
    this.root = root;
    this.audio = audio;
    this.cinemaSfx = cinemaSfx;
    this.transition = transition;
    this.sensors = sensors;
    this.onStagePermissions = onStagePermissions;
    this.onComplete = onComplete;

    this.el = null;
    this.stageMain = null;
    this.permPanel = null;
    this.isEntering = false;
  }

  _buildTitleChars(text) {
    return [...text]
      .map((ch) => {
        if (ch === '\n') return '<br />';
        if (ch === ' ') return '<span class="intro-title-space">&nbsp;</span>';
        return `<span class="intro-title-char">${ch}</span>`;
      })
      .join('');
  }

  mount() {
    const formattedDate = formatVietnameseDate(CONFIG.ANNIVERSARY_DATE);
    const constellationName = normalizeNameForStars(CONFIG.NAME);

    if (this.transition) {
      this.transition.setLetterbox(true, 0.9);
    }

    this.el = document.createElement('section');
    this.el.className = 'intro-overlay';
    this.el.innerHTML = `
      <div class="intro-stage" data-stage="main">
        <p class="intro-prologue-credit">MỘT BỘ PHIM KỶ NIỆM DÀNH RIÊNG CHO ${CONFIG.NAME.toUpperCase()}</p>

        <div class="intro-ornament">
          <span class="intro-line"></span>
          <svg class="intro-star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z"/>
          </svg>
          <span class="intro-line"></span>
        </div>

        <p class="intro-kicker">KỶ NIỆM ${formattedDate} · ${CONFIG.LOCATION.label.toUpperCase()}</p>
        <div class="intro-title-wrap">
          <span class="intro-flare-line" aria-hidden="true"></span>
          <h1 class="intro-title" style="opacity:1;">${this._buildTitleChars('BẦU TRỜI\nCỦA HAI TA')}</h1>
        </div>
        <p class="intro-subtitle">Đêm Giáng Sinh Của Riêng Hai Mình</p>

        <div class="intro-dedication glass-panel">
          <p class="intro-recipient">Dành riêng cho ${CONFIG.NAME}</p>
          <p class="intro-message">${CONFIG.MESSAGE}</p>
          <p class="intro-meta">Chòm sao riêng: ${constellationName}</p>
        </div>

        <div class="intro-cta-wrap">
          <button type="button" class="btn-gold" data-action="enter">
            <span>Chạm để bước vào</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>
            </svg>
          </button>
          <span class="intro-audio-hint">Chạm để mở khóa âm thanh &amp; ánh sáng mùa đông</span>
        </div>
      </div>

      <div class="intro-stage" data-stage="permissions" style="display: none;">
        <div class="permission-panel glass-panel is-visible">
          <div class="perm-header">
            <h2 class="perm-title gold-text">Đánh Thức Phép Màu</h2>
            <p class="perm-desc">
              Cho phép các giác quan nhỏ để quả cầu tuyết và cực quang phản hồi cùng chuyển động của em.
            </p>
          </div>

          <div class="perm-card">
            <div class="perm-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9"/>
                <path d="M12 3a9 9 0 0 1 0 18"/>
                <path d="M3 12h18"/>
              </svg>
            </div>
            <div class="perm-card-body">
              <h3>Cảm biến nghiêng &amp; lắc máy</h3>
              <p>Xoay nhẹ điện thoại để ngắm làng tuyết từ mọi góc, và lắc tay để gọi cơn bão tuyết.</p>
            </div>
          </div>

          <div class="perm-card">
            <div class="perm-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                <line x1="12" y1="19" x2="12" y2="22"/>
              </svg>
            </div>
            <div class="perm-card-body">
              <h3>Nhịp thở cực quang</h3>
              <p>Khẽ thổi nhẹ hoặc thì thầm để dải cực quang bùng sáng dịu dàng (không ghi âm hay lưu trữ).</p>
            </div>
          </div>

          <div class="perm-actions">
            <button type="button" class="btn-gold" data-action="grant-all">
              Bật cảm biến &amp; bước vào
            </button>
            <button type="button" class="btn-ghost" data-action="skip-perms">
              Bỏ qua, vào ngay
            </button>
          </div>
        </div>
      </div>
    `;

    this.root.appendChild(this.el);

    this.stageMain = this.el.querySelector('[data-stage="main"]');
    this.permStage = this.el.querySelector('[data-stage="permissions"]');

    const enterBtn = this.el.querySelector('[data-action="enter"]');
    const grantBtn = this.el.querySelector('[data-action="grant-all"]');
    const skipBtn = this.el.querySelector('[data-action="skip-perms"]');

    enterBtn.addEventListener('click', () => this._handleEnterTap());
    grantBtn.addEventListener('click', () => this._handleGrantPermissions());
    skipBtn.addEventListener('click', () => this._finishIntro());

    this._animateIntroIn();
  }

  _animateIntroIn() {
    const credit = this.el.querySelector('.intro-prologue-credit');
    const ornament = this.el.querySelector('.intro-ornament');
    const kicker = this.el.querySelector('.intro-kicker');
    const flare = this.el.querySelector('.intro-flare-line');
    const chars = this.el.querySelectorAll('.intro-title-char');
    const subtitle = this.el.querySelector('.intro-subtitle');
    const dedication = this.el.querySelector('.intro-dedication');
    const cta = this.el.querySelector('.intro-cta-wrap');

    gsap
      .timeline({ defaults: { ease: 'power3.out' } })
      .fromTo(credit, { opacity: 0, letterSpacing: '0.42em' }, { opacity: 1, letterSpacing: '0.28em', duration: 1.0 }, 0.1)
      .fromTo(ornament, { opacity: 0, scaleX: 0.4 }, { opacity: 1, scaleX: 1, duration: 0.75 }, 0.32)
      .fromTo(kicker, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.7 }, 0.46)
      .fromTo(flare, { opacity: 0, scaleX: 0.1 }, { opacity: 0.9, scaleX: 1, duration: 0.95, ease: 'power2.out' }, 0.58)
      .to(flare, { opacity: 0.25, duration: 0.9 }, 1.45)
      .fromTo(
        chars,
        { opacity: 0, y: 18, filter: 'blur(6px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.045 },
        0.58
      )
      .fromTo(subtitle, { opacity: 0, y: 14, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.85 }, 1.05)
      .fromTo(dedication, { opacity: 0, y: 18, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.95 }, 1.32)
      .fromTo(cta, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8 }, 1.62);
  }

  async _handleEnterTap() {
    if (this.isEntering) return;
    this.isEntering = true;
    Haptics.medium();

    if (this.audio) {
      await this.audio.unlock();
      this.audio.playTap();
    }
    if (this.cinemaSfx) {
      this.cinemaSfx.playIntroReveal();
      this.cinemaSfx.playPortalChime();
    }
    if (this.transition) {
      this.transition.flashFlare();
    }
    if (typeof this.onStagePermissions === 'function') {
      this.onStagePermissions();
    }

    await gsap.to(this.stageMain, {
      opacity: 0,
      y: -14,
      duration: 0.42,
      ease: 'power2.in'
    });
    this.stageMain.style.display = 'none';
    this.permStage.style.display = 'flex';

    await gsap.fromTo(
      this.permStage,
      { opacity: 0, y: 18, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power3.out' }
    );
    this.isEntering = false;
  }

  async _handleGrantPermissions() {
    if (this.isEntering) return;
    this.isEntering = true;
    Haptics.light();
    if (this.audio) this.audio.playTap();

    // Gọi trực tiếp trong user gesture để tương thích iOS Safari
    const motionPromise = this.sensors
      ? this.sensors.requestMotionPermissions()
      : Promise.resolve({});
    const micPromise = this.sensors
      ? this.sensors.requestMicPermission()
      : Promise.resolve(false);

    await Promise.allSettled([motionPromise, micPromise]);
    await this._finishIntro();
  }

  async _finishIntro() {
    Haptics.medium();
    if (this.audio) this.audio.playTap();

    if (this.el) {
      await gsap.to(this.el, {
        opacity: 0,
        duration: 0.34,
        ease: 'power2.inOut'
      });
    }

    if (typeof this.onComplete === 'function') {
      await this.onComplete();
    }
    this.unmount();
  }

  unmount() {
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
  }
}
