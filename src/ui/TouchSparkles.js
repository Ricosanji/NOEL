/**
 * Hiệu ứng tia sao lấp lánh mỗi lần chạm màn hình (canvas 2D nhẹ, tự tắt khi giảm hiệu ứng)
 */
export class TouchSparkles {
  constructor(qualityManager) {
    this.qualityManager = qualityManager;
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = 0;
    this.running = false;
    this.lastTime = performance.now();

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onResize = this._onResize.bind(this);
    this._loop = this._loop.bind(this);
  }

  mount() {
    if (this.canvas) return;
    const c = document.createElement('canvas');
    c.id = 'touch-sparkles-canvas';
    c.setAttribute('aria-hidden', 'true');
    c.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:42;';
    document.body.appendChild(c);

    this.canvas = c;
    this.ctx = c.getContext('2d');
    this._onResize();

    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  _onResize() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (this.ctx) this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _onPointerDown(e) {
    if (this.qualityManager && this.qualityManager.isReducedEffects()) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const colors = ['#ffe59d', '#7df2cc', '#fff7dc', '#9cd8ff'];
    for (let i = 0; i < 8; i += 1) {
      if (this.particles.length >= 48) this.particles.shift();
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.45;
      const speed = 42 + Math.random() * 68;
      this.particles.push({
        x: e.clientX,
        y: e.clientY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        size: 1.6 + Math.random() * 2.2,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.25,
        color: colors[i % colors.length]
      });
    }

    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._loop);
    }
  }

  _loop(now) {
    if (!this.running || !this.ctx || !this.canvas) return;

    const dt = Math.min(0.04, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 120 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      const alpha = 1 - p.life / p.maxLife;
      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.globalAlpha = 1;

    if (this.particles.length > 0) {
      this.rafId = requestAnimationFrame(this._loop);
    } else {
      this.running = false;
      this.rafId = 0;
    }
  }

  dispose() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('resize', this._onResize);
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
  }
}
