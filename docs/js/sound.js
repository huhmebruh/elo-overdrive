/* ELO OVERDRIVE — synthesized arcade audio (no external files) */
(function () {
  'use strict';

  const STORE_KEY = 'eo_sound';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  class OverdriveSound {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.enabled = localStorage.getItem(STORE_KEY) !== 'off';
      this.lastMove = 0;
      this._installed = false;
      this.installUnlock();
    }

    installUnlock() {
      if (this._installed) return;
      this._installed = true;
      const unlock = () => {
        this.ensure();
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        window.removeEventListener('touchstart', unlock);
      };
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
      window.addEventListener('touchstart', unlock, { once: true });
    }

    ensure() {
      if (this.ctx) return this.ctx;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createDynamicsCompressor();
        this.master.threshold.value = -18;
        this.master.knee.value = 22;
        this.master.ratio.value = 8;
        this.master.attack.value = 0.003;
        this.master.release.value = 0.22;
        this.master.connect(this.ctx.destination);
      } catch (_) {
        this.ctx = null;
      }
      return this.ctx;
    }

    setEnabled(value) {
      this.enabled = Boolean(value);
      localStorage.setItem(STORE_KEY, this.enabled ? 'on' : 'off');
      if (this.enabled) this.ensure();
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    now() {
      return this.ctx ? this.ctx.currentTime : 0;
    }

    tone(freq, duration, options = {}) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const start = ctx.currentTime + (options.delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = options.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(12, freq), start);
      if (options.slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(12, options.slideTo), start + duration);
      }
      filter.type = options.filter || 'lowpass';
      filter.frequency.setValueAtTime(options.filterFreq || 4800, start);
      if (options.filterSlideTo) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, options.filterSlideTo), start + duration);
      }
      const peak = Math.max(0.0001, options.gain == null ? 0.16 : options.gain);
      const attack = options.attack == null ? 0.006 : options.attack;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    }

    noise(duration, options = {}) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const start = ctx.currentTime + (options.delay || 0);
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = options.filter || 'lowpass';
      filter.frequency.setValueAtTime(options.filterFreq || 1400, start);
      if (options.filterSlideTo) filter.frequency.exponentialRampToValueAtTime(Math.max(50, options.filterSlideTo), start + duration);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0001, options.gain == null ? 0.18 : options.gain), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(start);
      source.stop(start + duration + 0.02);
    }

    click() {
      if (!this.enabled) return;
      this.tone(540, 0.045, { type: 'square', gain: 0.035, filterFreq: 2300 });
      this.tone(930, 0.06, { type: 'sine', gain: 0.025, delay: 0.012 });
    }

    move() {
      if (!this.enabled) return;
      const now = performance.now();
      if (now - this.lastMove < 35) return;
      this.lastMove = now;
      this.noise(0.055, { gain: 0.09, filter: 'bandpass', filterFreq: 900 });
      this.tone(175, 0.07, { type: 'triangle', gain: 0.09, slideTo: 115 });
      this.tone(820, 0.05, { type: 'sine', gain: 0.025, delay: 0.012 });
    }

    capture() {
      if (!this.enabled) return;
      this.noise(0.23, { gain: 0.25, filter: 'lowpass', filterFreq: 1800, filterSlideTo: 180 });
      this.tone(120, 0.28, { type: 'sine', gain: 0.24, slideTo: 38 });
      this.tone(220, 0.16, { type: 'sawtooth', gain: 0.055, slideTo: 70, filterFreq: 900 });
      this.tone(1300, 0.06, { type: 'triangle', gain: 0.045, delay: 0.02 });
    }

    check() {
      if (!this.enabled) return;
      this.tone(980, 0.11, { type: 'square', gain: 0.07, filterFreq: 3000 });
      this.tone(1320, 0.13, { type: 'square', gain: 0.06, delay: 0.12, filterFreq: 3400 });
      this.tone(660, 0.32, { type: 'sawtooth', gain: 0.055, delay: 0.06, slideTo: 440, filterFreq: 1200 });
    }

    brilliant() {
      if (!this.enabled) return;
      const notes = [622, 830, 1046, 1244, 1661];
      notes.forEach((freq, index) => {
        this.tone(freq, 0.34, { type: 'triangle', gain: 0.075, delay: index * 0.055, filterFreq: 6000 });
        this.tone(freq * 2, 0.22, { type: 'sine', gain: 0.03, delay: index * 0.055 });
      });
      this.noise(0.5, { gain: 0.07, filter: 'highpass', filterFreq: 2400, delay: 0.05 });
    }

    great() {
      if (!this.enabled) return;
      this.tone(523, 0.16, { type: 'triangle', gain: 0.07 });
      this.tone(784, 0.19, { type: 'triangle', gain: 0.065, delay: 0.08 });
      this.tone(1046, 0.3, { type: 'sine', gain: 0.06, delay: 0.16 });
    }

    blunder() {
      if (!this.enabled) return;
      this.tone(180, 0.55, { type: 'sawtooth', gain: 0.15, slideTo: 42, filterFreq: 1200 });
      this.tone(92, 0.65, { type: 'sine', gain: 0.2, slideTo: 28 });
      this.noise(0.32, { gain: 0.17, filter: 'bandpass', filterFreq: 640, filterSlideTo: 120 });
      this.tone(310, 0.08, { type: 'square', gain: 0.05, delay: 0.02 });
      this.tone(240, 0.08, { type: 'square', gain: 0.05, delay: 0.1 });
    }

    mate() {
      if (!this.enabled) return;
      // Big sub drop, distorted chord, debris.
      this.tone(150, 1.4, { type: 'sine', gain: 0.28, slideTo: 26, filterFreq: 900 });
      this.tone(75, 1.8, { type: 'sawtooth', gain: 0.12, slideTo: 22, filterFreq: 650 });
      [261.6, 329.6, 392, 523.3].forEach((freq, index) => {
        this.tone(freq, 1.1, { type: 'sawtooth', gain: 0.055, delay: 0.08 + index * 0.03, filterFreq: 2400 });
      });
      this.noise(0.9, { gain: 0.3, filter: 'lowpass', filterFreq: 4200, filterSlideTo: 120 });
      this.noise(0.45, { gain: 0.18, filter: 'highpass', filterFreq: 2800, delay: 0.9 });
      for (let i = 0; i < 5; i++) {
        this.tone(50, 0.18, { type: 'sine', gain: 0.2, delay: 0.22 + i * 0.23, slideTo: 32 });
      }
    }

    win() {
      if (!this.enabled) return;
      [392, 523.3, 659.3, 784, 1046.5].forEach((freq, index) => {
        this.tone(freq, 0.5, { type: 'triangle', gain: 0.075, delay: index * 0.085, filterFreq: 7000 });
      });
      this.noise(0.7, { gain: 0.06, filter: 'highpass', filterFreq: 3200, delay: 0.1 });
    }

    lose() {
      if (!this.enabled) return;
      [392, 349.2, 311.1, 246.9].forEach((freq, index) => {
        this.tone(freq, 0.32, { type: 'sawtooth', gain: 0.065, delay: index * 0.14, slideTo: freq * 0.98, filterFreq: 1500 });
      });
      this.tone(82, 0.9, { type: 'sine', gain: 0.12, slideTo: 40 });
    }

    draw() {
      if (!this.enabled) return;
      this.tone(440, 0.14, { type: 'triangle', gain: 0.06 });
      this.tone(440, 0.26, { type: 'triangle', gain: 0.05, delay: 0.18 });
    }

    match() {
      if (!this.enabled) return;
      this.tone(740, 0.1, { type: 'square', gain: 0.055 });
      this.tone(1108, 0.12, { type: 'square', gain: 0.05, delay: 0.1 });
      this.tone(1480, 0.35, { type: 'sine', gain: 0.06, delay: 0.22 });
      this.noise(0.35, { gain: 0.06, filter: 'highpass', filterFreq: 3000 });
    }

    notify() {
      if (!this.enabled) return;
      this.tone(880, 0.11, { type: 'sine', gain: 0.045 });
      this.tone(1174, 0.18, { type: 'sine', gain: 0.04, delay: 0.1 });
    }

    error() {
      if (!this.enabled) return;
      this.tone(180, 0.13, { type: 'square', gain: 0.06, filterFreq: 800 });
      this.tone(140, 0.16, { type: 'square', gain: 0.05, delay: 0.1, filterFreq: 700 });
    }

    whoosh() {
      if (!this.enabled) return;
      this.noise(0.28, { gain: 0.09, filter: 'bandpass', filterFreq: 800, filterSlideTo: 4500 });
    }

    promotion() {
      if (!this.enabled) return;
      [523, 659, 784, 1046].forEach((freq, index) => {
        this.tone(freq, 0.28, { type: 'triangle', gain: 0.065, delay: index * 0.05 });
      });
    }
  }

  window.OverdriveSound = OverdriveSound;
  window.sound = new OverdriveSound();
})();
