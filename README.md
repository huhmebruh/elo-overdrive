# ELO OVERDRIVE

Ranked chess with real accounts, real Elo, real matchmaking, absolutely unreasonable visual effects, meme popups for crimes against chess, and a full engine report after every game.

This is a **standalone project** in `elo-overdrive/`. It does not touch the other chess app in the repository root.

## Run it

```bash
cd elo-overdrive
node server.js
```

Then open <http://localhost:3000>.

No install step. No dependencies. Node 18+ only.

```bash
PORT=8080 node server.js   # custom port (PowerShell: $env:PORT=8080; node server.js)
```

## What's inside

| Mode | Rated | Notes |
| --- | --- | --- |
| **Ranked match** | Yes | Server-authoritative games, Elo, clocks, draw offers, resignation. |
| **Bot arena** | No | Five bots from "moves pieces" to "calculates actual chess". |
| **Pass & play** | No | Two humans, one board. The report judges both of you. |

### Accounts & ranking

- Register with a username (3–18 chars) and password (6+ chars).
- Starting Elo: **1000**. Rating floor: **100**.
- K-factor scales from 40 for new accounts down to 16 for veterans.
- Leaderboard, peak rating, W–L–D record and recent games are persisted server-side.
- Guest mode can play bots and pass & play; ranked requires an account.

### Matchmaking

- Time controls: `1+0`, `3+2`, `5+3`, `10+0`.
- The rating window starts at ±150 and grows by 35 per second, capped at ±900.
- Queue entries expire after 15 seconds without a poll.
- The server owns the game state: moves, clocks, checkmate/stalemate/draw detection, Elo updates.

### Effects, memes and judgement

- Canvas particles, explosions, screen shake, flash, speed lines, glitch, cinema bars and huge text.
- Synthesized WebAudio sounds for moves, captures, checks, blunders, brilliants and mates — no audio files.
- The nine provided meme images are used for live reactions (blunder, mistake, brilliant, great, opponent blunder, match found, checkmate, win, loss, draw, analysis, search).
- Live move judgement at depth 2: brilliant / great / best / excellent / good / book / inaccuracy / mistake / blunder.
- Post-game report: accuracy, ACPL, blunder and brilliant counts, opening detection, evaluation graph, move-by-move autopsy, PGN export.

## Architecture

```
elo-overdrive/
├─ server.js              zero-dependency HTTP + API + persistence
├─ data/db.json           created at runtime (gitignored)
└─ public/
   ├─ index.html
   ├─ css/
   │  ├─ core.css         layout, auth, lobby, modals
   │  ├─ game.css         board, clocks, move log, report
   │  └─ effects.css      FX layer and meme popups
   ├─ js/
   │  ├─ engine.js        chess rules + alpha-beta bot
   │  ├─ api.js           fetch client
   │  ├─ sound.js         synthesized audio
   │  ├─ fx.js            canvas + DOM effects
   │  ├─ memes.js         meme categories and popup
   │  ├─ analysis.js      move classification + report builder
   │  ├─ board.js         board rendering + click/drag
   │  └─ app.js           application controller
   └─ assets/
      ├─ pieces/          Cburnett SVGs (CC BY-SA 3.0)
      └─ memes/           user-provided reaction images
```

Persistence is a single JSON file written atomically. Sessions are HTTP-only cookies backed by scrypt password hashes. The game server is authoritative: the client never decides a legal move, a clock result or an Elo change.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server/queue status |
| `POST` | `/api/register` | Create account |
| `POST` | `/api/login` | Log in |
| `POST` | `/api/logout` | Log out |
| `GET` | `/api/me` | Current user, rank, recent games, active game |
| `GET` | `/api/leaderboard` | Top 20 players |
| `GET` | `/api/history` | Recent finished games |
| `POST` | `/api/queue/join` | Join ranked queue for a time control |
| `GET` | `/api/queue/status` | Poll queue / receive match |
| `POST` | `/api/queue/leave` | Leave queue |
| `GET` | `/api/game/:id` | Authoritative game state |
| `POST` | `/api/game/:id/move` | Submit a move |
| `POST` | `/api/game/:id/resign` | Resign |
| `POST` | `/api/game/:id/draw` | Offer / accept / decline a draw |

## Notes

- Data lives in `data/db.json`. Delete it to reset the arena.
- This is a local/demo project: don't reuse a real password.
- Chess pieces: Cburnett, CC BY-SA 3.0.
