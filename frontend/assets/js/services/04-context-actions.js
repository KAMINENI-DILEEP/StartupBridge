/* --------------------------------------------------------------------------
   SECTION: 04-context-actions.js
   -------------------------------------------------------------------------- */
// 04-context-actions.js - split from data.js (source lines 412-781).
// ---------------------------------------------------------------------------
// Context loader — populates every state repository from real APIs by role.
// Each load is isolated so one failing endpoint never blocks the rest.
// ---------------------------------------------------------------------------
async function sbFillContext() {
  const role = state.user && state.user.role;

  if(role==='STUDENT'){
    const user=state.user;
    try {user.checkID=await api("/campus/identity/status")}catch(e){user.checkID={error:e.message}}
    if(user.checkID.record?.outcome!=="APPROVED")return;
    await Promise.allSettled([sbLoadNotifications(),sbLoadPreferences(),sbSupportMy(),loadStudentDetails(user)]);
    return;
  }
  const tryLoad = async (name, fn) => {
    try { await fn(); } catch (e) { window.sbDebug('Context load "' + name + '" failed:', e.message); }
  };

  const common = Promise.all([
    tryLoad('notifications', sbLoadNotifications),
    tryLoad('preferences', sbLoadPreferences),

    tryLoad('conversations', sbLoadRooms),
    tryLoad('documents', sbLoadDocuments)
  ]);

  if (role === 'ENTREPRENEUR') {
    await Promise.all([
      tryLoad('startups', sbLoadStartups),
      tryLoad('requests', sbLoadRequests),
      tryLoad('investors', sbLoadInvestors),

      tryLoad('support', sbSupportMy)
    ]);
  } else if (role === 'ADMIN') {
    await Promise.all([
      tryLoad('admin startups', sbLoadAdminStartups),
      tryLoad('admin overview', sbLoadAdminOverview),
      tryLoad('admin audit', sbLoadAdminAudit),
      tryLoad('investors', sbLoadInvestors),
      tryLoad('support summary', async () => { state.supportSummary = await sbAdminSupportSummary(); })
    ]);
  } else if (role === 'INVESTOR') {
    await Promise.all([
      tryLoad('startups', sbLoadStartups),
      tryLoad('requests', sbLoadRequests),
      tryLoad('investors', sbLoadInvestors),
      tryLoad('support', sbSupportMy)
    ]);
  }

  await common;
  sbConnectSSE();
}

async function sbLoadNotifications() {
  const d = await api('/notifications');
  state.notifications = (d.items || []).map(mapNotification);
  state.stats.unread = d.unread || 0;
  return state.notifications;
}

async function sbLoadPreferences() {
  const d = await api('/preferences');
  state.preferences = d || null;
  return state.preferences;
}

async function sbSaveProfileVisibility(profileVisibility) {
  const d = await api('/preferences/profile-visibility', {
    method: 'PUT',
    body: JSON.stringify({ profileVisibility })
  });
  state.preferences = d;
  return d;
}

async function sbSavePrivacyPreferences(payload) {
  const d = await api('/preferences/privacy', { method: 'PUT', body: JSON.stringify(payload) });
  state.preferences = d;
  return d;
}

async function sbSaveNotificationPreferences(payload) {
  const d = await api('/preferences/notifications', { method: 'PUT', body: JSON.stringify(payload) });
  state.preferences = d;
  return d;
}

async function sbLoadStartups() {
  const isInv = state.user.role === 'INVESTOR';
  const list = await api('/startups?page=0&size=100');
  state.startups = (list || []).map(mapStartup);
  if (isInv) {
    state.stats.approvedStartups = state.startups.length;
  }
  return state.startups;
}

async function sbLoadRequests() {
  const list = await api('/requests');
  state.requests = (list || []).map(mapRequest);
  state.stats.pendingRequests = state.requests.filter(r => r.status === 'PENDING').length;
  state.stats.acceptedRequests = state.requests.filter(r => r.status === 'ACCEPTED').length;
  return state.requests;
}

async function sbGetEligibleMembers() {
  return api('/messaging/eligible-members');
}

async function sbLoadInvestors() {
  const list = await api('/investors?page=0&size=100');
  state.investors = (list || []).map(mapInvestor);
  return state.investors;
}

async function sbLoadRooms() {
  const list = await api('/messaging/conversations');
  state.chatThreads = (list || []).map(mapRoom);
  if (typeof refreshMessagesBadge === 'function') refreshMessagesBadge();
  return state.chatThreads;
}

