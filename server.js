'use strict';

/**
 * ELO OVERDRIVE — zero-dependency ranked chess server.
 * Accounts, sessions, Elo, ranked matchmaking, authoritative games and clocks.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { ChessGame, START_FEN, insufficientMaterial, stateKey } = require('./public/js/engine.js');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const START_RATING = 1000;
const QUEUE_TIMEOUT = 15000;

const TIME_CONTROLS = {
  '1+0': { key: '1+0', label: '1+0', category: 'BULLET', initial: 60 * 1000, increment: 0 },
  '3+2': { key: '3+2', label: '3+2', category: 'BLITZ', initial: 3 * 60 * 1000, increment: 2000 },
  '5+3': { key: '5+3', label: '5+3', category: 'BLITZ', initial: 5 * 60 * 1000, increment: 3000 },
  '10+0': { key: '10+0', label: '10+0', category: 'RAPID', initial: 10 * 60 * 1000, increment: 0 }
};

const TIERS = [
  { min: 0, key: 'gremlin', name: 'PAWN GREMLIN', color: '#a7a2b6' },
  { min: 900, key: 'cadet', name: 'BLUNDER CADET', color: '#a5ef4c' },
  { min: 1100, key: 'copium', name: 'COPIUM KNIGHT', color: '#56e0c4' },
  { min: 1300, key: 'menace', name: 'MIDDLE ELO MENACE', color: '#3fd8ff' },
  { min: 1500, key: 'goblin', name: 'TACTICAL GOBLIN', color: '#8b8cff' },
  { min: 1700, key: 'bishop', name: 'BISHOP OF CHAOS', color: '#c96bff' },
  { min: 1900, key: 'rook', name: 'ROOK STAR', color: '#ff5ecb' },
  { min: 2100, key: 'queen', name: 'QUEEN OF THE VOID', color: '#ff9a3c' },
  { min: 2300, key: 'deity', name: 'ELO DEITY', color: '#e8ff47' }
];

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ─────────────────────────────────────────────────────────────────────────────
   Persistence
   ───────────────────────────────────────────────────────────────────────────── */

function emptyDb() {
  return { users: {}, sessions: {}, games: {}, queue: [] };
}

function loadDb() {
  try {
    if (!fs.existsSync(DB_FILE)) return emptyDb();
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return {
      users: parsed.users || {},
      sessions: parsed.sessions || {},
      games: parsed.games || {},
      queue: Array.isArray(parsed.queue) ? parsed.queue : []
    };
  } catch (error) {
    console.error('Could not read db.json, starting a fresh database:', error.message);
    try {
      if (fs.existsSync(DB_FILE)) {
        fs.copyFileSync(DB_FILE, DB_FILE + '.broken-' + Date.now());
      }
    } catch (_) { /* ignore */ }
    return emptyDb();
  }
}

let db = loadDb();

function persist() {
  const temp = DB_FILE + '.tmp';
  try {
    fs.writeFileSync(temp, JSON.stringify(db));
    fs.renameSync(temp, DB_FILE);
  } catch (error) {
    console.error('Could not persist database:', error.message);
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   Small helpers
   ───────────────────────────────────────────────────────────────────────────── */

function tierFor(rating) {
  let tier = TIERS[0];
  for (const item of TIERS) {
    if (rating >= item.min) tier = item;
  }
  return { key: tier.key, name: tier.name, color: tier.color };
}

function avatarFor(username) {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = ((hash << 5) - hash + username.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 6;
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    rating: user.rating,
    peakRating: user.peakRating,
    wins: user.wins,
    losses: user.losses,
    draws: user.draws,
    gamesPlayed: user.gamesPlayed,
    createdAt: user.createdAt,
    avatar: avatarFor(user.username),
    tier: tierFor(user.rating)
  };
}

function playerSnapshot(user) {
  return {
    id: user.id,
    username: user.username,
    rating: user.rating,
    avatar: avatarFor(user.username),
    tier: tierFor(user.rating)
  };
}

function findUserByName(username) {
  const lower = String(username || '').toLowerCase();
  return Object.values(db.users).find((user) => user.usernameLower === lower) || null;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key) cookies[key] = decodeURIComponent(value);
  }
  return cookies;
}

