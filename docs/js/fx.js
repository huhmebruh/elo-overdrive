/* ELO OVERDRIVE — extremely unnecessary visual effects */
(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  class OverdriveFX {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.particles = [];
      this.waves = [];
      this.running = false;
      this.lastTime = 0;
      this.flashEl = document.getElementById('fxFlash');
      this.speedEl = document.getElementById('fxSpeedlines');
      this.bigTextEl = document.getElementById('fxBigText');
      this.glitchEl = document.getElementById('fxGlitch');
      this.cinemaEl = document.getElementById('fxCinema');
      this.timers = new Map();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame((time) => this.frame(time));
    }

    frame(time) {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (time - this.lastTime) / 1000));
      this.lastTime = time;
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy *= Math.pow(p.drag, dt * 60);
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vr * dt;

        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.65, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'square' || p.shape === 'shard') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * (p.shape === 'shard' ? 0.35 : 1));
        } else if (p.shape === 'star') {
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const r = s % 2 === 0 ? p.size : p.size * 0.35;
            const a = (s / 8) * TAU;
            if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      for (let i = this.waves.length - 1; i >= 0; i--) {
        const wave = this.waves[i];
        wave.life -= dt;
        if (wave.life <= 0) {
          this.waves.splice(i, 1);
          continue;
        }
        const t = 1 - wave.life / wave.maxLife;
        const radius = wave.start + (wave.end - wave.start) * t;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - t) * 0.8;
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = wave.width * (1 - t * 0.7);
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, radius, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      if (this.particles.length || this.waves.length) {
        requestAnimationFrame((t) => this.frame(t));
      } else {
        this.running = false;
        ctx.clearRect(0, 0, this.width, this.height);
      }
    }

    spawn(count, x, y, options = {}) {
      const colors = options.colors || ['#c8f24f', '#f5b841', '#f3f3ef', '#ff4d5e'];
      const speed = options.speed == null ? 420 : options.speed;
      const gravity = options.gravity == null ? 900 : options.gravity;
      const size = options.size == null ? 5 : options.size;
      const life = options.life == null ? 0.9 : options.life;
      const spread = options.spread == null ? TAU : options.spread;
      const direction = options.direction == null ? 0 : options.direction;
      for (let i = 0; i < count; i++) {
        const angle = direction + rand(-spread / 2, spread / 2);
        const velocity = rand(speed * 0.25, speed);
        const maxLife = rand(life * 0.55, life * 1.25);
        this.particles.push({
          x: x + rand(-3, 3),
          y: y + rand(-3, 3),
          vx: Math.cos(angle) * velocity,
          vy: Math.sin(angle) * velocity,
          size: rand(size * 0.4, size * 1.35),
          color: pick(colors),
          shape: options.shape || pick(['circle', 'diamond', 'square', 'shard', 'star']),
          gravity: options.gravity == null ? gravity : gravity,
          drag: options.drag == null ? 0.985 : options.drag,
          life: maxLife,
          maxLife,
          rotation: rand(0, TAU),
          vr: rand(-9, 9)
        });
      }
      this.start();
    }

    wave(x, y, color, start = 10, end = 180, width = 9, life = 0.65) {
      this.waves.push({ x, y, color, start, end, width, life, maxLife: life });
      this.start();
    }

    burstRect(rect, colors, count = 44, speed = 520, size = 6, life = 1) {
      if (!rect) return;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      this.spawn(count, x, y, { colors, speed, size, life, gravity: 1000 });
      this.wave(x, y, colors[0], rect.width * 0.2, rect.width * 1.5, 8, 0.55);
    }

    move(rect) {
      if (!rect) return;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      this.spawn(11, x, y, {
        colors: ['#a0a09a', '#f3f3ef', '#c8f24f'],
        speed: 150,
        size: 2.5,
        life: 0.42,
        gravity: 80,
        shape: 'star'
      });
    }

    capture(rect, color) {
      if (!rect) return;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const palette = color === 'w'
        ? ['#f3f3ef', '#c8f24f', '#e3ff9c', '#f5b841']
        : ['#ff4d5e', '#ff8a4d', '#f5b841', '#f3f3ef'];
      this.spawn(64, x, y, { colors: palette, speed: 760, size: 7, life: 1.15, gravity: 1350 });
      this.wave(x, y, palette[0], 18, 250, 14, 0.7);
      this.wave(x, y, '#ffffff', 5, 120, 5, 0.36);
      this.flash('#f5b841', 160, 0.3);
      this.shake(11, 380);
      this.speedlines(300, 'orange');
    }

    promotion(rect) {
      if (!rect) return;
      this.burstRect(rect, ['#f5b841', '#e3ff9c', '#ffffff', '#ff8a4d'], 40, 460, 6, 0.9);
      this.flash('#f5b841', 160, 0.22);
    }

    check() {
      this.flash('#ff4d5e', 200, 0.35);
      this.shake(9, 380);
      this.speedlines(500, 'danger');
      this.bigText('CHECK', 'KING IS IN CHECK', 'danger', 1500);
      this.spawn(30, this.width / 2, this.height / 2, {
        colors: ['#ff4d5e', '#ff8a4d', '#ffffff'],
        speed: 580,
        size: 5,
        life: 0.7,
        gravity: 200
      });
    }

    brilliant() {
      this.flash('#f5b841', 250, 0.5);
      this.shake(7, 550);
      this.speedlines(900, 'gold');
      this.bigText('BRILLIANT', 'BRILLIANT MOVE', 'gold', 2200);
      this.spawn(70, this.width / 2, this.height / 2, {
        colors: ['#f5b841', '#e3ff9c', '#ffffff', '#c8f24f'],
        speed: 620,
        size: 8,
        life: 1.35,
        gravity: 450,
        shape: 'diamond'
      });
      this.wave(this.width / 2, this.height / 2, '#f5b841', 20, 420, 12, 0.9);
      this.cinema(2200);
    }

    blunder() {
      this.flash('#ff4d5e', 240, 0.45);
      this.shake(14, 520);
      this.glitch(620);
      this.speedlines(700, 'danger');
      this.bigText('BLUNDER', 'BLUNDER', 'danger', 2000);
      this.spawn(36, this.width / 2, this.height * 0.55, {
        colors: ['#ff4d5e', '#ff8a4d', '#1d0a16', '#ffffff'],
        speed: 520,
        size: 7,
        life: 1,
        gravity: 1000,
        shape: 'shard'
      });
    }

    mate() {
      this.flash('#ffffff', 320, 0.8);
      this.shake(22, 900);
      this.speedlines(1500, 'gold');
      this.bigText('CHECKMATE', 'CHECKMATE', 'mate', 3000);
      this.cinema(2800);
      this.confetti(170);
      this.spawn(110, this.width / 2, this.height * 0.48, {
        colors: ['#ff4d5e', '#f5b841', '#c8f24f', '#f3f3ef', '#ffffff'],
        speed: 950,
        size: 8,
        life: 1.8,
        gravity: 900
      });
      this.wave(this.width / 2, this.height / 2, '#ffffff', 20, Math.max(this.width, this.height), 20, 1.1);
    }

    win() {
      this.confetti(140);
      this.flash('#c8f24f', 180, 0.3);
      this.speedlines(700, 'lime');
      this.bigText('VICTORY', 'GAME WON', 'lime', 1900);
    }

    loss() {
      this.flash('#ff4d5e', 160, 0.25);
      this.glitch(500);
      this.bigText('DEFEAT', 'GAME LOST', 'danger', 1900);
    }

    draw() {
      this.bigText('DRAW', 'GAME DRAWN', 'neutral', 1700);
    }

    confetti(count = 120) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: rand(0, this.width),
          y: rand(-this.height * 0.3, -8),
          vx: rand(-120, 120),
          vy: rand(60, 340),
          size: rand(4, 11),
          color: pick(['#ff4d5e', '#f5b841', '#c8f24f', '#e3ff9c', '#ffffff', '#a0a09a']),
          shape: pick(['square', 'diamond', 'circle']),
          gravity: 380,
          drag: 0.992,
          life: rand(2.2, 4.4),
          maxLife: 4.4,
          rotation: rand(0, TAU),
          vr: rand(-8, 8)
        });
      }
      this.start();
    }

    flash(color, duration = 180, opacity = 0.35) {
      if (!this.flashEl) return;
      this.flashEl.style.background = color;
      this.flashEl.style.setProperty('--flash-opacity', opacity);
      this.flashEl.classList.remove('is-on');
      void this.flashEl.offsetWidth;
      this.flashEl.classList.add('is-on');
      this.after('flash', duration, () => this.flashEl.classList.remove('is-on'));
    }

    shake(power = 8, duration = 400) {
      document.body.style.setProperty('--shake-power', power + 'px');
      document.body.classList.remove('fx-shake');
      void document.body.offsetWidth;
      document.body.classList.add('fx-shake');
      this.after('shake', duration, () => document.body.classList.remove('fx-shake'));
    }

    speedlines(duration = 600, tone = 'cyan') {
      if (!this.speedEl) return;
      this.speedEl.dataset.tone = tone;
      this.speedEl.classList.remove('is-on');
      void this.speedEl.offsetWidth;
      this.speedEl.classList.add('is-on');
      this.after('speed', duration, () => this.speedEl.classList.remove('is-on'));
    }

    glitch(duration = 500) {
      if (!this.glitchEl) return;
      this.glitchEl.classList.remove('is-on');
      void this.glitchEl.offsetWidth;
      this.glitchEl.classList.add('is-on');
      this.after('glitch', duration, () => this.glitchEl.classList.remove('is-on'));
    }

    cinema(duration = 1600) {
      if (!this.cinemaEl) return;
      this.cinemaEl.classList.remove('is-on');
      void this.cinemaEl.offsetWidth;
      this.cinemaEl.classList.add('is-on');
      this.after('cinema', duration, () => this.cinemaEl.classList.remove('is-on'));
    }

    bigText(main, sub, tone = 'cyan', duration = 1800) {
      if (!this.bigTextEl) return;
      const mainEl = document.createElement('div');
      mainEl.className = 'fx-big-main';
      mainEl.textContent = main;
      const subEl = document.createElement('div');
      subEl.className = 'fx-big-sub';
      subEl.textContent = sub || '';
      this.bigTextEl.replaceChildren(mainEl, subEl);
      this.bigTextEl.className = 'fx-bigtext is-visible tone-' + tone;
      this.after('bigtext', duration, () => this.bigTextEl.classList.remove('is-visible'));
    }

    after(key, duration, callback) {
      if (this.timers.has(key)) clearTimeout(this.timers.get(key));
      this.timers.set(key, setTimeout(() => {
        this.timers.delete(key);
        callback();
      }, duration));
    }
  }

  window.OverdriveFX = OverdriveFX;
})();