async function sbLoadRoomsWithMessages() {
  const list = await api('/messaging/conversations');
  const rooms = (list || []).map(mapRoom);
  await Promise.all(rooms.map(async (room) => {
    try {
      const data = await api('/messaging/conversations/' + room.id + '/messages?limit=100');
      room.messages = (data.messages || []).map(mapMessage);
      room.messagesLoaded = true;
      room.hasMore = !!data.hasMore;
      room.unread = Number(data.unread || 0);
      if (room.messages.length) {
        const last = room.messages[room.messages.length - 1];
        room.lastMsg = last.text || last.attachmentName || '';
        room.lastMsgAt = last.createdAt;
        room.lastMsgMine = !!last.mine;
        room.time = last.time;
      }
    } catch (e) {
      room.messages = [];
      room.messagesLoaded = false;
    }
  }));
  state.chatThreads = rooms;
  return rooms;
}

async function sbOpenRoomWithUser(userId) {
  const d = await api('/messaging/conversations', { method: 'POST', body: JSON.stringify({ userId: String(userId) }) });
  return mapRoom(d);
}



async function sbLoadDocuments() {
  const list = await api('/documents');
  state.documents = (list || []).map(dd => ({
    id: dd.id,
    startupId: dd.startupId,
    startupName: dd.startupName,
    name: dd.fileName || 'Document',
    type: dd.type || '',
    size: dd.fileSize ? formatSize(dd.fileSize) : '',
    date: prettyDate(dd.createdAt),
    visibility: dd.visibility || 'PRIVATE',
    fileUrl: dd.fileUrl || ''
  }));
  return state.documents;
}

function formatSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}

// ---------------------------------------------------------------------------
// Admin context
// ---------------------------------------------------------------------------
async function sbLoadAdminStartups() {
  const list = await api('/admin/startups?status=ALL&page=0&size=200');
  state.startups = (list || []).map(mapStartup);
  return state.startups;
}

async function sbLoadAdminOverview() {
  const d = await api('/admin/overview');
  state.stats = Object.assign({}, state.stats, d || {});
  return d;
}

async function sbLoadAdminAudit() {
  const list = await api('/admin/audit');
  state.auditLogs = (list || []).map(mapAudit);
  return state.auditLogs;
}

// ---------------------------------------------------------------------------
// Actions — real writes to the backend
// ---------------------------------------------------------------------------
async function sbCreateStartup(payload) {
  const d = await api('/startups', { method: 'POST', body: JSON.stringify(payload) });
  await tryReload('startups', () => state.user.role === 'ENTREPRENEUR' ? sbLoadStartups() : sbLoadAdminStartups());
  return d;
}

async function sbDeleteStartup(id) {
  const d = await api('/startups/' + id, { method: 'DELETE' });
  await tryReload('startups', () => state.user.role === 'ENTREPRENEUR' ? sbLoadStartups() : sbLoadAdminStartups());
  return d;
}

async function sbUpdateStartup(id, payload) {
  const d = await api('/startups/' + id, { method: 'PUT', body: JSON.stringify(payload) });
  await tryReload('startups', () => state.user.role === 'ENTREPRENEUR' ? sbLoadStartups() : sbLoadAdminStartups());
  return d;
}

async function sbSubmitStartup(id) {
  const d = await api('/startups/' + id + '/submit', { method: 'POST' });
  await tryReload('startups', sbLoadStartups);
  return d;
}

async function sbSendInterest(startupId, payload) {
  const d = await api('/startups/' + startupId + '/interest', { method: 'POST', body: JSON.stringify(payload) });
  await Promise.all([sbLoadNotifications(), tryReload('requests', sbLoadRequests)]);
  return d;
}

async function sbDecideRequest(id, decision) {
  const d = await api('/requests/' + id + '/' + decision + '?version=' + offerVersion(id), { method: 'POST' });
  await Promise.all([sbLoadRequests(), sbLoadNotifications(), tryReload('conversations', sbLoadRooms)]);
  return d;
}

async function sbAdminModerate(id, status, expectedStatus) {
  let path = '/admin/startups/' + id + '?status=' + encodeURIComponent(status);
  if (expectedStatus) path += '&expectedStatus=' + encodeURIComponent(expectedStatus);
  const d = await api(path, { method: 'PATCH' });
  await Promise.all([tryReload('admin startups', sbLoadAdminStartups), sbLoadNotifications()]);
  return d;
}

async function sbAdminDeleteStartup(id, expectedStatus) {
  let path = '/admin/startups/' + id;
  if (expectedStatus) path += '?expectedStatus=' + encodeURIComponent(expectedStatus);
  const d = await api(path, { method: 'DELETE' });
  await tryReload('admin startups', sbLoadAdminStartups);
  return d;
}

