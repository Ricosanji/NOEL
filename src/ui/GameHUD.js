import gsap from 'gsap';
import { Haptics } from './Haptics.js';

/**
 * HUD dùng chung cho cả 3 mini-game: Thanh tiêu đề an toàn, hướng dẫn trong cảnh,
 * khe điều khiển riêng theo từng game và màn tổng kết 1-3 sao điện ảnh.
 */
export class GameHUD {
  constructor(root, { audio, onBackHub, onRestart }) {
    this.root = root;
    this.audio = audio;
    this.onBackHub = onBackHub;
    this.onRestart = onRestart;

    this.el = null;
    this.toastTimer = null;
    this.vignetteTimer = null;
    this.vignetteEl = null;
    this.calloutLayer = null;
    this.modalEl = null;
  }

  mount() {
    const isMuted = this.audio ? this.audio.isMuted() : false;

    this.el = document.createElement('div');
    this.el.className = 'game-hud';
    this.el.innerHTML = `
      <header class="game-top-bar">
        <button
          type="button"
          class="icon-btn glass-panel"
          data-action="back-hub"
          aria-label="Quay lại quả cầu tuyết"
          title="Về Quả Cầu Tuyết"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 12H5"/>
            <path d="m12 19-7-7 7-7"/>
          </svg>
        </button>

        <div class="game-header-center glass-panel">
          <span class="game-header-title" data-role="title">Bầu Trời Của Hai Ta</span>
          <span class="game-header-meta" data-role="meta">Mức I</span>
        </div>

        <div class="game-top-actions">
          <button
            type="button"
            class="icon-btn glass-panel"
            data-action="restart"
            aria-label="Chơi lại màn này"
            title="Chơi lại"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
              <path d="M3 3v5h5"/>
            </svg>
          </button>

          <button
            type="button"
            class="icon-btn glass-panel"
            data-action="toggle-mute"
            aria-label="Bật hoặc tắt âm thanh"
            title="Âm thanh"
          >
            ${this._renderMuteSvg(isMuted)}
          </button>
        </div>
      </header>

      <div class="hud-vignette-pulse" data-role="vignette-pulse"></div>
      <div class="hud-callout-layer" data-role="callout-layer"></div>
      <div class="game-toast glass-panel" data-role="toast"></div>

      <div class="game-custom-slot" data-role="custom-slot"></div>
    `;

    this.root.appendChild(this.el);

    this.titleEl = this.el.querySelector('[data-role="title"]');
    this.metaEl = this.el.querySelector('[data-role="meta"]');
    this.toastEl = this.el.querySelector('[data-role="toast"]');
    this.vignetteEl = this.el.querySelector('[data-role="vignette-pulse"]');
    this.calloutLayer = this.el.querySelector('[data-role="callout-layer"]');
    this.customSlot = this.el.querySelector('[data-role="custom-slot"]');
    this.muteBtn = this.el.querySelector('[data-action="toggle-mute"]');

    this.el.querySelector('[data-action="back-hub"]').addEventListener('click', () => {
      Haptics.light();
      if (this.audio) this.audio.playTap();
      if (typeof this.onBackHub === 'function') this.onBackHub();
    });

    this.el.querySelector('[data-action="restart"]').addEventListener('click', () => {
      Haptics.medium();
      if (this.audio) this.audio.playTap();
      this.closeModal();
      if (typeof this.onRestart === 'function') this.onRestart();
    });

    this.muteBtn.addEventListener('click', () => {
      Haptics.light();
      if (!this.audio) return;
      const muted = this.audio.toggleMute();
      this.muteBtn.innerHTML = this._renderMuteSvg(muted);
      this.showToast(muted ? 'Đã tắt âm thanh' : 'Đã bật âm thanh');
    });

    gsap.fromTo(this.el, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: 'power2.out' });
  }

  _renderMuteSvg(muted) {
    if (muted) {
      return `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
          <line x1="23" y1="9" x2="17" y2="15"/>
          <line x1="17" y1="9" x2="23" y2="15"/>
        </svg>
      `;
    }
    return `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
      </svg>
    `;
  }

  setHeader({ title, levelLabel, metricLabel }) {
    if (this.titleEl && title) this.titleEl.textContent = title;
    if (this.metaEl) {
      this.metaEl.textContent = [levelLabel, metricLabel].filter(Boolean).join(' · ');
    }
  }

  setCustomSlotHtml(html) {
    if (!this.customSlot) return null;
    this.customSlot.innerHTML = html;
    return this.customSlot;
  }

  getCustomSlotElement() {
    return this.customSlot;
  }

  showToast(text, isDanger = false) {
    if (!this.toastEl) return;
    if (this.toastTimer) window.clearTimeout(this.toastTimer);

    this.toastEl.textContent = text;
    this.toastEl.classList.toggle('is-danger', Boolean(isDanger));
    gsap.killTweensOf(this.toastEl);
    gsap.fromTo(
      this.toastEl,
      { opacity: 0, y: -10 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
    );

    this.toastTimer = window.setTimeout(() => {
      gsap.to(this.toastEl, { opacity: 0, y: -10, duration: 0.35, ease: 'power2.in' });
    }, 2200);
  }

  /**
   * Hiển thị chữ phản hồi tức thời bay nhẹ lên (PERFECT, GRAZE, COMBO...).
   */
  spawnCallout(text, tone = 'gold') {
    if (!this.calloutLayer) return;
    while (this.calloutLayer.children.length >= 4) {
      this.calloutLayer.removeChild(this.calloutLayer.firstChild);
    }

    const node = document.createElement('div');
    node.className = `hud-floating-callout tone-${tone}`;
    node.textContent = text;
    this.calloutLayer.appendChild(node);

    gsap.fromTo(
      node,
      { opacity: 0, y: 18, scale: 0.86 },
      {
        opacity: 1,
        y: -18,
        scale: 1,
        duration: 0.28,
        ease: 'back.out(1.6)',
        onComplete: () => {
          gsap.to(node, {
            opacity: 0,
            y: -46,
            duration: 0.45,
            ease: 'power2.in',
            onComplete: () => {
              if (node.parentNode) node.parentNode.removeChild(node);
            }
          });
        }
      }
    );
  }

  /**
   * Nhá nhẹ viền màn hình khi trúng đòn hoặc bật chế độ Fever.
   */
  pulseScreenEdge(tone = 'danger') {
    if (!this.vignetteEl) return;
    if (this.vignetteTimer) window.clearTimeout(this.vignetteTimer);

    this.vignetteEl.className = `hud-vignette-pulse tone-${tone}`;
    this.vignetteEl.style.opacity = '1';
    this.vignetteTimer = window.setTimeout(() => {
      if (this.vignetteEl) this.vignetteEl.style.opacity = '0';
    }, 280);
  }

  showTutorial({ badge = 'HƯỚNG DẪN', title, steps = [], ctaLabel = 'Bắt đầu ngay', onStart }) {
    this.closeModal();

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="game-modal-card glass-panel">
        <span class="tutorial-badge">${badge}</span>
        <h2 class="tutorial-title gold-text">${title}</h2>
        <div class="tutorial-steps">
          ${steps
            .map(
              (s, idx) => `
              <div class="tutorial-step">
                <span class="tutorial-step-num">${idx + 1}</span>
                <span>${s}</span>
              </div>
            `
            )
            .join('')}
        </div>
        <button type="button" class="btn-gold" data-action="start-game">${ctaLabel}</button>
      </div>
    `;

    this.root.appendChild(backdrop);
    this.modalEl = backdrop;

    const card = backdrop.querySelector('.game-modal-card');
    gsap.fromTo(
      card,
      { opacity: 0, y: 18, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' }
    );

    backdrop.querySelector('[data-action="start-game"]').addEventListener('click', () => {
      Haptics.medium();
      if (this.audio) this.audio.playTap();
      this.closeModal();
      if (typeof onStart === 'function') onStart();
    });
  }

  showResult({
    won,
    stars = 0,
    headline,
    subtitle,
    stats = [],
    canNextLevel = false,
    onRetry,
    onNextLevel,
    onBackHub
  }) {
    this.closeModal();

    const starSvg = (active) => `
      <svg class="result-star ${active ? 'is-active' : ''}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.2l2.92 6.08 6.7.92-4.88 4.68 1.2 6.66L12 17.34l-5.94 3.2 1.2-6.66L2.38 9.2l6.7-.92L12 2.2z"/>
      </svg>
    `;

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="game-modal-card glass-panel">
        <span class="tutorial-badge">${won ? 'HOÀN THÀNH THỬ THÁCH' : 'THỬ LẠI NHÉ'}</span>
        <h2 class="tutorial-title gold-text">${headline}</h2>

        <div class="result-stars" aria-label="Đạt ${stars} trên 3 sao">
          ${[1, 2, 3].map((n) => starSvg(won && n <= stars)).join('')}
        </div>

        <p class="result-subtitle">${subtitle}</p>

        ${
          stats.length > 0
            ? `
            <div class="result-stats">
              ${stats
                .map(
                  (st) => `
                  <div class="result-stat-box">
                    <div class="result-stat-val">${st.value}</div>
                    <div class="result-stat-lbl">${st.label}</div>
                  </div>
                `
                )
                .join('')}
            </div>
          `
            : ''
        }

        <div class="result-actions">
          ${
            won && canNextLevel
              ? '<button type="button" class="btn-gold" data-action="next-level">Mức độ tiếp theo</button>'
              : '<button type="button" class="btn-gold" data-action="retry-primary">Chơi lại màn này</button>'
          }
          ${
            won && canNextLevel
              ? '<button type="button" class="btn-ghost" data-action="retry-secondary">Chơi lại để đạt 3 sao</button>'
              : ''
          }
          <button type="button" class="btn-ghost" data-action="result-hub">Về quả cầu tuyết</button>
        </div>
      </div>
    `;

    this.root.appendChild(backdrop);
    this.modalEl = backdrop;

    const card = backdrop.querySelector('.game-modal-card');
    gsap.fromTo(
      card,
      { opacity: 0, y: 22, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: 'power3.out' }
    );

    if (won && stars > 0) {
      const activeStars = backdrop.querySelectorAll('.result-star.is-active');
      gsap.fromTo(
        activeStars,
        { scale: 0.2, opacity: 0, rotate: -25 },
        { scale: 1, opacity: 1, rotate: 0, duration: 0.5, stagger: 0.18, delay: 0.2, ease: 'back.out(1.8)' }
      );
    }

    const nextBtn = backdrop.querySelector('[data-action="next-level"]');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        this.closeModal();
        if (typeof onNextLevel === 'function') onNextLevel();
      });
    }

    const retryPrimary = backdrop.querySelector('[data-action="retry-primary"]');
    if (retryPrimary) {
      retryPrimary.addEventListener('click', () => {
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        this.closeModal();
        if (typeof onRetry === 'function') onRetry();
      });
    }

    const retrySecondary = backdrop.querySelector('[data-action="retry-secondary"]');
    if (retrySecondary) {
      retrySecondary.addEventListener('click', () => {
        Haptics.light();
        if (this.audio) this.audio.playTap();
        this.closeModal();
        if (typeof onRetry === 'function') onRetry();
      });
    }

    backdrop.querySelector('[data-action="result-hub"]').addEventListener('click', () => {
      Haptics.light();
      if (this.audio) this.audio.playTap();
      this.closeModal();
      if (typeof onBackHub === 'function') onBackHub();
    });
  }

  closeModal() {
    if (this.modalEl && this.modalEl.parentNode) {
      this.modalEl.parentNode.removeChild(this.modalEl);
    }
    this.modalEl = null;
  }

  unmount() {
    this.closeModal();
    if (this.toastTimer) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.vignetteTimer) {
      window.clearTimeout(this.vignetteTimer);
      this.vignetteTimer = null;
    }
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
  }
}
