/* ELO OVERDRIVE — GitHub Pages static demo mode.
   Replaces the server API with local stubs so the lobby, bot arena
   and pass & play work without a backend. Ranked mode is disabled. */
(function () {
  'use strict';

  var BANNER_TEXT = 'STATIC DEMO // GitHub Pages — bots & local play only. Ranked and accounts need the Node server.';

  var stubError = function (message) {
    var error = new Error(message);
    error.status = 404;
    return Promise.reject(error);
  };

  window.API = {
    register: function () { return stubError('Accounts are disabled in the static demo.'); },
    login: function () { return stubError('Accounts are disabled in the static demo.'); },
    logout: function () { return Promise.resolve({ ok: true }); },
    me: function () { return stubError('No server in static mode.'); },
    leaderboard: function () { return Promise.resolve({ players: [], onlineCount: 0, you: null }); },
    history: function () { return stubError('No games in static mode.'); },
    joinQueue: function () { return stubError('Ranked is disabled in the static demo.'); },
    queueStatus: function () { return Promise.resolve({ matched: null, queue: null }); },
    leaveQueue: function () { return Promise.resolve({ ok: true }); },
    game: function () { return stubError('Ranked is disabled in the static demo.'); },
    move: function () { return stubError('Ranked is disabled in the static demo.'); },
    resign: function () { return stubError('Ranked is disabled in the static demo.'); },
    draw: function () { return stubError('Ranked is disabled in the static demo.'); }
  };

  document.addEventListener('DOMContentLoaded', function () {
    var banner = document.createElement('div');
    banner.className = 'static-banner';
    banner.textContent = BANNER_TEXT;
    document.body.appendChild(banner);

    var guestBtn = document.getElementById('guestBtn');
    if (guestBtn) guestBtn.click();
  });
})();