async function sbSendMessage(roomId, text, opts = {}) {
  const body = { message: text };
  if (opts.replyTo) body.replyTo = String(opts.replyTo);
  if (opts.clientMessageId) body.clientMessageId = opts.clientMessageId;
  if (opts.type) body.type = opts.type;
  if (opts.payload) body.payload = opts.payload;
  const d = await api('/messaging/conversations/' + roomId + '/messages', {
    method: 'POST',
    body: JSON.stringify(body)
  });
  return d;
}

function sbSendMessageFile(roomId, file, opts = {}, onProgress) {
  return new Promise(function (resolve, reject) {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append('file', file);
    if (opts.message) fd.append('message', opts.message);
    if (opts.replyTo) fd.append('replyTo', String(opts.replyTo));
    if (opts.clientMessageId) fd.append('clientMessageId', opts.clientMessageId);
    xhr.open('POST', API + '/messaging/conversations/' + roomId + '/messages');
    xhr.withCredentials = true;
    xhr.upload.onprogress = function (event) {
      if (typeof onProgress !== 'function') return;
      if (!event.lengthComputable) {
        onProgress(0);
        return;
      }
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = function () {
      reject(new Error('Unable to reach the server. Please make sure the backend is running at ' + API));
    };
    xhr.onabort = function () {
      reject(new Error('Upload cancelled.'));
    };
    xhr.onload = function () {
      let data = {};
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch (err) {
        data = { error: xhr.responseText || ('HTTP ' + xhr.status) };
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(data.error || 'Upload failed (' + xhr.status + ')'));
        return;
      }
      if (typeof onProgress === 'function') onProgress(100);
      resolve(data);
    };
    xhr.send(fd);
  });
}

async function sbEditMessage(roomId, messageId, text) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId, {
    method: 'PATCH', body: JSON.stringify({ message: text })
  });
}

async function sbReactMessage(roomId, messageId, emoji) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId + '/reactions', {
    method: 'POST', body: JSON.stringify({ emoji })
  });
}

async function sbPinMessage(roomId, messageId) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId + '/pin', {
    method: 'POST'
  });
}

async function sbSaveMessage(roomId, messageId) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId + '/save', {
    method: 'POST'
  });
}

async function sbForwardMessage(messageId, targetRoomId) {
  return api('/messaging/messages/' + messageId + '/forward', {
    method: 'POST', body: JSON.stringify({ roomId: String(targetRoomId) })
  });
}

async function sbReportMessage(roomId, messageId, reason) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId + '/report', {
    method: 'POST', body: JSON.stringify({ reason: reason || 'Inappropriate' })
  });
}

async function sbBlockUser(userId) {
  return api('/messaging/users/' + userId + '/block', { method: 'POST' });
}

async function sbUnblockUser(userId) {
  return api('/messaging/users/' + userId + '/block', { method: 'DELETE' });
}

async function sbUpdateRoomPrefs(roomId, prefs) {
  return api('/messaging/conversations/' + roomId + '/prefs', {
    method: 'PATCH', body: JSON.stringify(prefs)
  });
}

async function sbMarkRead(roomId) {
  return api('/messaging/conversations/' + roomId + '/read', { method: 'POST' });
}

async function sbSendTyping(roomId, typing) {
  return api('/messaging/conversations/' + roomId + '/typing', {
    method: 'POST', body: JSON.stringify({ typing: !!typing })
  });
}

async function sbSearchMessages(q) {
  return api('/messaging/search?q=' + encodeURIComponent(q));
}

async function sbRoomSearch(roomId, query) {
  return api('/messaging/conversations/' + roomId + '/search?q=' + encodeURIComponent(query || ''));
}

async function sbRoomAttachments(roomId) {
  return api('/messaging/conversations/' + roomId + '/attachments');
}

async function sbRoomDetails(roomId) {
  return api('/messaging/conversations/' + roomId + '/details');
}

async function sbDeleteMessage(roomId, messageId, scope) {
  return api('/messaging/conversations/' + roomId + '/messages/' + messageId + '?scope=' + encodeURIComponent(scope || 'me'), {
    method: 'DELETE'
  });
}

async function sbDeleteConversation(roomId) {
  return api('/messaging/conversations/' + roomId, { method: 'DELETE' });
}

async function sbLoadMessages(roomId, beforeId, limit) {
  let url = '/messaging/conversations/' + roomId + '/messages?limit=' + (limit || 30);
  if (beforeId) url += '&beforeId=' + beforeId;
  return api(url);
}

async function sbGetUserStatus(userId) {
  return api('/messaging/status/' + userId);
}

async function sbLoadSavedMessages() {
  return api('/messaging/saved');
}

async function sbMarkPresence() {
  return api('/messaging/presence', { method: 'POST' });
}



