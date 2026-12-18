import gsap from 'gsap';

const ROUTE_CHAPTERS = {
  hub: { kicker: 'BẦU TRỜI CỦA HAI TA', title: 'Quả Cầu Tuyết', sub: 'Ngôi làng đêm cực quang' },
  'game:frost_window': { kicker: 'CHƯƠNG I · ĐÈN LỒNG I', title: 'Cửa Sổ Sương Giá', sub: 'Lau sương tìm chòm sao ẩn' },
  'game:aurora_candle': { kicker: 'CHƯƠNG II · ĐÈN LỒNG II', title: 'Thổi Nến Cực Quang', sub: 'Dẫn ngọn lửa vượt gió bão' },
  'game:aurora_ski': { kicker: 'CHƯƠNG III · ĐÈN LỒNG III', title: 'Trượt Tuyết Cực Quang', sub: 'Đua nhịp điệu & thoát tuyết lở' },
  'game:sync_touch': { kicker: 'CHƯƠNG IV · ĐÈN LỒNG IV', title: 'Chạm Cùng Lúc', sub: 'Đồng nhịp hai trái tim trong 300ms' },
  'game:crystal_rhythm': { kicker: 'CHƯƠNG V · ĐÈN LỒNG V', title: 'Pha Lê Giai Điệu', sub: 'Hòa tấu khúc Giáng Sinh' },
  'game:final_boss': { kicker: 'CHƯƠNG CUỐI · BOSS', title: 'Bóng Đêm Giáng Sinh', sub: 'Đánh thức pháo hoa cực quang' },
  'feature:tree': { kicker: 'GÓC KỶ NIỆM', title: 'Cây Thông Ảnh 3D', sub: 'Những quả châu lưu giữ ánh sáng' },
  'feature:card': { kicker: 'ĐÊM 24 THÁNG 12', title: 'Thiệp Sách Pop-Up', sub: 'Nét chữ viết tay gửi người thương' },
  'feature:voice': { kicker: 'MÓN QUÀ ÂM THANH', title: 'Hộp Quà Giọng Nói', sub: 'Sóng âm hình dải cực quang' },
  'feature:finale': { kicker: 'HỒI KẾT', title: 'Bầu Trời Của Hai Ta', sub: 'Trái tim hóa thành chòm sao' }
};

/**
 * Điều phối hiệu ứng chuyển cảnh điện ảnh: Thanh letterbox anamorphic,
 * màn sương cực quang kèm tiêu đề chương (chapter card) và vệt sáng anamorphic.
 */
export class CinematicTransition {
  constructor({ qualityManager, cinemaSfx, engine = null } = {}) {
    this.qualityManager = qualityManager;
    this.cinemaSfx = cinemaSfx;
    this.engine = engine;
    this.gpuState = { progress: 0, mode: 0 };

    this.rootEl = null;
    this.barTop = null;
    this.barBottom = null;
    this.veil = null;
    this.card = null;
    this.flare = null;
    this.kickerEl = null;
    this.titleEl = null;
    this.subEl = null;
  }

