import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { Haptics } from './Haptics.js';

export class LoveQuizModal {
  constructor(root, { storage, audio, onOpenFinale, onClose }) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.onOpenFinale = onOpenFinale;
    this.onClose = onClose;

    this.el = null;
    this.currentIdx = 0;
  }

  open() {
    this.close(false);
    this.currentIdx = 0;

    const alreadySolved = Boolean(this.storage?.getState().quizSolved);
    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `<div class="game-modal-card glass-panel" data-role="quiz-card"></div>`;

    this.root.appendChild(backdrop);
    this.el = backdrop;

    const card = backdrop.querySelector('[data-role="quiz-card"]');
    gsap.fromTo(card, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.36, ease: 'power3.out' });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close(true);
    });

    if (alreadySolved) {
      this._renderSecretGift();
    } else {
      this._renderQuestion();
    }
  }

  _renderQuestion() {
    if (!this.el) return;
    const card = this.el.querySelector('[data-role="quiz-card"]');
    const q = CONFIG.LOVE_QUIZ[this.currentIdx];
    if (!q) {
      this._renderSecretGift();
      return;
    }

    card.innerHTML = `
      <span class="tutorial-badge">CÂU ĐỐ TÌNH YÊU · ${this.currentIdx + 1}/${CONFIG.LOVE_QUIZ.length}</span>
      <h2 class="tutorial-title gold-text" style="font-size:1.32rem;">${q.question}</h2>
      <div class="quiz-options">
        ${q.options
          .map(
            (opt, idx) => `
            <button type="button" class="quiz-opt-btn" data-opt="${idx}">${opt}</button>
          `
          )
          .join('')}
      </div>
      <p class="quiz-feedback" data-role="quiz-feedback"></p>
      <button type="button" class="btn-ghost" data-action="close-quiz">Để sau nhé</button>
    `;

    card.querySelector('[data-action="close-quiz"]').addEventListener('click', () => {
      Haptics.light();
      this.close(true);
    });

    const fb = card.querySelector('[data-role="quiz-feedback"]');
    const buttons = card.querySelectorAll('.quiz-opt-btn');

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = Number(btn.getAttribute('data-opt'));
        if (picked === q.correctIndex) {
          btn.classList.add('is-correct');
          Haptics.lantern();
          if (this.audio) this.audio.playLanternChime(this.currentIdx);
          fb.textContent = q.sweetReply;

          buttons.forEach((b) => {
            b.disabled = true;
          });

          window.setTimeout(() => {
            this.currentIdx += 1;
            if (this.currentIdx >= CONFIG.LOVE_QUIZ.length) {
              if (this.storage) this.storage.markQuizSolved();
              this._renderSecretGift();
            } else {
              this._renderQuestion();
            }
          }, 1150);
        } else {
          btn.classList.add('is-wrong');
          Haptics.medium();
          fb.textContent = `Gợi ý: ${q.hint}`;
          gsap.fromTo(card, { x: -6 }, { x: 0, duration: 0.35, ease: 'elastic.out(1, 0.3)' });
        }
      });
    });
  }

  _renderSecretGift() {
    if (!this.el) return;
    const card = this.el.querySelector('[data-role="quiz-card"]');
    const gift = CONFIG.SECRET_GIFT;

    card.innerHTML = `
      <span class="tutorial-badge">ĐÃ MỞ KHÓA MÓN QUÀ BÍ MẬT</span>
      <h2 class="tutorial-title gold-text">${gift.title}</h2>
      <p class="drawer-teaser" style="text-align:center;">${gift.message}</p>
      <div class="sync-room-code-box">
        <span class="drawer-section-label">MÃ KỶ NIỆM CỦA HAI TA</span>
        <strong style="font-family:var(--font-display);letter-spacing:0.14em;color:var(--gold-light);">${gift.vowCode}</strong>
      </div>
      <div class="result-actions">
        <button type="button" class="btn-gold" data-action="go-finale">Xem Màn Kết Bầu Trời Của Hai Ta</button>
        <button type="button" class="btn-ghost" data-action="replay-quiz">Trả lời lại câu đố</button>
        <button type="button" class="btn-ghost" data-action="close-secret">Quay lại quả cầu tuyết</button>
      </div>
    `;

    card.querySelector('[data-action="go-finale"]').addEventListener('click', () => {
      Haptics.medium();
      this.close(false);
      if (typeof this.onOpenFinale === 'function') this.onOpenFinale();
    });

    card.querySelector('[data-action="replay-quiz"]').addEventListener('click', () => {
      Haptics.light();
      this.currentIdx = 0;
      this._renderQuestion();
    });

    card.querySelector('[data-action="close-secret"]').addEventListener('click', () => {
      Haptics.light();
      this.close(true);
    });
  }

  close(notify = true) {
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    if (notify && typeof this.onClose === 'function') this.onClose();
  }
}
