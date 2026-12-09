/*!
 * BRILLIANT CHESS — engine
 * A compact, dependency-free chess rules engine + a small alpha-beta bot.
 * Board indexing: 0 = a8, 7 = h8, 56 = a1, 63 = h1.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.ChessEngine = api;
    root.ChessGame = api.ChessGame;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const MATE_SCORE = 100000;

  const KNIGHT_DELTAS = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1]
  ];
  const KING_DELTAS = [
    [-1, -1], [-1, 0], [-1, 1], [0, -1],
    [0, 1], [1, -1], [1, 0], [1, 1]
  ];
  const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const QUEEN_DIRS = ROOK_DIRS.concat(BISHOP_DIRS);

  /* Piece-square tables, white's point of view, a8 = 0. */
  const PST = {
    p: [
      0, 0, 0, 0, 0, 0, 0, 0,
      50, 50, 50, 50, 50, 50, 50, 50,
      10, 10, 20, 30, 30, 20, 10, 10,
      5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0,
      5, -5, -10, 0, 0, -10, -5, 5,
      5, 10, 10, -20, -20, 10, 10, 5,
      0, 0, 0, 0, 0, 0, 0, 0
    ],
    n: [
      -50, -40, -30, -30, -30, -30, -40, -50,
      -40, -20, 0, 0, 0, 0, -20, -40,
      -30, 0, 10, 15, 15, 10, 0, -30,
      -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30,
      -30, 5, 10, 15, 15, 10, 5, -30,
      -40, -20, 0, 5, 5, 0, -20, -40,
      -50, -40, -30, -30, -30, -30, -40, -50
    ],
    b: [
      -20, -10, -10, -10, -10, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 10, 10, 5, 0, -10,
      -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10,
      -10, 10, 10, 10, 10, 10, 10, -10,
      -10, 5, 0, 0, 0, 0, 5, -10,
      -20, -10, -10, -10, -10, -10, -10, -20
    ],
    r: [
      0, 0, 0, 0, 0, 0, 0, 0,
      5, 10, 10, 10, 10, 10, 10, 5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5,
      0, 0, 0, 5, 5, 0, 0, 0
    ],
    q: [
      -20, -10, -10, -5, -5, -10, -10, -20,
      -10, 0, 0, 0, 0, 0, 0, -10,
      -10, 0, 5, 5, 5, 5, 0, -10,
      -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5,
      -10, 5, 5, 5, 5, 5, 0, -10,
      -10, 0, 5, 0, 0, 0, 0, -10,
      -20, -10, -10, -5, -5, -10, -10, -20
    ],
    k: [
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20,
      -10, -20, -20, -20, -20, -20, -20, -10,
      20, 20, 0, 0, 0, 0, 20, 20,
      20, 30, 10, 0, 0, 10, 30, 20
    ]
  };

  const KING_ENDGAME_PST = [
    -50, -40, -30, -20, -20, -30, -40, -50,
    -30, -20, -10, 0, 0, -10, -20, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30,
    -50, -30, -30, -30, -30, -30, -30, -50
  ];

  function rowOf(square) { return square >> 3; }
  function colOf(square) { return square & 7; }
  function idx(row, col) { return row * 8 + col; }
  function inBounds(row, col) { return row >= 0 && row < 8 && col >= 0 && col < 8; }
  function otherColor(color) { return color === 'w' ? 'b' : 'w'; }
  function colorOf(piece) { return piece === piece.toUpperCase() ? 'w' : 'b'; }
  function squareName(square) { return FILES[colOf(square)] + (8 - rowOf(square)); }
  function moveKey(move) {
    return move.from + ':' + move.to + ':' + (move.promo || '');
  }

  function createEmptyBoard() {
    return new Array(64).fill(null);
  }

  function createInitialBoard() {
    const board = createEmptyBoard();
    const back = 'rnbqkbnr';
    for (let col = 0; col < 8; col++) {
      board[col] = back[col];
      board[8 + col] = 'p';
      board[48 + col] = 'P';
      board[56 + col] = back[col].toUpperCase();
    }
    return board;
  }

  function createStateFromFen(fen) {
    const parts = (fen || START_FEN).trim().split(/\s+/);
    const board = createEmptyBoard();
    const rows = parts[0].split('/');
    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (const ch of rows[r]) {
        if (/\d/.test(ch)) {
          c += Number(ch);
        } else {
          board[idx(r, c)] = ch;
          c++;
        }
      }
    }
    const rights = parts[2] || '-';
    const epFile = parts[3] && parts[3] !== '-' ? FILES.indexOf(parts[3][0]) : -1;
    const epRank = parts[3] && parts[3] !== '-' ? Number(parts[3][1]) : 0;
    const ep = epFile >= 0 && epRank >= 1 ? idx(8 - epRank, epFile) : -1;
    return {
      board,
      turn: parts[1] === 'b' ? 'b' : 'w',
      castling: {
        wk: rights.includes('K'),
        wq: rights.includes('Q'),
        bk: rights.includes('k'),
        bq: rights.includes('q')
      },
      ep,
      halfmove: Number(parts[4] || 0),
      fullmove: Number(parts[5] || 1)
    };
  }

  function createInitialState() {
    return createStateFromFen(START_FEN);
  }

  function cloneState(state) {
    return {
      board: state.board.slice(),
      turn: state.turn,
      castling: {
        wk: state.castling.wk,
        wq: state.castling.wq,
        bk: state.castling.bk,
        bq: state.castling.bq
      },
      ep: state.ep,
      halfmove: state.halfmove,
      fullmove: state.fullmove
    };
  }

  function stateKey(state) {
    const rights =
      (state.castling.wk ? 'K' : '') +
      (state.castling.wq ? 'Q' : '') +
      (state.castling.bk ? 'k' : '') +
      (state.castling.bq ? 'q' : '') || '-';
    return state.board.map((piece) => piece || '.').join('') + '|' + state.turn + '|' + rights + '|' + state.ep;
  }

  function isSquareAttacked(state, square, byColor) {
    const board = state.board;
    const row = rowOf(square);
    const col = colOf(square);

    // Pawns
    const pawnRow = row + (byColor === 'w' ? 1 : -1);
    for (const dc of [-1, 1]) {
      if (!inBounds(pawnRow, col + dc)) continue;
      const p = board[idx(pawnRow, col + dc)];
      if (p && colorOf(p) === byColor && p.toLowerCase() === 'p') return true;
    }

    // Knights
    for (const [dr, dc] of KNIGHT_DELTAS) {
      const r = row + dr;
      const c = col + dc;
      if (!inBounds(r, c)) continue;
      const p = board[idx(r, c)];
      if (p && colorOf(p) === byColor && p.toLowerCase() === 'n') return true;
    }

    // Adjacent kings
    for (const [dr, dc] of KING_DELTAS) {
      const r = row + dr;
      const c = col + dc;
      if (!inBounds(r, c)) continue;
      const p = board[idx(r, c)];
      if (p && colorOf(p) === byColor && p.toLowerCase() === 'k') return true;
    }

    // Rook / queen rays
    for (const [dr, dc] of ROOK_DIRS) {
      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c)) {
        const p = board[idx(r, c)];
        if (p) {
          if (colorOf(p) === byColor) {
            const t = p.toLowerCase();
            if (t === 'r' || t === 'q') return true;
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }

    // Bishop / queen rays
    for (const [dr, dc] of BISHOP_DIRS) {
      let r = row + dr;
      let c = col + dc;
      while (inBounds(r, c)) {
        const p = board[idx(r, c)];
        if (p) {
          if (colorOf(p) === byColor) {
            const t = p.toLowerCase();
            if (t === 'b' || t === 'q') return true;
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }

    return false;
  }

  function kingSquare(state, color) {
    return state.board.indexOf(color === 'w' ? 'K' : 'k');
  }

  function isKingInCheck(state, color) {
    const square = kingSquare(state, color);
    if (square === -1) return false;
    return isSquareAttacked(state, square, otherColor(color));
  }

  function pushPawnMove(list, from, to, piece, captured, promotionRank, isEp) {
    const color = colorOf(piece);
    if (rowOf(to) === promotionRank) {
      const promos = color === 'w' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
      for (const promo of promos) {
        list.push({
          from, to, piece, captured, promo,
          ep: isEp, castle: null, double: false
        });
      }
    } else {
      list.push({
        from, to, piece, captured, promo: null,
        ep: isEp, castle: null, double: false
      });
    }
  }

  function pseudoMoves(state, color) {
    color = color || state.turn;
    const board = state.board;
    const moves = [];

    for (let from = 0; from < 64; from++) {
      const piece = board[from];
      if (!piece || colorOf(piece) !== color) continue;

      const row = rowOf(from);
      const col = colOf(from);
      const type = piece.toLowerCase();

      if (type === 'p') {
        const up = color === 'w' ? -1 : 1;
        const startRank = color === 'w' ? 6 : 1;
        const promotionRank = color === 'w' ? 0 : 7;
        const oneRow = row + up;

        if (inBounds(oneRow, col) && !board[idx(oneRow, col)]) {
          pushPawnMove(moves, from, idx(oneRow, col), piece, null, promotionRank, false);
          const twoRow = row + up * 2;
          if (row === startRank && !board[idx(twoRow, col)]) {
            moves.push({
              from, to: idx(twoRow, col), piece, captured: null,
              promo: null, ep: false, castle: null, double: true
            });
          }
        }

        for (const dc of [-1, 1]) {
          const targetCol = col + dc;
          if (!inBounds(oneRow, targetCol)) continue;
          const to = idx(oneRow, targetCol);
          const target = board[to];
          if (target && colorOf(target) === otherColor(color)) {
            pushPawnMove(moves, from, to, piece, target, promotionRank, false);
          } else if (!target && state.ep === to) {
            const capturedSquare = idx(row, targetCol);
            const capturedPiece = board[capturedSquare];
            if (capturedPiece && colorOf(capturedPiece) === otherColor(color) &&
                capturedPiece.toLowerCase() === 'p') {
              pushPawnMove(moves, from, to, piece, capturedPiece, promotionRank, true);
            }
          }
        }
        continue;
      }

      if (type === 'n') {
        for (const [dr, dc] of KNIGHT_DELTAS) {
          const r = row + dr;
          const c = col + dc;
          if (!inBounds(r, c)) continue;
          const to = idx(r, c);
          const target = board[to];
          if (target && colorOf(target) === color) continue;
          moves.push({
            from, to, piece, captured: target || null,
            promo: null, ep: false, castle: null, double: false
          });
        }
        continue;
      }

      if (type === 'k') {
        for (const [dr, dc] of KING_DELTAS) {
          const r = row + dr;
          const c = col + dc;
          if (!inBounds(r, c)) continue;
          const to = idx(r, c);
          const target = board[to];
          if (target && colorOf(target) === color) continue;
          moves.push({
            from, to, piece, captured: target || null,
            promo: null, ep: false, castle: null, double: false
          });
        }

        if (color === 'w' && from === 60) {
          if (state.castling.wk && !board[61] && !board[62] && board[63] === 'R' &&
              !isSquareAttacked(state, 60, 'b') &&
              !isSquareAttacked(state, 61, 'b') &&
              !isSquareAttacked(state, 62, 'b')) {
            moves.push({
              from, to: 62, piece, captured: null,
              promo: null, ep: false, castle: 'K', double: false
            });
          }
          if (state.castling.wq && !board[59] && !board[58] && !board[57] && board[56] === 'R' &&
              !isSquareAttacked(state, 60, 'b') &&
              !isSquareAttacked(state, 59, 'b') &&
              !isSquareAttacked(state, 58, 'b')) {
            moves.push({
              from, to: 58, piece, captured: null,
              promo: null, ep: false, castle: 'Q', double: false
            });
          }
        }

        if (color === 'b' && from === 4) {
          if (state.castling.bk && !board[5] && !board[6] && board[7] === 'r' &&
              !isSquareAttacked(state, 4, 'w') &&
              !isSquareAttacked(state, 5, 'w') &&
              !isSquareAttacked(state, 6, 'w')) {
            moves.push({
              from, to: 6, piece, captured: null,
              promo: null, ep: false, castle: 'K', double: false
            });
          }
          if (state.castling.bq && !board[3] && !board[2] && !board[1] && board[0] === 'r' &&
              !isSquareAttacked(state, 4, 'w') &&
              !isSquareAttacked(state, 3, 'w') &&
              !isSquareAttacked(state, 2, 'w')) {
            moves.push({
              from, to: 2, piece, captured: null,
              promo: null, ep: false, castle: 'Q', double: false
            });
          }
        }
        continue;
      }

      const dirs = type === 'r' ? ROOK_DIRS : type === 'b' ? BISHOP_DIRS : QUEEN_DIRS;
      for (const [dr, dc] of dirs) {
        let r = row + dr;
        let c = col + dc;
        while (inBounds(r, c)) {
          const to = idx(r, c);
          const target = board[to];
          if (!target) {
            moves.push({
              from, to, piece, captured: null,
              promo: null, ep: false, castle: null, double: false
            });
          } else {
            if (colorOf(target) !== color) {
              moves.push({
                from, to, piece, captured: target,
                promo: null, ep: false, castle: null, double: false
              });
            }
            break;
          }
          r += dr;
          c += dc;
        }
      }
    }

    return moves;
  }

  function applyMove(state, move) {
    const board = state.board;
    const piece = move.piece;
    const color = colorOf(piece);

    board[move.from] = null;
    if (move.ep) {
      const capturedSquare = move.to + (color === 'w' ? 8 : -8);
      board[capturedSquare] = null;
    }
    board[move.to] = move.promo || piece;

    if (move.castle) {
      if (color === 'w') {
        if (move.castle === 'K') {
          board[63] = null;
          board[61] = 'R';
        } else {
          board[56] = null;
          board[59] = 'R';
        }
      } else {
        if (move.castle === 'K') {
          board[7] = null;
          board[5] = 'r';
        } else {
          board[0] = null;
          board[3] = 'r';
        }
      }
    }

    const castling = state.castling;
    if (piece === 'K') {
      castling.wk = false;
      castling.wq = false;
    } else if (piece === 'k') {
      castling.bk = false;
      castling.bq = false;
    } else if (piece === 'R') {
      if (move.from === 63) castling.wk = false;
      if (move.from === 56) castling.wq = false;
    } else if (piece === 'r') {
      if (move.from === 7) castling.bk = false;
      if (move.from === 0) castling.bq = false;
    }

    if (move.captured === 'R') {
      if (move.to === 63) castling.wk = false;
      if (move.to === 56) castling.wq = false;
    } else if (move.captured === 'r') {
      if (move.to === 7) castling.bk = false;
      if (move.to === 0) castling.bq = false;
    }

    state.ep = move.double ? (move.from + move.to) / 2 : -1;
    if (piece.toLowerCase() === 'p' || move.captured) state.halfmove = 0;
    else state.halfmove++;
    if (color === 'b') state.fullmove++;
    state.turn = otherColor(color);
  }

  function generateLegalMoves(state) {
    const color = state.turn;
    const pseudo = pseudoMoves(state, color);
    const legal = [];
    for (const move of pseudo) {
      const next = cloneState(state);
      applyMove(next, move);
      if (!isKingInCheck(next, color)) legal.push(move);
    }
    return legal;
  }

  function moveToSan(state, move, legalMoves) {
    let san;
    const type = move.piece.toLowerCase();

    if (move.castle) {
      san = move.castle === 'K' ? 'O-O' : 'O-O-O';
    } else if (type === 'p') {
      if (move.captured) {
        san = FILES[colOf(move.from)] + 'x' + squareName(move.to);
      } else {
        san = squareName(move.to);
      }
      if (move.promo) san += '=' + move.promo.toUpperCase();
    } else {
      san = move.piece.toUpperCase();
      const siblings = legalMoves.filter((candidate) => (
        candidate !== move &&
        candidate.to === move.to &&
        candidate.from !== move.from &&
        candidate.piece === move.piece &&
        !candidate.castle
      ));
      if (siblings.length) {
        const sameFile = siblings.some((candidate) => colOf(candidate.from) === colOf(move.from));
        const sameRank = siblings.some((candidate) => rowOf(candidate.from) === rowOf(move.from));
        if (!sameFile) san += FILES[colOf(move.from)];
        else if (!sameRank) san += String(8 - rowOf(move.from));
        else san += squareName(move.from);
      }
      if (move.captured) san += 'x';
      san += squareName(move.to);
    }

    const next = cloneState(state);
    applyMove(next, move);
    if (isKingInCheck(next, next.turn)) {
      san += generateLegalMoves(next).length === 0 ? '#' : '+';
    }
    return san;
  }

  function insufficientMaterial(state) {
    const minorPieces = [];
    for (let square = 0; square < 64; square++) {
      const piece = state.board[square];
      if (!piece) continue;
      const type = piece.toLowerCase();
      if (type === 'k') continue;
      if (type === 'p' || type === 'r' || type === 'q') return false;
      minorPieces.push({ type, color: colorOf(piece), square });
    }

    if (minorPieces.length === 0) return true;
    if (minorPieces.length === 1) return true;
    if (minorPieces.length === 2 &&
        minorPieces.every((piece) => piece.type === 'b') &&
        minorPieces[0].color !== minorPieces[1].color) {
      const colorA = (rowOf(minorPieces[0].square) + colOf(minorPieces[0].square)) % 2;
      const colorB = (rowOf(minorPieces[1].square) + colOf(minorPieces[1].square)) % 2;
      if (colorA === colorB) return true;
    }
    return false;
  }

  function evaluate(state) {
    let whiteScore = 0;
    let nonPawnMaterial = 0;
    for (let square = 0; square < 64; square++) {
      const piece = state.board[square];
      if (!piece) continue;
      const type = piece.toLowerCase();
      if (type === 'n' || type === 'b' || type === 'r' || type === 'q') {
        nonPawnMaterial += PIECE_VALUES[type];
      }
    }
    const endgame = nonPawnMaterial <= 1300;

    for (let square = 0; square < 64; square++) {
      const piece = state.board[square];
      if (!piece) continue;
      const color = colorOf(piece);
      const type = piece.toLowerCase();
      let value = PIECE_VALUES[type];
      const mirrored = (7 - rowOf(square)) * 8 + colOf(square);
      const tableIndex = color === 'w' ? square : mirrored;
      if (type === 'k') value += endgame ? KING_ENDGAME_PST[tableIndex] : PST.k[tableIndex];
      else value += PST[type][tableIndex];
      whiteScore += color === 'w' ? value : -value;
    }

    return state.turn === 'w' ? whiteScore : -whiteScore;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
  }

  function moveOrderScore(move) {
    let score = 0;
    if (move.captured) {
      score += 10 * PIECE_VALUES[move.captured.toLowerCase()] -
        PIECE_VALUES[move.piece.toLowerCase()];
    }
    if (move.promo) score += PIECE_VALUES[move.promo.toLowerCase()];
    if (move.castle) score += 40;
    return score;
  }

  function negamax(state, depth, alpha, beta, ply) {
    const side = state.turn;
    if (depth === 0) {
      if (isKingInCheck(state, side) && generateLegalMoves(state).length === 0) {
        return -MATE_SCORE + ply;
      }
      return evaluate(state);
    }

    const legal = orderMoves(generateLegalMoves(state));
    if (legal.length === 0) {
      return isKingInCheck(state, side) ? -MATE_SCORE + ply : 0;
    }

    let best = -Infinity;
    for (const move of legal) {
      const next = cloneState(state);
      applyMove(next, move);
      const score = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function findBestMove(state, depth) {
    const rootMoves = shuffle(generateLegalMoves(state));
    if (rootMoves.length === 0) return null;

    let bestMove = null;
    let bestScore = -Infinity;
    for (const move of rootMoves) {
      const next = cloneState(state);
      applyMove(next, move);
      const score = -negamax(next, Math.max(0, depth - 1), -Infinity, Infinity, 1);
      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    }
    return bestMove;
  }

  class ChessGame {
    constructor(fen) {
      this.reset(fen);
    }

    reset(fen) {
      this.state = createStateFromFen(fen || START_FEN);
      this.initialState = cloneState(this.state);
      this.history = [];
      this.positionCounts = new Map([[stateKey(this.state), 1]]);
    }

    get board() { return this.state.board; }
    get turn() { return this.state.turn; }

    legalMoves() {
      return generateLegalMoves(this.state);
    }

    legalMovesFrom(square) {
      return this.legalMoves().filter((move) => move.from === square);
    }

    makeMove(input) {
      if (!input || typeof input.from !== 'number' || typeof input.to !== 'number') return null;
      const legal = generateLegalMoves(this.state);
      const candidates = legal.filter((move) => move.from === input.from && move.to === input.to);
      if (candidates.length === 0) return null;

      let move;
      if (input.promo) {
        const requested = this.state.turn === 'w' ? String(input.promo).toUpperCase() : String(input.promo).toLowerCase();
        move = candidates.find((candidate) => candidate.promo === requested);
      } else {
        move = candidates[0];
      }
      if (!move) return null;

      const side = this.state.turn;
      const snapshot = cloneState(this.state);
      const san = moveToSan(this.state, move, legal);
      applyMove(this.state, move);

      const record = {
        move: Object.assign({}, move),
        san,
        snapshot,
        side,
        captured: move.captured,
        check: isKingInCheck(this.state, this.state.turn),
        positionKey: stateKey(this.state)
      };
      this.history.push(record);
      this.positionCounts.set(
        record.positionKey,
        (this.positionCounts.get(record.positionKey) || 0) + 1
      );
      return record;
    }

    undo() {
      if (this.history.length === 0) return false;
      const record = this.history.pop();
      this.state = cloneState(record.snapshot);
      this._rebuildPositionCounts();
      return true;
    }

    _rebuildPositionCounts() {
      this.positionCounts = new Map([[stateKey(this.initialState), 1]]);
      for (const record of this.history) {
        this.positionCounts.set(
          record.positionKey,
          (this.positionCounts.get(record.positionKey) || 0) + 1
        );
      }
    }

    inCheck(color) {
      return isKingInCheck(this.state, color || this.state.turn);
    }

    kingSquare(color) {
      return kingSquare(this.state, color || this.state.turn);
    }

    status() {
      const legal = generateLegalMoves(this.state);
      if (legal.length === 0) {
        return isKingInCheck(this.state, this.state.turn) ? 'checkmate' : 'stalemate';
      }
      if (this.state.halfmove >= 100) return 'draw';
      if (insufficientMaterial(this.state)) return 'draw';
      if ((this.positionCounts.get(stateKey(this.state)) || 0) >= 3) return 'draw';
      return 'playing';
    }

    bestMove(depth) {
      if (this.status() !== 'playing') return null;
      return findBestMove(this.state, depth == null ? 2 : depth);
    }

    toFen() {
      const rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '';
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const piece = this.state.board[idx(r, c)];
          if (piece) {
            if (empty) { row += empty; empty = 0; }
            row += piece;
          } else {
            empty++;
          }
        }
        if (empty) row += empty;
        rows.push(row);
      }
      const castling =
        (this.state.castling.wk ? 'K' : '') +
        (this.state.castling.wq ? 'Q' : '') +
        (this.state.castling.bk ? 'k' : '') +
        (this.state.castling.bq ? 'q' : '') || '-';
      const ep = this.state.ep >= 0 ? squareName(this.state.ep) : '-';
      return rows.join('/') + ' ' + this.state.turn + ' ' + castling + ' ' +
        ep + ' ' + this.state.halfmove + ' ' + this.state.fullmove;
    }
  }

  return {
    ChessGame,
    START_FEN,
    PIECE_VALUES,
    colorOf,
    squareName,
    moveKey,
    generateLegalMoves,
    applyMove,
    cloneState,
    isKingInCheck,
    isSquareAttacked,
    evaluate,
    stateKey,
    moveToSan,
    insufficientMaterial,
    generatePseudoMoves: pseudoMoves
  };
});
