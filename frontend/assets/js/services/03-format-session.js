/* --------------------------------------------------------------------------
   SECTION: 03-format-session.js
   -------------------------------------------------------------------------- */
// 03-format-session.js - split from data.js (source lines 301-411).
// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------
function prettyDate(d) {
  if (!d) return '';
  try {
    const dt = typeof d === 'string' ? new Date(d.endsWith('Z') ? d : d + (d.includes('T') ? '' : 'T00:00:00')) : new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    const diff = Date.now() - dt.getTime();
    const m = Math.round(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return m + 'm ago';
    const h = Math.round(m / 60);
    if (h < 24) return h + 'h ago';
    const days = Math.round(h / 24);
    if (days === 1) return 'Yesterday';
    if (days < 7) return days + 'd ago';
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch (e) { return ''; }
}

function prettyTime(d) {
  if (!d) return '';
  try {
    const dt = new Date(d.endsWith('Z') ? d : d);
    if (isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  } catch (e) { return ''; }
}

function prettyDateTime(d) {
  if (!d) return 'TBD';
  try {
    const dt = new Date(d.endsWith('Z') ? d : d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) +
      ', ' + dt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  } catch (e) { return String(d); }
}

function initials(name) {
  const parts = String(name || 'U').trim().split(/\s+/);
  return ((parts[0] && parts[0][0]) || '') + ((parts[1] && parts[1][0]) || '');
}

function emptyList(label) {
  return `
    <div class="panel text-center" style="padding: 56px 20px;">
      <div style="font-size: 38px; margin-bottom: 12px;">🗂️</div>
      <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">${esc(label)}</h3>
      <p class="text-muted" style="font-size: 13px;">No records found yet. New entries you create will appear here automatically.</p>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Session / Auth
// ---------------------------------------------------------------------------
async function sbCheckMobile(mobile) {
  const m = String(mobile || '').trim();
  const d = await api('/auth/check-mobile?mobile=' + encodeURIComponent(m));
  return { available: !!d.available, valid: !!d.valid, message: d.message || '' };
}

async function sbLogin(identifier, password, role) {
  const payload = { identifier, password };
  if (role === 'ENTREPRENEUR' || role === 'INVESTOR' || role === 'ADMIN' || role === 'STUDENT') payload.role = role;
  const d = await api('/auth/login', { method: 'POST', body: payload });
  state.user = mapUser(d);
  await sbFillContext();
  return d;
}

async function sbRegister(name, mobileNumber, email, password, role) {
  const d = await api('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, mobileNumber, email, password, role })
  });
  if(d.authenticated===false&&d.registered===true)return d;
  state.user = mapUser(d);
  await sbFillContext();
  return d;
}

async function sbLogout(options) {
  try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
  sbDisconnectSSE();
  clearAuthState();
  if (options && options.selectRole) navigateTo('#select-role', { replace: true });
  else navigateTo('#home', { replace: true, scrollTop: true });
}

// Permanently delete the authenticated account (cascade cleanup on the backend) —
// requires the current password as a confirmation step — then wipe the client
// session and return to the public landing page.
async function sbDeleteAccount(password) {
  if (!state.user || !['ENTREPRENEUR', 'INVESTOR'].includes(state.user.role)) {
    throw new Error('Account deletion is only available to entrepreneur and investor accounts.');
  }
  await api('/auth/account', { method: 'DELETE', body: JSON.stringify({ password: password || '' }) });
  clearAuthState();
  navigateTo('#home', { replace: true, scrollTop: true });
}

async function restoreSession() {
  try {
    const me = await api('/auth/me');
    if (me && me.authenticated) {
      state.user = mapUser(me);
      await sbFillContext();
      return true;
    }
  } catch (e) { /* not authenticated; stay public */ }
  return false;
}