function sessionUser(req) {
  const token = parseCookies(req).eo_session;
  if (!token) return null;
  const session = db.sessions[token];
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    delete db.sessions[token];
    return null;
  }
  const user = db.users[session.userId];
  if (!user) {
    delete db.sessions[token];
    return null;
  }
  return user;
}

function createSession(user, res) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = { userId: user.id, createdAt: Date.now(), expiresAt: Date.now() + SESSION_TTL };
  res.setHeader('Set-Cookie', `eo_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL / 1000)}`);
  return token;
}

function clearSession(req, res) {
  const token = parseCookies(req).eo_session;
  if (token) delete db.sessions[token];
  res.setHeader('Set-Cookie', 'eo_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0');
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, status, message, extra = {}) {
  sendJson(res, status, { error: message, ...extra });
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (_) {
        reject(new Error('Invalid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

function liveClocks(game, now = Date.now()) {
  const clocks = { w: game.clocks.w, b: game.clocks.b };
  if (game.status === 'active') {
    const turn = game.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    clocks[turn] = Math.max(0, clocks[turn] - (now - game.lastMoveAt));
  }
  return clocks;
}

function gameView(game, viewerId) {
  const side = game.white.id === viewerId ? 'w' : game.black.id === viewerId ? 'b' : null;
  if (!side) return null;
  const now = Date.now();
  return {
    id: game.id,
    mode: game.mode,
    rated: game.rated,
    timeControl: game.timeControl,
    viewerSide: side,
    players: { w: game.white, b: game.black },
    moves: game.moves,
    fen: game.fen,
    status: game.status,
    result: game.result,
    drawOffer: game.drawOffer,
    clocks: liveClocks(game, now),
    serverNow: now,
    version: game.version,
    startedAt: game.startedAt,
    endedAt: game.endedAt,
    lastMoveAt: game.lastMoveAt,
    ratings: game.ratings,
    queue: null
  };
}

function gameSummary(game, userId) {
  const side = game.white.id === userId ? 'w' : game.black.id === userId ? 'b' : null;
  if (!side || game.status !== 'finished') return null;
  const opponent = side === 'w' ? game.black : game.white;
  const winner = game.result && game.result.winner;
  const outcome = winner ? (winner === side ? 'win' : 'loss') : 'draw';
  return {
    id: game.id,
    mode: game.mode,
    timeControl: game.timeControl,
    side,
    opponent,
    outcome,
    reason: game.result ? game.result.reason : 'finished',
    reasonText: game.result ? game.result.text : 'Game over.',
    moves: game.moves.length,
    ratingDelta: game.ratings && game.ratings[side] ? game.ratings[side].delta : 0,
    ratingAfter: game.ratings && game.ratings[side] ? game.ratings[side].after : null,
    endedAt: game.endedAt || game.createdAt
  };
}

function recentGames(userId, limit = 8) {
  return Object.values(db.games)
    .filter((game) => game.status === 'finished' && (game.white.id === userId || game.black.id === userId))
    .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0))
    .slice(0, limit)
    .map((game) => gameSummary(game, userId))
    .filter(Boolean);
}

function rankOf(userId) {
  const sorted = Object.values(db.users).sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.username.localeCompare(b.username));
  const index = sorted.findIndex((user) => user.id === userId);
  return index === -1 ? null : index + 1;
}

function queueEntryFor(userId) {
  return db.queue.find((entry) => entry.userId === userId) || null;
}

function activeGameFor(user) {
  if (!user.activeGameId) return null;
  const game = db.games[user.activeGameId];
  if (!game) {
    user.activeGameId = null;
    return null;
  }
  if (game.status !== 'active') {
    user.activeGameId = null;
    return null;
  }
  return game;
}

function onlineCount() {
  const ids = new Set();
  for (const entry of db.queue) {
    if (Date.now() - entry.lastSeen < QUEUE_TIMEOUT) ids.add(entry.userId);
  }
  for (const game of Object.values(db.games)) {
    if (game.status === 'active') {
      ids.add(game.white.id);
      ids.add(game.black.id);
    }
  }
  return ids.size;
}

function searchRange(entry) {
  if (!entry) return 200;
  const seconds = Math.max(0, Math.floor((Date.now() - entry.joinedAt) / 1000));
  return Math.min(900, 150 + seconds * 35);
}

/* ─────────────────────────────────────────────────────────────────────────────
   Elo + game lifecycle
   ───────────────────────────────────────────────────────────────────────────── */

function kFactor(user) {
  if (user.gamesPlayed < 15) return 40;
  if (user.gamesPlayed < 50) return 32;
  if (user.gamesPlayed < 200) return 24;
  return 16;
}

function applyRatingResult(game) {
  if (game.ratings || !game.rated) return;
  const white = db.users[game.white.id];
  const black = db.users[game.black.id];
  if (!white || !black) return;

  const winner = game.result ? game.result.winner : null;
  const scoreWhite = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
  const expectedWhite = 1 / (1 + Math.pow(10, (black.rating - white.rating) / 400));
  const expectedBlack = 1 - expectedWhite;

  const whiteDelta = Math.round(kFactor(white) * (scoreWhite - expectedWhite));
  const blackDelta = Math.round(kFactor(black) * ((1 - scoreWhite) - expectedBlack));

  const beforeWhite = white.rating;
  const beforeBlack = black.rating;
  white.rating = Math.max(100, white.rating + whiteDelta);
  black.rating = Math.max(100, black.rating + blackDelta);
  white.peakRating = Math.max(white.peakRating, white.rating);
  black.peakRating = Math.max(black.peakRating, black.rating);

  white.gamesPlayed++;
  black.gamesPlayed++;
  if (winner === 'w') {
    white.wins++;
    black.losses++;
  } else if (winner === 'b') {
    black.wins++;
    white.losses++;
  } else {
    white.draws++;
    black.draws++;
  }

  game.ratings = {
    w: { before: beforeWhite, after: white.rating, delta: white.rating - beforeWhite },
    b: { before: beforeBlack, after: black.rating, delta: black.rating - beforeBlack }
  };
}

function finishGame(game, winner, reason, text) {
  if (game.status !== 'active') return false;
  game.status = 'finished';
  game.result = { winner: winner || null, reason, text };
  game.endedAt = Date.now();
  game.drawOffer = null;
  game.version = (game.version || 1) + 1;

  applyRatingResult(game);

  for (const id of [game.white.id, game.black.id]) {
    const user = db.users[id];
    if (user && user.activeGameId === game.id) user.activeGameId = null;
  }

  persist();
  return true;
}

function tickGame(game) {
  if (!game || game.status !== 'active') return false;
  const turn = game.fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const elapsed = Date.now() - game.lastMoveAt;
  if (game.clocks[turn] - elapsed <= 0) {
    game.clocks[turn] = 0;
    const winner = turn === 'w' ? 'b' : 'w';
    const loserName = turn === 'w' ? game.white.username : game.black.username;
    finishGame(game, winner, 'timeout', `${loserName} ran out of time.`);
    return true;
  }
  return false;
}

function replayGame(game) {
  const chess = new ChessGame();
  for (const move of game.moves) {
    const record = chess.makeMove({ from: move.from, to: move.to, promo: move.promo });
    if (!record) throw new Error('Corrupt game history at move ' + game.moves.length);
  }
  return chess;
}

function createOnlineGame(userA, userB, tcKey) {
  const tc = TIME_CONTROLS[tcKey] || TIME_CONTROLS['3+2'];
  const swap = crypto.randomInt(2) === 1;
  const white = swap ? userB : userA;
  const black = swap ? userA : userB;
  const id = 'g_' + crypto.randomUUID();
  const now = Date.now();

  const game = {
    id,
    mode: 'ranked',
    rated: true,
    timeControl: { key: tc.key, label: tc.label, category: tc.category, initial: tc.initial, increment: tc.increment },
    white: playerSnapshot(white),
    black: playerSnapshot(black),
    moves: [],
    fen: START_FEN,
    status: 'active',
    result: null,
    drawOffer: null,
    clocks: { w: tc.initial, b: tc.initial },
    incrementMs: tc.increment,
    initialMs: tc.initial,
    createdAt: now,
    startedAt: now,
    lastMoveAt: now,
    endedAt: null,
    version: 1,
    ratings: null
  };

  db.games[id] = game;
  white.activeGameId = id;
  black.activeGameId = id;
  db.queue = db.queue.filter((entry) => entry.userId !== userA.id && entry.userId !== userB.id);
  persist();
  return game;
}

function attemptMatch(tcKey) {
  const now = Date.now();
  db.queue = db.queue.filter((entry) => {
    const user = db.users[entry.userId];
    return user && now - entry.lastSeen < QUEUE_TIMEOUT && !activeGameFor(user);
  });

  const candidates = db.queue
    .filter((entry) => entry.tcKey === tcKey)
    .sort((a, b) => a.joinedAt - b.joinedAt);

  let bestPair = null;
  let bestDiff = Infinity;
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const a = candidates[i];
      const b = candidates[j];
      if (a.userId === b.userId) continue;
      const allowed = Math.max(searchRange(a), searchRange(b));
      const diff = Math.abs(a.rating - b.rating);
      if (diff <= allowed && diff < bestDiff) {
        bestDiff = diff;
        bestPair = [a, b];
      }
    }
  }

  if (!bestPair) return null;
  const userA = db.users[bestPair[0].userId];
  const userB = db.users[bestPair[1].userId];
  if (!userA || !userB) return null;
  db.queue = db.queue.filter((entry) => entry !== bestPair[0] && entry !== bestPair[1]);
  return createOnlineGame(userA, userB, tcKey);
}

