/* ELO OVERDRIVE — reaction meme distribution system */
(function () {
  'use strict';

  const M = 'assets/memes/';

  const MEMES = {
    brilliant: [
      { img: M + 'user-bird.jpg', stamp: 'BRILLIANT', tone: 'gold', tag: 'BRILLIANT MOVE', title: 'EXCELLENT MOVE.', text: 'The engine rated this move as brilliant.' },
      { img: M + 'user-chair.webp', stamp: 'BRILLIANT', tone: 'gold', tag: 'BEST MOVE', title: 'BEST MOVE.', text: 'The engine agrees with this one.' },
      { img: M + 'user-letter.jpg', stamp: 'BRILLIANT', tone: 'gold', tag: 'TOP CHOICE', title: 'TOP ENGINE CHOICE.', text: 'This was the strongest move in the position.' },
      { img: M + 'user-streamer.gif', stamp: 'BRILLIANT', tone: 'gold', tag: 'GREAT FIND', title: 'GREAT FIND.', text: 'A difficult move, found accurately.' }
    ],
    great: [
      { img: M + 'user-bird.jpg', stamp: 'GREAT', tone: 'lime', tag: 'GREAT MOVE', title: 'GREAT MOVE.', text: 'The engine rated this move as great.' },
      { img: M + 'user-chair.webp', stamp: 'GREAT', tone: 'lime', tag: 'STRONG MOVE', title: 'STRONG MOVE.', text: 'A precise move that keeps the advantage.' },
      { img: M + 'user-letter.jpg', stamp: 'GREAT', tone: 'lime', tag: 'WELL PLAYED', title: 'WELL PLAYED.', text: 'The engine approves of this choice.' }
    ],
    blunder: [
      { img: M + 'user-son.gif', stamp: 'BLUNDER', tone: 'danger', tag: 'BLUNDER', title: 'BLUNDER.', text: 'This move loses significant material or position.' },
      { img: M + 'user-soldier.webp', stamp: 'BLUNDER', tone: 'danger', tag: 'BLUNDER', title: 'BLUNDER.', text: 'The engine found a much stronger move.' },
      { img: M + 'user-typing.jpg', stamp: 'BLUNDER', tone: 'danger', tag: 'BLUNDER', title: 'BLUNDER.', text: 'A costly mistake in the position.' },
      { img: M + 'user-chair.webp', stamp: 'BLUNDER', tone: 'danger', tag: 'BLUNDER', title: 'BLUNDER.', text: 'The evaluation dropped sharply after this move.' }
    ],
    mistake: [
      { img: M + 'user-cat.png', stamp: 'MISTAKE', tone: 'orange', tag: 'MISTAKE', title: 'MISTAKE.', text: 'This move gives the opponent an advantage.' },
      { img: M + 'user-thinking.jpg', stamp: 'MISTAKE', tone: 'orange', tag: 'MISTAKE', title: 'MISTAKE.', text: 'The engine preferred a different move.' },
      { img: M + 'user-typing.jpg', stamp: 'MISTAKE', tone: 'orange', tag: 'MISTAKE', title: 'MISTAKE.', text: 'A notable drop in evaluation.' }
    ],
    inaccuracy: [
      { img: M + 'user-cat.png', stamp: 'INACCURACY', tone: 'cyan', tag: 'INACCURACY', title: 'INACCURACY.', text: 'A slightly imprecise move.' },
      { img: M + 'user-thinking.jpg', stamp: 'INACCURACY', tone: 'cyan', tag: 'INACCURACY', title: 'INACCURACY.', text: 'The engine found a better option.' }
    ],
    opponentBlunder: [
      { img: M + 'user-streamer.gif', stamp: 'OPPONENT BLUNDER', tone: 'lime', tag: 'OPPONENT BLUNDER', title: 'OPPONENT BLUNDERED.', text: 'Your opponent made a costly mistake.' },
      { img: M + 'user-bird.jpg', stamp: 'OPPONENT BLUNDER', tone: 'lime', tag: 'OPPONENT BLUNDER', title: 'OPPONENT BLUNDERED.', text: 'The evaluation shifted in your favour.' },
      { img: M + 'user-typing.jpg', stamp: 'OPPONENT BLUNDER', tone: 'lime', tag: 'OPPONENT BLUNDER', title: 'OPPONENT BLUNDERED.', text: 'Your opponent gave away an advantage.' }
    ],
    checkmateWin: [
      { img: M + 'user-streamer.gif', stamp: 'CHECKMATE', tone: 'gold', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'You delivered checkmate.' },
      { img: M + 'user-bird.jpg', stamp: 'CHECKMATE', tone: 'gold', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'The game ends in your favour.' },
      { img: M + 'user-letter.jpg', stamp: 'CHECKMATE', tone: 'gold', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'A clean finish to the game.' }
    ],
    checkmateLoss: [
      { img: M + 'user-soldier.webp', stamp: 'CHECKMATE', tone: 'danger', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'Your king has been checkmated.' },
      { img: M + 'user-son.gif', stamp: 'CHECKMATE', tone: 'danger', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'The game ends in defeat.' },
      { img: M + 'user-streamer.gif', stamp: 'CHECKMATE', tone: 'danger', tag: 'CHECKMATE', title: 'CHECKMATE.', text: 'Your opponent delivered mate.' }
    ],
    win: [
      { img: M + 'user-chair.webp', stamp: 'VICTORY', tone: 'lime', tag: 'VICTORY', title: 'VICTORY.', text: 'You won the game.' },
      { img: M + 'user-bird.jpg', stamp: 'VICTORY', tone: 'lime', tag: 'VICTORY', title: 'VICTORY.', text: 'The result is in your favour.' },
      { img: M + 'user-letter.jpg', stamp: 'VICTORY', tone: 'lime', tag: 'VICTORY', title: 'VICTORY.', text: 'A win to add to your record.' }
    ],
    loss: [
      { img: M + 'user-streamer.gif', stamp: 'DEFEAT', tone: 'danger', tag: 'DEFEAT', title: 'DEFEAT.', text: 'You lost this game.' },
      { img: M + 'user-son.gif', stamp: 'DEFEAT', tone: 'danger', tag: 'DEFEAT', title: 'DEFEAT.', text: 'The result went against you.' },
      { img: M + 'user-soldier.webp', stamp: 'DEFEAT', tone: 'danger', tag: 'DEFEAT', title: 'DEFEAT.', text: 'Review the game to find improvements.' }
    ],
    draw: [
      { img: M + 'user-cat.png', stamp: 'DRAW', tone: 'cyan', tag: 'DRAW', title: 'DRAW.', text: 'The game ended in a draw.' },
      { img: M + 'user-thinking.jpg', stamp: 'DRAW', tone: 'cyan', tag: 'DRAW', title: 'DRAW.', text: 'Neither side could convert a win.' }
    ],
    analysis: [
      { img: M + 'user-letter.jpg', stamp: 'ANALYSIS', tone: 'cyan', tag: 'ANALYSIS', title: 'REPORT READY.', text: 'The full engine report is available.' },
      { img: M + 'user-cat.png', stamp: 'ANALYSIS', tone: 'cyan', tag: 'ANALYSIS', title: 'REPORT READY.', text: 'Accuracy, ACPL and move review are ready.' },
      { img: M + 'user-thinking.jpg', stamp: 'ANALYSIS', tone: 'cyan', tag: 'ANALYSIS', title: 'REPORT READY.', text: 'Review the game to see where it turned.' }
    ],
    search: [
      { img: M + 'user-cat.png', stamp: 'SEARCHING', tone: 'cyan', tag: 'MATCHMAKING', title: 'SEARCHING.', text: 'Looking for an opponent near your rating.' },
      { img: M + 'user-thinking.jpg', stamp: 'SEARCHING', tone: 'cyan', tag: 'MATCHMAKING', title: 'SEARCHING.', text: 'Waiting for a suitable match.' },
      { img: M + 'user-chair.webp', stamp: 'SEARCHING', tone: 'cyan', tag: 'MATCHMAKING', title: 'SEARCHING.', text: 'The queue is being checked.' }
    ],
    match: [
      { img: M + 'user-streamer.gif', stamp: 'MATCH FOUND', tone: 'gold', tag: 'MATCH FOUND', title: 'MATCH FOUND.', text: 'Your opponent is ready.' },
      { img: M + 'user-bird.jpg', stamp: 'MATCH FOUND', tone: 'gold', tag: 'MATCH FOUND', title: 'MATCH FOUND.', text: 'The game is starting.' }
    ]
  };

  class MemeEngine {
    constructor() {
      this.root = document.getElementById('memePop');
      this.img = document.getElementById('memePopImg');
      this.stamp = document.getElementById('memePopStamp');
      this.tag = document.getElementById('memePopTag');
      this.title = document.getElementById('memePopTitle');
      this.text = document.getElementById('memePopText');
      this.closeBtn = document.getElementById('memePopClose');
      this.timer = null;
      this.lastByCategory = new Map();
      this.closeBtn.addEventListener('click', () => this.hide());
      this.root.addEventListener('click', (event) => {
        if (event.target === this.root) this.hide();
      });
    }

    pick(category) {
      const list = MEMES[category] || MEMES.analysis;
      const last = this.lastByCategory.get(category);
      let choice = list[Math.floor(Math.random() * list.length)];
      if (list.length > 1 && choice === last) {
        choice = list[(list.indexOf(choice) + 1) % list.length];
      }
      this.lastByCategory.set(category, choice);
      return choice;
    }

    show(category, overrides = {}) {
      const meme = Object.assign({}, this.pick(category), overrides);
      this.root.dataset.tone = meme.tone || 'cyan';
      this.root.dataset.category = category;
      this.img.src = meme.img;
      this.img.alt = meme.title || 'Reaction meme';
      this.stamp.textContent = meme.stamp || 'REACTION';
      this.tag.textContent = meme.tag || 'GAME EVENT';
      this.title.textContent = meme.title || 'GAME EVENT.';
      this.text.textContent = meme.text || 'The engine has logged this event.';
      this.root.classList.remove('is-visible');
      void this.root.offsetWidth;
      this.root.classList.add('is-visible');
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => this.hide(), overrides.duration || 5600);
      return meme;
    }

    hide() {
      this.root.classList.remove('is-visible');
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
    }
  }

  window.MEME_DATA = MEMES;
  window.MemeEngine = MemeEngine;
})();
