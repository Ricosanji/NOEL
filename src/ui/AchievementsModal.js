import gsap from 'gsap';
import { CONFIG } from '../config.js';
import { FINAL_BOSS_SPEC, MINI_GAMES_REGISTRY } from '../games/registry.js';
import { Haptics } from './Haptics.js';

const BADGES = [
  {
    id: 'first_star',
    title: 'Đóm Lửa Đầu Tiên',
    desc: 'Hoàn thành ít nhất 1 thử thách đèn lồng',
    check: ({ completedGames }) => completedGames >= 1
  },
  {
    id: 'constellation_keeper',
    title: 'Người Gác Chòm Sao',
    desc: 'Sưu tầm từ 9 sao trở lên',
    check: ({ totalStars }) => totalStars >= 9
  },
  {
    id: 'aurora_master',
    title: 'Bậc Thầy Cực Quang',
    desc: 'Chinh phục toàn bộ 18/18 ngôi sao',
    check: ({ totalStars }) => totalStars >= 18
  },
  {
    id: 'boss_slayer',
    title: 'Ánh Sáng Đêm Đông',
    desc: 'Đánh bại Trùm cuối Bóng Đêm Giáng Sinh',
    check: ({ bossDefeated }) => bossDefeated
  },
  {
    id: 'advent_lover',
    title: 'Hành Trình Mùa Đông',
    desc: 'Mở từ 5 ô Lịch Đếm Ngược trở lên',
    check: ({ adventCount }) => adventCount >= 5
  },
  {
    id: 'moon_whisperer',
    title: 'Bí Mật Mặt Trăng',
    desc: 'Tìm thấy lời nhắn ẩn giữ 5 giây lên mặt trăng',
    check: ({ moonFound }) => moonFound
  }
];

/**
 * Bảng Hành Trình Kỷ Niệm & Huy Hiệu: Tổng hợp sao từng mức, Rank, Advent & Bí mật.
 */
export class AchievementsModal {
  constructor(root, { storage, audio, onPlayGame, onClose }) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.onPlayGame = onPlayGame;
    this.onClose = onClose;
    this.el = null;
  }

  open() {
    this.close(false);

    const state = this.storage ? this.storage.getState() : {};
    const summary = this.storage ? this.storage.getProgressSummary() : {};
    const totalStars = this.storage ? this.storage.getTotalStars() : 0;
    const adventCount = Array.isArray(state.openedAdventDays) ? state.openedAdventDays.length : 0;
    const moonFound = Boolean(state.moonEasterEggFound);
    const quizSolved = Boolean(state.quizSolved);
    const allSpecs = [...MINI_GAMES_REGISTRY, FINAL_BOSS_SPEC];

    const statsSnapshot = {
      completedGames: summary.completedCount || 0,
      totalStars,
      bossDefeated: Boolean(summary.bossDefeated),
      adventCount,
      moonFound
    };

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.innerHTML = `
      <div class="mastery-modal glass-panel">
        <div class="drawer-head">
          <div>
            <p class="drawer-kicker">TIẾN ĐỘ &amp; HUY HIỆU</p>
            <h2 class="drawer-title" style="font-size:1.38rem;">Hành Trình ${CONFIG.NAME}</h2>
          </div>
          <button type="button" class="icon-btn glass-panel" data-action="close-mastery" aria-label="Đóng bảng hành trình">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="mastery-summary-card">
          <div class="mastery-kpi">
            <div class="mastery-kpi-val">★ ${totalStars}/18</div>
            <div class="mastery-kpi-lbl">Tổng Số Sao</div>
          </div>
          <div class="mastery-kpi">
            <div class="mastery-kpi-val">${adventCount}/24</div>
            <div class="mastery-kpi-lbl">Lịch Đếm Ngược</div>
          </div>
          <div class="mastery-kpi">
            <div class="mastery-kpi-val">${(quizSolved ? 1 : 0) + (moonFound ? 1 : 0)}/2</div>
            <div class="mastery-kpi-lbl">Bí Mật Đêm</div>
          </div>
        </div>

        <span class="mastery-section-title">Danh Hiệu Giáng Sinh</span>
        <div class="mastery-badges-grid">
          ${BADGES.map((b) => {
            const ok = b.check(statsSnapshot);
            return `
              <div class="mastery-badge-card ${ok ? 'is-unlocked' : ''}">
                <span class="mastery-badge-name">${ok ? '✦ ' : '🔒 '}${b.title}</span>
                <span class="mastery-badge-desc">${b.desc}</span>
              </div>
            `;
          }).join('')}
        </div>

        <span class="mastery-section-title">Chi Tiết 6 Thử Thách</span>
        <div class="mastery-games-list">
          ${allSpecs
            .map((spec) => {
              const prog = this.storage ? this.storage.getGameProgress(spec.id) : { levels: {} };
              const bestRank = prog.bestRank || null;
              let nextLevel = 1;
              for (let lv = 1; lv <= 3; lv += 1) {
                if ((prog.levels?.[String(lv)]?.stars || 0) > 0 && lv < 3) nextLevel = lv + 1;
              }
              return `
                <div class="mastery-game-row">
                  <div class="mastery-game-head">
                    <span class="mastery-game-title">${spec.roman}. ${spec.title}</span>
                    ${bestRank ? `<span class="mastery-rank-chip">Hạng ${bestRank}</span>` : ''}
                  </div>
                  <div class="mastery-lvl-row">
                    ${[1, 2, 3]
                      .map((lv) => {
                        const lvData = prog.levels?.[String(lv)] || { stars: 0, score: 0 };
                        const starsStr = '★'.repeat(lvData.stars || 0) + '☆'.repeat(3 - (lvData.stars || 0));
                        return `<div class="mastery-lvl-chip">Mức ${lv} · <strong>${starsStr}</strong></div>`;
                      })
                      .join('')}
                    <button
                      type="button"
                      class="mastery-play-mini"
                      data-play-lantern="${spec.lanternId}"
                      data-play-level="${nextLevel}"
                    >
                      Chơi
                    </button>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    this.root.appendChild(backdrop);
    this.el = backdrop;

    const card = backdrop.querySelector('.mastery-modal');
    gsap.fromTo(card, { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: 'power3.out' });

    backdrop.querySelector('[data-action="close-mastery"]').addEventListener('click', () => {
      Haptics.light();
      if (this.audio) this.audio.playTap();
      this.close(true);
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close(true);
    });

    backdrop.querySelectorAll('[data-play-lantern]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lanternId = btn.getAttribute('data-play-lantern');
        const level = Number(btn.getAttribute('data-play-level')) || 1;
        Haptics.medium();
        if (this.audio) this.audio.playTap();
        this.close(false);
        if (typeof this.onPlayGame === 'function') {
          this.onPlayGame(lanternId, level);
        }
      });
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