/* ─────────────────────────────────────────────────────────────────────────────
   API handlers
   ───────────────────────────────────────────────────────────────────────────── */

async function handleRegister(req, res) {
  const body = await readJson(req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');

  if (!/^[A-Za-z0-9_]{3,18}$/.test(username)) {
    return sendError(res, 400, 'Username must be 3–18 characters: letters, numbers or underscore.');
  }
  if (password.length < 6 || password.length > 72) {
    return sendError(res, 400, 'Password must be 6–72 characters.');
  }
  if (findUserByName(username)) {
    return sendError(res, 409, 'That username is already in the arena.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const user = {
    id: 'u_' + crypto.randomUUID(),
    username,
    usernameLower: username.toLowerCase(),
    salt,
    passwordHash: hashPassword(password, salt),
    rating: START_RATING,
    peakRating: START_RATING,
    wins: 0,
    losses: 0,
    draws: 0,
    gamesPlayed: 0,
    createdAt: now,
    activeGameId: null
  };
  db.users[user.id] = user;
  createSession(user, res);
  persist();
  return sendJson(res, 201, { user: publicUser(user), rank: rankOf(user.id), recent: [] });
}

async function handleLogin(req, res) {
  const body = await readJson(req);
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  const user = findUserByName(username);
  if (!user) return sendError(res, 401, 'Wrong username or password. The arena does not know you.');
  const hash = hashPassword(password, user.salt);
  if (!safeEqual(hash, user.passwordHash)) {
    return sendError(res, 401, 'Wrong username or password. Try remembering it this time.');
  }
  createSession(user, res);
  persist();
  return sendJson(res, 200, {
    user: publicUser(user),
    rank: rankOf(user.id),
    recent: recentGames(user.id),
    activeGameId: activeGameFor(user) ? user.activeGameId : null
  });
}

async function handleMe(req, res) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  const active = activeGameFor(user);
  if (active) tickGame(active);
  const queue = queueEntryFor(user.id);
  return sendJson(res, 200, {
    user: publicUser(user),
    rank: rankOf(user.id),
    recent: recentGames(user.id),
    activeGameId: user.activeGameId || null,
    queue: queue ? { status: 'searching', tc: queue.tcKey, joinedAt: queue.joinedAt } : null,
    onlineCount: onlineCount()
  });
}

async function handleLogout(req, res) {
  const user = sessionUser(req);
  if (user) {
    db.queue = db.queue.filter((entry) => entry.userId !== user.id);
    persist();
  }
  clearSession(req, res);
  return sendJson(res, 200, { ok: true });
}

async function handleLeaderboard(req, res) {
  const sorted = Object.values(db.users)
    .sort((a, b) => b.rating - a.rating || b.wins - a.wins || a.username.localeCompare(b.username))
    .slice(0, 20)
    .map((user, index) => ({ ...publicUser(user), rank: index + 1 }));
  const viewer = sessionUser(req);
  return sendJson(res, 200, {
    players: sorted,
    total: Object.keys(db.users).length,
    onlineCount: onlineCount(),
    you: viewer ? { rank: rankOf(viewer.id), rating: viewer.rating } : null
  });
}

async function handleHistory(req, res) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  return sendJson(res, 200, { games: recentGames(user.id, 12) });
}

