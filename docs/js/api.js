/* ELO OVERDRIVE — tiny API client */
(function () {
  'use strict';

  async function request(path, options) {
    const opts = Object.assign({ credentials: 'same-origin', headers: {} }, options || {});
    if (opts.body && typeof opts.body !== 'string') {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    const response = await fetch('/api' + path, opts);
    let data = null;
    try { data = await response.json(); } catch (_) { data = null; }
    if (!response.ok) {
      const error = new Error((data && data.error) || 'Request failed.');
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  window.API = {
    request,
    register(username, password) {
      return request('/register', { method: 'POST', body: { username, password } });
    },
    login(username, password) {
      return request('/login', { method: 'POST', body: { username, password } });
    },
    logout() {
      return request('/logout', { method: 'POST' });
    },
    me() {
      return request('/me');
    },
    leaderboard() {
      return request('/leaderboard');
    },
    history() {
      return request('/history');
    },
    joinQueue(tc) {
      return request('/queue/join', { method: 'POST', body: { tc } });
    },
    queueStatus() {
      return request('/queue/status');
    },
    leaveQueue() {
      return request('/queue/leave', { method: 'POST' });
    },
    game(id) {
      return request('/game/' + encodeURIComponent(id));
    },
    move(id, move) {
      return request('/game/' + encodeURIComponent(id) + '/move', { method: 'POST', body: move });
    },
    resign(id) {
      return request('/game/' + encodeURIComponent(id) + '/resign', { method: 'POST' });
    },
    draw(id, action) {
      return request('/game/' + encodeURIComponent(id) + '/draw', { method: 'POST', body: { action } });
    }
  };
})();
