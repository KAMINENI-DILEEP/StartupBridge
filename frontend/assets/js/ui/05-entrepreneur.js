/* --------------------------------------------------------------------------
   SECTION: 05-entrepreneur.js
   -------------------------------------------------------------------------- */
// 05-entrepreneur.js - split from app.js (source lines 3047-4063).
// ==========================================================================
// 4. ENTREPRENEUR PAGES (Screens 11 to 27)
// ==========================================================================

// Screen 11: Entrepreneur Dashboard
function screenDashboard() {
  if (state.user.role === 'INVESTOR') return screenInvestorDashboard();
  if (state.user.role === 'ADMIN') return screenAdminDashboard();

  const my = state.startups[0] || null;
  const pending = state.requests.filter(r => r.status === 'PENDING').length;
  const accepted = state.requests.filter(r => r.status === 'ACCEPTED').length;
  const investorCount = state.investors.length;
  const unreadNotifs = state.notifications.filter(n => !n.read).length;

  const empty = !my;

  return `
    ${onboardingReminderBanner()}
    <div class="page-header">
      <div>
        <h1>Entrepreneur Dashboard</h1>
        <p>Here's what's happening with your startup and investor interactions today.</p>
      </div>
      <div class="flex gap-2">
        <button class="btn primary" onclick="openStartupModal()">+ Create / Edit Startup</button>
        <button class="btn secondary" onclick="navigate('requests')">Investment Requests (${state.requests.length})</button>
      </div>
    </div>

    <!-- 4 KPI Stat Cards with Trend Badges -->
    <div class="grid grid-4" style="margin-bottom: 24px;">
      <div class="kpi-card sb-rich-kpi sb-tone-blue">
        <div class="kpi-card-head"><span>MY STARTUP</span> <i>${iconSvg('startup')}</i></div>
        <div class="kpi-value">${my ? esc(my.name.length > 12 ? my.name.slice(0, 12) + '…' : my.name) : '—'}</div>
        <div class="kpi-trend" data-status="${esc(my?.status||'DRAFT')}">${my ? esc(my.status) : 'No startup yet'}</div>
      </div>
      <div class="kpi-card sb-rich-kpi sb-tone-amber">
        <div class="kpi-card-head"><span>INVESTMENT REQUESTS</span> <i>${iconSvg('requests')}</i></div>
        <div class="kpi-value">${state.requests.length}</div>
        <div class="kpi-trend positive">${pending} pending</div>
      </div>
      <div class="kpi-card sb-rich-kpi sb-tone-green">
        <div class="kpi-card-head"><span>ACCEPTED DEALS</span> <i>${iconSvg('verification')}</i></div>
        <div class="kpi-value">${accepted}</div>
        <div class="kpi-trend positive">conversations open</div>
      </div>
      <div class="kpi-card sb-rich-kpi sb-tone-purple">
        <div class="kpi-card-head"><span>EXPLORE INVESTORS</span> <i>${iconSvg('investors')}</i></div>
        <div class="kpi-value">${investorCount}</div>
        <div class="kpi-trend positive">available to connect</div>
      </div>
    </div>

    <!-- Startup status & recent activity -->
    <div class="grid grid-2-1" style="margin-bottom: 24px;">
      <div class="panel">
        <div class="flex items-center justify-between" style="margin-bottom: 16px;">
          <h3 style="font-size: 16px; font-weight: 800;">Startup Status</h3>
          ${my ? `<span class="pill ${requestStatusTone(my.status)}">${startupStatusLabel(my.status)}</span>` : ''}
        </div>
        ${empty ? `
          <div class="text-center" style="padding: 30px 16px;">
            <div style="font-size: 38px; margin-bottom: 10px;">${iconSvg('startup')}</div>
            <p class="text-secondary" style="margin-bottom: 16px;">You haven't created a startup yet. Create one to start receiving investment requests.</p>
            <button class="btn primary" onclick="openStartupModal()">Create Your Startup</button>
          </div>
        ` : `
          <div style="line-height: 1.9; font-size: 13px;">
            <div><b>Industry:</b> <span class="text-muted">${esc(my.industry)}</span></div>
            <div><b>Stage:</b> <span class="text-muted">${esc(my.stage)}</span></div>
            <div><b>Location:</b> <span class="text-muted">${esc(my.location)}</span></div>
            <div><b>Funding Required:</b> <span class="text-muted">₹${money(my.fundingRequired || 0)}</span></div>
            <div style="margin-top: 12px;">
              <button class="btn sm primary" onclick="navigate('mystartup')">View Startup Page →</button>
            </div>
          </div>
        `}
      </div>

      <div class="panel">
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">Recent Notifications</h3>
        <div class="flex flex-col gap-3">
          ${state.notifications.slice(0, 4).map(n => `
            <div class="flex items-center gap-3" style="padding-bottom: 10px; border-bottom: 1px solid var(--border-subtle);">
              <div class="brand-logo-icon" style="width: 32px; height: 32px; font-size: 13px;">${iconSvg(n.read?'documents':'bell')}</div>
              <div>
                <b style="font-size: 12px; display: block;">${esc(n.title)}</b>
                <small class="text-muted">${esc(n.time)}</small>
              </div>
            </div>
          `).join('') || '<p class="text-muted" style="font-size: 13px;">No notifications yet.</p>'}
          ${state.notifications.length ? `<button class="btn ghost sm w-full" onclick="navigate('notifications')">View All →</button>` : ''}
        </div>
      </div>
    </div>

    <!-- Top Investor Interest & Quick Actions -->
    <div class="panel">
      <div class="flex items-center justify-between" style="margin-bottom: 16px;">
        <h3 style="font-size: 16px; font-weight: 800;">Top Matched Investors</h3>
        <button class="btn ghost sm" onclick="navigate('investors')">View All Investors →</button>
      </div>
      <div class="grid grid-3">
        ${state.investors.slice(0, 3).map(inv => `
          <div class="panel" style="padding: 16px; background: var(--bg-surface-2);">
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <b style="font-size: 14px;">${esc(inv.name)}</b>
            </div>
            <p class="text-muted" style="font-size: 12px; margin-bottom: 8px;">${esc(inv.industries)}</p>
            <div class="flex items-center justify-between" style="margin-top: 12px;">
              <small class="text-muted">Ticket: ₹${money(inv.ticketMin)}</small>
              <button class="btn sm primary" onclick="viewInvestorProfile(${inv.id})">View Profile</button>
            </div>
          </div>
        `).join('') || '<p class="text-muted" style="font-size: 13px;">No investor accounts found yet.</p>'}
      </div>
    </div>
  `;
}

