/* ELO OVERDRIVE — live move judgement + post-game engine report */
(function () {
  'use strict';

  const E = window.ChessEngine;
  const MATE_SCORE = 100000;
  const PIECE_VALUES = E.PIECE_VALUES;

  const LABELS = {
    brilliant: { key: 'brilliant', name: 'BRILLIANT', short: '!!', color: '#f5b841', icon: '◆' },
    great: { key: 'great', name: 'GREAT', short: '!', color: '#c8f24f', icon: '✦' },
    best: { key: 'best', name: 'BEST', short: '★', color: '#e3ff9c', icon: '★' },
    excellent: { key: 'excellent', name: 'EXCELLENT', short: '✓', color: '#f3f3ef', icon: '✓' },
    good: { key: 'good', name: 'GOOD', short: '·', color: '#a0a09a', icon: '·' },
    book: { key: 'book', name: 'BOOK', short: '▣', color: '#6f6f6a', icon: '▣' },
    inaccuracy: { key: 'inaccuracy', name: 'INACCURACY', short: '?!', color: '#f5b841', icon: '!' },
    mistake: { key: 'mistake', name: 'MISTAKE', short: '?', color: '#ff8a4d', icon: '?' },
    blunder: { key: 'blunder', name: 'BLUNDER', short: '??', color: '#ff4d5e', icon: '✖' },
    mate: { key: 'mate', name: 'CHECKMATE', short: '#', color: '#f5b841', icon: '#' },
    unknown: { key: 'unknown', name: 'UNKNOWN', short: '·', color: '#a0a09a', icon: '·' }
  };

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const avg = (list) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;

  function moveOrderScore(move) {
    let score = 0;
    if (move.captured) score += 10 * (PIECE_VALUES[move.captured.toLowerCase()] || 0) - (PIECE_VALUES[move.piece.toLowerCase()] || 0);
    if (move.promo) score += PIECE_VALUES[move.promo.toLowerCase()] || 0;
    if (move.castle) score += 45;
    return score;
  }

  function orderedMoves(state) {
    return E.generateLegalMoves(state).sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
  }

  function negamax(state, depth, alpha, beta, ply) {
    const side = state.turn;
    const legal = E.generateLegalMoves(state);
    if (!legal.length) return E.isKingInCheck(state, side) ? -MATE_SCORE + ply : 0;
    if (depth <= 0) {
      if (E.isKingInCheck(state, side)) {
        // A quiet leaf is just an evaluation; a checked leaf needs mate detection.
        if (!E.generateLegalMoves(state).length) return -MATE_SCORE + ply;
      }
      return E.evaluate(state);
    }

    legal.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
    let best = -Infinity;
    for (const move of legal) {
      const next = E.cloneState(state);
      E.applyMove(next, move);
      const score = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function searchRoot(state, depth) {
    const legal = E.generateLegalMoves(state);
    if (!legal.length) {
      return { score: E.isKingInCheck(state, state.turn) ? -MATE_SCORE : 0, move: null, legal };
    }
    legal.sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
    let best = -Infinity;
    let bestMove = null;
    let alpha = -Infinity;
    const beta = Infinity;
    for (const move of legal) {
      const next = E.cloneState(state);
      E.applyMove(next, move);
      const score = -negamax(next, depth - 1, -beta, -alpha, 1);
      if (score > best) {
        best = score;
        bestMove = move;
      }
      if (best > alpha) alpha = best;
    }
    return { score: best, move: bestMove, legal };
  }

  function sameMove(a, b) {
    if (!a || !b) return false;
    return a.from === b.from && a.to === b.to && (a.promo || null) === (b.promo || null);
  }

  function sacrificeCheck(stateAfter, move, playedScore) {
    if (!move || move.piece.toLowerCase() === 'k') return false;
    const movedValue = PIECE_VALUES[(move.promo || move.piece).toLowerCase()] || 0;
    const capturedValue = move.captured ? (PIECE_VALUES[move.captured.toLowerCase()] || 0) : 0;
    if (movedValue < 300 || movedValue <= capturedValue) return false;
    if (playedScore < -120) return false;
    const replies = E.generateLegalMoves(stateAfter);
    return replies.some((reply) => reply.to === move.to && reply.captured);
  }

  function labelFor(loss, flags) {
    if (flags.checkmate) return LABELS.mate;
    if (flags.book) return LABELS.book;
    if (flags.isBrilliant) return LABELS.brilliant;
    if (loss <= 12 && flags.isBest && (flags.capture || flags.promo || flags.check)) return LABELS.great;
    if (loss <= 12) return LABELS.best;
    if (loss <= 30) return LABELS.excellent;
    if (loss <= 70) return LABELS.good;
    if (loss <= 140) return LABELS.inaccuracy;
    if (loss <= 300) return LABELS.mistake;
    return LABELS.blunder;
  }

  function classifyRecord(record, depth = 2) {
    if (!record || !record.snapshot || !record.move) {
      return { label: LABELS.unknown, loss: 0, accuracy: 0, evalWhite: 0, bestSan: '', isBest: false };
    }
    const stateBefore = record.snapshot;
    const legal = E.generateLegalMoves(stateBefore);
    const best = searchRoot(stateBefore, depth);
    const move = legal.find((candidate) => sameMove(candidate, record.move)) || record.move;
    const stateAfter = E.cloneState(stateBefore);
    E.applyMove(stateAfter, move);
    const afterLegal = E.generateLegalMoves(stateAfter);
    const checkmate = afterLegal.length === 0 && E.isKingInCheck(stateAfter, stateAfter.turn);
    const stalemate = afterLegal.length === 0 && !checkmate;

    let playedScore;
    if (checkmate) playedScore = MATE_SCORE - 1;
    else if (stalemate) playedScore = 0;
    else playedScore = -negamax(stateAfter, Math.max(0, depth - 1), -Infinity, Infinity, 1);

    const rawLoss = Math.max(0, best.score - playedScore);
    const loss = Math.min(rawLoss, 1500);
    const isBest = sameMove(best.move, move);
    const isSacrifice = sacrificeCheck(stateAfter, move, playedScore);
    const book = Boolean(
      stateBefore.fullmove <= 6 &&
      loss <= 35 &&
      !move.captured &&
      !record.check &&
      !checkmate &&
      !stalemate
    );
    const isBrilliant = !checkmate && loss <= 12 && isSacrifice;
    const label = labelFor(loss, {
      checkmate,
      book,
      isBrilliant,
      isBest,
      capture: Boolean(move.captured),
      promo: Boolean(move.promo),
      check: Boolean(record.check)
    });

    let evalWhite;
    if (checkmate) evalWhite = stateAfter.turn === 'b' ? MATE_SCORE : -MATE_SCORE;
    else if (stalemate) evalWhite = 0;
    else evalWhite = record.side === 'w' ? playedScore : -playedScore;

    let bestSan = '';
    try {
      if (best.move) bestSan = E.moveToSan(stateBefore, best.move, legal);
    } catch (_) { bestSan = ''; }

    const accuracy = clamp(100 * Math.exp(-loss / 300), 0, 100);

    return {
      label,
      loss,
      rawLoss,
      accuracy,
      evalWhite,
      bestSan,
      isBest,
      isSacrifice,
      check: Boolean(record.check),
      checkmate,
      stalemate,
      capture: Boolean(move.captured),
      promotion: Boolean(move.promo),
      san: record.san,
      side: record.side,
      moveNumber: stateBefore.fullmove,
      bestScore: best.score,
      playedScore
    };
  }

  function detectOpening(records) {
    const line = records.slice(0, 10).map((record) => record.san).join(' ');
    if (/^e4 e5 Nf3 Nc6 Bb5/.test(line)) return 'RUY LOPEZ';
    if (/^e4 e5 Nf3 Nc6 Bc4/.test(line)) return 'ITALIAN GAME';
    if (/^e4 e5 Nf3 Nc6 d4/.test(line)) return 'SCOTCH GAME';
    if (/^e4 e5 Nf3 Nf6/.test(line)) return 'PETROV DEFENSE';
    if (/^e4 e5 f4/.test(line)) return 'KING\'S GAMBIT';
    if (/^e4 c5/.test(line)) return 'SICILIAN DEFENSE';
    if (/^e4 e6/.test(line)) return 'FRENCH DEFENSE';
    if (/^e4 c6/.test(line)) return 'CARO-KANN';
    if (/^e4 d5/.test(line)) return 'SCANDINAVIAN DEFENSE';
    if (/^d4 d5 c4/.test(line)) return 'QUEEN\'S GAMBIT';
    if (/^d4 Nf6 c4 g6/.test(line)) return 'KING\'S INDIAN';
    if (/^d4 Nf6 c4 e6/.test(line)) return 'NIMZO-INDIAN';
    if (/^d4 Nf6 c4 e6 Nc3 Bb4/.test(line)) return 'NIMZO-INDIAN';
    if (/^d4 d5/.test(line)) return 'QUEEN\'S PAWN GAME';
    if (/^c4/.test(line)) return 'ENGLISH OPENING';
    if (/^Nf3/.test(line)) return 'RETI OPENING';
    if (/^f4/.test(line)) return 'BIRD\'S OPENING';
    if (/^b3/.test(line)) return 'LARSEN\'S OPENING';
    if (/^g4/.test(line)) return 'GROB ATTACK';
    if (/^e4/.test(line)) return 'KING\'S PAWN OPENING';
    if (/^d4/.test(line)) return 'QUEEN\'S PAWN OPENING';
    return 'IRREGULAR OPENING';
  }

  function sideStats(analyses, side) {
    const moves = analyses.filter((analysis) => analysis.side === side);
    const count = (key) => moves.filter((analysis) => analysis.label.key === key).length;
    return {
      moves: moves.length,
      accuracy: Math.round(avg(moves.map((analysis) => analysis.accuracy)) * 10) / 10,
      acpl: Math.round(avg(moves.map((analysis) => Math.min(analysis.loss, 1200)))),
      brilliant: count('brilliant') + count('mate'),
      great: count('great'),
      best: count('best'),
      excellent: count('excellent'),
      good: count('good'),
      book: count('book'),
      inaccuracy: count('inaccuracy'),
      mistake: count('mistake'),
      blunder: count('blunder'),
      bestMove: moves.reduce((best, analysis) => (!best || analysis.loss < best.loss ? analysis : best), null),
      worstMove: moves.reduce((worst, analysis) => (!worst || analysis.loss > worst.loss ? analysis : worst), null)
    };
  }

  function verdictFor(analysis, result) {
    const white = analysis.white;
    const black = analysis.black;
    const winner = result && result.winner;
    if (!white.moves || !black.moves) return 'Not enough moves to evaluate both sides.';
    const better = white.accuracy >= black.accuracy ? 'white' : 'black';
    if (!winner) return 'The game ended in a draw.';
    if ((winner === 'w' && better === 'white') || (winner === 'b' && better === 'black')) {
      return 'The more accurate player won.';
    }
    return 'The winner was not the more accurate player.';
  }

  async function analyzeGame(records, options = {}) {
    const depth = options.depth == null ? 2 : options.depth;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const result = options.result || null;
    const analyses = [];
    if (!records || !records.length) {
      return {
        moves: [], series: [{ ply: 0, evalWhite: 0 }], opening: 'NO MOVES',
        white: sideStats([], 'w'), black: sideStats([], 'b'),
        verdict: 'No moves to analyze.',
        labelCounts: {}, result
      };
    }

    for (let i = 0; i < records.length; i++) {
      const analysis = classifyRecord(records[i], depth);
      analysis.index = i;
      analyses.push(analysis);
      if (onProgress) onProgress(i + 1, records.length);
      if (i % 2 === 1) await new Promise((resolve) => setTimeout(resolve, 0));
    }

    const series = [{ ply: 0, evalWhite: 0, label: null, san: 'START' }];
    for (const analysis of analyses) {
      series.push({
        ply: analysis.index + 1,
        evalWhite: clamp(analysis.evalWhite, -1500, 1500),
        label: analysis.label,
        san: analysis.san,
        side: analysis.side
      });
    }

    const white = sideStats(analyses, 'w');
    const black = sideStats(analyses, 'b');
    const opening = detectOpening(records);
    const labelCounts = {};
    for (const analysis of analyses) {
      labelCounts[analysis.label.key] = (labelCounts[analysis.label.key] || 0) + 1;
    }

    const report = {
      moves: analyses,
      series,
      opening,
      white,
      black,
      labelCounts,
      result,
      verdict: '',
      totalMoves: analyses.length
    };
    report.verdict = verdictFor(report, result);
    return report;
  }

  function formatEval(cp) {
    if (Math.abs(cp) > 90000) return cp > 0 ? '# +' : '# -';
    const value = cp / 100;
    if (Math.abs(value) < 0.05) return '0.0';
    return (value > 0 ? '+' : '') + value.toFixed(1);
  }

  function buildPgn({ white, black, result, timeControl, moves, date }) {
    const resultString = result && result.winner === 'w' ? '1-0' : result && result.winner === 'b' ? '0-1' : '1/2-1/2';
    const dateString = (date || new Date()).toISOString().slice(0, 10).replace(/-/g, '.');
    const tc = timeControl ? `${Math.round(timeControl.initial / 1000)}+${Math.round((timeControl.increment || 0) / 1000)}` : '-';
    const lines = [
      '[Event "ELO OVERDRIVE"]',
      '[Site "localhost"]',
      `[Date "${dateString}"]`,
      `[White "${String(white || 'White').replace(/"/g, '')}"]`,
      `[Black "${String(black || 'Black').replace(/"/g, '')}"]`,
      `[Result "${resultString}"]`,
      `[TimeControl "${tc}"]`,
      '[Variant "Standard"]',
      `[Termination "${result && result.text ? String(result.text).replace(/"/g, '') : 'Normal'}"]`,
      '',
      ''
    ];
    const body = [];
    for (let i = 0; i < moves.length; i += 2) {
      const number = Math.floor(i / 2) + 1;
      const whiteMove = moves[i] ? moves[i].san : '';
      const blackMove = moves[i + 1] ? moves[i + 1].san : '';
      body.push(`${number}. ${whiteMove}${blackMove ? ' ' + blackMove : ''}`);
    }
    body.push(resultString);
    return lines.join('\n') + body.join(' ') + '\n';
  }

  window.ChessAnalysis = {
    LABELS,
    classifyRecord,
    analyzeGame,
    detectOpening,
    formatEval,
    buildPgn
  };
})();
