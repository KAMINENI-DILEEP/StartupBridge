/* --------------------------------------------------------------------------
   SECTION: 06-search-ai-admin-support.js
   -------------------------------------------------------------------------- */
// 06-search-ai-admin-support.js - split from data.js (source lines 977-1098).
// ---------------------------------------------------------------------------
// Semantic search
// ---------------------------------------------------------------------------
async function sbSearch(q) {
  return api('/search?q=' + encodeURIComponent(q));
}

async function sbSearchParse(q) {
  return api('/search/parse?q=' + encodeURIComponent(q));
}

async function sbVerifyStartup(id, verificationStatus, expected) {
  const body = Object.assign({ verificationStatus }, expected || {});
  const d = await api('/admin/verification/startups/' + id, {
    method: 'POST', body: JSON.stringify(body)
  });
  await tryReload('admin startups', sbLoadAdminStartups);
  return d;
}

async function sbVerifyUser(id, verificationStatus) {
  const d = await api('/admin/verification/users/' + id, {
    method: 'POST', body: JSON.stringify({ verificationStatus })
  });
  await tryReload('investors', sbLoadInvestors);
  return d;
}

// ---------------------------------------------------------------------------
// Support Messages — centralized ticket system (landing + portals -> admin)
// ---------------------------------------------------------------------------
const SUPPORT_CATEGORIES = [
  'Account & Login',
  'Password / Authentication',
  'Startup',
  'Investor',
  'Messaging',

  'AI Features',
  'Technical Issue',
  'Report a Problem',
  'Other'
];

async function sbSupportPublic(payload) {
  return api('/support/public', { method: 'POST', body: JSON.stringify(payload) });
}

async function sbSupportCreate(subject, category, message, source) {
  return api('/support/tickets', { method: 'POST', body: JSON.stringify({ subject, category, message, source }) });
}

async function sbSupportMy() {
  try {
    const list = await api('/support/my');
    state.supportTickets = list || [];
    return state.supportTickets;
  } catch (e) {
    state.supportTickets = [];
    return [];
  }
}

async function sbSupportDetail(ticketNumber) {
  return api('/support/' + encodeURIComponent(ticketNumber));
}

async function sbSupportReply(ticketNumber, message) {
  return api('/support/' + encodeURIComponent(ticketNumber) + '/reply', { method: 'POST', body: JSON.stringify({ message }) });
}

async function sbAdminSupportList(params) {
  const q = new URLSearchParams(params || {}).toString();
  return api('/admin/support/messages' + (q ? '?' + q : ''));
}

async function sbAdminSupportSummary() {
  return api('/admin/support/summary');
}

async function sbAdminSupportDetail(ticketNumber) {
  return api('/admin/support/messages/' + encodeURIComponent(ticketNumber));
}

async function sbAdminSupportReply(ticketNumber, message) {
  return api('/admin/support/messages/' + encodeURIComponent(ticketNumber) + '/reply', { method: 'POST', body: JSON.stringify({ message }) });
}

async function sbAdminSupportStatus(ticketNumber, status) {
  return api('/admin/support/messages/' + encodeURIComponent(ticketNumber) + '/status', { method: 'PATCH', body: JSON.stringify({ status }) });
}

async function sbAdminSupportDelete(ticketNumber) {
  return api('/admin/support/messages/' + encodeURIComponent(ticketNumber), { method: 'DELETE' });
}


