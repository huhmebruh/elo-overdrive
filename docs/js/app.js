/* ═══════════════════════════════════════════════════════════════════════════
   ELO OVERDRIVE — application controller
   Auth, lobby, ranked matchmaking, bot arena, pass & play, live judgement,
   effects, memes and the post-game engine report.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const E = window.ChessEngine;
  const A = window.ChessAnalysis;
  const $ = (id) => document.getElementById(id);

  const AVATAR_GLYPHS = ['♟', '♞', '♝', '♜', '♛', '♚'];

  const BOTS = [
    {
      id: 'pete', name: 'PAWN PETE', depth: 1, rating: 500, glyph: '♟',
      tier: 'BEGINNER', colors: ['#a0a09a', '#a0a09a'],
      desc: 'Plays quickly and often gives away material.'
    },
    {
      id: 'karen', name: 'KNIGHT KAREN', depth: 2, rating: 950, glyph: '♞',
      tier: 'CASUAL', colors: ['#c8f24f', '#c8f24f'],
      desc: 'Knows the basic ideas but misses longer tactics.'
    },
    {
      id: 'brad', name: 'BISHOP BRAD', depth: 2, rating: 1200, glyph: '♝',
      tier: 'INTERMEDIATE', colors: ['#f5b841', '#f5b841'],
      desc: 'Punishes loose pieces and simple one-move threats.'
    },
    {
      id: 'ricky', name: 'ROOK RICKY', depth: 3, rating: 1500, glyph: '♜',
      tier: 'ADVANCED', colors: ['#ff4d5e', '#ff4d5e'],
      desc: 'Calculates several moves ahead and converts advantages.'
    },
    {
      id: 'chaos', name: 'QUEEN OF CHAOS', depth: 3, rating: 1800, glyph: '♛',
      tier: 'EXPERT', colors: ['#f3f3ef', '#f3f3ef'],
      desc: 'Strongest bot. Finds mates and defends accurately.'
    }
  ];

  const ANALYSIS_QUIPS = [
    'Analyzing moves at depth 2...',
    'Calculating accuracy and centipawn loss...',
    'Reviewing the opening...',
    'Checking for missed tactics...',
    'Building the evaluation graph...',
    'Preparing the move-by-move review...',
    'Almost done...'
  ];

  const state = {
    user: null,
    guest: false,
    rank: null,
    recent: [],
    onlineCount: 0,
    tc: '3+2',
    botColor: 'w',
    authMode: 'login',
    screen: 'auth',
    game: null,
    search: null,
    planMode: false,
    reviewIndex: null,
    reviewPlaying: false,
    reviewTimer: null,
    lastMemeAt: 0
  };

  let pollTimer = null;
  let botTimer = null;
  let clockTimer = null;

  /* ── DOM ──────────────────────────────────────────────────────────────────── */

  const el = {
    authScreen: $('authScreen'),
    lobbyScreen: $('lobbyScreen'),
    gameScreen: $('gameScreen'),
    authHeading: $('authHeading'),
    authSub: $('authSub'),
    authForm: $('authForm'),
    authUsername: $('authUsername'),
    authPassword: $('authPassword'),
    authSubmit: $('authSubmit'),
    authError: $('authError'),
    guestBtn: $('guestBtn'),
    navAvatar: $('navAvatar'),
    navUsername: $('navUsername'),
    navTier: $('navTier'),
    lobbyName: $('lobbyName'),
    lobbyStatus: $('lobbyStatus'),
    lobbyRating: $('lobbyRating'),
    lobbyPeak: $('lobbyPeak'),
    lobbyRecord: $('lobbyRecord'),
    lobbyRank: $('lobbyRank'),
    lobbyDelta: $('lobbyDelta'),
    queueLive: $('queueLive'),
    timePills: $('timePills'),
    playRanked: $('playRanked'),
    playBot: $('playBot'),
    playLocal: $('playLocal'),
    leaderboardList: $('leaderboardList'),
    leaderboardCount: $('leaderboardCount'),
    refreshLeaderboard: $('refreshLeaderboard'),
    historyList: $('historyList'),
    logoutBtn: $('logoutBtn'),
    searchOverlay: $('searchOverlay'),
    searchTc: $('searchTc'),
    searchElo: $('searchElo'),
    searchTime: $('searchTime'),
    searchStatus: $('searchStatus'),
    searchProgressFill: $('searchProgressFill'),
    cancelSearchBtn: $('cancelSearchBtn'),
    modalLayer: $('modalLayer'),
    modalCard: $('modalCard'),
    modalBackdrop: $('modalBackdrop'),
    toastRoot: $('toastRoot'),
    gameBackBtn: $('gameBackBtn'),
    gameMode: $('gameMode'),
    gameTc: $('gameTc'),
    flipBtn: $('flipBtn'),
    boardStyleBtn: $('boardStyleBtn'),
    planBtn: $('planBtn'),
    planChip: $('planChip'),
    planClearBtn: $('planClearBtn'),
    oppAvatar: $('oppAvatar'),
    oppName: $('oppName'),
    oppRating: $('oppRating'),
    oppBadge: $('oppBadge'),
    oppClock: $('oppClock'),
    oppCaptured: $('oppCaptured'),
    youAvatar: $('youAvatar'),
    youName: $('youName'),
    youRating: $('youRating'),
    youBadge: $('youBadge'),
    youClock: $('youClock'),
    youCaptured: $('youCaptured'),
    oppCard: $('oppCard'),
    youCard: $('youCard'),
    evalValue: $('evalValue'),
    evalFill: $('evalFill'),
    evalVerdict: $('evalVerdict'),
    drawBtn: $('drawBtn'),
    resignBtn: $('resignBtn'),
    gameFeed: $('gameFeed'),
    board: $('board'),
    boardFlash: $('boardFlash'),
    checkLabel: $('checkLabel'),
    boardThinking: $('boardThinking'),
    thinkingText: $('thinkingText'),
    turnLabel: $('turnLabel'),
    gameStatus: $('gameStatus'),
    connectionStatus: $('connectionStatus'),
    moveCount: $('moveCount'),
    liveAccuracy: $('liveAccuracy'),
    liveOpening: $('liveOpening'),
    liveBlunders: $('liveBlunders'),
    liveBrilliants: $('liveBrilliants'),
    liveNote: $('liveNote'),
    moveLog: $('moveLog'),
    moveLogCount: $('moveLogCount'),
    drawOfferBanner: $('drawOfferBanner'),
    acceptDrawBtn: $('acceptDrawBtn'),
    declineDrawBtn: $('declineDrawBtn'),
    gameSpectatorLine: $('gameSpectatorLine'),
    postgameOverlay: $('postgameOverlay'),
    closeReportBtn: $('closeReportBtn'),
    resultKicker: $('resultKicker'),
    resultTitle: $('resultTitle'),
    resultSub: $('resultSub'),
    ratingDelta: $('ratingDelta'),
    analysisProgress: $('analysisProgress'),
    analysisPct: $('analysisPct'),
    analysisFill: $('analysisFill'),
    analysisQuip: $('analysisQuip'),
    reportContent: $('reportContent'),
    rematchBtn: $('rematchBtn'),
    reportLobbyBtn: $('reportLobbyBtn'),
    copyPgnBtn: $('copyPgnBtn'),
    reviewBoard: $('reviewBoard'),
    reviewMoveIndex: $('reviewMoveIndex'),
    reviewPlayer: $('reviewPlayer'),
    reviewStatus: $('reviewStatus'),
    reviewPrevBtn: $('reviewPrevBtn'),
    reviewNextBtn: $('reviewNextBtn'),
    reviewFirstBtn: $('reviewFirstBtn'),
    reviewLastBtn: $('reviewLastBtn'),
    reviewPlayBtn: $('reviewPlayBtn')
  };

  const fx = new window.OverdriveFX($('fxCanvas'));
  const memes = new window.MemeEngine();
  const board = new window.OverdriveBoard(el.board, {
    onMove: handleBoardMove,
    onPromotion: handlePromotion,
    onSelect: () => {},
    onArrowRequest: () => planRequestAllowed(),
    onArrowColor: (engine) => planArrowColor(engine),
    onArrowsChange: (arrows) => {
      const game = state.game;
      if (!game) return;
      game.planArrows = arrows;
      syncPlanChip();
    }
  });
  const reviewBoard = new window.OverdriveBoard(el.reviewBoard, {
    onArrowRequest: () => true,
    onArrowColor: () => reviewArrowColor(),
    onArrowsChange: (arrows) => {
      const game = state.game;
      if (!game) return;
      game.reviewArrows = arrows;
    }
  });

  /* ── Small utilities ──────────────────────────────────────────────────────── */

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function playerGlyph(player) {
    if (!player) return '♟';
    if (typeof player.avatar === 'string') return player.avatar;
    const index = Number.isFinite(player.avatar) ? player.avatar : 0;
    return AVATAR_GLYPHS[Math.abs(index) % AVATAR_GLYPHS.length];
  }

  function setAvatar(node, player, isYou) {
    if (!node) return;
    node.textContent = playerGlyph(player);
    node.classList.toggle('is-you', Boolean(isYou));
    node.classList.toggle('is-guest', Boolean(player && player.guest));
  }

  function toast(message, tone) {
    if (!el.toastRoot) return;
    const node = document.createElement('div');
    node.className = 'toast' + (tone ? ' is-' + tone : '');
    node.textContent = message;
    el.toastRoot.appendChild(node);
    setTimeout(() => {
      node.classList.add('is-out');
      setTimeout(() => node.remove(), 240);
    }, 3600);
  }

  function formatClock(ms) {
    if (ms == null || !Number.isFinite(ms)) return '∞';
    const safe = Math.max(0, ms);
    if (safe < 10000) return (safe / 1000).toFixed(1);
    const total = Math.ceil(safe / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
  }

  function formatElapsed(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }

  function userSnapshot() {
    if (!state.user) {
      return {
        username: 'GUEST', rating: null, avatar: 5, guest: true,
        tier: { name: 'UNRANKED GUEST' }
      };
    }
    return {
      username: state.user.username,
      rating: state.user.rating,
      avatar: state.user.avatar,
      tier: state.user.tier
    };
  }

  /* ── Screens & auth ───────────────────────────────────────────────────────── */

  function showScreen(name) {
    state.screen = name;
    el.authScreen.classList.toggle('is-active', name === 'auth');
    el.lobbyScreen.classList.toggle('is-active', name === 'lobby');
    el.gameScreen.classList.toggle('is-active', name === 'game');
    if (name !== 'lobby') closeModal();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function setAuthMode(mode) {
    state.authMode = mode;
    const login = mode === 'login';
    document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
      tab.classList.toggle('is-active', tab.dataset.authMode === mode);
    });
    el.authHeading.textContent = login ? 'LOG IN' : 'CREATE ACCOUNT';
    el.authSub.textContent = login
      ? 'Sign in to play ranked games.'
      : 'Choose a username and password. New accounts start at 1000 Elo.';
    el.authSubmit.querySelector('span').textContent = login ? 'LOG IN' : 'CREATE ACCOUNT';
    el.authPassword.autocomplete = login ? 'current-password' : 'new-password';
    el.authError.textContent = '';
  }

  function showAuth() {
    state.user = null;
    state.guest = false;
    stopGameLoops();
    state.game = null;
    closeReport();
    showScreen('auth');
    setAuthMode('login');
    setTimeout(() => el.authUsername.focus(), 120);
  }

  async function submitAuth(event) {
    event.preventDefault();
    const username = el.authUsername.value.trim();
    const password = el.authPassword.value;
    el.authError.textContent = '';
    if (!username || !password) {
      el.authError.textContent = 'Username and password are required.';
      window.sound.error();
      return;
    }
    el.authSubmit.classList.add('is-loading');
    try {
      const data = state.authMode === 'login'
        ? await window.API.login(username, password)
        : await window.API.register(username, password);
      state.user = data.user;
      state.guest = false;
      state.rank = data.rank || null;
      state.recent = data.recent || [];
      el.authPassword.value = '';
      window.sound.match();
      toast(state.authMode === 'login' ? 'Signed in as ' + data.user.username + '.' : 'Account created. Starting Elo: 1000.', 'good');
      enterLobby();
      if (data.activeGameId) {
        try {
          const resumed = await window.API.game(data.activeGameId);
          startRankedGame(resumed.game);
        } catch (_) { /* lobby is fine */ }
      }
    } catch (error) {
      el.authError.textContent = error.message;
      window.sound.error();
    } finally {
      el.authSubmit.classList.remove('is-loading');
    }
  }

  async function continueAsGuest() {
    state.user = null;
    state.guest = true;
    state.rank = null;
    state.recent = [];
    window.sound.click();
    enterLobby();
  }

  async function logout() {
    try { await window.API.logout(); } catch (_) { /* ignore */ }
    showAuth();
    toast('Signed out.', 'good');
  }

  /* ── Lobby ────────────────────────────────────────────────────────────────── */

  function enterLobby() {
    stopGameLoops();
    showScreen('lobby');
    renderUser();
    renderLobbyStats();
    refreshLobby();
  }

  function renderUser() {
    const snap = userSnapshot();
    setAvatar(el.navAvatar, snap, false);
    el.navAvatar.classList.toggle('is-guest', !state.user);
    el.navUsername.textContent = state.user ? state.user.username : 'GUEST';
    el.navTier.textContent = state.user ? (state.user.tier && state.user.tier.name) || 'RATED' : 'GUEST MODE';
    el.lobbyName.textContent = state.user ? state.user.username : 'GUEST';
    el.lobbyStatus.textContent = state.user ? 'ONLINE' : 'GUEST // UNRANKED';
    el.logoutBtn.textContent = state.user ? 'EXIT' : 'SIGN IN';
  }

  function renderLobbyStats() {
    const user = state.user;
    if (!user) {
      el.lobbyRating.textContent = '—';
      el.lobbyPeak.textContent = '—';
      el.lobbyRecord.textContent = '0–0–0';
      el.lobbyRank.textContent = '—';
      el.lobbyDelta.textContent = 'GUEST // NO ELO';
      el.lobbyDelta.className = '';
      return;
    }
    el.lobbyRating.textContent = String(user.rating);
    el.lobbyPeak.textContent = String(user.peakRating);
    el.lobbyRecord.textContent = user.wins + '–' + user.losses + '–' + user.draws;
    el.lobbyRank.textContent = state.rank ? '#' + state.rank : '—';
    const last = state.recent && state.recent[0];
    if (last && Number.isFinite(last.ratingDelta) && last.ratingDelta !== 0) {
      const positive = last.ratingDelta > 0;
      el.lobbyDelta.textContent = 'LAST ' + (positive ? '+' : '') + last.ratingDelta + ' ELO';
      el.lobbyDelta.className = positive ? 'lime' : 'danger';
    } else {
      el.lobbyDelta.textContent = (user.gamesPlayed || 0) + ' GAMES PLAYED';
      el.lobbyDelta.className = '';
    }
  }

  async function refreshLobby() {
    try {
      const boardData = await window.API.leaderboard();
      state.onlineCount = boardData.onlineCount || 0;
      if (boardData.you && state.user) state.rank = boardData.you.rank;
      renderLeaderboard(boardData);
      renderLobbyStats();
    } catch (error) {
      el.leaderboardList.innerHTML = '<div class="empty-state"><span>◆</span><p>Rankings unavailable.<br>Try refreshing.</p></div>';
    }

    if (!state.user) {
      el.historyList.innerHTML = '<div class="empty-state"><span>◆</span><p>No games yet.<br>Create an account to keep history.</p></div>';
      return;
    }

    try {
      const [history, me] = await Promise.all([window.API.history(), window.API.me()]);
      state.recent = history.games || [];
      state.user = me.user;
      state.rank = me.rank;
      state.onlineCount = me.onlineCount || state.onlineCount;
      renderHistory(state.recent);
      renderUser();
      renderLobbyStats();
    } catch (error) {
      if (error.status === 401) showAuth();
    }
  }

  function renderLeaderboard(data) {
    const players = (data && data.players) || [];
    el.leaderboardCount.textContent = players.length ? 'TOP ' + players.length : 'TOP 10';
    el.queueLive.textContent = 'RANKED QUEUE: ' + (data && data.onlineCount ? data.onlineCount : 0) + ' ONLINE';
    if (!players.length) {
      el.leaderboardList.innerHTML = '<div class="empty-state"><span>◆</span><p>No ranked players yet.</p></div>';
      return;
    }
    el.leaderboardList.innerHTML = players.slice(0, 10).map((player) => {
      const isYou = state.user && player.id === state.user.id;
      return '' +
        '<div class="leader-row' + (isYou ? ' is-you' : '') + '">' +
          '<span class="leader-rank">' + player.rank + '</span>' +
          '<div class="avatar leader-avatar">' + playerGlyph(player) + '</div>' +
          '<div class="leader-copy">' +
            '<strong>' + escapeHtml(player.username) + (isYou ? ' // YOU' : '') + '</strong>' +
            '<span>' + escapeHtml(player.tier ? player.tier.name : 'RATED') + ' · ' + player.wins + 'W ' + player.losses + 'L</span>' +
          '</div>' +
          '<div class="leader-rating"><b>' + player.rating + '</b><small>ELO</small></div>' +
        '</div>';
    }).join('');
  }

  function renderHistory(games) {
    if (!games || !games.length) {
      el.historyList.innerHTML = '<div class="empty-state"><span>◆</span><p>No games played yet.</p></div>';
      return;
    }
    el.historyList.innerHTML = games.map((game) => {
      const delta = Number(game.ratingDelta) || 0;
      return '' +
        '<div class="history-row">' +
          '<span class="history-outcome ' + game.outcome + '">' + (game.outcome === 'win' ? 'W' : game.outcome === 'loss' ? 'L' : 'D') + '</span>' +
          '<div class="history-copy">' +
            '<strong>' + escapeHtml(game.opponent ? game.opponent.username : 'UNKNOWN') + '</strong>' +
            '<span>' + escapeHtml(game.timeControl ? game.timeControl.label : '—') + ' · ' + escapeHtml(game.reasonText || game.reason) + '</span>' +
          '</div>' +
          '<span class="history-delta ' + (delta > 0 ? 'plus' : delta < 0 ? 'minus' : '') + '">' + (delta > 0 ? '+' : '') + delta + '</span>' +
        '</div>';
    }).join('');
  }

  /* ── Search / matchmaking ─────────────────────────────────────────────────── */

  function promptAccount() {
    openModal('' +
      '<div class="modal-head">' +
        '<div class="kicker"><span class="kicker-dot"></span> RANKED IS ACCOUNT ONLY</div>' +
        '<h2>GUESTS CANNOT<br><span class="title-stroke">LOSE ELO.</span></h2>' +
        '<p>Ranked matchmaking, ratings and history need a real account. It takes ten seconds and starts you at 1000 Elo.</p>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-primary" data-action="register">CREATE ACCOUNT <span>→</span></button>' +
        '<button class="btn btn-ghost" data-action="stay">STAY A GUEST</button>' +
      '</div>');
    el.modalCard.querySelector('[data-action="register"]').addEventListener('click', () => {
      closeModal();
      showAuth();
      setAuthMode('register');
    });
    el.modalCard.querySelector('[data-action="stay"]').addEventListener('click', closeModal);
  }

  async function beginSearch() {
    if (!state.user) { promptAccount(); return; }
    if (state.search && state.search.active) return;
    closeModal();
    const tc = state.tc;
    state.search = { active: true, tc, started: Date.now(), range: 150 };
    el.searchTc.textContent = tc;
    el.searchElo.textContent = state.user.rating;
    el.searchTime.textContent = '00:00';
    el.searchStatus.textContent = 'SEARCHING FOR AN OPPONENT...';
    el.searchProgressFill.style.width = '0%';
    el.searchOverlay.classList.add('is-open');
    el.searchOverlay.setAttribute('aria-hidden', 'false');
    window.sound.whoosh();
    memes.show('search', { duration: 3800 });

    try {
      const data = await window.API.joinQueue(tc);
      if (data.status === 'matched') {
        await handleMatched(data);
        return;
      }
      state.search.range = data.range || 150;
    } catch (error) {
      state.search.active = false;
      el.searchOverlay.classList.remove('is-open');
      toast(error.message, 'danger');
      return;
    }

    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(pollSearch, 1100);
  }

  async function pollSearch() {
    if (!state.search || !state.search.active) return;
    try {
      const data = await window.API.queueStatus();
      if (!state.search || !state.search.active) return;
      if (data.status === 'matched') {
        await handleMatched(data);
        return;
      }
      if (data.status === 'idle') {
        el.searchStatus.textContent = 'REJOINING QUEUE...';
        const again = await window.API.joinQueue(state.search.tc);
        if (again.status === 'matched') { await handleMatched(again); return; }
        return;
      }
      state.search.range = data.range || 150;
      const waited = data.waited || Date.now() - state.search.started;
      el.searchTime.textContent = formatElapsed(waited);
      el.searchProgressFill.style.width = Math.min(100, (waited / 15000) * 100) + '%';
      const range = Math.round(data.range || 150);
      if (waited < 3200) {
        el.searchStatus.textContent = 'SEARCHING... (±' + range + ')';
      } else if (waited < 7000) {
        el.searchStatus.textContent = 'CHECKING QUEUE... (±' + range + ')';
      } else if (waited < 12000) {
        el.searchStatus.textContent = 'MATCH FOUND... (±' + range + ')';
      } else {
        el.searchStatus.textContent = 'STILL SEARCHING... (±' + range + ')';
      }
    } catch (error) {
      if (error.status === 401) {
        cancelSearch();
        showAuth();
      }
    }
  }

  async function handleMatched(data) {
    let gameView = data.game;
    if (!gameView && data.gameId) {
      const response = await window.API.game(data.gameId);
      gameView = response.game;
    }
    if (!gameView) {
      toast('Match found, but the game could not be loaded.', 'danger');
      return;
    }
    if (state.search) state.search.active = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    el.searchOverlay.classList.remove('is-open');
    el.searchOverlay.setAttribute('aria-hidden', 'true');
    window.sound.match();
    memes.show('match', { duration: 4200 });
    startRankedGame(gameView);
  }

  async function cancelSearch() {
    if (state.search) state.search.active = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    el.searchOverlay.classList.remove('is-open');
    el.searchOverlay.setAttribute('aria-hidden', 'true');
    try { await window.API.leaveQueue(); } catch (_) { /* ignore */ }
    window.sound.click();
  }

  /* ── Game construction ────────────────────────────────────────────────────── */

  function stopGameLoops() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    if (state.reviewTimer) { clearInterval(state.reviewTimer); state.reviewTimer = null; }
    state.reviewPlaying = false;
    if (state.game) {
      state.game.analysisQueue = [];
      state.game.analysisRunning = false;
    }
  }

  function baseGame(mode, options) {
    const opts = options || {};
    return {
      mode,
      rated: Boolean(opts.rated),
      gameId: opts.gameId || null,
      chess: new E.ChessGame(),
      records: [],
      analyses: [],
      analysisQueue: [],
      analysisRunning: false,
      viewerSide: opts.viewerSide == null ? 'w' : opts.viewerSide,
      orientation: opts.orientation || 'w',
      status: 'playing',
      result: null,
      players: opts.players || { w: null, b: null },
      clocks: null,
      clockBase: null,
      clockStamp: 0,
      incrementMs: 0,
      timeControl: opts.timeControl || null,
      lastMove: null,
      movePending: false,
      botThinking: false,
      bot: opts.bot || null,
      ended: false,
      report: null,
      reportShown: false,
      reportRunning: false,
      serverVersion: 0,
      drawOffer: null,
      ratingDelta: null,
      feed: [],
      planArrows: [],
      reviewArrows: [],
      startedAt: Date.now()
    };
  }

  function startLocalGame() {
    stopGameLoops();
    closeReport();
    closeModal();
    const game = baseGame('local', {
      viewerSide: null,
      orientation: 'w',
      players: {
        w: { username: 'PLAYER 1', rating: null, avatar: 0, tier: { name: 'LOCAL' } },
        b: { username: 'PLAYER 2', rating: null, avatar: 1, tier: { name: 'LOCAL' } }
      }
    });
    state.game = game;
    enterGame();
    addFeed('Local game started.', 'gold');
    renderGame();
  }

  function startBotGame(bot, chosenColor) {
    stopGameLoops();
    closeReport();
    closeModal();
    const color = chosenColor === 'b' ? 'b' : 'w';
    const you = userSnapshot();
    you.tier = state.user ? state.user.tier : { name: 'UNRANKED GUEST' };
    const players = color === 'w'
      ? {
          w: you,
          b: {
            username: bot.name,
            rating: bot.rating,
            avatar: bot.glyph,
            tier: { name: bot.tier }
          }
        }
      : {
          w: {
            username: bot.name,
            rating: bot.rating,
            avatar: bot.glyph,
            tier: { name: bot.tier }
          },
          b: you
        };
    const game = baseGame('bot', {
      viewerSide: color,
      orientation: color,
      bot,
      players
    });
    state.game = game;
    enterGame();
    addFeed('Bot game started: ' + bot.name + ' (you play ' + (color === 'w' ? 'white' : 'black') + ').', 'gold');
    renderGame();
    if (game.chess.turn !== game.viewerSide) {
      scheduleBotMove();
    }
  }

  function startRankedGame(view) {
    stopGameLoops();
    closeReport();
    closeModal();
    const game = baseGame('ranked', {
      rated: Boolean(view.rated),
      gameId: view.id,
      viewerSide: view.viewerSide,
      orientation: view.viewerSide,
      players: view.players,
      timeControl: view.timeControl
    });
    game.incrementMs = (view.timeControl && view.timeControl.increment) || 0;
    state.game = game;
    replayIntoGame(view);
    game.clocks = view.clocks;
    game.clockBase = view.clocks;
    game.clockStamp = Date.now();
    game.drawOffer = view.drawOffer;
    game.status = view.status;
    game.result = view.result;
    game.serverVersion = view.version;
    game.ratingDelta = view.ratings && view.ratings[view.viewerSide] ? view.ratings[view.viewerSide].delta : null;
    enterGame();
    addFeed('Ranked game started: ' + view.timeControl.label + '.', 'gold');
    renderGame();
    if (view.status !== 'active') {
      endGame(view.result, { silent: true });
    } else {
      startRankedPolling();
    }
  }

  function replayIntoGame(view) {
    const game = state.game;
    game.chess = new E.ChessGame();
    game.records = [];
    game.analyses = [];
    game.analysisQueue = [];
    for (let i = 0; i < view.moves.length; i++) {
      const serverMove = view.moves[i];
      const record = game.chess.makeMove({
        from: serverMove.from,
        to: serverMove.to,
        promo: serverMove.promo || null
      });
      if (!record) break;
      game.records.push(record);
      game.analyses.push(null);
    }
    if (game.records.length) {
      const last = game.records[game.records.length - 1];
      game.lastMove = { from: last.move.from, to: last.move.to };
    }
    for (let i = 0; i < game.records.length; i++) scheduleAnalysis(i);
  }

  function enterGame() {
    showScreen('game');
    setPlanMode(false);
    board.orientation = state.game.orientation;
    board.lastMove = state.game.lastMove;
    board.clearSelection(false);
    el.oppCaptured.innerHTML = '';
    el.youCaptured.innerHTML = '';
    el.gameFeed.innerHTML = '';
    el.moveLog.innerHTML = '';
    el.postgameOverlay.classList.remove('is-open');
    el.postgameOverlay.setAttribute('aria-hidden', 'true');
  }

  /* ── Interaction ──────────────────────────────────────────────────────────── */

  function isInteractive() {
    const game = state.game;
    if (!game || game.ended) return false;
    const active = game.mode === 'ranked' ? game.status === 'active' : game.status === 'playing';
    if (!active) return false;
    if (game.mode === 'ranked') {
      return !game.movePending && game.chess.turn === game.viewerSide;
    }
    if (game.mode === 'bot') {
      return !game.botThinking && game.chess.turn === game.viewerSide;
    }
    return true;
  }

  function handleBoardMove(move) {
    const game = state.game;
    if (!game || !isInteractive()) return;
    if (game.mode === 'ranked') {
      sendRankedMove(move);
    } else {
      applyLocalMove(move);
    }
  }

  function handlePromotion(data) {
    const color = data.color === 'w' ? 'w' : 'b';
    const options = ['Q', 'R', 'B', 'N'];
    openModal('' +
      '<div class="modal-head">' +
        '<div class="kicker"><span class="kicker-dot"></span> PAWN EVOLUTION</div>' +
        '<h2>CHOOSE YOUR<br><span class="title-stroke">UPGRADE.</span></h2>' +
        '<p>Every pawn deserves a second chance. Pick the piece that will ruin someone\'s day.</p>' +
      '</div>' +
      '<div class="promo-grid">' +
        options.map((piece) => (
          '<button class="promo-btn" data-promo="' + piece + '" type="button">' +
            '<img src="assets/pieces/' + color + piece + '.svg" alt="' + piece + '">' +
            '<span>' + ({ Q: 'QUEEN', R: 'ROOK', B: 'BISHOP', N: 'KNIGHT' })[piece] + '</span>' +
          '</button>'
        )).join('') +
      '</div>');
    el.modalCard.querySelectorAll('[data-promo]').forEach((button) => {
      button.addEventListener('click', () => {
        const promo = button.dataset.promo;
        closeModal();
        board.clearSelection(false);
        handleBoardMove({ from: data.from, to: data.to, promo });
      });
    });
  }

  function applyLocalMove(move) {
    const game = state.game;
    if (!game || game.ended) return;
    const record = game.chess.makeMove(move);
    if (!record) return;
    game.records.push(record);
    game.analyses.push(null);
    game.lastMove = { from: record.move.from, to: record.move.to };
    game.status = game.chess.status();
    renderGame();
    playMoveEffects(record, game.status);
    scheduleAnalysis(game.records.length - 1);
    addFeed(
      (record.side === 'w' ? 'White' : 'Black') + ' played ' + record.san +
      (record.captured ? ' (capture)' : '') + (record.check ? ' — CHECK' : '') + '.',
      record.check ? 'bad' : ''
    );

    if (checkLocalFinish()) return;

    if (game.mode === 'bot' && game.chess.turn !== game.viewerSide) {
      scheduleBotMove();
    } else {
      renderGame();
    }
  }

  function checkLocalFinish() {
    const game = state.game;
    const status = game.chess.status();
    if (status === 'playing') return false;
    if (status === 'checkmate') {
      const winner = game.chess.turn === 'w' ? 'b' : 'w';
      const name = winner === 'w' ? 'White' : 'Black';
      endGame({ winner, reason: 'checkmate', text: name + ' delivered checkmate.' });
      return true;
    }
    if (status === 'stalemate') {
      endGame({ winner: null, reason: 'stalemate', text: 'Draw by stalemate.' });
      return true;
    }
    let reason = 'threefold';
    let text = 'Draw by threefold repetition.';
    if (game.chess.state.halfmove >= 100) {
      reason = 'fifty-move';
      text = 'Draw by the fifty-move rule.';
    } else if (E.insufficientMaterial(game.chess.state)) {
      reason = 'insufficient';
      text = 'Draw by insufficient material.';
    }
    endGame({ winner: null, reason, text });
    return true;
  }

  function scheduleBotMove() {
    const game = state.game;
    if (!game || game.mode !== 'bot' || game.ended) return;
    game.botThinking = true;
    renderGame();
    if (botTimer) clearTimeout(botTimer);
    botTimer = setTimeout(() => {
      botTimer = null;
      if (!state.game || state.game !== game || game.ended) return;
      const move = game.chess.bestMove(game.bot.depth);
      game.botThinking = false;
      if (!move) {
        checkLocalFinish();
        renderGame();
        return;
      }
      applyLocalMove({ from: move.from, to: move.to, promo: move.promo || null });
    }, 420 + Math.random() * 520);
  }

  async function sendRankedMove(move) {
    const game = state.game;
    if (!game || game.mode !== 'ranked') return;
    game.movePending = true;
    renderGame();
    try {
      const response = await window.API.move(game.gameId, move);
      if (!state.game || state.game !== game) return;
      applyServerView(response.game, { effects: true });
    } catch (error) {
      if (error.data && error.data.game && state.game === game) {
        applyServerView(error.data.game, { effects: false });
      }
      toast(error.message, 'danger');
      window.sound.error();
    } finally {
      if (state.game === game) {
        game.movePending = false;
        renderGame();
      }
    }
  }

  function applyServerView(view, options) {
    const game = state.game;
    if (!game || game.mode !== 'ranked') return;
    const opts = options || {};
    const fresh = [];

    if (view.moves.length < game.records.length) {
      const previous = game.records.length;
      replayIntoGame(view);
      if (game.records.length) fresh.push(game.records[game.records.length - 1]);
      if (previous && !game.records.length) {
        // Nothing to show, just rebuild.
      }
    } else {
      for (let i = game.records.length; i < view.moves.length; i++) {
        const serverMove = view.moves[i];
        const record = game.chess.makeMove({
          from: serverMove.from,
          to: serverMove.to,
          promo: serverMove.promo || null
        });
        if (!record) { replayIntoGame(view); break; }
        game.records.push(record);
        game.analyses.push(null);
        scheduleAnalysis(i);
        fresh.push(record);
      }
    }

    game.players = view.players || game.players;
    game.timeControl = view.timeControl || game.timeControl;
    game.incrementMs = (view.timeControl && view.timeControl.increment) || game.incrementMs;
    game.clocks = view.clocks;
    game.clockBase = view.clocks;
    game.clockStamp = Date.now();
    game.drawOffer = view.drawOffer;
    game.status = view.status;
    game.result = view.result;
    game.serverVersion = view.version;
    if (view.moves.length) {
      const last = view.moves[view.moves.length - 1];
      game.lastMove = { from: last.from, to: last.to };
    }
    if (view.ratings && view.ratings[game.viewerSide]) {
      game.ratingDelta = view.ratings[game.viewerSide].delta;
    }
    if (fresh.length && opts.effects) {
      renderGame();
      playMoveEffects(fresh[fresh.length - 1], view.status);
    } else {
      renderGame();
    }
    if (fresh.length) {
      const last = fresh[fresh.length - 1];
      addFeed(
        (last.side === 'w' ? 'White' : 'Black') + ' played ' + last.san +
        (last.captured ? ' (capture)' : '') + (last.check ? ' — CHECK' : '') + '.',
        last.check ? 'bad' : ''
      );
    }
    if (view.status !== 'active' && !game.ended) {
      endGame(view.result);
    }
  }

  function startRankedPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(async () => {
      const game = state.game;
      if (!game || game.mode !== 'ranked' || game.ended || game.movePending) return;
      try {
        const response = await window.API.game(game.gameId);
        if (!state.game || state.game !== game || game.ended) return;
        setConnection(true);
        if (response.game.version !== game.serverVersion) {
          applyServerView(response.game, { effects: true });
        } else {
          game.clockBase = response.game.clocks;
          game.clockStamp = Date.now();
          game.drawOffer = response.game.drawOffer;
          game.players = response.game.players;
          renderClocks();
          renderDrawOffer();
          if (response.game.status !== 'active' && !game.ended) {
            endGame(response.game.result);
          }
        }
      } catch (error) {
        setConnection(false);
      }
    }, 1000);
  }

  function setConnection(online) {
    el.connectionStatus.classList.toggle('is-offline', !online);
    el.connectionStatus.innerHTML = '<i></i> ' + (online ? 'SYNCED' : 'RECONNECTING');
  }

  /* ── Effects & live judgement ─────────────────────────────────────────────── */

  function playMoveEffects(record, status) {
    if (!record) return;
    const rect = board.getSquareRect(record.move.to);
    const mate = status === 'checkmate';
    if (record.captured) {
      window.sound.capture();
      fx.capture(rect, record.side);
    } else {
      window.sound.move();
      fx.move(rect);
    }
    el.boardFlash.classList.remove('is-on');
    void el.boardFlash.offsetWidth;
    el.boardFlash.classList.add('is-on');
    if (record.check && !mate) {
      window.sound.check();
      el.checkLabel.classList.remove('is-on');
      void el.checkLabel.offsetWidth;
      el.checkLabel.classList.add('is-on');
      fx.check();
    }
  }

  function scheduleAnalysis(index) {
    const game = state.game;
    if (!game || index < 0 || index >= game.records.length) return;
    if (game.analyses[index]) return;
    if (game.analysisQueue.indexOf(index) !== -1) return;
    game.analysisQueue.push(index);
    pumpAnalysis();
  }

  function pumpAnalysis() {
    const game = state.game;
    if (!game || game.analysisRunning) return;
    const index = game.analysisQueue.shift();
    if (index == null) return;
    game.analysisRunning = true;
    setTimeout(() => {
      if (!state.game || state.game !== game) return;
      const record = game.records[index];
      if (record && !game.analyses[index]) {
        let analysis;
        try {
          analysis = A.classifyRecord(record, 2);
        } catch (_) {
          analysis = null;
        }
        if (analysis) {
          analysis.index = index;
          game.analyses[index] = analysis;
          if (state.screen === 'game') {
            renderMoveLog();
            updateIntel();
            renderEval();
            maybeReact(analysis, record);
          }
        }
      }
      game.analysisRunning = false;
      pumpAnalysis();
    }, 18);
  }

  function maybeReact(analysis, record) {
    const game = state.game;
    if (!game || game.ended) return;
    if (analysis.index !== game.records.length - 1) return;
    const viewer = game.viewerSide;
    const isOwn = game.mode === 'local' ? true : record.side === viewer;
    const label = analysis.label.key;
    const key = isOwn ? label : 'opponent';
    const now = Date.now();
    const canMeme = now - state.lastMemeAt > 3600;

    if (label === 'brilliant' && isOwn) {
      window.sound.brilliant();
      fx.brilliant();
      if (canMeme) {
        state.lastMemeAt = now;
        memes.show('brilliant');
      }
      addFeed('Brilliant move.', 'good');
      return;
    }
    if (label === 'great' && isOwn) {
      window.sound.great();
      if (canMeme && Math.random() < 0.7) {
        state.lastMemeAt = now;
        memes.show('great');
      }
      addFeed('Great move.', 'good');
      return;
    }
    if (label === 'blunder') {
      if (isOwn) {
        window.sound.blunder();
        fx.blunder();
        if (canMeme) {
          state.lastMemeAt = now;
          memes.show('blunder');
        }
        addFeed('Blunder.', 'bad');
      } else {
        if (canMeme) {
          state.lastMemeAt = now;
          memes.show('opponentBlunder', { duration: 4600 });
        }
        addFeed('Opponent blundered.', 'good');
        window.sound.great();
      }
      return;
    }
    if (label === 'mistake' && isOwn) {
      if (canMeme && Math.random() < 0.6) {
        state.lastMemeAt = now;
        memes.show('mistake');
      }
      return;
    }
    if (label === 'inaccuracy' && isOwn) {
      if (canMeme && Math.random() < 0.25) {
        state.lastMemeAt = now;
        memes.show('inaccuracy');
      }
      return;
    }
    if (key === 'opponent' && label === 'mistake') {
      addFeed('Opponent made a mistake.', 'good');
    }
  }

  /* ── Game rendering ───────────────────────────────────────────────────────── */

  function renderGame() {
    const game = state.game;
    if (!game) return;
    const interactive = isInteractive();
    const checkSquare = game.chess.inCheck(game.chess.turn) ? game.chess.kingSquare(game.chess.turn) : null;
    board.render(game.chess, {
      orientation: game.orientation,
      interactive,
      lastMove: game.lastMove,
      checkSquare
    });
    el.board.classList.toggle('is-locked', !interactive);
    renderMeta();
    renderPlayers();
    renderClocks();
    renderCaptured();
    renderTurn();
    renderEval();
    updateIntel();
    renderMoveLog();
    renderDrawOffer();
    renderFeed();
    renderThinking();
    syncPlanButton();
    syncPlanChip();
  }

  function renderMeta() {
    const game = state.game;
    if (!game) return;
    const modeLabel = game.mode === 'ranked' ? 'RANKED' : game.mode === 'bot' ? 'BOT ARENA' : 'PASS & PLAY';
    el.gameMode.textContent = modeLabel;
    el.gameTc.textContent = game.timeControl ? game.timeControl.label : '∞';
    if (game.mode === 'ranked') {
      el.connectionStatus.classList.remove('is-offline');
      el.connectionStatus.innerHTML = '<i></i> SYNCED';
    } else {
      el.connectionStatus.classList.remove('is-offline');
      el.connectionStatus.innerHTML = '<i></i> LOCAL ENGINE';
    }
    el.gameSpectatorLine.textContent = game.mode === 'ranked'
      ? 'RANKED GAME'
      : game.mode === 'bot'
        ? 'UNRANKED // ' + (game.bot ? game.bot.name : 'BOT')
        : 'LOCAL MATCH';
  }

  function renderPlayers() {
    const game = state.game;
    if (!game) return;
    const youSide = game.viewerSide || 'w';
    const oppSide = youSide === 'w' ? 'b' : 'w';
    const you = game.players[youSide];
    const opp = game.players[oppSide];
    const isLocal = game.mode === 'local';

    setAvatar(el.youAvatar, you, !isLocal);
    setAvatar(el.oppAvatar, opp, false);

    el.youName.textContent = you ? you.username : 'PLAYER';
    el.oppName.textContent = opp ? opp.username : 'OPPONENT';
    el.youRating.textContent = you && you.rating != null ? you.rating : '—';
    el.oppRating.textContent = opp && opp.rating != null ? opp.rating : '—';
    el.youBadge.textContent = you && you.tier ? you.tier.name : 'UNRANKED';
    el.oppBadge.textContent = opp && opp.tier ? opp.tier.name : 'UNRANKED';

    const youRole = el.youCard.querySelector('.player-role');
    const oppRole = el.oppCard.querySelector('.player-role');
    if (youRole) youRole.textContent = isLocal ? 'WHITE' : 'YOU';
    if (oppRole) oppRole.textContent = isLocal ? 'BLACK' : game.mode === 'bot' ? 'BOT' : 'OPPONENT';
  }

  function renderClocks() {
    const game = state.game;
    if (!game) return;
    const youSide = game.viewerSide || 'w';
    const oppSide = youSide === 'w' ? 'b' : 'w';
    let clocks = game.clockBase ? Object.assign({}, game.clockBase) : null;
    let running = null;
    if (clocks && game.status === 'playing') {
      running = game.chess.turn;
      const elapsed = Math.max(0, Date.now() - game.clockStamp);
      clocks[running] = Math.max(0, clocks[running] - elapsed);
    }
    applyClock(el.youClock, clocks ? clocks[youSide] : null, running === youSide);
    applyClock(el.oppClock, clocks ? clocks[oppSide] : null, running === oppSide);
  }

  function applyClock(node, ms, running) {
    if (!node) return;
    node.textContent = formatClock(ms);
    node.classList.toggle('is-running', Boolean(running));
    node.classList.toggle('is-low', ms != null && ms <= 20000 && ms > 10000);
    node.classList.toggle('is-critical', ms != null && ms <= 10000);
  }

  function renderCaptured() {
    const game = state.game;
    if (!game) return;
    const capturedByW = [];
    const capturedByB = [];
    for (const record of game.records) {
      if (!record.captured) continue;
      if (record.side === 'w') capturedByW.push(record.captured);
      else capturedByB.push(record.captured);
    }
    const youSide = game.viewerSide || 'w';
    const oppSide = youSide === 'w' ? 'b' : 'w';
    const youCaptures = youSide === 'w' ? capturedByW : capturedByB;
    const oppCaptures = oppSide === 'w' ? capturedByW : capturedByB;
    const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
    const scoreW = capturedByW.reduce((sum, piece) => sum + (values[piece.toLowerCase()] || 0), 0);
    const scoreB = capturedByB.reduce((sum, piece) => sum + (values[piece.toLowerCase()] || 0), 0);
    const diff = scoreW - scoreB;
    const viewer = game.viewerSide;
    const diffForViewer = viewer === 'b' ? -diff : diff;
    fillCaptured(el.youCaptured, youCaptures, diffForViewer);
    fillCaptured(el.oppCaptured, oppCaptures, -diffForViewer);
  }

  function fillCaptured(node, pieces, advantage) {
    if (!node) return;
    let html = pieces.map((piece) => {
      const color = piece === piece.toUpperCase() ? 'w' : 'b';
      return '<img src="assets/pieces/' + color + piece.toUpperCase() + '.svg" alt="captured ' + piece + '">';
    }).join('');
    if (advantage !== 0) {
      html += '<span class="material">' + (advantage > 0 ? '+' : '') + Math.round(advantage / 100) + '</span>';
    }
    node.innerHTML = html;
  }

  function renderTurn() {
    const game = state.game;
    if (!game) return;
    const ended = game.ended || (game.mode === 'ranked' ? game.status !== 'active' : game.status !== 'playing');
    el.gameStatus.classList.remove('is-danger', 'is-muted');
    if (ended) {
      el.gameStatus.textContent = 'GAME OVER';
      el.gameStatus.classList.add('is-muted');
      el.turnLabel.textContent = game.result && game.result.winner
        ? (game.result.winner === 'w' ? 'WHITE WINS' : 'BLACK WINS')
        : 'DRAW';
      return;
    }
    const check = game.chess.inCheck(game.chess.turn);
    el.gameStatus.textContent = check ? 'CHECK' : 'LIVE';
    el.gameStatus.classList.toggle('is-danger', check);
    if (game.mode === 'ranked') {
      el.turnLabel.textContent = game.movePending
        ? 'SENDING MOVE...'
        : game.chess.turn === game.viewerSide ? 'YOUR MOVE' : 'OPPONENT MOVE';
    } else if (game.mode === 'bot') {
      el.turnLabel.textContent = game.botThinking ? 'BOT THINKING' : game.chess.turn === game.viewerSide ? 'YOUR MOVE' : 'BOT MOVE';
    } else {
      el.turnLabel.textContent = game.chess.turn === 'w' ? 'WHITE TO MOVE' : 'BLACK TO MOVE';
    }
  }

  function renderThinking() {
    const game = state.game;
    const thinking = Boolean(game && game.mode === 'bot' && game.botThinking && !game.ended);
    el.boardThinking.hidden = !thinking;
    if (thinking) {
      el.thinkingText.textContent = (game.bot ? game.bot.name : 'BOT') + ' IS THINKING';
    }
  }

  function renderEval() {
    const game = state.game;
    if (!game) return;
    let last = null;
    for (let i = game.analyses.length - 1; i >= 0; i--) {
      if (game.analyses[i]) { last = game.analyses[i]; break; }
    }
    const cp = last ? clamp(last.evalWhite, -1500, 1500) : 0;
    el.evalValue.textContent = A.formatEval(cp);
    const width = clamp(50 + (cp / 900) * 46, 4, 96);
    el.evalFill.style.width = width + '%';
    let verdict = 'DEAD EVEN';
    if (cp > 500) verdict = 'WHITE IS WINNING';
    else if (cp > 200) verdict = 'WHITE IS BETTER';
    else if (cp > 60) verdict = 'WHITE IS SLIGHTLY BETTER';
    else if (cp < -500) verdict = 'BLACK IS WINNING';
    else if (cp < -200) verdict = 'BLACK IS BETTER';
    else if (cp < -60) verdict = 'BLACK IS SLIGHTLY BETTER';
    el.evalVerdict.textContent = verdict;
  }

  function updateIntel() {
    const game = state.game;
    if (!game) return;
    const side = game.viewerSide || 'w';
    const moves = game.analyses.filter((analysis) => analysis && analysis.side === side);
    const total = game.records.filter((record) => record.side === side).length;
    const accuracy = moves.length
      ? moves.reduce((sum, analysis) => sum + analysis.accuracy, 0) / moves.length
      : null;
    const blunders = moves.filter((analysis) => analysis.label.key === 'blunder').length;
    const brilliants = moves.filter((analysis) => analysis.label.key === 'brilliant' || analysis.label.key === 'mate').length;

    el.liveAccuracy.textContent = accuracy == null ? '—' : Math.round(accuracy) + '%';
    el.liveBlunders.textContent = String(blunders);
    el.liveBrilliants.textContent = String(brilliants);
    el.liveOpening.textContent = game.records.length ? A.detectOpening(game.records) : 'UNKNOWN';
    el.moveCount.textContent = game.records.length + ' MOVES';

    const judged = moves.length;
    if (!game.records.length) {
      el.liveNote.textContent = 'No moves analyzed yet.';
    } else if (blunders >= 3) {
      el.liveNote.textContent = blunders + ' blunders so far this game.';
    } else if (brilliants >= 1) {
      el.liveNote.textContent = 'Brilliant move detected.';
    } else if (judged < total) {
      el.liveNote.textContent = 'Analyzing ' + judged + '/' + total + ' of your moves...';
    } else {
      el.liveNote.textContent = 'Accuracy so far: ' + (accuracy != null ? Math.round(accuracy) + '%' : 'pending') + '.';
    }
  }

  function renderMoveLog() {
    const game = state.game;
    if (!game) return;
    el.moveLogCount.textContent = String(game.records.length);
    if (!game.records.length) {
      el.moveLog.innerHTML = '<div class="empty-state"><span>◆</span><p>No moves yet.</p></div>';
      return;
    }
    let html = '';
    for (let i = 0; i < game.records.length; i += 2) {
      const number = Math.floor(i / 2) + 1;
      html += '<div class="move-row">' +
        '<span class="move-no">' + number + '.</span>' +
        moveCell(game, i) +
        moveCell(game, i + 1) +
      '</div>';
    }
    el.moveLog.innerHTML = html;
    el.moveLog.scrollTop = el.moveLog.scrollHeight;
  }

  function moveCell(game, index) {
    const record = game.records[index];
    if (!record) return '<div class="move-cell is-empty"><span class="move-san">·</span></div>';
    const analysis = game.analyses[index];
    const isLast = index === game.records.length - 1;
    const badge = analysis
      ? '<span class="move-badge label-' + analysis.label.key + '" title="' + analysis.label.name + '">' + analysis.label.short + '</span>'
      : '';
    return '<div class="move-cell' + (isLast ? ' is-last' : '') + '">' +
      '<span class="move-san">' + escapeHtml(record.san) + '</span>' + badge +
    '</div>';
  }

  function renderDrawOffer() {
    const game = state.game;
    if (!game) return;
    const show = game.mode === 'ranked' && game.drawOffer && game.drawOffer !== game.viewerSide && !game.ended;
    el.drawOfferBanner.hidden = !show;
  }

  function renderFeed() {
    const game = state.game;
    if (!game) return;
    if (!game.feed.length) {
      el.gameFeed.innerHTML = '<div class="feed-line"><span class="feed-time">00:00</span><p>No events yet.</p></div>';
      return;
    }
    el.gameFeed.innerHTML = game.feed.slice(-40).map((entry) => (
      '<div class="feed-line ' + (entry.tone ? 'is-' + entry.tone : '') + '">' +
        '<span class="feed-time">' + formatElapsed(entry.at - game.startedAt) + '</span>' +
        '<p>' + escapeHtml(entry.text) + '</p>' +
      '</div>'
    )).join('');
    el.gameFeed.scrollTop = el.gameFeed.scrollHeight;
  }

  function addFeed(text, tone) {
    const game = state.game;
    if (!game) return;
    game.feed.push({ text, tone: tone || '', at: Date.now() });
    if (game.feed.length > 80) game.feed.shift();
    renderFeed();
  }

  /* ── Plan mode (arrows on the live board) ─────────────────────────────────── */

  function planRequestAllowed() {
    const game = state.game;
    if (!game || game.ended) return false;
    return Boolean(state.planMode);
  }

  function planArrowColor(engine) {
    const game = state.game;
    if (!game || engine == null) return 'var(--arrow-color)';
    const piece = game.chess ? game.chess.board[engine] : null;
    if (!piece) return 'var(--arrow-color)';
    return piece === piece.toUpperCase() ? 'var(--arrow-w)' : 'var(--arrow-b)';
  }

  function setPlanMode(on) {
    state.planMode = on;
    const game = state.game;
    if (game) {
      if (on) {
        game.planArrows = game.planArrows || [];
        board.setArrows(game.planArrows);
      } else {
        board.clearArrows();
      }
    }
    syncPlanChip();
    renderGame();
    revealPlanChip();
  }

  function togglePlanMode() {
    setPlanMode(!state.planMode);
    if (state.planMode) {
      window.sound.click();
      toast('Plan mode on. Right-drag on the board to draw arrows.', 'gold');
    } else {
      toast('Plan mode off.', '');
    }
  }

  function clearPlanArrows() {
    const game = state.game;
    if (game) {
      game.planArrows = [];
      if (state.planMode) board.clearArrows();
    }
    syncPlanChip();
    window.sound.click();
    toast('Plan cleared.', '');
  }

  function syncPlanChip() {
    const game = state.game;
    const count = game ? (game.planArrows || []).length : 0;
    if (el.planChip) {
      el.planChip.classList.toggle('is-visible', Boolean(state.planMode));
      el.planChip.classList.toggle('has-arrows', count > 0);
      const countEl = el.planChip.querySelector('.plan-chip-count');
      if (countEl) countEl.textContent = String(count);
    }
  }

  function revealPlanChip() {
    if (!el.planChip || !state.planMode || !state.game) {
      if (el.planChip) el.planChip.classList.remove('is-visible');
      return;
    }
    el.planChip.classList.add('is-visible');
  }

  function syncPlanButton() {
    if (el.planBtn) el.planBtn.classList.toggle('is-active', Boolean(state.planMode));
  }

  /* ── Review board (post-game move-by-move) ────────────────────────────────── */

  function setupReview() {
    const game = state.game;
    if (!game) return;
    state.reviewIndex = game.records.length;
    state.reviewPlaying = false;
    if (state.reviewTimer) { clearInterval(state.reviewTimer); state.reviewTimer = null; }
    game.reviewArrows = game.reviewArrows || [];
    applyReviewPosition();
  }

  function applyReviewPosition() {
    const game = state.game;
    if (!game) return;
    const index = clamp(state.reviewIndex, 0, game.records.length);
    const work = new E.ChessGame();
    let last = null;
    for (let i = 0; i < index; i++) {
      last = work.makeMove({
        from: game.records[i].move.from,
        to: game.records[i].move.to,
        promo: game.records[i].move.promo || null
      });
    }
    const checkSquare = work.inCheck(work.turn) ? work.kingSquare(work.turn) : null;
    reviewBoard.render(work, {
      orientation: game.orientation,
      interactive: false,
      lastMove: last ? { from: last.move.from, to: last.move.to } : null,
      checkSquare
    });
    reviewBoard.setArrows(game.reviewArrows || []);
    updateReviewNavUI();
  }

  function updateReviewNavUI() {
    const game = state.game;
    if (!game) return;
    const index = clamp(state.reviewIndex, 0, game.records.length);
    el.reviewMoveIndex.textContent = index + ' / ' + game.records.length;
    const side = index > 0 ? game.records[index - 1].side : null;
    el.reviewPlayer.textContent = side ? (side === 'w' ? 'WHITE' : 'BLACK') : 'START';
    el.reviewStatus.textContent = index >= game.records.length ? 'FINAL' : '';
    el.reviewPrevBtn.disabled = index <= 0;
    el.reviewNextBtn.disabled = index >= game.records.length;
    el.reviewFirstBtn.disabled = index <= 0;
    el.reviewLastBtn.disabled = index >= game.records.length;
    el.reviewPlayBtn.classList.toggle('is-active', Boolean(state.reviewPlaying));
    el.reviewPlayBtn.textContent = state.reviewPlaying ? '⏸' : '▶';
  }

  function reviewTo(index) {
    const game = state.game;
    if (!game) return;
    state.reviewIndex = clamp(index, 0, game.records.length);
    applyReviewPosition();
  }

  function reviewPrev() { reviewTo(state.reviewIndex - 1); }
  function reviewNext() { reviewTo(state.reviewIndex + 1); }
  function reviewFirst() { reviewTo(0); }
  function reviewLast() { reviewTo(gameRecordsLength()); }

  function gameRecordsLength() {
    return state.game ? state.game.records.length : 0;
  }

  function toggleReviewPlay() {
    const game = state.game;
    if (!game) return;
    state.reviewPlaying = !state.reviewPlaying;
    if (state.reviewPlaying) {
      if (state.reviewIndex >= game.records.length) reviewTo(0);
      state.reviewTimer = setInterval(() => {
        if (!state.game || !state.reviewPlaying) return;
        if (state.reviewIndex >= state.game.records.length) {
          toggleReviewPlay();
          return;
        }
        reviewNext();
      }, 900);
    } else if (state.reviewTimer) {
      clearInterval(state.reviewTimer);
      state.reviewTimer = null;
    }
    updateReviewNavUI();
  }

  function stopReviewPlay() {
    state.reviewPlaying = false;
    if (state.reviewTimer) { clearInterval(state.reviewTimer); state.reviewTimer = null; }
  }

  function reviewArrowColor() {
    return 'var(--arrow-color)';
  }

  /* ── Ending & report ──────────────────────────────────────────────────────── */

  function endGame(result, options) {
    const game = state.game;
    if (!game || game.ended) return;
    const opts = options || {};
    game.ended = true;
    game.status = 'finished';
    game.result = result || { winner: null, reason: 'finished', text: 'Game over.' };
    game.botThinking = false;
    game.movePending = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    renderGame();
    addFeed(game.result.text || 'Game over.', 'gold');

    const outcome = outcomeFor(game);
    if (!opts.silent || game.mode === 'local') {
      if (game.result.reason === 'checkmate') {
        window.sound.mate();
        fx.mate();
      } else if (outcome === 'win') {
        window.sound.win();
        fx.win();
      } else if (outcome === 'loss') {
        window.sound.lose();
        fx.loss();
      } else {
        window.sound.draw();
        fx.draw();
      }
    }

    const now = Date.now();
    if (now - state.lastMemeAt > 2200) {
      state.lastMemeAt = now;
      if (game.mode === 'local') {
        memes.show(game.result.reason === 'checkmate' ? 'checkmateWin' : 'draw', { duration: 5200 });
      } else if (outcome === 'win') {
        memes.show(game.result.reason === 'checkmate' ? 'checkmateWin' : 'win', { duration: 5200 });
      } else if (outcome === 'loss') {
        memes.show(game.result.reason === 'checkmate' ? 'checkmateLoss' : 'loss', { duration: 5200 });
      } else {
        memes.show('draw', { duration: 5200 });
      }
    }

    setTimeout(() => {
      if (state.game === game) openReport();
    }, 1100);
  }

  function outcomeFor(game) {
    const result = game.result || {};
    if (!result.winner) return 'draw';
    if (game.mode === 'local') return 'local';
    return result.winner === game.viewerSide ? 'win' : 'loss';
  }

  function openReport() {
    const game = state.game;
    if (!game || !game.ended) return;
    closeModal();
    stopReviewPlay();
    setupReview();
    el.postgameOverlay.classList.add('is-open');
    el.postgameOverlay.setAttribute('aria-hidden', 'false');
    el.reportContent.hidden = true;
    el.reportContent.innerHTML = '';
    el.analysisProgress.hidden = false;
    el.analysisFill.style.width = '0%';
    el.analysisPct.textContent = '0%';
    el.analysisQuip.textContent = ANALYSIS_QUIPS[0];
    renderResultHeader();
    if (game.report) {
      el.analysisProgress.hidden = true;
      el.reportContent.hidden = false;
      el.reportContent.innerHTML = buildReportHtml(game.report);
      return;
    }
    if (!game.reportRunning) {
      game.reportRunning = true;
      runReportAnalysis();
    }
  }

  function renderResultHeader() {
    const game = state.game;
    if (!game) return;
    const result = game.result || {};
    const outcome = outcomeFor(game);
    let title;
    let kicker;
    if (game.mode === 'local') {
      title = result.winner ? (result.winner === 'w' ? 'WHITE WINS' : 'BLACK WINS') : 'DRAW';
      kicker = 'LOCAL MATCH COMPLETE';
    } else if (outcome === 'win') {
      title = 'VICTORY';
      kicker = game.mode === 'ranked' ? 'RANKED MATCH COMPLETE' : 'BOT ARENA COMPLETE';
    } else if (outcome === 'loss') {
      title = 'DEFEAT';
      kicker = game.mode === 'ranked' ? 'RANKED MATCH COMPLETE' : 'BOT ARENA COMPLETE';
    } else {
      title = 'DRAW';
      kicker = game.mode === 'ranked' ? 'RANKED MATCH COMPLETE' : 'MATCH COMPLETE';
    }
    el.resultKicker.textContent = kicker;
    el.resultTitle.textContent = title;
    el.resultTitle.className = 'result-title' +
      (outcome === 'loss' ? ' is-loss' : outcome === 'draw' || (game.mode === 'local' && !result.winner) ? ' is-draw' : '');
    el.resultSub.textContent = result.text || 'Game over.';

    if (game.mode === 'ranked' && game.ratingDelta != null) {
      const delta = game.ratingDelta;
      el.ratingDelta.textContent = (delta > 0 ? '+' : '') + delta + ' ELO';
      el.ratingDelta.className = 'result-rating' + (delta < 0 ? ' is-loss' : delta === 0 ? ' is-neutral' : '');
    } else {
      el.ratingDelta.textContent = 'UNRANKED // NO RATING CHANGE';
      el.ratingDelta.className = 'result-rating is-neutral';
    }
  }

  async function runReportAnalysis() {
    const game = state.game;
    if (!game) return;
    const quipTimer = setInterval(() => {
      el.analysisQuip.textContent = ANALYSIS_QUIPS[Math.floor(Math.random() * ANALYSIS_QUIPS.length)];
    }, 1500);
    try {
      const report = await A.analyzeGame(game.records, {
        depth: 2,
        result: game.result,
        onProgress(done, total) {
          const pct = total ? Math.round((done / total) * 100) : 100;
          el.analysisPct.textContent = pct + '%';
          el.analysisFill.style.width = pct + '%';
        }
      });
      clearInterval(quipTimer);
      game.report = report;
      el.analysisPct.textContent = '100%';
      el.analysisFill.style.width = '100%';
      el.analysisProgress.hidden = true;
      el.reportContent.hidden = false;
      el.reportContent.innerHTML = buildReportHtml(report);
      window.sound.notify();
    } catch (error) {
      clearInterval(quipTimer);
      el.analysisQuip.textContent = 'Analysis failed.';
      toast('Analysis failed: ' + error.message, 'danger');
    } finally {
      game.reportRunning = false;
    }
  }

  function buildReportHtml(report) {
    const game = state.game;
    const youSide = game.viewerSide || 'w';
    const white = report.white;
    const black = report.black;
    const youStats = youSide === 'w' ? white : black;
    const nameW = game.players.w ? game.players.w.username : 'WHITE';
    const nameB = game.players.b ? game.players.b.username : 'BLACK';
    const tc = game.timeControl ? game.timeControl.label : 'UNRANKED';
    const resultLabel = game.result && game.result.winner
      ? (game.result.winner === 'w' ? '1–0' : '0–1')
      : '½–½';

    const accCard = (stats, name, isYou) => {
      const color = isYou ? '#c8f24f' : '#ff4d5e';
      return '' +
        '<div class="accuracy-card ' + (isYou ? 'is-you' : 'is-opp') + '">' +
          '<span class="acc-name">' + escapeHtml(name) + '</span>' +
          '<div class="acc-ring" style="--acc:' + stats.accuracy + ';--ring:' + color + '">' +
            '<div style="position:relative;z-index:1;text-align:center">' +
              '<strong>' + stats.accuracy.toFixed(1) + '</strong>' +
              '<small>ACCURACY</small>' +
            '</div>' +
          '</div>' +
          '<div class="acc-meta"><span><b>' + stats.acpl + '</b> ACPL</span><span><b>' + stats.moves + '</b> MOVES</span></div>' +
        '</div>';
    };

    const summary = '' +
      '<div class="report-summary">' +
        '<div class="verdict">' + escapeHtml(report.verdict) + '</div>' +
        '<div class="verdict-sub">Engine review at depth 2.</div>' +
        '<div class="report-pills">' +
          '<span class="report-pill">OPENING <b>' + escapeHtml(report.opening) + '</b></span>' +
          '<span class="report-pill">RESULT <b>' + resultLabel + '</b></span>' +
          '<span class="report-pill">TIME <b>' + escapeHtml(tc) + '</b></span>' +
          '<span class="report-pill">MOVES <b>' + report.totalMoves + '</b></span>' +
        '</div>' +
      '</div>';

    const statsHtml = '' +
      '<div class="report-stats">' +
        '<div class="report-stat"><span>YOUR ACCURACY</span><strong>' + youStats.accuracy.toFixed(1) + '%</strong></div>' +
        '<div class="report-stat"><span>YOUR ACPL</span><strong>' + youStats.acpl + '</strong></div>' +
        '<div class="report-stat is-bad"><span>YOUR BLUNDERS</span><strong>' + youStats.blunder + '</strong></div>' +
        '<div class="report-stat is-gold"><span>BRILLIANTS</span><strong>' + youStats.brilliant + '</strong></div>' +
      '</div>';

    const chart = buildEvalChart(report.series);
    const review = buildMoveReview(report);

    return '' +
      '<div class="report-top">' +
        accCard(white, nameW, youSide === 'w') +
        summary +
        accCard(black, nameB, youSide === 'b') +
      '</div>' +
      statsHtml +
      '<div class="eval-chart-wrap">' +
        '<div class="chart-head"><h3>EVALUATION GRAPH</h3><span>WHITE ADVANTAGE ↑</span></div>' +
        '<div class="eval-chart">' + chart + '</div>' +
        '<div class="chart-legend">' +
          '<span><i style="background:#c8f24f"></i> WHITE BETTER</span>' +
          '<span><i style="background:#ff4d5e"></i> BLACK BETTER</span>' +
          '<span><i style="background:#f5b841"></i> BRILLIANT</span>' +
          '<span><i style="background:#ff4d5e"></i> BLUNDER</span>' +
        '</div>' +
      '</div>' +
      '<div class="review-head"><h3>MOVE BY MOVE REVIEW</h3><span>' + report.totalMoves + ' PLIES REVIEWED</span></div>' +
      '<div class="move-review">' + review + '</div>';
  }

  function buildEvalChart(series) {
    if (!series || series.length < 2) {
      return '<div class="empty-state"><span>◆</span><p>No moves to graph. The engine is relieved.</p></div>';
    }
    const width = 1000;
    const height = 220;
    const pad = 14;
    const mid = height / 2;
    const max = 800;
    const count = series.length - 1;
    const points = series.map((point, index) => {
      const x = pad + (index / count) * (width - pad * 2);
      const clamped = clamp(point.evalWhite, -max, max);
      const y = mid - (clamped / max) * (mid - 18);
      return { x, y, point };
    });
    const line = points.map((item) => item.x.toFixed(1) + ',' + item.y.toFixed(1)).join(' ');
    const area = 'M ' + points[0].x.toFixed(1) + ' ' + mid +
      ' L ' + points.map((item) => item.x.toFixed(1) + ' ' + item.y.toFixed(1)).join(' L ') +
      ' L ' + points[points.length - 1].x.toFixed(1) + ' ' + mid + ' Z';
    const dots = points.filter((item) => {
      const key = item.point.label && item.point.label.key;
      return key === 'blunder' || key === 'brilliant' || key === 'mate';
    }).map((item) => {
      const key = item.point.label.key;
      const color = key === 'brilliant' || key === 'mate' ? '#f5b841' : '#ff4d5e';
      return '<circle cx="' + item.x.toFixed(1) + '" cy="' + item.y.toFixed(1) + '" r="4.5" fill="' + color + '" stroke="#0b0b0d" stroke-width="1.5"/>';
    }).join('');

    return '' +
      '<svg viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Evaluation graph">' +
        '<defs>' +
          '<linearGradient id="evalFill" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="#c8f24f" stop-opacity="0.22"/>' +
            '<stop offset="100%" stop-color="#c8f24f" stop-opacity="0.02"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<line x1="0" y1="' + mid + '" x2="' + width + '" y2="' + mid + '" stroke="rgba(255,255,255,0.16)" stroke-dasharray="4 6"/>' +
        '<path d="' + area + '" fill="url(#evalFill)"/>' +
        '<polyline points="' + line + '" fill="none" stroke="#c8f24f" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' +
        dots +
        '<text x="6" y="16" fill="#a0a09a" font-size="10" font-family="monospace">+8</text>' +
        '<text x="6" y="' + (mid - 5) + '" fill="#a0a09a" font-size="10" font-family="monospace">0</text>' +
        '<text x="6" y="' + (height - 6) + '" fill="#a0a09a" font-size="10" font-family="monospace">-8</text>' +
      '</svg>';
  }

  function buildMoveReview(report) {
    const game = state.game;
    const youSide = game.viewerSide;
    let html = '';
    for (let i = 0; i < game.records.length; i += 2) {
      const number = Math.floor(i / 2) + 1;
      html += '<div class="review-row">' +
        '<span class="review-no">' + number + '</span>' +
        reviewCell(game, report, i, youSide) +
        reviewCell(game, report, i + 1, youSide) +
      '</div>';
    }
    return html;
  }

  function reviewCell(game, report, index, youSide) {
    const record = game.records[index];
    const analysis = report.moves[index];
    if (!record || !analysis) return '<div class="review-move is-empty"><span class="review-san">·</span></div>';
    const isYou = youSide ? analysis.side === youSide : analysis.side === 'w';
    const best = analysis.bestSan && !analysis.isBest
      ? '<span class="review-best">best ' + escapeHtml(analysis.bestSan) + '</span>'
      : '';
    return '<div class="review-move' + (isYou ? ' is-you' : '') + '">' +
      '<span class="review-san">' + escapeHtml(record.san) + '</span>' +
      '<span class="review-badge label-' + analysis.label.key + '" title="' + analysis.label.name + '">' + analysis.label.short + '</span>' +
      best +
    '</div>';
  }

  function closeReport() {
    stopReviewPlay();
    el.postgameOverlay.classList.remove('is-open');
    el.postgameOverlay.setAttribute('aria-hidden', 'true');
  }

  async function rematch() {
    const game = state.game;
    closeReport();
    if (!game) { enterLobby(); return; }
    if (game.mode === 'ranked') {
      enterLobby();
      setTimeout(() => beginSearch(), 250);
    } else if (game.mode === 'bot') {
      startBotGame(game.bot, game.viewerSide === 'b' ? 'b' : 'w');
    } else {
      startLocalGame();
    }
  }

  function backToLobby() {
    closeReport();
    stopGameLoops();
    state.game = null;
    enterLobby();
  }

  async function copyPgn() {
    const game = state.game;
    if (!game) return;
    const pgn = A.buildPgn({
      white: game.players.w ? game.players.w.username : 'White',
      black: game.players.b ? game.players.b.username : 'Black',
      result: game.result,
      timeControl: game.timeControl,
      moves: game.records,
      date: new Date()
    });
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(pgn);
      } else {
        const area = document.createElement('textarea');
        area.value = pgn;
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      toast('PGN copied to clipboard.', 'good');
      window.sound.notify();
    } catch (_) {
      toast('Could not copy the PGN.', 'danger');
    }
  }

  /* ── Modals & resign / draw ───────────────────────────────────────────────── */

  function openModal(html) {
    el.modalCard.innerHTML = html;
    el.modalLayer.classList.add('is-open');
    el.modalLayer.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    el.modalLayer.classList.remove('is-open');
    el.modalLayer.setAttribute('aria-hidden', 'true');
    el.modalCard.innerHTML = '';
  }

  function confirmModal(config) {
    return new Promise((resolve) => {
      openModal('' +
        '<div class="modal-head">' +
          '<div class="kicker"><span class="kicker-dot"></span> ' + escapeHtml(config.kicker || 'CONFIRM') + '</div>' +
          '<h2>' + config.title + '</h2>' +
          '<div class="confirm-copy">' + config.body + '</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button class="btn ' + (config.danger ? 'btn-danger' : 'btn-primary') + '" data-confirm="yes">' + escapeHtml(config.confirmText || 'CONFIRM') + '</button>' +
          '<button class="btn btn-ghost" data-confirm="no">' + escapeHtml(config.cancelText || 'CANCEL') + '</button>' +
        '</div>');
      const finish = (value) => {
        closeModal();
        resolve(value);
      };
      el.modalCard.querySelector('[data-confirm="yes"]').addEventListener('click', () => finish(true));
      el.modalCard.querySelector('[data-confirm="no"]').addEventListener('click', () => finish(false));
    });
  }

  function openBotModal() {
    const selectedColor = state.botColor || 'w';
    const colorBtn = (color, label, glyph) =>
      '<button class="bot-color-btn' + (selectedColor === color ? ' is-active' : '') + '" data-bot-color="' + color + '" type="button">' +
        '<span class="bot-color-glyph">' + glyph + '</span>' +
        '<span class="bot-color-copy">' +
          '<strong>' + label + '</strong>' +
          '<small>YOU PLAY</small>' +
        '</span>' +
      '</button>';
    openModal('' +
      '<div class="modal-head">' +
        '<div class="kicker"><span class="kicker-dot"></span> BOT ARENA // UNRANKED</div>' +
        '<h2>PICK A<br><span class="title-stroke">BOT.</span></h2>' +
        '<p>Unranked games against the computer. No rating changes.</p>' +
      '</div>' +
      '<div class="bot-color-row">' +
        colorBtn('w', 'WHITE', '♔') +
        colorBtn('b', 'BLACK', '♚') +
      '</div>' +
      '<div class="bot-grid">' +
        BOTS.map((bot) => (
          '<button class="bot-card" data-bot="' + bot.id + '" type="button">' +
            '<span class="bot-avatar" style="--bot-a:' + bot.colors[0] + ';--bot-b:' + bot.colors[1] + '">' + bot.glyph + '</span>' +
            '<span class="bot-copy">' +
              '<strong>' + escapeHtml(bot.name) + '</strong>' +
              '<span>' + escapeHtml(bot.desc) + '</span>' +
              '<span class="bot-meta">' + bot.rating + ' ELO <i>·</i> DEPTH ' + bot.depth + '</span>' +
            '</span>' +
          '</button>'
        )).join('') +
      '</div>');
    el.modalCard.querySelectorAll('[data-bot-color]').forEach((button) => {
      button.addEventListener('click', () => {
        state.botColor = button.dataset.botColor === 'b' ? 'b' : 'w';
        openBotModal();
      });
    });
    el.modalCard.querySelectorAll('[data-bot]').forEach((button) => {
      button.addEventListener('click', () => {
        const bot = BOTS.find((item) => item.id === button.dataset.bot);
        if (bot) {
          window.sound.match();
          startBotGame(bot, state.botColor || 'w');
        }
      });
    });
  }

  const BOARD_STYLES = [
    { key: 'classic', name: 'CLASSIC', light: '#dedbd2', dark: '#4a4a47' },
    { key: 'green', name: 'GREEN', light: '#ebecd0', dark: '#739552' },
    { key: 'blue', name: 'BLUE', light: '#e8eef5', dark: '#4f6f8f' },
    { key: 'purple', name: 'PURPLE', light: '#e6e0f2', dark: '#6a4f86' },
    { key: 'midnight', name: 'MIDNIGHT', light: '#b8c4d8', dark: '#2c3a55' },
    { key: 'wood', name: 'WOOD', light: '#f0d9b5', dark: '#b58863' }
  ];

  const PIECE_STYLES = [
    { key: 'cburnett', name: 'CBURNETT', glyph: '♞' },
    { key: 'neon', name: 'NEON', glyph: '♞' },
    { key: 'chrome', name: 'CHROME', glyph: '♞' },
    { key: 'ink', name: 'INK', glyph: '♞' }
  ];

  const PREF_KEY = 'eo_board_style';

  function loadBoardPrefs() {
    const saved = { board: 'classic', pieces: 'cburnett' };
    try {
      const parsed = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      if (parsed && typeof parsed === 'object') {
        saved.board = parsed.board || saved.board;
        saved.pieces = parsed.pieces || saved.pieces;
      }
    } catch (_) { /* ignore */ }
    state.boardStyle = saved.board;
    state.pieceStyle = saved.pieces;
    applyBoardStyle();
  }

  function saveBoardPrefs() {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ board: state.boardStyle || 'classic', pieces: state.pieceStyle || 'cburnett' }));
    } catch (_) { /* ignore */ }
  }

  function applyBoardStyle() {
    const root = document.documentElement;
    const boardTheme = BOARD_STYLES.find((item) => item.key === state.boardStyle) || BOARD_STYLES[0];
    const piecesTheme = PIECE_STYLES.find((item) => item.key === state.pieceStyle) || PIECE_STYLES[0];
    root.style.setProperty('--board-light', boardTheme.light);
    root.style.setProperty('--board-dark', boardTheme.dark);
    root.dataset.pieceStyle = piecesTheme.key;
  }

  function openBoardStyleModal() {
    const boardBtns = BOARD_STYLES.map((theme) => (
      '<button class="style-swatch" data-board="' + theme.key + '" type="button" style="--sw-light:' + theme.light + ';--sw-dark:' + theme.dark + '">' +
        '<span class="swatch-board"><i></i><i></i><i></i><i></i></span>' +
        '<span class="swatch-name">' + theme.name + '</span>' +
      '</button>'
    )).join('');
    const pieceBtns = PIECE_STYLES.map((theme) => (
      '<button class="piece-option' + (state.pieceStyle === theme.key ? ' is-active' : '') + '" data-pieces="' + theme.key + '" type="button">' +
        '<span class="piece-opt-glyph">' + theme.glyph + '</span>' +
        '<span class="piece-opt-name">' + theme.name + '</span>' +
      '</button>'
    )).join('');
    openModal('' +
      '<div class="modal-head">' +
        '<div class="kicker"><span class="kicker-dot"></span> LOOK & FEEL</div>' +
        '<h2>CUSTOMIZE<br><span class="title-stroke">THE BOARD.</span></h2>' +
        '<p>Pick a board palette and a piece style. Your choice is remembered on this device.</p>' +
      '</div>' +
      '<div class="style-section">' +
        '<span class="style-label">BOARD</span>' +
        '<div class="style-grid">' + boardBtns + '</div>' +
      '</div>' +
      '<div class="style-section">' +
        '<span class="style-label">PIECES</span>' +
        '<div class="style-grid">' + pieceBtns + '</div>' +
      '</div>' +
      '<div class="modal-actions">' +
        '<button class="btn btn-primary" data-close-style type="button">DONE <span>→</span></button>' +
      '</div>');
    el.modalCard.querySelectorAll('[data-board]').forEach((button) => {
      button.addEventListener('click', () => {
        state.boardStyle = button.dataset.board;
        applyBoardStyle();
        saveBoardPrefs();
        openBoardStyleModal();
      });
    });
    el.modalCard.querySelectorAll('[data-pieces]').forEach((button) => {
      button.addEventListener('click', () => {
        state.pieceStyle = button.dataset.pieces;
        applyBoardStyle();
        saveBoardPrefs();
        openBoardStyleModal();
      });
    });
    el.modalCard.querySelector('[data-close-style]').addEventListener('click', closeModal);
  }

  async function resignGame() {
    const game = state.game;
    if (!game || game.ended) return;
    const confirmed = await confirmModal({
      kicker: 'RESIGN',
      title: 'RESIGN THE<br><span class="title-stroke">GAME?</span>',
      body: 'This will count as a loss. <b>This cannot be undone.</b>',
      confirmText: 'RESIGN',
      danger: true
    });
    if (!confirmed || !state.game || state.game !== game || game.ended) return;
    if (game.mode === 'ranked') {
      try {
        const response = await window.API.resign(game.gameId);
        applyServerView(response.game, { effects: false });
      } catch (error) {
        toast(error.message, 'danger');
      }
    } else {
      const winner = game.chess.turn === 'w' ? 'b' : 'w';
      endGame({
        winner,
        reason: 'resign',
        text: (winner === 'w' ? 'White' : 'Black') + ' wins by resignation.'
      });
    }
  }

  async function offerDraw() {
    const game = state.game;
    if (!game || game.ended) return;
    if (game.mode === 'ranked') {
      try {
        const response = await window.API.draw(game.gameId, 'offer');
        applyServerView(response.game, { effects: false });
        toast('Draw offer sent.', 'good');
      } catch (error) {
        toast(error.message, 'danger');
      }
      return;
    }
    if (game.mode === 'bot') {
      toast('The bot declined the draw.', 'danger');
      window.sound.error();
      return;
    }
    const confirmed = await confirmModal({
      kicker: 'DRAW',
      title: 'AGREE TO<br><span class="title-stroke">A DRAW?</span>',
      body: 'Both players must agree to a draw.',
      confirmText: 'DRAW',
      cancelText: 'KEEP PLAYING'
    });
    if (confirmed && state.game === game && !game.ended) {
      endGame({ winner: null, reason: 'agreement', text: 'Draw by agreement.' });
    }
  }

  async function acceptDraw() {
    const game = state.game;
    if (!game || game.mode !== 'ranked') return;
    try {
      const response = await window.API.draw(game.gameId, 'accept');
      applyServerView(response.game, { effects: false });
    } catch (error) {
      toast(error.message, 'danger');
    }
  }

  async function declineDraw() {
    const game = state.game;
    if (!game || game.mode !== 'ranked') return;
    try {
      const response = await window.API.draw(game.gameId, 'decline');
      applyServerView(response.game, { effects: false });
      toast('Draw declined.', 'danger');
    } catch (error) {
      toast(error.message, 'danger');
    }
  }

  async function leaveGame() {
    const game = state.game;
    if (!game) { enterLobby(); return; }
    if (game.mode === 'ranked' && !game.ended) {
      const confirmed = await confirmModal({
        kicker: 'LEAVE GAME',
        title: 'LEAVE THIS<br><span class="title-stroke">GAME?</span>',
        body: 'Leaving does not cancel the game. Your clock keeps running and you will eventually lose on time. <b>Resign instead?</b>',
        confirmText: 'RESIGN & LEAVE',
        danger: true
      });
      if (!confirmed) return;
      try {
        await window.API.resign(game.gameId);
      } catch (_) { /* ignore */ }
    }
    backToLobby();
  }

  /* ── Sound ────────────────────────────────────────────────────────────────── */

  function syncSoundButtons() {
    document.querySelectorAll('.sound-btn').forEach((button) => {
      button.classList.toggle('is-muted', !window.sound.enabled);
      button.setAttribute('aria-pressed', window.sound.enabled ? 'true' : 'false');
    });
  }

  function toggleSound() {
    const enabled = window.sound.toggle();
    syncSoundButtons();
    if (enabled) window.sound.click();
    toast(enabled ? 'Sound on.' : 'Sound off.', enabled ? 'good' : '');
  }

  /* ── Event wiring ─────────────────────────────────────────────────────────── */

  function bindEvents() {
    document.querySelectorAll('[data-auth-mode]').forEach((tab) => {
      tab.addEventListener('click', () => setAuthMode(tab.dataset.authMode));
    });
    el.authForm.addEventListener('submit', submitAuth);
    el.guestBtn.addEventListener('click', continueAsGuest);
    el.logoutBtn.addEventListener('click', () => {
      if (state.user) logout();
      else showAuth();
    });

    document.querySelectorAll('[data-nav]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (link.dataset.nav === 'auth') showAuth();
        else enterLobby();
      });
    });

    document.querySelectorAll('[data-scroll]').forEach((button) => {
      button.addEventListener('click', () => {
        const target = $(button.dataset.scroll);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.querySelectorAll('[data-scroll]').forEach((item) => item.classList.toggle('is-active', item === button));
      });
    });

    el.timePills.addEventListener('click', (event) => {
      const pill = event.target.closest('[data-tc]');
      if (!pill) return;
      state.tc = pill.dataset.tc;
      el.timePills.querySelectorAll('.time-pill').forEach((item) => item.classList.toggle('is-active', item === pill));
      window.sound.click();
    });

    el.playRanked.addEventListener('click', () => {
      window.sound.whoosh();
      beginSearch();
    });
    el.playBot.addEventListener('click', () => { window.sound.whoosh(); openBotModal(); });
    el.playLocal.addEventListener('click', () => { window.sound.whoosh(); startLocalGame(); });
    el.refreshLeaderboard.addEventListener('click', () => { window.sound.click(); refreshLobby(); });

    el.cancelSearchBtn.addEventListener('click', cancelSearch);
    el.searchOverlay.addEventListener('click', (event) => {
      if (event.target === el.searchOverlay) cancelSearch();
    });

    el.modalBackdrop.addEventListener('click', closeModal);
    el.closeReportBtn.addEventListener('click', closeReport);
    el.reportLobbyBtn.addEventListener('click', backToLobby);
    el.rematchBtn.addEventListener('click', rematch);
    el.copyPgnBtn.addEventListener('click', copyPgn);

    if (el.reviewPrevBtn) el.reviewPrevBtn.addEventListener('click', reviewPrev);
    if (el.reviewNextBtn) el.reviewNextBtn.addEventListener('click', reviewNext);
    if (el.reviewFirstBtn) el.reviewFirstBtn.addEventListener('click', reviewFirst);
    if (el.reviewLastBtn) el.reviewLastBtn.addEventListener('click', reviewLast);
    if (el.reviewPlayBtn) el.reviewPlayBtn.addEventListener('click', toggleReviewPlay);

    el.gameBackBtn.addEventListener('click', leaveGame);
    el.boardStyleBtn.addEventListener('click', () => {
      if (!state.game) return;
      window.sound.click();
      openBoardStyleModal();
    });
    el.planBtn.addEventListener('click', () => {
      if (!state.game) return;
      window.sound.click();
      togglePlanMode();
    });
    if (el.planClearBtn) {
      el.planClearBtn.addEventListener('click', () => {
        if (!state.game) return;
        clearPlanArrows();
      });
    }
    el.flipBtn.addEventListener('click', () => {
      if (!state.game) return;
      state.game.orientation = board.flip();
      window.sound.click();
      renderGame();
    });
    el.resignBtn.addEventListener('click', resignGame);
    el.drawBtn.addEventListener('click', offerDraw);
    el.acceptDrawBtn.addEventListener('click', acceptDraw);
    el.declineDrawBtn.addEventListener('click', declineDraw);

    document.querySelectorAll('.sound-btn').forEach((button) => button.addEventListener('click', toggleSound));

    document.addEventListener('keydown', (event) => {
      if (el.postgameOverlay.classList.contains('is-open')) {
        if (event.key === 'ArrowLeft') { event.preventDefault(); reviewPrev(); return; }
        if (event.key === 'ArrowRight') { event.preventDefault(); reviewNext(); return; }
      }
      if (event.key === 'Escape') {
        if (el.modalLayer.classList.contains('is-open')) { closeModal(); return; }
        if (el.searchOverlay.classList.contains('is-open')) { cancelSearch(); return; }
        if (el.postgameOverlay.classList.contains('is-open')) { closeReport(); return; }
        if (state.planMode) { setPlanMode(false); toast('Plan mode off.', ''); return; }
        if (state.screen === 'game') leaveGame();
      }
    });

    window.addEventListener('beforeunload', () => {
      if (state.game && state.game.mode === 'ranked' && !state.game.ended) {
        try { navigator.sendBeacon('/api/queue/leave'); } catch (_) { /* ignore */ }
      }
    });
  }

  /* ── Boot ─────────────────────────────────────────────────────────────────── */

  async function boot() {
    bindEvents();
    syncSoundButtons();
    setAuthMode('login');
    loadBoardPrefs();
    showScreen('auth');

    clockTimer = setInterval(() => {
      const game = state.game;
      if (!game || game.mode !== 'ranked' || game.ended) return;
      renderClocks();
      if (game.clockBase && game.status === 'playing') {
        const turn = game.chess.turn;
        const remaining = game.clockBase[turn] - (Date.now() - game.clockStamp);
        if (remaining <= 0 && !game.movePending) {
          // Let the server decide the timeout on the next poll.
        }
      }
    }, 200);

    try {
      const data = await window.API.me();
      state.user = data.user;
      state.guest = false;
      state.rank = data.rank;
      state.recent = data.recent || [];
      state.onlineCount = data.onlineCount || 0;
      enterLobby();
      if (data.activeGameId) {
        try {
          const resumed = await window.API.game(data.activeGameId);
          startRankedGame(resumed.game);
        } catch (_) { /* ignore */ }
      }
    } catch (_) {
      // Stay on the auth screen.
    }
  }

  boot();
})();