async function handleQueueJoin(req, res) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Create an account to play ranked.');
  const body = await readJson(req);
  const tcKey = TIME_CONTROLS[body.tc] ? body.tc : '3+2';

  const active = activeGameFor(user);
  if (active) {
    return sendJson(res, 200, { status: 'matched', gameId: active.id, game: gameView(active, user.id) });
  }

  db.queue = db.queue.filter((entry) => entry.userId !== user.id);
  db.queue.push({
    userId: user.id,
    tcKey,
    rating: user.rating,
    joinedAt: Date.now(),
    lastSeen: Date.now()
  });
  const game = attemptMatch(tcKey);
  persist();

  if (game) {
    return sendJson(res, 200, { status: 'matched', gameId: game.id, game: gameView(game, user.id) });
  }
  return sendJson(res, 200, {
    status: 'searching',
    tc: tcKey,
    queueCount: db.queue.filter((entry) => entry.tcKey === tcKey).length,
    onlineCount: onlineCount(),
    since: Date.now()
  });
}

async function handleQueueStatus(req, res) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');

  const active = activeGameFor(user);
  if (active) {
    db.queue = db.queue.filter((entry) => entry.userId !== user.id);
    persist();
    return sendJson(res, 200, { status: 'matched', gameId: active.id, game: gameView(active, user.id) });
  }

  const entry = queueEntryFor(user.id);
  if (!entry) {
    return sendJson(res, 200, { status: 'idle', onlineCount: onlineCount() });
  }

  entry.lastSeen = Date.now();
  const game = attemptMatch(entry.tcKey);
  persist();
  if (game) {
    return sendJson(res, 200, { status: 'matched', gameId: game.id, game: gameView(game, user.id) });
  }

  return sendJson(res, 200, {
    status: 'searching',
    tc: entry.tcKey,
    since: entry.joinedAt,
    waited: Date.now() - entry.joinedAt,
    range: searchRange(entry),
    queueCount: db.queue.filter((item) => item.tcKey === entry.tcKey).length,
    onlineCount: onlineCount()
  });
}