// Screen 12: My Profile
// Screen 12: My Profile (Entrepreneur, read-only; Edit opens the shared modal).
// ==========================================================================
// ADMIN PROFILE — administrator identity and contact details only.
// Entrepreneur and investor specific fields are intentionally not shown.
// ==========================================================================
function adminProfileValues() {
  const u = state.user || {};

  return {
    photoUrl: u.photoUrl || '',
    name: (u.name || '').trim(),
    email: (u.email || '').trim(),
    mobileNumber: (u.mobileNumber || u.phone || '').trim(),
    designation: (u.designation || u.title || '').trim(),
    organization: (u.company || u.organization || '').trim(),
    location: (u.location || '').trim(),
    bio: (u.bio || '').trim(),
    website: (u.website || '').trim(),
    linkedin: (u.linkedin || '').trim()
  };
}

function screenAdminProfile() {
  const v = adminProfileValues();
  const photoImg = v.photoUrl
    ? `<img src="${esc(v.photoUrl)}" class="investor-ref-portrait-img" alt="${esc(v.name)}" onerror="this.outerHTML='<div class=\'investor-ref-portrait-fallback\'>${esc((v.name || 'A')[0].toUpperCase())}</div>'">`
    : `<div class="investor-ref-portrait-fallback">${esc((v.name || 'A')[0].toUpperCase())}</div>`;

  return `
    <div class="page-header" style="margin-bottom: 24px;">
      <div>
        <h1>My Profile</h1>
        <p>Your administrator account details on StartupBridge.</p>
      </div>
      <button class="btn primary" onclick="openProfileForm('edit')">✏️ Edit Profile</button>
    </div>

    <div class="investor-ref-hero-card">
      <div style="display: flex; align-items: flex-start; gap: 24px; flex: 1; flex-wrap: wrap;">
        <div class="investor-ref-photo-box">${photoImg}</div>

        <div class="investor-ref-hero-center">
          <div class="investor-ref-name-row">
            <h1 class="investor-ref-name-heading">${esc(v.name || 'Administrator')}</h1>
            <span class="pill success">ADMIN</span>
          </div>

          <div class="investor-ref-designation">${esc(v.designation || 'Platform Administrator')}</div>
          <div class="investor-ref-organization">${esc(v.organization || 'StartupBridge')}</div>

          <div class="investor-ref-location">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            ${esc(v.location || '—')}
          </div>

          <div class="investor-ref-location" style="gap: 7px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
            <span class="investor-ref-email">${esc(v.email)}</span>
          </div>

          ${v.mobileNumber ? `
          <div class="investor-ref-location" style="gap: 7px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
            ${esc(v.mobileNumber)}
          </div>
          ` : ''}

          <div class="investor-ref-thesis">
            ${esc(v.bio || 'Administrator account for the StartupBridge platform.')}
          </div>
        </div>
      </div>

      <div class="investor-ref-hero-right">
        <div class="investor-ref-status-card">
          <div class="investor-ref-status-header">
            <div class="investor-ref-status-title-group">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A7DC6" stroke-width="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
              Access Level
            </div>
            <span class="investor-ref-yes-pill">ADMIN</span>
          </div>
          <div class="investor-ref-status-sla">Full administrative access to StartupBridge</div>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-top: 20px;">
      <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">Account Details</h3>
      <div class="grid grid-2" style="gap: 12px;">
        <div><small class="text-muted">Full Name</small><div style="font-size: 13px; font-weight: 600;">${esc(v.name || '—')}</div></div>
        <div><small class="text-muted">Email Address</small><div style="font-size: 13px; font-weight: 600;">${esc(v.email || '—')}</div></div>
        <div><small class="text-muted">Mobile Number</small><div style="font-size: 13px; font-weight: 600;">${esc(v.mobileNumber || '—')}</div></div>
        <div><small class="text-muted">Designation</small><div style="font-size: 13px; font-weight: 600;">${esc(v.designation || '—')}</div></div>
        <div><small class="text-muted">Organization</small><div style="font-size: 13px; font-weight: 600;">${esc(v.organization || '—')}</div></div>
        <div><small class="text-muted">Location</small><div style="font-size: 13px; font-weight: 600;">${esc(v.location || '—')}</div></div>
        <div><small class="text-muted">Website</small><div style="font-size: 13px; font-weight: 600;">${esc(v.website || '—')}</div></div>
        <div><small class="text-muted">LinkedIn</small><div style="font-size: 13px; font-weight: 600;">${esc(v.linkedin || '—')}</div></div>
      </div>
    </div>
  `;
}

/**
 * ADMIN profile form. Only identity and contact details are editable; no
 * startup, funding or investment fields are shown for an administrator.
 */
