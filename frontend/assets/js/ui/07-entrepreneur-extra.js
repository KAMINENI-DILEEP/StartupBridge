/* --------------------------------------------------------------------------
   SECTION: 07-entrepreneur-extra.js
   -------------------------------------------------------------------------- */
// 07-entrepreneur-extra.js - split from app.js (source lines 5984-6446).

// Screen 22: Documents / Data Room
function screenDataRoom() {
  const docs = state.documents;
  return `
    <div class="page-header">
      <div>
        <h1>Documents & Virtual Data Room</h1>
        <p>Store, manage, and share confidential investment documents with granular privacy.</p>
      </div>
      ${state.user.role === 'ENTREPRENEUR' ? '<button class="btn primary" onclick="openUploadDocModal()">+ Upload Document</button>' : ''}
    </div>

    ${docs.length ? `
      <div class="grid grid-4">
        ${docs.map(d => `
          <div class="panel">
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <span class="pill ${d.visibility === 'PUBLIC' ? 'success' : 'purple'}">${esc(d.visibility || '—')}</span>
              <small class="text-muted">${d.size || ''}</small>
            </div>
            <div style="font-size: 32px; margin: 10px 0;">📄</div>
            <b style="font-size: 14px; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(d.name)}</b>
            <p class="text-muted" style="font-size: 11px; margin: 4px 0 14px;">${esc(d.startupName || '')} · ${esc(d.type || '')} · ${d.date || ''}</p>

            <div class="flex gap-2">
              <button class="btn sm secondary w-full" onclick="window.open('${esc(d.fileUrl || '#')}', '_blank')">View</button>
            </div>
          </div>
        `).join('')}
      </div>
    ` : `
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 38px; margin-bottom: 12px;">📁</div>
        <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">No documents yet</h3>
        <p class="text-muted" style="font-size: 13px; max-width: 460px; margin: 0 auto; line-height: 1.6;">Upload PDF documents to your data room to share with investors during due diligence.</p>
      </div>
    `}
  `;
}

function openUploadDocModal() {
  const isEnt = state.user.role === 'ENTREPRENEUR';
  const s = state.startups[0];
  if (!isEnt || !s) {
    toast('Only the startup entrepreneur can upload documents.');
    return;
  }
  openModal('Upload Document to Data Room', `
    <form id="uploadDocForm" onsubmit="uploadDocument(event)">
      <div class="input-group" style="margin-bottom: 12px;"><label class="input-label">Category</label><input class="input" id="docType" placeholder="e.g. Financials / Legal" required></div>
      <div class="input-group" style="margin-bottom: 12px;">
        <label class="input-label">Visibility</label>
        <select class="select" id="docVisibility">
          <option value="PUBLIC">PUBLIC</option>
          <option value="PRIVATE" selected>PRIVATE (VDR Only)</option>
        </select>
      </div>
      <div class="panel" style="border: 2px dashed var(--border-color); text-align: center; padding: 24px; margin-bottom: 16px;">
        <label style="cursor: pointer; display: block;">
          <i style="font-size: 24px;">📄</i>
          <p style="font-size: 12px; margin-top: 6px;">Select PDF file (Max 5MB)</p>
          <input type="file" id="docFile" accept="application/pdf" style="display: none;" required>
        </label>
      </div>
      <button class="btn primary big w-full" id="docSubmitBtn">Upload to Data Room</button>
    </form>
  `);
}

