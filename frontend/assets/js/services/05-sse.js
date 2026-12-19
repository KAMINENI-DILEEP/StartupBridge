/* --------------------------------------------------------------------------
   SECTION: 05-sse.js
   -------------------------------------------------------------------------- */
// 05-sse.js - split from data.js (source lines 782-976).
// ---------------------------------------------------------------------------
// SSE — real-time messaging events (presence, new messages, typing, etc.)
// ---------------------------------------------------------------------------
let _messagingSSE = null;
let _sseRetryMs = 1000;
let _sseEverConnected = false;

function sbSetRealtimeState(connected) {
  if (typeof chatSetRealtimeConnected === 'function') {
    chatSetRealtimeConnected(connected);
    return;
  }
  const banner = document.getElementById('sbMsgRealtimeBanner');
  if (banner) banner.classList.toggle('show', !connected);
}

async function sbResyncMessaging() {
  try {
    const active = state.activeChatRoom;
    await sbLoadRooms();
    if (active) {
      const exists = (state.chatThreads || []).some(function (room) { return String(room.id) === String(active); });
      state.activeChatRoom = exists ? active : null;
    }
    if (state.view === 'messages') {
      if (typeof render === 'function') render();
      if (typeof chatEnsureActiveLoaded === 'function') setTimeout(chatEnsureActiveLoaded, 0);
    }
  } catch (err) {
    window.sbDebug('Messaging resync failed:', err && err.message);
  }
}

function sbConnectSSE() {
  if (!state.user || !state.user.id) return;
  if (_messagingSSE) { try { _messagingSSE.close(); } catch (_e) {} }
  const url = API.replace(/\/api$/, '') + '/api/messaging/events';
  _messagingSSE = new EventSource(url, { withCredentials: true });

  _messagingSSE.onopen = function () {
    const reconnected = _sseEverConnected;
    _sseEverConnected = true;
    _sseRetryMs = 1000;
    sbSetRealtimeState(true);
    if (reconnected) sbResyncMessaging();
    sbMarkPresence().catch(function () {});
  };

  function sseData(e) {
    try {
      const parsed = JSON.parse(e.data || '{}');
      let data = parsed && parsed.data !== undefined ? parsed.data : parsed;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (_err) { data = {}; }
      }
      return data || {};
    } catch (_x) {
      return {};
    }
  }

  _messagingSSE.addEventListener('presence', function (e) {
    try {
      const d = sseData(e);
      if (typeof chatHandlePresence === 'function') {
        chatHandlePresence(d.userId, d.online, d.lastSeen);
        return;
      }
      const room = (state.chatThreads || []).find(function (item) { return String(item.otherUserId) === String(d.userId); });
      if (room) {
        room.online = !!d.online;
        room.lastSeen = d.lastSeen || null;
      }
    } catch (_x) {}
  });

  _messagingSSE.addEventListener('message-new', function (e) {
    try {
      const d = sseData(e);
      if (d.message && typeof chatHandleIncoming === 'function') {
        chatHandleIncoming(d.roomId, d.message);
        return;
      }
      const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(d.roomId); });
      if (room && d.message) {
        const msg = mapMessage(d.message);
        if (!(room.messages || []).some(function (item) { return String(item.id) === String(msg.id); })) room.messages.push(msg);
      }
    } catch (_x) {}
  });

  _messagingSSE.addEventListener('message-update', function (e) {
    try {
      const d = sseData(e);
      if (d.message && typeof chatHandleUpdate === 'function') {
        chatHandleUpdate(d.roomId, d.message);
        return;
      }
      const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(d.roomId); });
      if (room && d.message) {
        const index = (room.messages || []).findIndex(function (item) { return String(item.id) === String(d.message.id); });
        if (index >= 0) room.messages[index] = mapMessage(d.message);
      }
    } catch (_x) {}
  });

  _messagingSSE.addEventListener('message-delete', function (e) {
    try {
      const d = sseData(e);
      if (typeof chatHandleDelete === 'function') {
        chatHandleDelete(d.roomId, d.messageId, d.scope, !!d.deletedForEveryone || String(d.scope || '').toUpperCase() === 'EVERYONE');
        return;
      }
      const room = (state.chatThreads || []).find(function (item) { return String(item.id) === String(d.roomId); });
      const message = room && (room.messages || []).find(function (item) { return String(item.id) === String(d.messageId); });
      if (message) message.deletedForEveryone = true;
    } catch (_x) {}
  });

  _messagingSSE.addEventListener('typing', function (e) {
    try {
      const d = sseData(e);
      if (typeof chatHandleTyping === 'function') {
        chatHandleTyping(d.roomId, d.userName, !!d.typing);
        return;
      }
      const indicator = document.getElementById('chatTypingIndicator');
      if (indicator) indicator.style.display = d.typing ? 'flex' : 'none';
    } catch (_x) {}
  });

  _messagingSSE.addEventListener('notification', function (e) {
    try { sbLoadNotifications(); } catch (_x) {}
    try {
      const d = sseData(e);
      if (d && d.kind === 'investment-request') {
        sbLoadRequests().then(function () {
          if (['requests', 'startup-requests', 'dashboard', 'messages'].includes(state.view)) render();
        }).catch(function () {});
        tryReload('conversations', sbLoadRooms);

      }
    } catch (_x) {}
  });

  _messagingSSE.onerror = function () {
    sbSetRealtimeState(false);
    try { _messagingSSE.close(); } catch (_x) {}
    _messagingSSE = null;
    setTimeout(function () {
      if (state.user && state.user.id) sbConnectSSE();
    }, _sseRetryMs);
    _sseRetryMs = Math.min(_sseRetryMs * 2, 30000);
  };
}

function sbDisconnectSSE() {
  if (_messagingSSE) { try { _messagingSSE.close(); } catch (_x) {} _messagingSSE = null; }
  _sseEverConnected = false;
  _sseRetryMs = 1000;
}



async function sbMarkNotificationRead(id) {
  await api('/notifications/' + id + '/read', { method: 'POST' });
  await sbLoadNotifications();
}

async function sbMarkAllNotificationsRead() {
  const items = state.notifications.filter(n => !n.read);
  const results = await Promise.allSettled(items.map(notification =>
    api('/notifications/' + notification.id + '/read', { method: 'POST' })
  ));
  await sbLoadNotifications();
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) throw new Error(failed + ' notification' + (failed === 1 ? '' : 's') + ' could not be marked as read.');
}

async function tryReload(name, fn) {
  try { await fn(); } catch (e) { window.sbDebug('Reload "' + name + '" failed:', e.message); }
}