function adminProfileFieldsHtml() {
  const u = state.user || {};

  return `
        <h3 class="ob-sec">ADMINISTRATOR DETAILS</h3>
        <div class="ob-photo-row">
          <div class="ob-avatar" id="obAvatar">${u.photoUrl ? `<img src="${esc(u.photoUrl)}" alt="" onerror="this.remove()">` : '👤'}</div>
          <div>
            <button type="button" class="btn secondary sm" onclick="document.getElementById('obPhoto').click()">Upload Photo</button>
            <input type="file" id="obPhoto" accept="image/*" style="display:none;" onchange="onboardingPhotoChanged(this)">
            <p class="text-muted ob-hint">Optional · JPG/PNG, max 2 MB</p>
          </div>
        </div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Full Name *</label><input class="input ob-live" id="obName" value="${esc(u.name || '')}" placeholder="Your full name"></div>
          <div class="input-group"><label class="input-label">Designation / Title</label><input class="input" id="obTitle" value="${esc(u.designation || u.title || '')}" placeholder="e.g. Platform Administrator"></div>
        </div>
        <div class="input-group"><label class="input-label">Professional Bio</label><textarea class="input ob-live" id="obBio" rows="3" placeholder="A short note about your role">${esc(u.bio || '')}</textarea></div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Organization</label><input class="input" id="obOrg" value="${esc(u.company || u.organization || '')}" placeholder="Optional"></div>
          <div class="input-group"><label class="input-label">Location</label><input class="input ob-live" id="obLocation" value="${esc(u.location || '')}" placeholder="City, Country"></div>
        </div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Website</label><input class="input" id="obWebsite" value="${esc(u.website || '')}" placeholder="Optional"></div>
          <div class="input-group"><label class="input-label">LinkedIn / Social</label><input class="input" id="obLinkedin" value="${esc(u.linkedin || '')}" placeholder="Optional"></div>
        </div>
        <div class="input-group"><label class="input-label">Email Address</label><input class="input" value="${esc(u.email || '')}" disabled><p class="text-muted ob-hint">Your sign-in email address cannot be changed here.</p></div>
        <div class="ob-notice ob-notice-ok"><span aria-hidden="true">${iconSvg('check')}</span><p>Administrator accounts do not publish startup or investment details. StartupBridge AI, support, and moderation tools stay available to you from the top bar and the Admin Portal.</p></div>
  `;
}

/**
 * Saves the administrator profile. Only administrator-relevant fields are sent
 * so that unrelated profile data can never be overwritten.
 */
