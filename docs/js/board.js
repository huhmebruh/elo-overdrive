/* ELO OVERDRIVE — click/drag chess board renderer */
(function () {
  'use strict';

  const FILES = 'abcdefgh';
  const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const PIECE_SYMBOLS = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

  function resolveColor(value) {
    if (!value) return 'var(--arrow-color)';
    if (value !== 'var(--arrow-color)') return value;
    const probe = document.createElement('div');
    probe.style.color = 'var(--arrow-color, #ffd54f)';
    document.body.appendChild(probe);
    const resolved = getComputedStyle(probe).color;
    probe.remove();
    return resolved || '#ffd54f';
  }

  class OverdriveBoard {
    constructor(root, handlers) {
      this.root = root;
      this.handlers = handlers || {};
      this.orientation = 'w';
      this.game = null;
      this.interactive = false;
      this.selected = null;
      this.legal = [];
      this.lastMove = null;
      this.checkSquare = null;
      this.drag = null;
      this.suppressClick = false;
      this.arrows = [];
      this.arrowDraw = null;
      this.squares = [];
      this.build();
      this.bind();
    }

    build() {
      this.root.innerHTML = '';
      this.squares = [];
      for (let display = 0; display < 64; display++) {
        const square = document.createElement('div');
        square.className = 'sq';
        square.dataset.pos = String(display);
        square.setAttribute('role', 'gridcell');
        const file = document.createElement('span');
        file.className = 'coord coord-file';
        const rank = document.createElement('span');
        rank.className = 'coord coord-rank';
        square.append(file, rank);
        this.root.appendChild(square);
        this.squares.push(square);
      }
      this.arrowLayer = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      this.arrowLayer.setAttribute('class', 'arrow-layer');
      this.arrowLayer.setAttribute('viewBox', '0 0 8 8');
      this.arrowLayer.setAttribute('preserveAspectRatio', 'none');
      this.root.appendChild(this.arrowLayer);
    }

    setArrows(arrows) {
      this.arrows = (arrows || []).slice();
      this.renderArrows();
    }

    clearArrows() {
      this.arrows = [];
      this.renderArrows();
    }

    getArrows() {
      return this.arrows.slice();
    }

    renderArrows() {
      while (this.arrowLayer.firstChild) this.arrowLayer.removeChild(this.arrowLayer.firstChild);
      if (!this.arrows.length) {
        this.arrowLayer.setAttribute('class', 'arrow-layer');
        return;
      }
      this.arrowLayer.setAttribute('class', 'arrow-layer is-active');
      this.arrows.forEach((arrow) => {
        const color = resolveColor(arrow.color);
        const from = this.displayOfEngine(arrow.from);
        const to = this.displayOfEngine(arrow.to);
        if (from === to) return;
        const x1 = (from % 8) + 0.5;
        const y1 = Math.floor(from / 8) + 0.5;
        const x2 = (to % 8) + 0.5;
        const y2 = Math.floor(to / 8) + 0.5;
        let dx = x2 - x1;
        let dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (!len) return;
        dx /= len; dy /= len;
        const px = -dy; const py = dx;
        const start = 0.26;
        const tip = 0.12;
        const half = 0.26;
        const sx = x1 + dx * start;
        const sy = y1 + dy * start;
        const tx = x2 - dx * tip;
        const ty = y2 - dy * tip;
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', sx);
        line.setAttribute('y1', sy);
        line.setAttribute('x2', tx);
        line.setAttribute('y2', ty);
        line.style.stroke = color;
        line.setAttribute('stroke-width', '0.17');
        line.setAttribute('stroke-linecap', 'round');
        const head = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
        const bx = tx - dx * 0.34;
        const by = ty - dy * 0.34;
        head.setAttribute('points', [
          (tx + dx * 0.06) + ',' + (ty + dy * 0.06),
          (bx + px * half) + ',' + (by + py * half),
          (bx - px * half) + ',' + (by - py * half)
        ].join(' '));
        head.style.fill = color;
        head.style.stroke = color;
        head.setAttribute('stroke-width', '0.04');
        head.setAttribute('stroke-linejoin', 'round');
        this.arrowLayer.appendChild(line);
        this.arrowLayer.appendChild(head);
      });
    }

    beginArrow(from, color) {
      this.arrowDraw = { from, color: color || 'var(--arrow-color)', to: from, active: false };
    }

    updateArrow(to) {
      if (!this.arrowDraw) return;
      this.arrowDraw.to = to;
      this.renderArrowPreview();
    }

    finishArrow() {
      if (this.arrowDraw) {
        const engine = this.arrowDraw.from;
        if (this.arrowDraw.to !== this.arrowDraw.from) {
          this.arrows.push({ from: this.arrowDraw.from, to: this.arrowDraw.to, color: this.arrowDraw.color });
          this.renderArrows();
          if (this.handlers.onArrowsChange) this.handlers.onArrowsChange(this.getArrows());
          this.arrowDraw = null;
          this.clearArrowPreview();
          return true;
        }
        this.arrowDraw = null;
        this.clearArrowPreview();
        this.removeArrowAt(engine);
      }
      return false;
    }

    cancelArrow() {
      this.arrowDraw = null;
      this.clearArrowPreview();
    }

    removeArrowAt(engine) {
      const before = this.arrows.length;
      this.arrows = this.arrows.filter((arrow) => arrow.from !== engine && arrow.to !== engine);
      if (this.arrows.length !== before) {
        this.renderArrows();
        if (this.handlers.onArrowsChange) this.handlers.onArrowsChange(this.getArrows());
      }
    }

    renderArrowPreview() {
      this.clearArrowPreview();
      if (!this.arrowDraw || this.arrowDraw.from === this.arrowDraw.to) return;
      this.arrowLayer.setAttribute('class', 'arrow-layer is-active');
      const from = this.displayOfEngine(this.arrowDraw.from);
      const to = this.displayOfEngine(this.arrowDraw.to);
      const x1 = (from % 8) + 0.5, y1 = Math.floor(from / 8) + 0.5;
      const x2 = (to % 8) + 0.5, y2 = Math.floor(to / 8) + 0.5;
      let dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (!len) return;
      dx /= len; dy /= len;
      const start = 0.26;
      const preview = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      preview.setAttribute('x1', x1 + dx * start);
      preview.setAttribute('y1', y1 + dy * start);
      preview.setAttribute('x2', x2 - dx * 0.2);
      preview.setAttribute('y2', y2 - dy * 0.2);
      preview.style.stroke = resolveColor(this.arrowDraw.color);
      preview.setAttribute('stroke-width', '0.17');
      preview.setAttribute('stroke-linecap', 'round');
      preview.setAttribute('stroke-opacity', '0.65');
      preview.setAttribute('stroke-dasharray', '0.16 0.13');
      preview.classList.add('arrow-preview');
      this.arrowLayer.appendChild(preview);
    }

    clearArrowPreview() {
      if (!this.arrowLayer) return;
      const previews = this.arrowLayer.querySelectorAll('.arrow-preview');
      previews.forEach((p) => p.remove());
      if (!this.arrowLayer.querySelector('line, polygon')) {
        this.arrowLayer.setAttribute('class', 'arrow-layer');
      }
    }

    bind() {
      this.root.addEventListener('click', (event) => {
        if (this.suppressClick) return;
        const square = event.target.closest('.sq');
        if (!square) return;
        const engine = Number(square.dataset.square);
        if (!Number.isInteger(engine)) return;
        this.select(engine);
      });

      this.root.addEventListener('pointerdown', (event) => {
        if (event.button === 2 || event.button === 1) {
          if (typeof this.handlers.onArrowRequest === 'function' && !this.handlers.onArrowRequest()) {
            return;
          }
          if (!this.game) return;
          const square = event.target.closest('.sq');
          if (!square) return;
          const engine = Number(square.dataset.square);
          this.beginArrow(engine, this.handlers.onArrowColor ? this.handlers.onArrowColor(engine) : 'var(--arrow-color)');
          event.preventDefault();
          return;
        }
        if (event.button !== 0 || !this.game || !this.interactive) return;
        const square = event.target.closest('.sq');
        if (!square) return;
        const engine = Number(square.dataset.square);
        const piece = this.game.board[engine];
        if (!piece) return;
        const color = piece === piece.toUpperCase() ? 'w' : 'b';
        if (color !== this.game.turn) return;
        this.select(engine);
        const pieceEl = square.querySelector('.piece');
        this.drag = {
          from: engine,
          startX: event.clientX,
          startY: event.clientY,
          active: false,
          ghost: null,
          source: pieceEl
        };
      });

      document.addEventListener('pointermove', (event) => {
        if (this.arrowDraw) {
          const target = document.elementFromPoint(event.clientX, event.clientY);
          const square = target && target.closest ? target.closest('.sq') : null;
          if (square && this.root.contains(square)) this.updateArrow(Number(square.dataset.square));
          return;
        }
        if (!this.drag) return;
        const dx = event.clientX - this.drag.startX;
        const dy = event.clientY - this.drag.startY;
        if (!this.drag.active && Math.hypot(dx, dy) > 7) {
          this.beginDrag(event);
        }
        if (this.drag && this.drag.active) {
          this.drag.ghost.style.left = event.clientX + 'px';
          this.drag.ghost.style.top = event.clientY + 'px';
          const target = document.elementFromPoint(event.clientX, event.clientY);
          const square = target && target.closest ? target.closest('.sq') : null;
          this.squares.forEach((item) => item.classList.remove('is-hover'));
          if (square && this.root.contains(square)) square.classList.add('is-hover');
        }
      });

      document.addEventListener('pointerup', (event) => {
        if (this.arrowDraw) {
          const target = document.elementFromPoint(event.clientX, event.clientY);
          const square = target && target.closest ? target.closest('.sq') : null;
          if (square && this.root.contains(square)) this.updateArrow(Number(square.dataset.square));
          this.finishArrow();
          this.suppressClick = true;
          setTimeout(() => { this.suppressClick = false; }, 20);
          return;
        }
        if (!this.drag) return;
        if (!this.drag.active) {
          this.drag = null;
          return;
        }
        const target = document.elementFromPoint(event.clientX, event.clientY);
        const square = target && target.closest ? target.closest('.sq') : null;
        const from = this.drag.from;
        this.endDrag();
        if (square && this.root.contains(square)) {
          const to = Number(square.dataset.square);
          this.tryMove(from, to);
        } else {
          this.clearSelection();
        }
        this.suppressClick = true;
        setTimeout(() => { this.suppressClick = false; }, 20);
      });

      document.addEventListener('pointercancel', () => {
        if (this.arrowDraw) this.cancelArrow();
        if (this.drag) this.endDrag();
      });

      document.addEventListener('contextmenu', (event) => {
        if (event.target.closest && this.root.contains(event.target)) event.preventDefault();
      });
    }

    beginDrag(event) {
      if (!this.drag || !this.drag.source) return;
      const rect = this.drag.source.getBoundingClientRect();
      const ghost = document.createElement('img');
      ghost.src = this.drag.source.src;
      ghost.className = 'drag-ghost';
      ghost.style.width = rect.width + 'px';
      ghost.style.height = rect.height + 'px';
      ghost.style.left = event.clientX + 'px';
      ghost.style.top = event.clientY + 'px';
      document.body.appendChild(ghost);
      this.drag.ghost = ghost;
      this.drag.active = true;
      this.drag.source.classList.add('is-drag-source');
      this.root.classList.add('is-dragging');
    }

    endDrag() {
      if (!this.drag) return;
      if (this.drag.ghost) this.drag.ghost.remove();
      if (this.drag.source) this.drag.source.classList.remove('is-drag-source');
      this.root.classList.remove('is-dragging');
      this.squares.forEach((square) => square.classList.remove('is-hover'));
      this.drag = null;
    }

    engineAtDisplay(display) {
      return this.orientation === 'w' ? display : 63 - display;
    }

    displayOfEngine(engine) {
      return this.orientation === 'w' ? engine : 63 - engine;
    }

    squareForEngine(engine) {
      return this.squares[this.displayOfEngine(engine)];
    }

    getSquareRect(engine) {
      const square = this.squareForEngine(engine);
      return square ? square.getBoundingClientRect() : null;
    }

    render(game, options = {}) {
      if (game) this.game = game;
      if (options.orientation) this.orientation = options.orientation;
      if (typeof options.interactive === 'boolean') this.interactive = options.interactive;
      if ('lastMove' in options) this.lastMove = options.lastMove;
      if ('checkSquare' in options) this.checkSquare = options.checkSquare;
      if (options.clearSelection) this.clearSelection(false);
      this.renderCurrent();
    }

    renderCurrent() {
      if (!this.game) return;
      const last = this.lastMove;
      const legalTargets = new Map();
      if (this.selected != null) {
        for (const move of this.legal) {
          const existing = legalTargets.get(move.to);
          legalTargets.set(move.to, Boolean(existing || move.captured));
        }
      }

      this.squares.forEach((square, display) => {
        const engine = this.engineAtDisplay(display);
        square.dataset.square = String(engine);
        square.querySelectorAll('.legal-dot').forEach((dot) => dot.remove());
        const file = FILES[engine % 8];
        const rank = String(8 - Math.floor(engine / 8));
        const light = (Math.floor(engine / 8) + (engine % 8)) % 2 === 0;
        square.className = 'sq ' + (light ? 'is-light' : 'is-dark');
        square.setAttribute('aria-label', file + rank);

        const fileEl = square.querySelector('.coord-file');
        const rankEl = square.querySelector('.coord-rank');
        const row = Math.floor(display / 8);
        const col = display % 8;
        fileEl.textContent = row === 7 ? file : '';
        rankEl.textContent = col === 0 ? rank : '';

        if (last && (last.from === engine || last.to === engine)) square.classList.add('is-last');
        if (last && last.to === engine) square.classList.add('is-last-to');
        if (this.checkSquare === engine) square.classList.add('is-check');
        if (this.selected === engine) square.classList.add('is-selected');
        if (legalTargets.has(engine)) {
          square.classList.add('is-legal');
          if (legalTargets.get(engine)) square.classList.add('is-capture');
          const dot = document.createElement('span');
          dot.className = 'legal-dot';
          square.appendChild(dot);
        }

        const piece = this.game.board[engine];
        const existing = square.querySelector('.piece');
        if (existing) existing.remove();
        if (piece) {
          const color = piece === piece.toUpperCase() ? 'w' : 'b';
          const type = piece.toLowerCase();
          const img = document.createElement('img');
          img.className = 'piece is-' + color + ' piece-' + type;
          img.src = 'assets/pieces/' + color + type.toUpperCase() + '.svg';
          img.alt = (color === 'w' ? 'White ' : 'Black ') + PIECE_NAMES[type];
          img.draggable = false;
          if (last && last.to === engine) img.classList.add('piece-arrived');
          square.appendChild(img);
          square.setAttribute('aria-label', file + rank + ', ' + (color === 'w' ? 'white ' : 'black ') + PIECE_NAMES[type]);
        }
      });
      this.renderArrows();
    }

    select(engine) {
      if (!this.game || !this.interactive) return;
      if (this.game.status() !== 'playing') return;
      const piece = this.game.board[engine];
      const color = piece ? (piece === piece.toUpperCase() ? 'w' : 'b') : null;

      if (color && color === this.game.turn) {
        this.selected = engine;
        this.legal = this.game.legalMovesFrom(engine);
        this.renderCurrent();
        if (window.sound) window.sound.click();
        if (this.handlers.onSelect) this.handlers.onSelect(engine, this.legal);
        return;
      }

      if (this.selected != null) {
        const candidates = this.legal.filter((move) => move.to === engine);
        if (candidates.length) {
          this.tryMove(this.selected, engine);
          return;
        }
      }
      this.clearSelection();
    }

    tryMove(from, to) {
      if (!this.game || !this.interactive) return;
      const candidates = this.legal.filter((move) => move.to === to && move.from === from);
      if (!candidates.length) {
        this.clearSelection();
        return;
      }
      if (candidates.length > 1 && candidates[0].promo) {
        if (this.handlers.onPromotion) {
          this.handlers.onPromotion({
            from,
            to,
            color: this.game.turn,
            options: candidates.map((move) => move.promo)
          });
        }
        return;
      }
      const move = candidates[0];
      this.clearSelection(false);
      if (this.handlers.onMove) {
        this.handlers.onMove({ from, to, promo: move.promo || null });
      }
    }

    clearSelection(render = true) {
      this.selected = null;
      this.legal = [];
      if (render) this.renderCurrent();
    }

    setInteractive(value) {
      this.interactive = Boolean(value);
      if (!this.interactive) this.clearSelection(false);
      this.root.classList.toggle('is-locked', !this.interactive);
      this.renderCurrent();
    }

    flip() {
      this.orientation = this.orientation === 'w' ? 'b' : 'w';
      this.clearSelection(false);
      this.renderCurrent();
      return this.orientation;
    }

    symbolFor(piece) {
      return PIECE_SYMBOLS[piece.toLowerCase()] || '';
    }
  }

  window.OverdriveBoard = OverdriveBoard;
  window.PIECE_SYMBOLS = PIECE_SYMBOLS;
})();