async function handleQueueLeave(req, res) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  db.queue = db.queue.filter((entry) => entry.userId !== user.id);
  persist();
  return sendJson(res, 200, { status: 'idle' });
}

async function handleGetGame(req, res, gameId) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  const game = db.games[gameId];
  if (!game) return sendError(res, 404, 'Game not found.');
  const view = gameView(game, user.id);
  if (!view) return sendError(res, 403, 'This game is not yours.');
  if (tickGame(game)) persist();
  return sendJson(res, 200, { game: gameView(game, user.id) });
}

async function handleMove(req, res, gameId) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  const game = db.games[gameId];
  if (!game) return sendError(res, 404, 'Game not found.');
  const side = game.white.id === user.id ? 'w' : game.black.id === user.id ? 'b' : null;
  if (!side) return sendError(res, 403, 'This game is not yours.');

  if (tickGame(game)) {
    return sendError(res, 409, 'The game has already ended.', { game: gameView(game, user.id) });
  }
  if (game.status !== 'active') {
    return sendError(res, 409, 'The game is over.', { game: gameView(game, user.id) });
  }
  const turn = game.fen.split(' ')[1] === 'b' ? 'b' : 'w';
  if (turn !== side) return sendError(res, 409, 'It is not your turn.');

  const body = await readJson(req);
  const from = Number(body.from);
  const to = Number(body.to);
  const promo = body.promo ? String(body.promo) : null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63) {
    return sendError(res, 400, 'Invalid move coordinates.');
  }

  const now = Date.now();
  const elapsed = Math.max(0, now - game.lastMoveAt);
  if (game.clocks[turn] - elapsed <= 0) {
    game.clocks[turn] = 0;
    finishGame(game, turn === 'w' ? 'b' : 'w', 'timeout', `${side === 'w' ? game.white.username : game.black.username} ran out of time.`);
    return sendError(res, 409, 'You ran out of time.', { game: gameView(game, user.id) });
  }

  let chess;
  try {
    chess = replayGame(game);
  } catch (error) {
    console.error(error);
    return sendError(res, 500, 'The game history is corrupted.');
  }

  const record = chess.makeMove({ from, to, promo });
  if (!record) return sendError(res, 400, 'Illegal move.');

  game.clocks[turn] = game.clocks[turn] - elapsed + game.incrementMs;
  game.moves.push({
    from: record.move.from,
    to: record.move.to,
    promo: record.move.promo || null,
    san: record.san,
    color: record.side,
    captured: record.captured || null,
    check: record.check,
    ms: elapsed,
    at: now
  });
  game.fen = chess.toFen();
  game.lastMoveAt = now;
  game.version = (game.version || 1) + 1;
  game.drawOffer = null;

  const status = chess.status();
  if (status === 'checkmate') {
    finishGame(game, turn, 'checkmate', `${side === 'w' ? game.white.username : game.black.username} delivered checkmate.`);
  } else if (status === 'stalemate') {
    finishGame(game, null, 'stalemate', 'Stalemate. Nobody wins. Everyone is disappointed.');
  } else if (status === 'draw') {
    let reason = 'threefold';
    let text = 'Draw by threefold repetition.';
    if (chess.state.halfmove >= 100) {
      reason = 'fifty-move';
      text = 'Draw by the fifty-move rule.';
    } else if (insufficientMaterial(chess.state)) {
      reason = 'insufficient';
      text = 'Draw by insufficient material.';
    }
    finishGame(game, null, reason, text);
  } else {
    persist();
  }

  return sendJson(res, 200, { game: gameView(game, user.id), move: game.moves[game.moves.length - 1] });
}