async function saveAdminProfileForm(mode) {
  const err = document.getElementById('obErr');
  const btn = document.getElementById('obSaveBtn');
  const fail = (m) => {
    if (err) {
      err.textContent = m;
    }

    toast(m);
  };

  const name = (document.getElementById('obName')?.value || '').trim();
  const photo = onboardingPhotoValue();

  if (!name) {
    return fail('Full name is required.');
  }

  const payload = {
    name: name,
    bio: (document.getElementById('obBio')?.value || '').trim(),
    photoUrl: photo,
    organization: (document.getElementById('obOrg')?.value || '').trim(),
    website: (document.getElementById('obWebsite')?.value || '').trim(),
    linkedin: (document.getElementById('obLinkedin')?.value || '').trim(),
    designation: (document.getElementById('obTitle')?.value || '').trim(),
    locationPreferences: (document.getElementById('obLocation')?.value || '').trim()
  };

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Saving...';
  }

  try {
    const saved = await api('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload)
    });

    if (saved && typeof saved === 'object') {
      state.user = Object.assign({}, state.user, mapUser(saved));
    }

    closeProfileForm();
    toast('Profile updated successfully.');
    render();
  } catch (e) {
    fail((e && e.message) || 'Could not save the profile.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  }
}

function screenProfile() {
  const u = state.user || {};
  const v = entProfileValues();
  const _ob = onboardingProgress();
  const myStartups = state.startups || [];
  const skills = String(v.skills || '').split(/[,/]/).map(s => s.trim()).filter(Boolean);
  const exp = (v.yearsExperience === '' || v.yearsExperience == null) ? '—' : String(v.yearsExperience);
  const photoImg = v.photoUrl ? `
            <img src="${esc(v.photoUrl)}" class="investor-ref-portrait-img" alt="${esc(v.name)}" onerror="this.outerHTML='<div class=\'investor-ref-portrait-fallback\'>${esc(((v.name || 'E')[0]).toUpperCase())}</div>'">
          ` : `
            <div class="investor-ref-portrait-fallback">${esc(((v.name || 'E')[0]).toUpperCase())}</div>
          `;
  const photoBlock = `
        <div class="investor-ref-photo-box">${photoImg}</div>`;
  return `
    <div class="page-header" style="margin-bottom: 24px;">
      <div>
        <h1>My Profile</h1>
        <p>${'Your entrepreneur profile as seen by investors on StartupBridge.'}</p>
      </div>
      <button class="btn primary" onclick="openProfileForm('edit')">✏️ Edit Profile</button>
    </div>

    ${_ob.pct < 100 ? `
    <div class="ob-reminder" role="status">
      <span aria-hidden="true">⚠️</span>
      <span>Your profile is ${_ob.pct}% complete — complete your profile to improve visibility.</span>
      <button class="btn primary sm" onclick="openOnboarding()">Complete Profile</button>
    </div>` : ''}

    <!-- Hero Header Card (same design system as Investor My Profile) -->
    <div class="investor-ref-hero-card">
      <div class="investor-ref-hero-main">
        ${photoBlock}

        <div class="investor-ref-hero-center">
          <div class="investor-ref-name-row">
            <h1 class="investor-ref-name-heading">${esc(v.name || 'Entrepreneur')}</h1>
            <span class="pill success">ENTREPRENEUR</span>
          </div>

          <div class="investor-ref-designation">${esc(v.designation || 'Startup Founder')}</div>
          <div class="investor-ref-organization">${esc(v.organization || 'Independent Entrepreneur')}</div>

          <div class="investor-ref-location">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            ${esc(v.location || '—')}
          </div>

          ${u.email ? `
            <div class="investor-ref-location" style="gap: 7px;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
              <span class="investor-ref-email">${esc(u.email)}</span>
            </div>
          ` : ''}

          <div class="investor-ref-thesis">
            ${esc(v.bio || 'Tell investors about your background, mission, and experience.')}
          </div>
        </div>
      </div>

      <div class="investor-ref-hero-right">
        <div class="investor-ref-cta-row">
          ${_ob.pct < 100 ? `
          <button class="btn-ref-message" onclick="openOnboarding()">
            Complete Profile (${_ob.pct}%)
          </button>` : ''}
        </div>

        <div class="investor-ref-status-card">
          <div class="investor-ref-status-header">
            <div class="investor-ref-status-title-group">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A7DC6" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
              Profile Completion
            </div>
            <span class="investor-ref-yes-pill">${_ob.pct}%</span>
          </div>
          <div class="investor-ref-status-sla">${_ob.pct >= 100 ? 'Fully visible to investors' : 'Complete your profile to improve visibility'}</div>
        </div>
      </div>
    </div>

    <!-- Statistics Bar -->
    <div class="investor-ref-stats-quote-bar">
      <div class="investor-ref-stats-group">
        <div class="investor-ref-stat-item">
          <div class="investor-ref-stat-num">${myStartups.length || '—'}</div>
          <div class="investor-ref-stat-label">My Startups</div>
        </div>
        <div class="investor-ref-stat-item">
          <div class="investor-ref-stat-num">${esc(exp)}</div>
          <div class="investor-ref-stat-label">Years of Experience</div>
        </div>
        <div class="investor-ref-stat-item">
          <div class="investor-ref-stat-num">${skills.length || '—'}</div>
          <div class="investor-ref-stat-label">Skills</div>
        </div>
      </div>

      <div class="investor-ref-stat-divider"></div>

      <div class="investor-ref-quote-block">
        <div class="investor-ref-quote-mark">“</div>
        <div class="investor-ref-quote-text">${esc(v.additional || '')}</div>
      </div>
    </div>

    <!-- Information Grid -->
    <div class="investor-ref-criteria-grid">
      <div class="investor-ref-criteria-card">
        <div class="investor-ref-card-header">
          <span class="investor-ref-card-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
          </span>
          Skills &amp; Expertise
        </div>
        <div class="investor-ref-pills-wrap">
          ${skills.length ? skills.map(s => `<span class="investor-ref-pill">${esc(s)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
        </div>
      </div>

      <div class="investor-ref-criteria-card">
        <div class="investor-ref-card-header">
          <span class="investor-ref-card-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
          </span>
          Startup
        </div>
        <div>
          ${myStartups.length ? `<div class="investor-ref-range-val">${esc(myStartups[0].name)}</div><div style="margin-top:8px;"><button class="btn sm primary" onclick="navigate('mystartup')">View Startup Page →</button></div>` : `<span class="text-muted" style="font-size:13px;">No startup yet.</span> <button class="btn sm primary" onclick="openStartupModal()">Create one</button>`}
        </div>
      </div>

      <div class="investor-ref-criteria-card">
        <div class="investor-ref-card-header">
          <span class="investor-ref-card-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
          </span>
          Contact &amp; Links
        </div>
        <div style="display:grid;gap:6px;font-size:13px;">
          <div><b>Website:</b> ${v.website ? `<a href="${esc(v.website)}" target="_blank" rel="noopener">${esc(v.website)}</a>` : '<span class="text-muted">—</span>'}</div>
          <div><b>LinkedIn:</b> ${v.linkedin ? `<a href="${esc(v.linkedin)}" target="_blank" rel="noopener">${esc(v.linkedin)}</a>` : '<span class="text-muted">—</span>'}</div>
        </div>
      </div>
    </div>
  `;
}

// Screen 13: My Startup
function screenMyStartup() {
  const s = state.startups.find(x=>x.id===state.founderSelection) || state.startups[0];
  if (!s) {
    return `
      <div class="page-header">
        <div>
          <h1>My Startup</h1>
          <p>Create your startup profile to start sharing your pitch with investors.</p>
        </div>
      </div>
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 38px; margin-bottom: 12px;">${iconSvg('startup')}</div>
        <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">No startup yet</h3>
        <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">Create your startup profile to get matched with investors.</p>
        <button class="btn primary" onclick="openStartupModal()">Create Your Startup</button>
      </div>
    `;
  }

  const team = Array.isArray(s.team) ? s.team : [];
  return `
    <div class="page-header">
      <div>
        <h1>My Startup: ${esc(s.name)}</h1>
        <p>${esc(s.industry || '—')} · ${esc(s.location || '—')} · Stage: ${esc(s.stage || '—')} · <span class="pill ${requestStatusTone(s.status)}">${startupStatusLabel(s.status)}</span></p>
      </div>
      <div class="ev-actions">
        <button class="btn secondary" onclick="navigate('my-startups')">All startups</button>
        ${!['PENDING','PAUSED'].includes(s.status)?`<button class="btn primary" onclick="openStartupModal(${s.id})">Edit startup</button>`:''}
      </div>
    </div>
    ${founderReview(s)}
    <!-- Key Metrics Ribbon -->
    <div class="grid grid-4" style="margin-bottom: 24px;">
      <div class="kpi-card"><span class="kpi-card-head">FUNDING REQUIRED</span><div class="kpi-value">₹${money(s.fundingRequired || 0)}</div></div>
      <div class="kpi-card"><span class="kpi-card-head">EQUITY OFFERED</span><div class="kpi-value">${s.equityOffered || 0}%</div></div>
      <div class="kpi-card"><span class="kpi-card-head">VALUATION</span><div class="kpi-value">₹${money(s.valuation || 0)}</div></div>
      <div class="kpi-card"><span class="kpi-card-head">RUNWAY</span><div class="kpi-value">${s.runwayMonths || '—'} mo</div></div>
    </div>

    <div class="grid grid-2-1">
      <div class="panel">
        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 10px;">Problem Statement</h3>
        <p class="text-secondary" style="margin-bottom: 20px; line-height: 1.7;">${esc(s.problem) || '—'}</p>

        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 10px;">Innovative Solution</h3>
        <p class="text-secondary" style="margin-bottom: 20px; line-height: 1.7;">${esc(s.solution) || '—'}</p>

        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 10px;">Target Customers & Market Size</h3>
        <p class="text-secondary" style="line-height: 1.7;">${esc(s.targetCustomers) || '—'}</p>
      </div>

      <div class="panel">
        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 14px;">Financial Overview</h3>
        <div class="flex flex-col gap-3">
          <div class="flex justify-between">
            <span class="text-muted">Target Funding:</span>
            <b>₹${money(s.fundingRequired || 0)}</b>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Pre-Money Valuation:</span>
            <b>₹${money(s.valuation || 0)}</b>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Equity Offered:</span>
            <b>${s.equityOffered ?? '—'}%</b>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Market Size:</span>
            <b>${s.marketSize ? '₹' + money(s.marketSize) : '—'}</b>
          </div>
          <div class="flex justify-between">
            <span class="text-muted">Runway:</span>
            <b>${s.runwayMonths || '—'} Months</b>
          </div>
        </div>

        <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--border-color);">
          <h4 style="font-size: 14px; font-weight: 800; margin-bottom: 10px;">Core Team Members</h4>
          ${team.length ? team.map(t => `
            <div style="margin-bottom: 8px;">
              <b>${esc(t.name)}</b> <small class="text-muted">· ${esc(t.role)}</small>
            </div>
          `).join('') : '<p class="text-muted" style="font-size: 13px;">No team members listed yet.</p>'}
        </div>
      </div>
    </div>
  `;
}

// Screen 14: Create / Edit Startup (5-Step Wizard Modal)
let _startupWizardEditId = null;

// Shared 4-step wizard markup (used by the Create Startup page and the modal).
function startupWizardMarkup(s, formId, submitFn, cancelAction, submitLabel = 'Save Startup') {
  const escv = (v) => esc(v == null ? '' : v);
  return `
    <div class="sub-tabs-nav" id="wizardTabs">
      <button class="sub-tab-btn active" onclick="showWizardStep(1)">1. Basic Info</button>
      <button class="sub-tab-btn" onclick="showWizardStep(2)">2. Problem & Solution</button>
      <button class="sub-tab-btn" onclick="showWizardStep(3)">3. Business & Market</button>
      <button class="sub-tab-btn" onclick="showWizardStep(4)">4. Team</button>
    </div>

    <form id="${formId}" onsubmit="${submitFn}(event)">
      <div class="ev-note">
        <label><input type="checkbox" name="stealth" ${s.stealth?'checked':''}> Keep my identity and pitch private until I accept a request</label>
        <p>Investors still see the sector, stage and terms. Submission uses Gemini for review of pitch text and PDFs, plus Google Search and Crossref for similar work.</p>
        ${s.status==='APPROVED'?'<p>Saving removes this listing from discovery until the new version is approved.</p>':''}
      </div>
      <div id="step1" class="wizard-step">
        <div class="grid grid-2">
          <div class="input-group"><label class="input-label">Startup Name</label><input class="input" name="name" data-check-title="${Number(s.id)||0}" maxlength="180" value="${escv(s.name)}" required></div>
          <div class="input-group"><label class="input-label">Industry / Sector</label><input class="input" name="industry" maxlength="120" value="${escv(s.industry)}" required></div>
          <div class="input-group"><label class="input-label">Stage</label><input class="input" name="stage" value="${escv(s.stage)}" placeholder="e.g. Seed" required></div>
          <div class="input-group"><label class="input-label">Location</label><input class="input" name="location" value="${escv(s.location)}" required></div>
        </div>
      </div>

      <div id="step2" class="wizard-step" style="display:none;">
        <div class="input-group" style="margin-bottom: 12px;"><label class="input-label">Problem Statement</label><textarea class="textarea" name="problem">${escv(s.problem)}</textarea></div>
        <div class="input-group"><label class="input-label">Solution & Value Prop</label><textarea class="textarea" name="solution">${escv(s.solution)}</textarea></div>
        <label class="ev-field">Technology<input class="input" name="technology" maxlength="120" value="${escv(s.technology)}"></label>
        <label class="ev-field">What makes this different?<textarea class="textarea" name="competitiveAdvantage">${escv(s.competitiveAdvantage)}</textarea></label>
      </div>

      <div id="step3" class="wizard-step" style="display:none;">
        <div class="grid grid-2" style="margin-bottom: 12px;">
          <div class="input-group"><label class="input-label">Funding Required (₹)</label><input class="input" name="fundingRequired" type="number" value="${escv(s.fundingRequired)}"></div>
          <div class="input-group"><label class="input-label">Current Valuation (₹)</label><input class="input" name="valuation" type="number" value="${escv(s.valuation)}"></div>
          <div class="input-group"><label class="input-label">Equity Offered (%)</label><input class="input" name="equityOffered" type="number" min="0" max="100" step="0.1" value="${escv(s.equityOffered)}"></div>
          <div class="input-group"><label class="input-label">Runway (Months)</label><input class="input" name="runwayMonths" type="number" value="${escv(s.runwayMonths)}"></div>
        </div>
        <div class="input-group"><label class="input-label">Target Customers</label><input class="input" name="targetCustomers" value="${escv(s.targetCustomers)}"></div>
        <label class="ev-field">Business model<input class="input" name="businessModel" value="${escv(s.businessModel)}"></label>
        <label class="ev-field">Current revenue (₹)<input type="number" min="0" class="input" name="currentRevenue" value="${escv(s.currentRevenue)}"></label>
      </div>

      <div id="step4" class="wizard-step" style="display:none;">
        <p class="text-muted" style="margin-bottom: 12px;">Add co-founders and key leadership profiles (one per line: Name - Role).</p>
        <div class="input-group"><label class="input-label">Team Members</label><textarea class="textarea" name="team" placeholder="One member per line, e.g.&#10;Name 1 - Founder &amp; CEO&#10;Name 2 - CTO">${escv((s.team || []).map(t => t.name + ' - ' + t.role).join('\n'))}</textarea></div>
      </div>

      <div class="flex justify-between" style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border-color);">
        <button type="button" class="btn ghost" onclick="${cancelAction}">Cancel</button>
        <button type="submit" class="btn primary">${esc(submitLabel)}</button>
      </div>
    </form>
  `;
}

function openStartupModal(editId = null) {
  const target = editId != null ? (state.startups.find(x => x.id === editId) || {}) : (state.startups[0] || {});
  _startupWizardEditId = target.id || null;
  openModal((target.id ? 'Edit' : 'Create') + ' Startup Wizard',
    startupWizardMarkup(target, 'startupWizardForm', 'saveStartupWizard', 'closeModal()'));
}

document.addEventListener('invalid', ev => {
  const step=ev.target.closest('.wizard-step');
  if(step&&ev.target.form?.querySelector(':invalid')===ev.target)showWizardStep(Number(step.id.slice(-1)));
},true);

function showWizardStep(n) {
  for (let i = 1; i <= 4; i++) {
    const el = document.getElementById('step' + i);
    if (el) el.style.display = i === n ? 'block' : 'none';
  }
  document.querySelectorAll('#wizardTabs button').forEach((btn, idx) => {
    btn.classList.toggle('active', idx + 1 === n);
  });
}

function readStartupWizardPayload(formId) {
  const form = document.getElementById(formId);
  if (!form) return null;
  const f = (n) => form.querySelector('[name=' + n + ']')?.value || '';
  const team = String(f('team')).split('\n').map(line => {
    const parts = line.split(' - ').map(x => x.trim());
    if (!parts[0]) return null;
    return { name: parts[0], role: parts.slice(1).join(' - ') || 'Team Member' };
  }).filter(Boolean);
  return {
    name: f('name'), technology:f('technology'), stealth:form.elements.stealth.checked,
    businessModel:f('businessModel'), competitiveAdvantage:f('competitiveAdvantage'), currentRevenue:Number(f('currentRevenue'))||0,
    industry: f('industry'),
    fundingStage: f('stage'),
    location: f('location'),
    problem: f('problem'),
    solution: f('solution'),
    fundingRequired: Number(f('fundingRequired')) || 0,
    valuation: Number(f('valuation')) || 0,
    equityOffered: Number(f('equityOffered')) || 0,
    runwayMonths: Number(f('runwayMonths')) || 0,
    targetCustomers: f('targetCustomers'),
    team: team
  };
}

async function saveStartupWizard(e) {
  e.preventDefault();
  const payload = readStartupWizardPayload('startupWizardForm');
  if (!payload) return;
  const targetId = _startupWizardEditId || null;
  try {
    if (targetId) {
      await sbUpdateStartup(targetId, payload);
      toast('Draft saved. Submit it for review when ready.');
    } else {
      await sbCreateStartup(payload);
      toast('Startup created successfully!');
    }
    state.founderSelection=targetId||state.startups[0]?.id;
    _startupWizardEditId = null;
    closeModal();
    render();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not save startup.'));
  }
}

async function saveStartupCreate(e) {
  e.preventDefault();
  const payload = readStartupWizardPayload('startupCreateForm');
  if (!payload) return;
  const form = e.target;
  const btn = form.querySelector('button[type=submit]');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
  try {
    const created = await sbCreateStartup(payload);
    state.founderSelection=created.id;
    try {await sbSubmitStartup(created.id);toast('Submitted for originality review.');}
    catch(error){toast('Saved as a draft. '+error.message);}
    navigate('mystartup');
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not submit startup.'));
    if (btn) { btn.disabled = false; btn.textContent = 'Submit for Approval'; }
  }
}

// Screen: Create Startup (entrepreneur) — dedicated page using the wizard.
function screenCreateStartup() {
  return `
    <div class="page-header">
      <div>
        <h1>Create Startup ✨</h1>
        <p>Build your startup profile. When you submit it, an admin reviews it before it appears to investors.</p>
      </div>
    </div>
    <div class="panel" style="margin-top: 8px;">
      <div class="flex items-center gap-2" style="margin-bottom: 16px;">
        <span style="font-size: 26px;">🚀</span>
        <div>
          <b style="font-size: 15px;">Startup Wizard</b>
          <p class="text-muted" style="font-size: 12px;">Fill in the 4 steps below, then create your startup.</p>
        </div>
      </div>
      ${startupWizardMarkup({}, 'startupCreateForm', 'saveStartupCreate', "navigate('my-startups')", 'Submit for Approval')}
    </div>
  `;
}

// Screen: My Startups (entrepreneur) — listing of the founder's own startups.
function screenMyStartups() {
  const list = state.startups || [];
  const primaryId = list[0] && list[0].id;
  const cards = list.map(s => `
    <div class="panel startup-card">
      <div class="flex items-center justify-between" style="margin-bottom: 10px;">
        <span class="pill ${s.status === 'APPROVED' ? 'success' : s.status === 'REJECTED' ? 'danger' : 'warning'}">${startupStatusLabel(s.status)}</span>
      </div>
      <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 4px;">${esc(s.name || 'Untitled Startup')}</h3>
      <p class="text-muted" style="font-size: 12px; margin-bottom: 12px;">${esc(s.industry || '—')} · ${esc(s.stage || '—')} · ${esc(s.location || '—')}</p>
      <div class="grid grid-2" style="background: var(--bg-surface-2); padding: 10px 12px; border-radius: 12px; margin-bottom: 14px;">
        <div><small class="text-muted">Funding Ask</small><b style="display:block;">₹${money(s.fundingRequired || 0)}</b></div>
        <div><small class="text-muted">Equity</small><b style="display:block;">${s.equityOffered ?? '—'}%</b></div>
      </div>
      <div class="ev-actions"><button class="btn primary sm" onclick="state.founderSelection=${s.id};navigate('mystartup')">Details &amp; reviews</button></div>
      ${s.status !== 'APPROVED' && s.status !== 'PAUSED' ? `<div style="margin-top:8px;"><button class="btn sm danger outline w-full" id="delStartupBtn${s.id}" onclick="deleteStartup(${s.id})">Delete Startup</button></div>` : ''}
    </div>
  `).join('');
  return `
    <div class="page-header">
      <div>
        <h1>My Startups</h1>
        <p>Your startup profiles and their current approval status.</p>
      </div>
      <button class="btn primary" onclick="navigate('new-startup')">+ Create Startup</button>
    </div>
    ${cards || emptyList('No startups yet')}
  `;
}

async function submitStartupForApproval(id) {
  try {
    await sbSubmitStartup(id);
    toast('Startup submitted for approval.');
    render();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not submit startup.'));
  }
}

async function deleteStartup(id) {
  const s = (state.startups || []).find(x => x.id === id);
  const name = s ? s.name : ('#' + id);
  if (!confirm('Permanently delete startup "' + name + '"? This cannot be undone.')) return;
  const btn = document.getElementById('delStartupBtn' + id);
  if (btn) btn.disabled = true;
  try {
    await sbDeleteStartup(id);
    state.startups = (state.startups || []).filter(x => x.id !== id);
    toast('Startup deleted.');
    render();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not delete startup.'));
    if (btn) btn.disabled = false;
  }
}

// Screen 15: My Pitches
function screenMyPitches() {
  const s = state.startups[0];
  return `
    <div class="page-header">
      <div>
        <h1>My Pitch</h1>
        <p>Pitch deck and fundraising details for your startup.</p>
      </div>
      <button class="btn primary" onclick="openStartupModal()">Edit Startup</button>
    </div>

    ${!s ? `
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 38px; margin-bottom: 12px;">📑</div>
        <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">No startup yet</h3>
        <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">Create your startup first to build out your pitch and funding ask.</p>
        <button class="btn primary" onclick="openStartupModal()">Create Startup</button>
      </div>
    ` : `
      <div class="panel startup-card" style="max-width: 760px;">
        <div>
          <div class="flex items-center justify-between" style="margin-bottom: 10px;">
            <span class="pill ${s.status === 'APPROVED' ? 'success' : s.status === 'PENDING' ? 'warning' : 'danger'}">${startupStatusLabel(s.status)}</span>
            <span class="pill primary">${esc(s.stage || '—')}</span>
          </div>
          <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 4px;">${esc(s.name)}</h3>
          <p class="text-muted" style="font-size: 12px; margin-bottom: 14px;">${esc(s.industry || '—')} · ${esc(s.location || '—')}</p>

          <div class="grid grid-2" style="background: var(--bg-surface-2); padding: 12px; border-radius: 12px; margin-bottom: 14px;">
            <div><small class="text-muted">Target Ask</small><b style="display:block;">₹${money(s.fundingRequired || 0)}</b></div>
            <div><small class="text-muted">Equity</small><b style="display:block;">${s.equityOffered ?? '—'}%</b></div>
          </div>

          <p class="text-secondary" style="font-size: 13px; line-height: 1.7; margin-bottom: 6px;">${esc(s.problem || '—')}</p>
        </div>

        <div class="flex gap-2" style="margin-top: 14px;">
          <button class="btn sm primary w-full" onclick="navigate('mystartup')">View Full Startup</button>
          ${s.status === 'PENDING' ? '<button class="btn sm ghost w-full" onclick="toast(\'Submitted and awaiting admin approval.\')">Under Review</button>' : ''}
        </div>
      </div>
    `}
  `;
}
function screenInvestmentRequests() {
  const tab = state.activeReqTab || 'pending';
  const filtered = state.requests.filter(r => {
    if (tab === 'accepted') return r.status === 'ACCEPTED';
    if (tab === 'rejected') return r.status === 'REJECTED';
    return r.status === 'PENDING';
  });

  const counts = {
    pending: state.requests.filter(r => r.status === 'PENDING').length,
    accepted: state.requests.filter(r => r.status === 'ACCEPTED').length,
    rejected: state.requests.filter(r => r.status === 'REJECTED').length
  };

  return `
    <div class="page-header">
      <div>
        <h1>Investment Requests</h1>
        <p>Review genuine investor interest. Accept to unlock a private conversation, or reject to close the request.</p>
      </div>
    </div>

    <div class="sub-tabs-nav">
      <button class="sub-tab-btn ${tab === 'pending' ? 'active' : ''}" onclick="state.activeReqTab='pending'; render();">Pending (${counts.pending})</button>
      <button class="sub-tab-btn ${tab === 'accepted' ? 'active' : ''}" onclick="state.activeReqTab='accepted'; render();">Accepted (${counts.accepted})</button>
      <button class="sub-tab-btn ${tab === 'rejected' ? 'active' : ''}" onclick="state.activeReqTab='rejected'; render();">Rejected (${counts.rejected})</button>
    </div>

    ${tab==='pending'?compareOffers(filtered):''}
    <div class="grid grid-3">
      ${filtered.map(r => `
        <div class="panel">
          <div class="flex items-center justify-between" style="margin-bottom: 12px;">
            <b style="font-size: 16px;">${esc(r.investorName)}</b>
            <span class="pill ${requestStatusTone(r.status)}">${requestStatusLabel(r.status)}</span>
          </div>

          <div class="grid grid-2" style="background: var(--bg-surface-2); padding: 12px; border-radius: 12px; margin-bottom: 12px;">
            <div><small class="text-muted">Offered Amount</small><b style="display:block;">₹${money(r.amount || 0)}</b></div>
            <div><small class="text-muted">Equity Ask</small><b style="display:block;">${r.equity ?? '—'}%</b></div>
          </div>

          <p class="text-secondary" style="font-size: 12px; line-height: 1.6; margin-bottom: 16px;">"${esc(r.message || '—')}"</p>
          <small class="text-muted" style="display:block; margin-bottom: 12px;">${esc(r.startupName)} · ${esc(r.date)}</small>

          ${offerActions(r)}
        </div>
      `).join('') || `<div class="panel" style="grid-column: 1 / -1; text-align:center; padding: 42px 20px;">
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 6px;">No ${requestStatusLabel(tab).toLowerCase()} requests</h3>
        <p class="text-muted" style="font-size: 13px;">New investor interest will appear here as soon as it is sent.</p>
      </div>`}
    </div>
  `;
}

async function decideRequest(id, decision, btn) {
  const accept = decision === 'accept';
  if (btn) btn.disabled = true;
  try {
    await sbDecideRequest(id, accept ? 'accept' : 'reject');
    toast(accept ? 'Request accepted. Conversation unlocked.' : 'Request rejected.');
    render();
  } catch (err) {
    if (btn) btn.disabled = false;
    toast('⚠️ ' + (err.message || 'Could not update request.'));
  }
}

// Screen 18: Explore Investors
function screenExploreInvestors() {
  const focus = state.startups.find(x=>x.id===state.founderSelection)||state.startups[0];
  const isMatch = inv => evSectorMatch(inv.industries,focus?.industry);
  return `
    <div class="page-header">
      <div>
        <h1>Explore Investors</h1>
        <p>Discover angel syndicates, venture funds, and family offices matching your startup.</p>
      </div>
      <div class="flex gap-2">
        <input class="input" style="max-width: 320px;" placeholder="Search investors, tags, locations..." oninput="filterInvestors(this.value)">
      </div>
    </div>

    <div class="grid grid-3" id="investorGrid">
      ${[...state.investors].sort((a,b)=>isMatch(b)-isMatch(a)).map(inv => `
        <div class="panel startup-card">
          <div>
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <span class="pill primary">${esc(inv.type)}</span>
              ${inv.isVerified ? '<span class="pill success" style="font-size: 10px;">Verified</span>' : ''}
            </div>
            <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 4px;">${esc(inv.name)}</h3>
            <p class="text-muted" style="font-size: 12px; margin-bottom: 12px;">📍 ${esc(inv.location)}</p>

            <div style="font-size: 12px; line-height: 1.8; margin-bottom: 14px;">
              <div><b>Check Size:</b> ₹${money(inv.ticketMin)} – ₹${money(inv.ticketMax)}</div>
              ${isMatch(inv)?'<span class="pill success">Sector match</span>':''}
              <div><b>Thesis:</b> <span class="text-secondary">${esc(inv.industries)}</span></div>
              <div><b>Stages:</b> <span class="text-secondary">${esc(inv.stages)}</span></div>
            </div>
          </div>

          <div class="flex gap-2 items-center" style="margin-top: 10px;">
            <button class="btn outline sm" style="flex: 1;" onclick="viewInvestorProfile(${inv.id})">
              View Profile
            </button>
            <button class="btn primary sm" style="flex: 1;" onclick="openConnectModal(${inv.id}, '${esc(inv.name)}')">
              Connect
            </button>
          </div>
        </div>
      `).join('') || '<p class="text-muted" style="font-size: 13px;">No investors have registered yet. Check back soon.</p>'}
    </div>
  `;
}

function filterInvestors(q) {
  const term = q.toLowerCase();
  document.querySelectorAll('#investorGrid .panel').forEach(card => {
    card.style.display = card.innerText.toLowerCase().includes(term) ? 'block' : 'none';
  });
}

// Screen: Investor Profiles (entrepreneur) — directory of investor profile pages.
function screenInvestorProfiles() {
  const list = (state.investors || []).slice().sort((a, b) => (b.isVerified ? 1 : 0) - (a.isVerified ? 1 : 0));
  return `
    <div class="page-header">
      <div>
        <h1>Investor Profiles</h1>
        <p>Browse investor profile pages — funds, syndicates, and angel networks.</p>
      </div>
      <input class="input" style="max-width: 320px;" placeholder="Search profiles, industries, locations..." oninput="filterInvestorProfiles(this.value)">
    </div>

    <div class="grid grid-3" id="investorProfileGrid">
      ${list.map(inv => `
        <div class="panel startup-card">
          <div class="flex items-center gap-3" style="margin-bottom: 12px;">
            <div class="brand-logo-icon" style="width: 44px; height: 44px; font-size: 16px;">${esc((inv.name || '?')[0])}</div>
            <div>
              <div>
                <b style="font-size: 15px;">${esc(inv.name)}</b>
                ${inv.isVerified ? '<span class="pill success" style="font-size: 10px; margin-left: 4px;">✓ Verified</span>' : ''}
              </div>
              <small class="text-muted">${esc(inv.type)}${inv.org ? ' · ' + esc(inv.org) : ''}</small>
            </div>
          </div>
          <p class="text-secondary" style="font-size: 12px; line-height: 1.6; margin-bottom: 12px;">${inv.oneLiner ? esc(inv.oneLiner) : '—'}</p>
          <div style="font-size: 12px; line-height: 1.8; margin-bottom: 14px;">
            <div><b>Location:</b> <span class="text-secondary">${esc(inv.location || 'India')}</span></div>
            <div><b>Ticket Range:</b> <span class="text-secondary">${esc(inv.ticketRange || ('₹' + money(inv.ticketMin) + ' – ₹' + money(inv.ticketMax)))}</span></div>
            <div><b>Industries:</b> <span class="text-secondary">${esc(inv.industries || '—')}</span></div>
            <div><b>Stages:</b> <span class="text-secondary">${esc(inv.stages || '—')}</span></div>
          </div>
          <button class="btn outline w-full" onclick="viewInvestorProfile(${inv.id})">View Full Profile</button>
        </div>
      `).join('') || emptyList('No investor profiles yet')}
    </div>
  `;
}

function filterInvestorProfiles(q) {
  const term = q.toLowerCase();
  document.querySelectorAll('#investorProfileGrid .panel').forEach(card => {
    card.style.display = card.innerText.toLowerCase().includes(term) ? 'block' : 'none';
  });
}

// Screen 19: Connections
function screenConnections() {
  return `
    <div class="page-header">
      <div>
        <h1>Connections & Network</h1>
        <p>Manage your direct connections with founders, mentors, and investors.</p>
      </div>
    </div>

    <div class="grid grid-3">
      ${state.investors.map(c => `
        <div class="panel">
          <div class="flex items-center gap-3" style="margin-bottom: 12px;">
            <div class="brand-logo-icon" style="width: 44px; height: 44px; font-size: 16px;">${c.name[0]}</div>
            <div>
              <b style="font-size: 15px; display: block;">${esc(c.name)}</b>
              <small class="text-muted">${esc(c.type)} · ${esc(c.location)}</small>
            </div>
          </div>
          <p class="text-muted" style="font-size: 12px; margin-bottom: 14px;">Focus: ${esc(c.industries)}</p>
          <div class="flex justify-between items-center">
            <span class="pill success">Connected</span>
            <button class="btn sm primary" onclick="navigate('messages')">Send Message</button>
          </div>
        </div>
      `).join('') || '<p class="text-muted" style="font-size: 13px;">No connections yet. Reach out to investors using the Explore Investors page.</p>'}
    </div>
  `;
}