async function uploadDocument(e) {
  e.preventDefault();
  const s = state.startups[0];
  const file = document.getElementById('docFile').files[0];
  const type = document.getElementById('docType').value;
  const visibility = document.getElementById('docVisibility').value;
  const btn = document.getElementById('docSubmitBtn');
  if (!file) { toast('Please choose a PDF file.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Uploading...'; }

  const fd = new FormData();
  fd.append('startupId', s.id);
  fd.append('type', type);
  fd.append('visibility', visibility);
  fd.append('file', file);

  try {
    const res = await api('/documents/upload', { method: 'POST', body: fd });
    toast('Document uploaded to data room!');
    await sbLoadDocuments();
    closeModal();
    render();
    return res;
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not upload document.'));
    if (btn) { btn.disabled = false; btn.textContent = 'Upload to Data Room'; }
  }
}

// Screen 23: Funding Calculator
// Screen 25: Saved Items / Bookmarks
function screenSavedItems() {
  const investorsTab = state.activeSavedTab === 'investors';
  const list = investorsTab ? state.investors : state.startups;
  return `
    <div class="page-header">
      <div>
        <h1>Saved Items & Bookmarks</h1>
        <p>Investor profiles and startup records saved on your account.</p>
      </div>
    </div>

    <div class="sub-tabs-nav">
      <button class="sub-tab-btn ${investorsTab ? 'active' : ''}" onclick="state.activeSavedTab='investors'; render();">Investors (${state.investors.length})</button>
      <button class="sub-tab-btn ${!investorsTab ? 'active' : ''}" onclick="state.activeSavedTab='startups'; render();">My Startups (${state.startups.length})</button>
    </div>

    ${list.length === 0 ? `
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 36px; margin-bottom: 10px;">${investorsTab ? '🔍' : '🚀'}</div>
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 6px;">${investorsTab ? 'No investor records yet' : 'No startups yet'}</h3>
        <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">${investorsTab ? 'Explore the investor directory to review profiles.' : 'Create your startup profile to start fundraising.'}</p>
        <button class="btn primary" onclick="navigate(${investorsTab ? "'investors'" : "'mystartup'"})">${investorsTab ? 'Explore Investors' : 'Create Startup'}</button>
      </div>
    ` : `
      <div class="grid grid-3">
        ${list.map(i => investorsTab ? `
          <div class="panel">
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <b style="font-size: 15px;">${esc(i.name)}</b>
            </div>
            <p class="text-muted" style="font-size: 12px; margin-bottom: 14px;">${esc(i.industries)}</p>
            <button class="btn sm primary w-full" onclick="viewInvestorProfile(${i.id})">View Profile</button>
          </div>
        ` : `
          <div class="panel">
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <b style="font-size: 15px;">${esc(i.name)}</b>
              <span class="pill ${i.status === 'APPROVED' ? 'success' : i.status === 'REJECTED' ? 'danger' : 'warning'}">${esc(i.status)}</span>
            </div>
            <button class="btn sm primary w-full" onclick="navigate('mystartup')">Open Startup</button>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

// Screen 26: Notifications
function screenNotifications() {
  return `
    <div class="page-header">
      <div>
        <h1>Notifications & Alerts</h1>
        <p>Real-time platform updates on pitch views, requests, and review updates.</p>
      </div>
      <div class="flex gap-2">
        ${state.notifications.filter(n => !n.read).length ? '<button class="btn ghost sm" onclick="markAllNotificationsRead()">Mark All Read</button>' : ''}
        ${state.notifications.length ? '<button class="btn ghost sm" onclick="clearAllNotifications(this)">Clear Notifications</button>' : ''}
      </div>
    </div>

    <div class="flex flex-col gap-3">
      ${state.notifications.map((n, i) => `
        <div class="panel" style="padding: 16px 20px; background: ${n.read ? 'var(--bg-surface)' : 'var(--color-primary-light)'}; cursor: pointer;" onclick="openNotificationByIndex(${i})">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-3">
              <div class="brand-logo-icon" style="width: 36px; height: 36px; font-size: 16px;">🔔</div>
              <div>
                <b style="font-size: 14px; display: block;">${esc(n.title)}</b>
                ${n.desc ? `<p class="text-secondary" style="font-size: 12px; margin-top: 2px;">${esc(n.desc)}</p>` : ''}
              </div>
            </div>
            <small class="text-muted">${n.time}</small>
          </div>
        </div>
      `).join('') || '<p class="text-muted" style="font-size: 13px;">No notifications yet.</p>'}
    </div>
  `;
}

function sidebarNotificationsContent() {
  const unread = state.notifications.filter(notification => !notification.read).length;
  return `
    <div class="sidebar-notification-modal">
      <div class="flex items-center justify-between gap-3" style="margin-bottom: 14px;">
        <p class="text-muted" style="margin: 0;">${unread} unread notification${unread === 1 ? '' : 's'}</p>
        ${unread ? '<button type="button" class="btn ghost sm" data-sidebar-notification-action="mark-all">Mark all as read</button>' : ''}
      </div>
      <div class="sidebar-notification-list">
        ${state.notifications.map((notification, index) => `
          <button type="button" class="sidebar-notification-row${notification.read ? '' : ' is-unread'}" data-sidebar-notification-index="${index}">
            <span class="sidebar-notification-icon">${iconSvg('bell')}</span>
            <span class="sidebar-notification-copy">
              <strong>${esc(notification.title)}</strong>
              ${notification.desc ? `<small>${esc(notification.desc)}</small>` : ''}
              <small>${esc(notification.time || 'Just now')}</small>
            </span>
            ${notification.read ? '' : '<span class="sidebar-notification-unread" aria-label="Unread"></span>'}
          </button>
        `).join('') || '<p class="text-muted" style="padding: 20px 4px;">You’re all caught up.</p>'}
      </div>
      <button type="button" class="btn secondary sm w-full" onclick="closeModal(); navigate('notifications')">View all notifications</button>
    </div>
  `;
}

function refreshSidebarNotificationsModal() {
  const body = document.getElementById('sidebarNotificationsBody');
  if (body) body.innerHTML = sidebarNotificationsContent();
}

async function openSidebarNotifications() {
  openModal('Notifications', '<div id="sidebarNotificationsBody" class="sidebar-notification-modal"><p class="text-muted">Loading notifications…</p></div>');
  try {
    await sbLoadNotifications();
    refreshSidebarNotificationsModal();
  } catch (error) {
    const body = document.getElementById('sidebarNotificationsBody');
    if (body) body.innerHTML = `<p class="text-muted">Could not load notifications. ${esc(error.message || 'Please try again.')}</p>`;
    toast('⚠️ ' + (error.message || 'Could not load notifications.'));
  }
}

/**
 * Clears every notification belonging to the authenticated user.
 * The backend deletes only this user's rows, so other accounts are unaffected.
 */
let clearNotificationsBusy = false;

async function clearAllNotifications(btn) {
    if (clearNotificationsBusy) {
        return;
    }

    if (!confirm('Clear all notifications? New notifications will still appear as they happen.')) {
        return;
    }

    clearNotificationsBusy = true;

    if (btn) {
        btn.disabled = true;
    }

    try {
        await api('/notifications', { method: 'DELETE' });
        await sbLoadNotifications();
        render();
        toast('Notifications cleared.');
    } catch (err) {
        toast('⚠️ ' + ((err && err.message) || 'Could not clear notifications.'));
    } finally {
        clearNotificationsBusy = false;

        if (btn) {
            btn.disabled = false;
        }
    }
}

function notificationTarget(n) {
  if(['teams','validation','teamchat'].includes(n.targetType)){
    if(n.targetType==='teamchat'){cpRoom=Number(n.targetId);cpPeer=0;sbMobileChatOpen=true}if(n.targetType==='teams'){sbTeamTab='invites';sbInviteDir='received'}
    return n.targetType;
  }
  const role = state.user && state.user.role;
  const t = (n.targetType || '').toLowerCase();
  const id = n.targetId;
  if (t === 'requests' || t === 'investment-request') {
    return role === 'INVESTOR' ? 'startup-requests' : 'requests';
  }
  if (t === 'messages') {
    if (id != null) state.activeChatRoom = id;
    return 'messages';
  }
  if (t === 'startups') {
    if (role === 'INVESTOR') return 'startups';
    if (role === 'ADMIN') return 'admin-startups';
    return 'my-startups';
  }
  if (t==='approval'||t==='originality')return role==='ADMIN'?'originality':'mystartup';
  if(t==='mystartup'){state.founderSelection=Number(id);return 'mystartup';}
  if(t==='watchlist')return 'watchlist';
  if (t === 'support') return role === 'ADMIN' ? 'admin-support' : 'my-support';
  if (t === 'profile') return 'profile';
  return null;
}

async function openNotification(n) {
  try {
    await sbMarkNotificationRead(n.id);
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not mark notification as read.'));
  }
  if ((n.targetType || '').toLowerCase() === 'messages') {
    try { await sbLoadRooms(); } catch (err) {
      toast('⚠️ ' + (err.message || 'Could not refresh messages.'));
    }
  }
  const view = notificationTarget(n);
  if (view) navigate(view);
  else render();
}

function openNotificationByIndex(i) {
  const n = state.notifications[i];
  if (!n) return;
  openNotification(n);
}

async function markNotificationRead(id) {
  try {
    await sbMarkNotificationRead(id);
    render();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not mark notification as read.'));
  }
}

async function markAllNotificationsRead() {
  try {
    await sbMarkAllNotificationsRead();
    if (document.getElementById('sidebarNotificationsBody')) refreshSidebarNotificationsModal();
    else render();
    toast('All notifications marked as read.');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not update notifications.'));
  }
}

// Screen 27: Activity / Feed
function screenFeed() {
  const items = [];
  state.notifications.forEach(n => items.push({
    icon: '🔔',
    badge: 'Platform',
    time: n.time,
    title: n.title,
    desc: ''
  }));
  state.requests.forEach(r => {
    const isInv = state.user.role === 'INVESTOR';
    items.push({
      icon: r.status === 'ACCEPTED' ? '🤝' : r.status === 'REJECTED' ? '✖️' : '📨',
      badge: r.status,
      time: r.date,
      title: isInv ? ('Request for ' + r.startupName) : ('Request from ' + r.investorName + ' for ' + r.startupName),
      desc: '₹' + money(r.amount) + ' · ' + (r.equity != null ? r.equity + '% equity' : 'equity TBD')
    });
  });

  return `
    <div class="page-header">
      <div>
        <h1>Community Activity & Feed</h1>
        <p>Your platform events — notifications, investment requests, and deal milestones.</p>
      </div>
    </div>

    <div class="flex flex-col gap-4" style="max-width: 800px; margin: 0 auto;">
      ${items.length === 0 ? `
        <div class="panel text-center" style="padding: 48px 20px;">
          <div style="font-size: 34px; margin-bottom: 10px;">🌐</div>
          <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 6px;">No activity yet</h3>
          <p class="text-muted" style="font-size: 13px; max-width: 420px; margin: 0 auto; line-height: 1.6;">Investment requests, notifications, and deal milestones will appear here as you engage on the platform.</p>
        </div>
      ` : items.map(it => `
        <div class="panel">
          <div class="flex items-center justify-between" style="margin-bottom: 12px;">
            <div class="flex items-center gap-3">
              <div class="brand-logo-icon" style="width: 40px; height: 40px; font-size: 16px;">${it.icon}</div>
              <div>
                <b style="font-size: 14px; display: block;">${esc(it.title)}</b>
                <small class="text-muted">${it.time}</small>
              </div>
            </div>
            <span class="pill primary">${esc(it.badge)}</span>
          </div>
          ${it.desc ? `<p class="text-secondary" style="font-size: 13px; line-height: 1.7;">${esc(it.desc)}</p>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}