async function handleResign(req, res, gameId) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  const game = db.games[gameId];
  if (!game) return sendError(res, 404, 'Game not found.');
  const side = game.white.id === user.id ? 'w' : game.black.id === user.id ? 'b' : null;
  if (!side) return sendError(res, 403, 'This game is not yours.');
  if (tickGame(game)) return sendJson(res, 200, { game: gameView(game, user.id) });
  if (game.status !== 'active') return sendJson(res, 200, { game: gameView(game, user.id) });
  finishGame(game, side === 'w' ? 'b' : 'w', 'resign', `${user.username} resigned.`);
  return sendJson(res, 200, { game: gameView(game, user.id) });
}

async function handleDraw(req, res, gameId) {
  const user = sessionUser(req);
  if (!user) return sendError(res, 401, 'Not logged in.');
  const game = db.games[gameId];
  if (!game) return sendError(res, 404, 'Game not found.');
  const side = game.white.id === user.id ? 'w' : game.black.id === user.id ? 'b' : null;
  if (!side) return sendError(res, 403, 'This game is not yours.');
  if (tickGame(game)) return sendJson(res, 200, { game: gameView(game, user.id) });
  if (game.status !== 'active') return sendJson(res, 200, { game: gameView(game, user.id) });

  const body = await readJson(req);
  const action = String(body.action || 'offer');
  if (action === 'offer') {
    if (game.drawOffer && game.drawOffer !== side) {
      finishGame(game, null, 'agreement', 'Draw by agreement.');
    } else {
      game.drawOffer = side;
      game.version = (game.version || 1) + 1;
      persist();
    }
  } else if (action === 'accept') {
    if (!game.drawOffer || game.drawOffer === side) {
      return sendError(res, 400, 'There is no draw offer to accept.');
    }
    finishGame(game, null, 'agreement', 'Draw by agreement.');
  } else if (action === 'decline') {
    if (game.drawOffer && game.drawOffer !== side) {
      game.drawOffer = null;
      game.version = (game.version || 1) + 1;
      persist();
    }
  } else {
    return sendError(res, 400, 'Unknown draw action.');
  }

  return sendJson(res, 200, { game: gameView(game, user.id) });
}