  mount() {
    if (this.rootEl) return;
    const el = document.createElement('div');
    el.id = 'cinema-layer';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="cinema-bar cinema-bar-top"></div>
      <div class="cinema-veil">
        <div class="cinema-chapter-card">
          <span class="cinema-chapter-star">✦</span>
          <span class="cinema-chapter-kicker"></span>
          <h2 class="cinema-chapter-title"></h2>
          <span class="cinema-chapter-rule"></span>
          <p class="cinema-chapter-sub"></p>
        </div>
      </div>
      <div class="cinema-flare"></div>
      <div class="cinema-bar cinema-bar-bottom"></div>
    `;
    document.body.appendChild(el);

    this.rootEl = el;
    this.barTop = el.querySelector('.cinema-bar-top');
    this.barBottom = el.querySelector('.cinema-bar-bottom');
    this.veil = el.querySelector('.cinema-veil');
    this.card = el.querySelector('.cinema-chapter-card');
    this.flare = el.querySelector('.cinema-flare');
    this.kickerEl = el.querySelector('.cinema-chapter-kicker');
    this.titleEl = el.querySelector('.cinema-chapter-title');
    this.subEl = el.querySelector('.cinema-chapter-sub');
  }

  _isReduced() {
    return Boolean(this.qualityManager && this.qualityManager.isReducedEffects());
  }

  setEngine(engine) {
    this.engine = engine;
  }

  _syncGpu() {
    if (this.engine && typeof this.engine.setTransitionState === 'function') {
      this.engine.setTransitionState(this.gpuState);
    }
  }

  setLetterbox(enabled, duration = 0.7) {
    this.mount();
    const targetH = enabled && !this._isReduced() ? '6.6dvh' : '0px';
    gsap.to([this.barTop, this.barBottom], {
      height: targetH,
      duration: this._isReduced() ? 0.2 : duration,
      ease: 'power3.inOut'
    });
  }

  flashFlare() {
    this.mount();
    if (this._isReduced()) return;
    gsap.killTweensOf(this.flare);
    gsap.fromTo(
      this.flare,
      { opacity: 0, scaleX: 0.18, xPercent: -12 },
      {
        opacity: 0.95,
        scaleX: 1.05,
        xPercent: 8,
        duration: 0.45,
        ease: 'power2.out',
        onComplete: () => {
          gsap.to(this.flare, { opacity: 0, duration: 0.55, ease: 'power2.in' });
        }
      }
    );
  }

  async playOut(nextRoute, prevRoute = null) {
    this.mount();
    const reduced = this._isReduced();
    const chapter = ROUTE_CHAPTERS[nextRoute];
    const isPortalDive = prevRoute === 'intro' && nextRoute === 'hub';
    const gpuMode = isPortalDive ? 0 : nextRoute.startsWith('game:') ? 1 : 2;

    if (chapter) {
      this.kickerEl.textContent = chapter.kicker;
      this.titleEl.textContent = chapter.title;
      this.subEl.textContent = chapter.sub;
    }

    if (!reduced && this.cinemaSfx) {
      if (isPortalDive) {
        this.cinemaSfx.playWarpDive();
      } else {
        this.cinemaSfx.playTransitionWhoosh();
      }
    }

    this.setLetterbox(true, reduced ? 0.18 : 0.45);
    if (!reduced) this.flashFlare();

    gsap.killTweensOf([this.gpuState, this.veil, this.card]);
    this.gpuState.progress = 0;
    this.gpuState.mode = gpuMode;
    this._syncGpu();

    if (reduced) {
      gsap.set(this.card, { opacity: 0 });
      await gsap.to(this.veil, { opacity: 1, duration: 0.22, ease: 'power2.inOut' });
      return;
    }

    const tl = gsap.timeline();
    if (isPortalDive) {
      // Để camera lao 3D xuyên Hỗn Thiên Nghi 0.85s đầu, sau đó xoáy cực quang GPU bùng lên tại đỉnh
      tl.to(
        this.gpuState,
        {
          progress: 1.0,
          duration: 1.18,
          ease: 'power2.in',
          onUpdate: () => this._syncGpu()
        },
        0.82
      );
      tl.to(
        this.veil,
        {
          opacity: 0.88,
          duration: 0.85,
          ease: 'power2.inOut'
        },
        1.15
      );
      if (chapter) {
        tl.fromTo(
          this.card,
          { opacity: 0, y: 18, scale: 0.86, rotateX: 22 },
          { opacity: 1, y: 0, scale: 1, rotateX: 0, duration: 0.56, ease: 'power3.out' },
          1.35
        );
      }
    } else {
      // Chuyển cảnh game/keepsake: khúc xạ lăng kính pha lê 3D đồng bộ với zoom camera
      tl.to(
        this.gpuState,
        {
          progress: 1.0,
          duration: 0.56,
          ease: 'power2.in',
          onUpdate: () => this._syncGpu()
        },
        0
      );
      tl.to(
        this.veil,
        {
          opacity: 0.86,
          duration: 0.44,
          ease: 'power2.inOut'
        },
        0.14
      );
      if (chapter) {
        tl.fromTo(
          this.card,
          { opacity: 0, y: 14, scale: 0.9, rotateX: 16 },
          { opacity: 1, y: 0, scale: 1, rotateX: 0, duration: 0.38, ease: 'power3.out' },
          0.2
        );
      } else {
        gsap.set(this.card, { opacity: 0 });
      }
    }

    await tl;
  }

  async playIn(routeName) {
    this.mount();
    const reduced = this._isReduced();
    const keepLetterbox = routeName === 'intro' || routeName === 'feature:finale';
    const fromPortal = routeName === 'hub';

    gsap.killTweensOf([this.gpuState, this.veil, this.card]);

    const tl = gsap.timeline();
    if (!reduced) {
      tl.to(
        this.gpuState,
        {
          progress: 0.0,
          duration: fromPortal ? 1.15 : 0.65,
          ease: 'power3.out',
          onUpdate: () => this._syncGpu()
        },
        0
      );
      tl.to(
        this.card,
        {
          opacity: 0,
          y: -12,
          scale: 1.06,
          rotateX: -12,
          duration: 0.36,
          delay: fromPortal ? 0.25 : 0.14,
          ease: 'power2.in'
        },
        0
      );
    } else {
      this.gpuState.progress = 0;
      this._syncGpu();
    }

    tl.to(
      this.veil,
      {
        opacity: 0,
        duration: reduced ? 0.22 : fromPortal ? 0.88 : 0.56,
        ease: 'power2.out'
      },
      reduced ? 0 : fromPortal ? 0.18 : 0.1
    );

    if (!keepLetterbox) {
      this.setLetterbox(false, reduced ? 0.2 : 0.7);
    }
    await tl;
  }

  dispose() {
    if (this.rootEl && this.rootEl.parentNode) {
      this.rootEl.parentNode.removeChild(this.rootEl);
    }
    this.rootEl = null;
  }
}