/* ─────────────────────────────────────────────────────────────────────────────
   HTTP plumbing
   ───────────────────────────────────────────────────────────────────────────── */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function serveStatic(req, res, pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (_) {
    res.writeHead(400);
    return res.end('Bad request');
  }
  if (decoded === '/') decoded = '/index.html';
  const target = path.resolve(PUBLIC, '.' + decoded);
  if (target !== PUBLIC && !target.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.stat(target, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 — not found');
    }
    const ext = path.extname(target).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(target).pipe(res);
  });
}

async function handleApi(req, res, url) {
  const { pathname } = url;
  try {
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, players: Object.keys(db.users).length, online: onlineCount(), queue: db.queue.length });
    }
    if (req.method === 'POST' && pathname === '/api/register') return await handleRegister(req, res);
    if (req.method === 'POST' && pathname === '/api/login') return await handleLogin(req, res);
    if (req.method === 'POST' && pathname === '/api/logout') return await handleLogout(req, res);
    if (req.method === 'GET' && pathname === '/api/me') return await handleMe(req, res);
    if (req.method === 'GET' && pathname === '/api/leaderboard') return await handleLeaderboard(req, res);
    if (req.method === 'GET' && pathname === '/api/history') return await handleHistory(req, res);
    if (req.method === 'POST' && pathname === '/api/queue/join') return await handleQueueJoin(req, res);
    if (req.method === 'GET' && pathname === '/api/queue/status') return await handleQueueStatus(req, res);
    if (req.method === 'POST' && pathname === '/api/queue/leave') return await handleQueueLeave(req, res);

    const gameMatch = pathname.match(/^\/api\/game\/([^/]+)(?:\/(move|resign|draw))?$/);
    if (gameMatch) {
      const gameId = gameMatch[1];
      const action = gameMatch[2];
      if (!action && req.method === 'GET') return await handleGetGame(req, res, gameId);
      if (action === 'move' && req.method === 'POST') return await handleMove(req, res, gameId);
      if (action === 'resign' && req.method === 'POST') return await handleResign(req, res, gameId);
      if (action === 'draw' && req.method === 'POST') return await handleDraw(req, res, gameId);
    }

    return sendError(res, 404, 'Unknown API route.');
  } catch (error) {
    console.error('API error:', error);
    if (!res.headersSent) return sendError(res, 500, 'Server exploded. Try again.');
    return res.end();
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url);
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end('Method not allowed');
  }
  serveStatic(req, res, url.pathname);
});

/* Housekeeping: timeout games and stale sessions even when nobody is polling. */
setInterval(() => {
  let changed = false;
  for (const game of Object.values(db.games)) {
    if (game.status === 'active' && tickGame(game)) changed = true;
  }
  const now = Date.now();
  for (const [token, session] of Object.entries(db.sessions)) {
    if (session.expiresAt < now) {
      delete db.sessions[token];
      changed = true;
    }
  }
  if (db.queue.some((entry) => now - entry.lastSeen > QUEUE_TIMEOUT)) {
    db.queue = db.queue.filter((entry) => now - entry.lastSeen <= QUEUE_TIMEOUT);
    changed = true;
  }
  if (changed) persist();
}, 2000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ███████╗██╗      ██████╗ ');
  console.log('  ██╔════╝██║     ██╔═══██╗');
  console.log('  █████╗  ██║     ██║   ██║');
  console.log('  ██╔══╝  ██║     ██║   ██║');
  console.log('  ███████╗███████╗╚██████╔╝');
  console.log('  ╚══════╝╚══════╝ ╚═════╝ ');
  console.log('');
  console.log(`  ELO OVERDRIVE is live: http://localhost:${PORT}`);
  console.log(`  Data: ${DB_FILE}`);
  console.log('');
});
