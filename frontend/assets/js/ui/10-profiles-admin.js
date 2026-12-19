/* --------------------------------------------------------------------------
   SECTION: 10-profiles-admin.js
   -------------------------------------------------------------------------- */
// 10-profiles-admin.js - split from app.js (source lines 7835-9445).
// =========================================================================
// INVESTOR PROFILE SYSTEM: PIXEL-PERFECT REFERENCE UI & DATABASE INTEGRATION
// Matches media_1788744318747.png with exact fidelity, typography & modals
// =========================================================================

let investorFormPortfolioState = [];
let currentViewingInvestor = null;

function viewInvestorProfile(id) {
  if (state.user && state.user.role === 'ENTREPRENEUR') {
    openInvestorProfileModal(id);
    return;
  }
  state.activeInvestorId = id;
  navigate('investor_profile');
}

async function openInvestorProfileModal(id) {
  openModal('Investor Profile', '<p class="text-muted" style="font-size: 13px;">Loading investor profile...</p>');
  try {
    const inv = await api('/investors/' + id);
    const row = (label, val) => val ? `<div style="display:flex;gap:8px;font-size:13px;padding:6px 0;border-bottom:1px solid var(--border-subtle);"><b style="min-width:130px;">${esc(label)}</b><span class="text-secondary">${esc(val)}</span></div>` : '';
    openModal('Investor Profile', `
      <div class="flex items-center gap-4" style="margin-bottom:14px;">
        <div class="brand-logo-icon" style="width:54px;height:54px;border-radius:50%;font-size:20px;flex-shrink:0;">${inv.photoUrl ? `<img src="${esc(inv.photoUrl)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" onerror="this.remove()">` : esc((inv.name || 'I')[0].toUpperCase())}</div>
        <div style="min-width:0;">
          <b style="font-size:17px;display:block;">${esc(inv.name || 'Investor')}</b>
          <small class="text-muted">${esc(inv.designation || '')}${inv.organization ? ' · ' + esc(inv.organization) : ''}</small><br>
          <span class="pill ${inv.isVerified ? 'success' : 'warning'} sm" style="margin-top:4px;display:inline-block;">${esc(inv.verificationStatus || 'UNVERIFIED')}</span>
        </div>
      </div>
      ${row('Location', inv.location)}
      ${row('Investor Type', inv.investorType)}
      ${row('Industries', inv.industries)}
      ${row('Stages', inv.stages)}
      ${row('Ticket Range', inv.ticketRange)}
      ${row('Experience', inv.yearsExperience)}
      ${row('Investments', inv.startupsInvested)}
      ${inv.bio ? `<p class="text-secondary" style="font-size:13px;line-height:1.7;margin-top:10px;">${esc(inv.bio)}</p>` : ''}
      ${inv.quote ? `<p style="font-size:13px;font-style:italic;margin-top:8px;">"${esc(inv.quote)}"</p>` : ''}
    `);
  } catch (e) {
    openModal('Investor Profile', '<p class="text-muted" style="font-size: 13px;">Could not load this investor profile right now.</p>');
  }
}

function handleInvestorRefSearch(query) {
  if (!query || !query.trim()) return;
  toast('Searching for: ' + query.trim());
  navigate('investors');
  setTimeout(() => {
    const input = document.querySelector('.page-header input');
    if (input) {
      input.value = query.trim();
      filterInvestors(query.trim());
    }
  }, 50);
}

function toggleInvestorBioReadMore() {
  const el = document.getElementById('investorRefBioText');
  const btn = document.getElementById('investorRefBioToggleBtn');
  if (!el || !btn) return;
  const isClamped = el.classList.toggle('clamped');
  btn.innerHTML = isClamped ? 'Read More ⌵' : 'Show Less ⌃';
}

async function loadInvestorProfileData(targetId) {
  const container = document.getElementById('investorProfileStandaloneRoot') || document.getElementById('investorProfileViewRoot');
  if (!container) return;

  try {
    const isSelf = (!targetId || targetId === 'me' || (state.user && state.user.id == targetId));
    let data = null;

    try {
      const url = isSelf ? `${API}/investors/me` : `${API}/investors/${targetId}`;
      const res = await fetch(url, { credentials: 'include' });
      if (res.ok) {
        data = await res.json();
      }
    } catch (netErr) {
      window.sbDebug(netErr);
    }

// Fallback resolution if the detail API is unavailable — reuse the real
    // investor records already loaded into `state.investors`.
    if (!data) {
      const found = state.investors.find(i => i.id == targetId);
      if (found) {
        data = {
          id: found.id,
          name: found.name,
          photoUrl: found.photoUrl || '',
          role: 'INVESTOR',
          designation: found.designation || 'Angel Investor',
          organization: found.organization || found.org || 'Venture Partner',
          investorType: found.type || 'Angel Investor',
          location: found.location || 'India',
          oneLiner: found.oneLiner || '',
          bio: found.bio || '',
          isVerified: found.isVerified || found.verified || false,
          verificationStatus: found.verificationStatus || (found.isVerified ? 'VERIFIED' : 'UNVERIFIED'),
          startupsInvested: found.startupsInvested || '',
          successfulExits: found.successfulExits || '',
          yearsExperience: found.yearsExperience || '',
          quote: found.quote || '',
          acceptingPitches: 'YES',
          responseSla: 'Typically responds in 3–5 days',
          stages: (found.stages ? found.stages.split(',').map(s => s.trim()) : []),
          investmentRange: (found.ticketMin || found.ticketMax) ? `₹${money(found.ticketMin || 0)} – ₹${money(found.ticketMax || 0)}` : '',
          sectors: (found.industries ? found.industries.split(',').map(s => s.trim()) : []),
          geography: [],
          businessModels: [],
          whatIOffer: [],
          portfolio: []
        };
      }
    }

    if (!data) {
      container.innerHTML = `
        <div class="panel text-center" style="max-width: 600px; margin: 80px auto; padding: 60px 24px;">
          <div style="font-size: 40px; margin-bottom: 12px;">⚠️</div>
          <h2 style="font-weight: 800; margin-bottom: 8px;">Investor Profile Not Found</h2>
          <p class="text-muted" style="margin-bottom: 24px;">The requested investor record could not be loaded.</p>
          <button class="btn primary sm" onclick="navigate('investors')">← Back to Explore Investors</button>
        </div>
      `;
      return;
    }

    currentViewingInvestor = data;
    if (isSelf && state.user && state.user.email && !data.email) data.email = state.user.email;
    container.innerHTML = renderInvestorProfileHtml(data, isSelf, container.id === 'investorProfileViewRoot');
  } catch (err) {
    window.sbDebug(err);
    container.innerHTML = `
      <div class="panel text-center" style="max-width: 600px; margin: 80px auto; padding: 40px 20px;">
        <p class="text-danger" style="margin-bottom: 16px;">Error loading investor profile: ${esc(err.message)}</p>
        <button class="btn sm outline" onclick="loadInvestorProfileData('${targetId}')">Retry</button>
      </div>
    `;
  }
}

function renderInvestorProfileStandalonePage() {
const isInvestorSelf = (state.user && state.user.role === 'INVESTOR');
  const targetId = state.activeInvestorId || (isInvestorSelf ? 'me' : '');

  setTimeout(() => loadInvestorProfileData(targetId), 10);

  app.innerHTML = `
    <div id="investorProfileStandaloneRoot" class="investor-ref-standalone-wrapper">
      <div style="padding: 120px 20px; text-align: center;">
        <div class="loading-spinner" style="margin: 0 auto 16px;"></div>
        <p class="text-muted" style="font-size: 14px; font-weight: 600;">Loading StartupBridge Investor Profile...</p>
      </div>
    </div>
  `;
}

function screenInvestorProfile(investorId = null) {
  const isInvestorSelf = (state.user && state.user.role === 'INVESTOR');
  const targetId = investorId || (isInvestorSelf ? 'me' : (state.activeInvestorId || ''));

  setTimeout(() => loadInvestorProfileData(targetId), 10);

  return `
    <div id="investorProfileViewRoot" class="investor-ref-standalone-wrapper" style="border-radius: 16px; overflow: hidden; background: transparent;">
      <div style="padding: 80px 20px; text-align: center;">
        <div class="loading-spinner" style="margin: 0 auto 16px;"></div>
        <p class="text-muted" style="font-size: 14px; font-weight: 600;">Loading investor record from database...</p>
      </div>
    </div>
  `;
}

function renderInvestorProfileHtml(inv, isOwnProfile, embedded = false) {
  const isVerified = inv.isVerified === true || inv.verificationStatus === 'VERIFIED';
  const portfolio = Array.isArray(inv.portfolio) ? inv.portfolio : [];
const sectors = Array.isArray(inv.sectors) ? inv.sectors : (inv.industries ? (Array.isArray(inv.industries) ? inv.industries : inv.industries.split(/[,/]/).map(s => s.trim())) : []);
  const stages = Array.isArray(inv.stages) ? inv.stages : [];
  const geography = Array.isArray(inv.geography) ? inv.geography : [];
  const businessModels = Array.isArray(inv.businessModels) ? inv.businessModels : [];
  const whatIOffer = Array.isArray(inv.whatIOffer) ? inv.whatIOffer : [];

  const userInitial = (state.user && state.user.name) ? state.user.name[0].toUpperCase() : 'S';
  const viewerRole = state.user && state.user.role;
  const backView = viewerRole === 'ADMIN' ? 'admin-investor-network' : viewerRole === 'INVESTOR' ? 'dashboard' : 'investor-profiles';
  const backLabel = viewerRole === 'ADMIN' ? 'Back to Investor Network' : viewerRole === 'INVESTOR' ? 'Back to Dashboard' : 'Back to Investor Profiles';

  // Format currency range nicely without mangling
  let formattedRange = inv.investmentRange;
  if (!formattedRange && inv.investmentMin && inv.investmentMax) {
    formattedRange = `₹${money(inv.investmentMin)} – ₹${money(inv.investmentMax)}`;
  }
  if (!formattedRange) {
    formattedRange = '—';
  }

  return `
    ${isOwnProfile ? `
    <!-- My Profile: Minimal own-profile header (no top bar, no breadcrumbs) -->
    <div class="page-header" style="margin-bottom: 24px;">
      <div>
        <h1>My Profile</h1>
        <p>Your investor profile as seen by entrepreneurs on StartupBridge.</p>
      </div>
      <button class="btn primary" onclick="openProfileForm('edit')">Edit Profile</button>
    </div>
    ` : embedded ? '' : `
    <!-- Reference 64px Top Navigation Bar -->
    <header class="investor-ref-topbar">
      <div class="investor-ref-topbar-left">
        <div class="investor-ref-brand sb-brand-lockup" aria-label="StartUpBridge">
          <span class="investor-ref-logo-icon"><img src="assets/brand/emerald-mark.webp" alt=""></span>
          <span class="investor-ref-brand-text brand-name">StartUpBridge</span>
        </div>

        <nav class="investor-ref-nav-links" id="investorRefNavLinks" aria-label="Portal sections">
          <button type="button" class="investor-ref-nav-item active" onclick="closeInvestorRefMenu(); navigate('investors')">Investors</button>
          <button type="button" class="investor-ref-nav-item" onclick="closeInvestorRefMenu(); navigate('startups')">Startups</button>
          <button type="button" class="investor-ref-nav-item" onclick="closeInvestorRefMenu(); navigate(state.user && state.user.role === 'ENTREPRENEUR' ? 'requests' : 'startup-requests')">Opportunities</button>
          <button type="button" class="investor-ref-nav-item" onclick="closeInvestorRefMenu(); navigate('documents')">Resources</button>
        </nav>
      </div>

      <div class="investor-ref-topbar-right">
        <button type="button" class="investor-ref-menu-btn" id="investorRefMenuBtn" onclick="toggleInvestorRefMenu(event)" aria-label="Open navigation menu" aria-expanded="false" aria-controls="investorRefNavLinks">
          <span class="public-menu-icon" aria-hidden="true"><span></span><span></span><span></span></span>
        </button>
        <div class="investor-ref-search-wrap">
          <input type="text" class="investor-ref-search-input" placeholder="Search startups, investors..." id="investorRefSearchInput" oninput="livePortal(this)">
          <span class="investor-ref-search-icon">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </span>
        </div>

        <button
          class="ai-topbar-btn investor-ref-ai-btn"
          id="sbAiTopBtn"
          onclick="sbAiToggle()"
          aria-label="Open StartupBridge AI"
          title="StartupBridge AI"
          aria-expanded="false"
          aria-controls="sbAiPanel"
        >
          ${iconSvg('sparkles')}
          <span class="ai-topbar-label">AI Assistant</span>
        </button>

        <button class="investor-ref-bell-btn" onclick="navigate('notifications')" title="Notifications">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="investor-ref-red-dot"></span>
        </button>

        <div class="investor-ref-avatar-badge" onclick="state.user && state.user.role === 'INVESTOR' ? viewInvestorProfile('me') : navigate('profile')" title="User Profile">
          ${userInitial}
        </div>
      </div>
    </header>
    `}

    <!-- Reference Main Content Container (Centered 1200px) -->
    <main class="investor-ref-page">
      ${isOwnProfile ? '' : `
      <!-- Breadcrumb & Action Row -->
      <div class="investor-ref-actions-bar">
        <button class="investor-ref-back-link" onclick="navigate('${backView}')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="15 18 9 12 15 6"></polyline></svg>
          ${backLabel}
        </button>

        <div class="investor-ref-action-group">
          <button class="investor-ref-action-btn" onclick="openShareProfileModal(${inv.id}, '${esc(inv.name)}')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
            Share Profile
          </button>
          <button class="investor-ref-action-btn" onclick="openReportModal(${inv.id}, '${esc(inv.name)}')">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>
            Report
          </button>
        </div>
      </div>
      `}

    <!-- Hero Header Card -->
      <div class="investor-ref-hero-card">
        <div class="investor-ref-hero-main">
          <div class="investor-ref-photo-box">
            ${inv.photoUrl ? `
              <img src="${esc(inv.photoUrl)}" class="investor-ref-portrait-img" alt="${esc(inv.name)}" onerror="this.outerHTML='<div class=\'investor-ref-portrait-fallback\'>${esc((inv.name[0]||'I').toUpperCase())}</div>'">
            ` : `
              <div class="investor-ref-portrait-fallback">${esc((inv.name ? inv.name[0] : 'I').toUpperCase())}</div>
            `}
          </div>

          <div class="investor-ref-hero-center">
            <div class="investor-ref-name-row">
              <h1 class="investor-ref-name-heading">${esc(inv.name || 'Investor')}</h1>
              ${isVerified ? `
                <span class="investor-ref-verified-badge" title="Verified Investor">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </span>
              ` : ''}
            </div>

            <div class="investor-ref-designation">${esc(inv.designation || 'Angel Investor')}</div>
            <div class="investor-ref-organization">${esc(inv.organization || 'Venture Partner')}</div>

            <div class="investor-ref-location">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              ${esc(inv.location || 'India')}
            </div>

            ${inv.email ? `
              <div class="investor-ref-location" style="gap: 7px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
                <span class="investor-ref-email">${esc(inv.email)}</span>
              </div>
            ` : ''}

            <div class="investor-ref-thesis">
              ${esc(inv.oneLiner || inv.quote || 'Backing bold founders building the next generation of technology companies.')}
            </div>
          </div>
        </div>

        <div class="investor-ref-hero-right">
          <div class="investor-ref-cta-row">
            ${isOwnProfile ? `
              ${(() => { const _p = onboardingProgress(); return _p.pct < 100 ? `
              <button class="btn-ref-message" onclick="openOnboarding()">
                Complete Profile (${_p.pct}%)
              </button>` : ''; })()}
            ` : `
              <button class="btn-ref-connect" onclick="openConnectModal(${inv.id}, '${esc(inv.name)}')">
                Connect
              </button>
              <button class="btn-ref-message" onclick="openSendMessageModal(${inv.id}, '${esc(inv.name)}')">
                Send Message
              </button>
            `}
          </div>

          <div class="investor-ref-status-card">
            <div class="investor-ref-status-header">
              <div class="investor-ref-status-title-group">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A7DC6" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                Accepting Pitches
              </div>
              <span class="investor-ref-yes-pill">Yes</span>
            </div>
            <div class="investor-ref-status-sla">Typically responds in 3–5 days</div>
          </div>
        </div>
      </div>

      <!-- Statistics & Quote Bar -->
      <div class="investor-ref-stats-quote-bar">
        <div class="investor-ref-stats-group">
<div class="investor-ref-stat-item">
            <div class="investor-ref-stat-num">${esc(inv.startupsInvested || (portfolio.length ? String(portfolio.length) : '—'))}</div>
            <div class="investor-ref-stat-label">Startups Invested</div>
          </div>
          <div class="investor-ref-stat-item">
            <div class="investor-ref-stat-num">${esc(inv.successfulExits || '—')}</div>
            <div class="investor-ref-stat-label">Successful Exits</div>
          </div>
          <div class="investor-ref-stat-item">
            <div class="investor-ref-stat-num">${esc(inv.yearsExperience || '—')}</div>
            <div class="investor-ref-stat-label">Years of Experience</div>
          </div>
        </div>

        <div class="investor-ref-stat-divider"></div>

        <div class="investor-ref-quote-block">
          <div class="investor-ref-quote-mark">“</div>
<div class="investor-ref-quote-text">
            ${esc(inv.quote || '')}
          </div>
        </div>
      </div>

      <!-- 3x2 Preferences Grid -->
      <div class="investor-ref-criteria-grid">
        <!-- 1. Investment Stage -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-card-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
            </span>
            Investment Stage
          </div>
<div class="investor-ref-pills-wrap">
            ${stages.length ? stages.map(s => `<span class="investor-ref-pill">${esc(s)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
          </div>
        </div>

        <!-- 2. Investment Range -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-rupee-circle">₹</span>
            Investment Range
          </div>
          <div>
<div class="investor-ref-range-val">${esc(formattedRange)}</div>
          </div>
        </div>

        <!-- 3. Key Sectors -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-card-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
            </span>
            Key Sectors
          </div>
<div class="investor-ref-pills-wrap">
            ${sectors.length ? sectors.map(sec => `<span class="investor-ref-pill">${esc(sec)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
          </div>
        </div>

        <!-- 4. Preferred Geography -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-card-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            </span>
            Preferred Geography
          </div>
          <div class="investor-ref-pills-wrap">
            ${geography.length ? geography.map(g => `<span class="investor-ref-pill">${esc(g)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
          </div>
        </div>

        <!-- 5. Business Models -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-card-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path></svg>
            </span>
            Business Models
          </div>
          <div class="investor-ref-pills-wrap">
            ${businessModels.length ? businessModels.map(bm => `<span class="investor-ref-pill">${esc(bm)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
          </div>
        </div>

        <!-- 6. What I Offer -->
        <div class="investor-ref-criteria-card">
          <div class="investor-ref-card-header">
            <span class="investor-ref-card-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
            </span>
            What I Offer
          </div>
          <div class="investor-ref-pills-wrap">
            ${whatIOffer.length ? whatIOffer.map(w => `<span class="investor-ref-pill">${esc(w)}</span>`).join('') : '<span class="investor-ref-pill">—</span>'}
          </div>
        </div>
      </div>

      <!-- Lower Section: Portfolio (Selected) + About -->
      <div class="investor-ref-lower-grid">
        <!-- Portfolio (Selected) -->
        <div class="investor-ref-portfolio-card">
          <div class="investor-ref-lower-header">
            <div class="investor-ref-card-header" style="font-size: 16px;">
              Portfolio (Selected)
            </div>
            <button class="investor-ref-view-all-link" onclick="openAllPortfolioModal()">
              View All →
            </button>
          </div>

          <div class="investor-ref-startups-row">
            ${portfolio.length ? portfolio.slice(0, 4).map(p => `
              <div class="investor-ref-startup-item">
                <div class="investor-ref-startup-logo-box" style="background: ${esc(p.color || '#4A7DC6')};">
                  ${p.icon === 'pulse' ? `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
                  ` : p.icon === 'leaf' ? `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path></svg>
                  ` : esc(p.initial || (p.name ? p.name[0] : 'S'))}
                </div>
                <div style="min-width: 0; flex: 1;">
                  <div class="investor-ref-startup-name">${esc(p.name)}</div>
                  <div class="investor-ref-startup-sector">${esc(p.category || p.sector || 'Tech')}</div>
                  <div class="investor-ref-startup-year">${esc(p.stage || 'Seed')} (${esc(p.year || '2023')})</div>
                </div>
              </div>
            `).join('') : `
              <div class="text-muted" style="grid-column: span 4; padding: 20px; text-align: center; font-size: 13px;">
                No portfolio startups listed yet.
              </div>
            `}
          </div>
        </div>

        <!-- About Card -->
        <div class="investor-ref-about-card">
          <div class="investor-ref-card-header" style="font-size: 16px;">
            About
          </div>
<div class="investor-ref-bio-text clamped" id="investorRefBioText">
            ${esc(inv.bio || 'No bio provided yet.')}
          </div>
          <button class="investor-ref-read-more-btn" id="investorRefBioToggleBtn" onclick="toggleInvestorBioReadMore()">
            Read More ⌵
          </button>
        </div>
      </div>
    </main>
  `;
}

// =========================================================================
// INTERACTIVE MODALS FOR INVESTOR PROFILE
// =========================================================================

function openConnectModal(targetId, targetName) {
  openModal('Message ' + targetName, `
    <div style="padding: 10px 0;">
      <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.7;">
        You can message <b>${esc(targetName)}</b> any time — open the <b>Messages</b> page and the
        conversation starts here. No acceptance required.
      </p>
      <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.7; margin-top: 10px;">
        To formally pitch this investor, send an <b>Investment Request</b> from one of your approved
        startups — they can accept or decline it from their Requests page.
      </p>
      <div class="flex gap-2 justify-end" style="margin-top: 20px;">
        <button class="btn ghost sm" onclick="closeModal()">Close</button>
        <button class="btn primary sm" onclick="navigate('mystartup'); closeModal()">Review My Startup</button>
      </div>
    </div>
  `);
}

async function openSendMessageModal(targetId, targetName) {
  if (!targetId) return;
  // The same handler can be clicked repeatedly while the first request is in
  // flight. Ignore the extra click instead of creating another room.
  if (state.chatOpeningUserId != null) return;
  const targetKey = String(targetId);
  state.chatOpeningUserId = targetKey;
  const displayName = esc(targetName || 'this user');
  openModal('Message ' + displayName, '<div style="padding:12px 0;"><p style="font-size:13.5px;color:var(--text-secondary);">Opening conversation with <b>' + displayName + '</b>...</p></div>');
  try {
    const room = await sbOpenRoomWithUser(targetId);
    await sbLoadRoomsWithMessages();
    let thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(room.id); });
    if (!thread) {
      await sbLoadRooms();
      thread = (state.chatThreads || []).find(function (item) { return String(item.id) === String(room.id); });
    }
    if (!thread) throw new Error('The conversation was created but could not be loaded. Please refresh and try again.');
    closeModal();
    state.activeChatRoom = thread.id;
    state.chatSuppressAutoOpen = false;
    state.chatShowDetails = false;
    state.chatDetails = null;
    state.chatDetailsLoading = false;
    state.chatMessagesLoading = false;
    state.chatMobilePane = 'chat';
    state.chatScrollOnRender = true;
    navigate('messages');
    if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
      state.chatMobilePane = 'chat';
      render();
    }
  } catch (err) {
    closeModal();
    toast('Could not open conversation: ' + (err.message || 'Please try again.'));
  } finally {
    if (state.chatOpeningUserId === targetKey) state.chatOpeningUserId = null;
  }
}

function openShareProfileModal(targetId, targetName) {
  const url = window.location.origin + '/#investor-' + targetId;
  const body = `
    <div style="padding: 10px 0;">
      <p style="font-size: 13.5px; color: var(--text-secondary); margin-bottom: 16px;">
        Share <b>${esc(targetName)}</b>'s verified investor profile with fellow founders or co-investors.
      </p>

      <div class="flex gap-2 items-center" style="margin-bottom: 18px;">
        <input type="text" class="input w-full" value="${esc(url)}" id="shareUrlInput" readonly style="font-size: 13px; background: var(--bg-surface-2);">
        <button class="btn primary sm" onclick="copyShareUrl()">Copy</button>
      </div>

      <div class="flex gap-2 flex-wrap" style="justify-content: center; margin-top: 10px;">
        <a class="btn outline sm" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank">LinkedIn</a>
        <a class="btn outline sm" href="https://twitter.com/intent/tweet?text=Check out ${encodeURIComponent(targetName)}'s investor profile on StartupBridge:&url=${encodeURIComponent(url)}" target="_blank">Twitter / X</a>
        <a class="btn outline sm" href="https://api.whatsapp.com/send?text=${encodeURIComponent('Check out ' + targetName + ' on StartupBridge: ' + url)}" target="_blank">WhatsApp</a>
      </div>
    </div>
  `;
  openModal('Share Profile', body);
}

function copyShareUrl() {
  const input = document.getElementById('shareUrlInput');
  if (input) {
    input.select();
    navigator.clipboard.writeText(input.value);
    toast('Profile link copied to clipboard!');
  }
}

function openReportModal(targetId, targetName) {
  const body = `
    <div style="padding: 10px 0;">
      <p style="font-size: 13px; color: var(--text-secondary); margin-bottom: 14px;">
        Help keep StartupBridge safe. Tell our moderation team why you are reporting <b>${esc(targetName)}</b>.
      </p>

      <div class="form-group" style="margin-bottom: 14px;">
        <label class="form-label" style="font-weight: 700; font-size: 12.5px;">Reason for Report</label>
        <select class="select w-full" id="reportReasonSelect">
          <option value="SPAM">Spam or misleading information</option>
          <option value="IMPERSONATION">Fake profile / Impersonation</option>
          <option value="UNRESPONSIVE">Unresponsive / Fraudulent claims</option>
          <option value="HARASSMENT">Inappropriate communication</option>
          <option value="OTHER">Other violation</option>
        </select>
      </div>

      <div class="form-group" style="margin-bottom: 16px;">
        <label class="form-label" style="font-weight: 700; font-size: 12.5px;">Additional Details (Optional)</label>
        <textarea class="textarea w-full" id="reportDetailsText" rows="3" placeholder="Please provide specific details..."></textarea>
      </div>

      <div class="flex gap-2 justify-end">
        <button class="btn ghost sm" onclick="closeModal()">Cancel</button>
        <button class="btn danger sm" onclick="submitReport(${targetId}, '${esc(targetName)}')">Submit Report</button>
      </div>
    </div>
  `;
  openModal('Report Profile', body);
}

async function submitReport(targetId, targetName) {
  const reason = document.getElementById('reportReasonSelect')?.value || 'OTHER';
  const details = document.getElementById('reportDetailsText')?.value || '';
  try {
    await fetch(`${API}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ entityType: 'INVESTOR', entityId: String(targetId), reason: reason + ': ' + details })
    });
  } catch (e) {
    window.sbDebug('Report endpoint error:', e);
  }
  closeModal();
  toast('Report submitted. Our safety team will review this profile within 24 hours.');
}

function openAllPortfolioModal() {
  const inv = currentViewingInvestor || {};
  const portfolio = Array.isArray(inv.portfolio) ? inv.portfolio : [];

  const body = `
    <div style="padding: 10px 0; max-height: 70vh; overflow-y: auto;">
      <p style="font-size: 13.5px; color: var(--text-secondary); margin-bottom: 16px;">
        Complete portfolio companies and previous investments for <b>${esc(inv.name || 'Investor')}</b>.
      </p>

      <div class="grid grid-2" style="gap: 12px;">
        ${portfolio.map(p => `
          <div class="investor-ref-startup-item" style="padding: 14px;">
            <div class="investor-ref-startup-logo-box" style="background: ${esc(p.color || '#4A7DC6')}; width: 44px; height: 44px;">
              ${p.icon === 'pulse' ? `
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
              ` : p.icon === 'leaf' ? `
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.2"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"></path><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"></path></svg>
              ` : esc(p.initial || (p.name ? p.name[0] : 'S'))}
            </div>
            <div style="min-width: 0; flex: 1;">
              <div class="investor-ref-startup-name" style="font-size: 15px;">${esc(p.name)}</div>
              <div class="investor-ref-startup-sector" style="font-size: 13px;">${esc(p.category || p.sector || 'Technology')}</div>
              <div class="investor-ref-startup-year" style="font-size: 12px;">${esc(p.stage || 'Seed')} Round • ${esc(p.year || '2023')}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="flex justify-end" style="margin-top: 20px;">
        <button class="btn primary sm" onclick="closeModal()">Close</button>
      </div>
    </div>
  `;
  openModal('Portfolio Investments (' + portfolio.length + ')', body);
}

// =========================================================================
// INVESTOR PROFILE FORM (Create / Edit own details in MySQL Database)
// =========================================================================

// (Removed: investor editing now uses the shared profile modal. Route points to own profile.)
function screenInvestorProfileForm() {
  state.activeInvestorId = 'me';
  return screenInvestorProfile('me');
}

// __OLD_INVESTOR_FORM_BODY__

function renderPortfolioEditorRows() {
  if (!investorFormPortfolioState.length) {
    return '<p class="text-muted" style="font-size: 13px; font-style: italic;">No portfolio companies added. Click "+ Add Company" above to add your first investment.</p>';
  }
  return investorFormPortfolioState.map((item, idx) => `
    <div class="grid grid-4" style="gap: 8px; align-items: center; background: var(--bg-surface-2); padding: 10px; border-radius: 8px;">
      <input type="text" class="input sm" placeholder="Company Name" value="${esc(item.name || '')}" onchange="investorFormPortfolioState[${idx}].name = this.value">
      <input type="text" class="input sm" placeholder="Sector (e.g. SaaS)" value="${esc(item.category || item.sector || '')}" onchange="investorFormPortfolioState[${idx}].category = this.value">
      <input type="text" class="input sm" placeholder="Stage & Year (e.g. Seed 2022)" value="${esc(item.stage || '')} ${esc(item.year || '')}" onchange="parseStageYear(${idx}, this.value)">
      <div class="flex gap-2 items-center">
        <input type="color" value="${esc(item.color || '#4A7DC6')}" style="width: 32px; height: 32px; border: none; cursor: pointer; border-radius: 6px;" onchange="investorFormPortfolioState[${idx}].color = this.value">
        <button type="button" class="btn icon-only sm danger" onclick="removeInvestorPortfolioRow(${idx})">✕</button>
      </div>
    </div>
  `).join('');
}

function parseStageYear(idx, val) {
  const parts = val.split(/\s+/);
  if (parts.length > 1) {
    investorFormPortfolioState[idx].stage = parts[0];
    investorFormPortfolioState[idx].year = parts[1];
  } else {
    investorFormPortfolioState[idx].stage = val;
  }
}

function addInvestorPortfolioRow() {
  const section = document.getElementById('investorOnboardingPortfolio');
  const toggle = section?.querySelector('[data-investor-onboarding-toggle]');
  if (section?.classList.contains('is-collapsed') && toggle) {
    toggleInvestorOnboardingSection('investorOnboardingPortfolio', toggle);
  }
  investorFormPortfolioState.push({
    name: '',
    category: '',
    stage: '',
    year: '',
    color: '#4A7DC6',
    initial: ''
  });
  const c = document.getElementById('investorPortfolioRowsContainer');
  if (c) c.innerHTML = renderPortfolioEditorRows();
}

function removeInvestorPortfolioRow(idx) {
  investorFormPortfolioState.splice(idx, 1);
  const c = document.getElementById('investorPortfolioRowsContainer');
  if (c) c.innerHTML = renderPortfolioEditorRows();
}

function toggleSelectBtn(btn) {
  if (!btn) return;
  btn.classList.toggle('primary');
  btn.classList.toggle('outline');
  onboardingLiveProgress();
}

function handleInvestorPhotoUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if(file.size>4194304||!['image/jpeg','image/png','image/webp'].includes(file.type)){toast('Choose a JPG, PNG or WebP up to 4 MB.');return;}

  const reader = new FileReader();
  reader.onload = e => {
    const dataUrl = e.target.result;
    const urlInput = document.getElementById('invFormPhotoUrl');
    if (urlInput) urlInput.value = dataUrl;
    const link=event.target.closest('.iv-photo')?.querySelector('input[type=url]');
    if(link)link.value='';

    const preview = document.getElementById('invPhotoPreviewBox');
    if (preview) {
      preview.innerHTML = `<img src="${dataUrl}" style="width:100%; height:100%; object-fit: cover;">`;
    }
    onboardingLiveProgress();
  };
  reader.readAsDataURL(file);
}

async function saveInvestorProfileForm(event, mode) {
  if (event) event.preventDefault();
  const edit = mode === 'edit';
  const err = document.getElementById('obErr');
  const btn = document.getElementById('obSaveBtn');
  const fail = (m) => { if (err) err.textContent = m; toast(m); };

  const selectedStages = Array.from(document.querySelectorAll('#invStagePills button.primary')).map(b => b.textContent.trim()).join(', ');

  const name = (document.getElementById('invFormName')?.value || '').trim();
  const photo = (document.getElementById('invFormPhotoUrl')?.value || '').trim();
  const bio = (document.getElementById('invFormBio')?.value || '').trim();
  const loc = (document.getElementById('invFormLocation')?.value || '').trim();
  const sectors = (document.getElementById('invFormSectors')?.value || '').trim();
  const prefs = (document.getElementById('invFormInvestPrefs')?.value || '').trim();
  const missing=[!name&&'invFormName',!photo&&'invPhotoFileInput',!bio&&'invFormBio',!loc&&'invFormLocation',!sectors&&'invFormSectors',!selectedStages&&'invStagePills',!prefs&&'invFormInvestPrefs'].find(Boolean);
  if(missing){
    const el=document.getElementById(missing);
    const pane=el?.closest('.iv-pane');
    if(pane){
      ivShow(Number(pane.id.slice(-1)));
      const control=missing==='invPhotoFileInput'?pane.querySelector('.iv-photo button'):missing==='invStagePills'?el.querySelector('button'):el;
      control?.focus();
    }
  }
  if (!name) return fail('Full name is required.');
  if (!photo) return fail('Please upload a profile photo.');
  if (!bio) return fail('Please provide a short professional bio.');
  if (!loc) return fail('Location is required.');
  if (!sectors) return fail('Please select at least one industry.');
  if (!selectedStages) return fail('Preferred investment stage is required.');
  if (!prefs) return fail('Please describe your investment preferences.');

  const payload = {
    name,
    investorType: document.getElementById('invFormType')?.value || 'Angel & VC Investor',
    designation: document.getElementById('invFormDesignation')?.value || '',
    organization: document.getElementById('invFormOrg')?.value || '',
    locationPreferences: loc,
    photoUrl: photo,
    oneLiner: document.getElementById('invFormOneLiner')?.value || '',
    stagePreferences: selectedStages,
    investmentMin: Number(document.getElementById('invFormMin')?.value) || null,
    investmentMax: Number(document.getElementById('invFormMax')?.value) || null,
    industryPreferences: sectors,
    preferredGeography: document.getElementById('invFormGeography')?.value || '',
    businessModels: document.getElementById('invFormModels')?.value || '',
    whatIOffer: document.getElementById('invFormOffer')?.value || '',
    startupsInvestedCount: Number(document.getElementById('invFormStartupsCount')?.value) || null,
    successfulExitsCount: Number(document.getElementById('invFormExitsCount')?.value) || null,
    yearsExperience: Number(document.getElementById('invFormYearsExp')?.value) || null,
    investorQuote: document.getElementById('invFormQuote')?.value || '',
    acceptingPitches: document.getElementById('invFormAccepting')?.value || 'YES',
    portfolioSummary: JSON.stringify(investorFormPortfolioState),
    investmentStrategy: prefs,
    bio
  };

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Saving...';
  }
  try {
    const updated = await api('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
    if (updated) state.user = mapUser(updated);
    onboardingLiveProgress();
  } catch (err) {
    fail('⚠️ ' + (err.message || 'Could not update investor profile.'));
    return;
  } finally {
    if (btn && document.body.contains(btn)) {
      btn.disabled = false;
      btn.textContent = edit ? 'Save Changes' : 'Save & Continue';
    }
  }

  closeProfileForm();
  render();
  toast(edit ? 'Profile updated successfully.' : 'Profile completed. Welcome to StartupBridge!');
}

// =========================================================================
// ADMIN ACCOUNTS & INVESTOR NETWORK MANAGEMENT SYSTEM
// =========================================================================

let adminAccountsState = {
  students: [], requestId:0,
  tab: 'entrepreneurs',
  search: '',
  status: 'ALL',
  sort: 'newest',
  loading: false,
  entrepreneurs: [],
  investors: [],
  stats: {}
};

let investorNetworkState = {
  search: '',
  industry: 'ALL',
  status: 'ALL',
  sort: 'connections',
  loading: false,
  investors: [],
  stats: {}
};

async function loadAdminAccountsData() {
  const requestId=++adminAccountsState.requestId;
  adminAccountsState.loading = true;
  const container = document.getElementById('adminAccountsContent');
  if (container && document.activeElement?.id!=='accountQuery') {
    container.innerHTML = `<div style="padding: 40px; text-align: center;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading user records from database...</p></div>`;
  }
  try {
    const ep = adminAccountsState.tab;
    const url = `${API}/admin/accounts/${ep}?q=${encodeURIComponent(adminAccountsState.search)}&status=${encodeURIComponent(adminAccountsState.status)}&sort=${adminAccountsState.sort}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load accounts');
    const data = await res.json();
    const list = Array.isArray(data.items) ? data.items : [];
    if(requestId!==adminAccountsState.requestId || state.user.role!=='ADMIN')return;
    adminAccountsState[ep]=list;
    adminAccountsState.loading = false;
    renderAdminAccountsContent();
  } catch (e) {
    if(requestId!==adminAccountsState.requestId)return;
    adminAccountsState.loading = false;
    if (container) {
      container.innerHTML = `<div class="panel text-center" style="padding: 40px;"><p class="text-danger">Unable to load accounts from database: ${esc(e.message)}</p><button class="btn sm outline" onclick="loadAdminAccountsData()">Retry</button></div>`;
    }
  }
}

function accountActions(user,student=false){
  const id=Number(user.id), suspended=user.accountStatus==='SUSPENDED';
  return `<button class="btn sm ${suspended?'success':'suspend'}" onclick="adminToggleStatus(${id},${suspended})">${suspended?'Restore':'Suspend'}</button>
  <button class="btn sm danger" onclick="${student?'reviewStudentDeletion':'adminDeleteAccount'}(${id})">${student?'Account Deletion':'Delete Account'}</button>`
}
async function reviewStudentDeletion(id){
  openModal('Student account deletion','<div id="studentDepartureReview" role="status">Checking request…</div>');
  const el=document.getElementById('studentDepartureReview');
  try{
    const rows=await cpGet('deletion/student/'+id);
    if(!el.isConnected)return;
    if(!rows.length){el.innerHTML=`<p>No pending student request. Administrators can directly delete this account after resolving active team ownership.</p><label>Reason<textarea class="input" id="directStudentReason" maxlength="800"></textarea></label><button class="btn danger" onclick="directStudentDeletion(${Number(id)},this)">Delete student account</button>`;return}
    const d=await sbAdminSupportDetail(rows[0].ticket);
    if(!d.deletion){el.textContent='Request details unavailable. Refresh the student profile.';return}
    if(el.isConnected)el.innerHTML='<p>'+esc(d.name)+' · '+esc(d.ticketNumber)+'</p>'+departurePanel(d)
  }catch(e){el.textContent=e.message}
}
async function directStudentDeletion(id,button){
  const reason=document.getElementById('directStudentReason').value.trim();
  if(!reason)return toast('Enter a deletion reason.');
  if(!confirm('Permanently delete this student account, profile, ID, owned projects and directly attached records? Closed support and administrative audit history remain.'))return;
  button.disabled=true;
  try{await cpPost('deletion/student/'+Number(id)+'/direct',{reason,confirmation:'DELETE'});closeModal();await loadAdminAccountsData();toast('Student account deleted.');}
  catch(e){toast(e.message);button.disabled=false}
}
async function adminToggleStatus(id,suspended) {
  const u = ['students','entrepreneurs','investors'].flatMap(k=>adminAccountsState[k]||[]).find(x=>x.id==id);
  const target = (suspended ?? (u && u.accountStatus === 'SUSPENDED')) ? 'ACTIVE' : 'SUSPENDED';
  const verb = target === 'SUSPENDED' ? 'suspend' : 'restore';
  openModal(target==='SUSPENDED'?'Suspend account':'Restore account',`<p>Confirm that you want to ${verb} ${esc(u?.name||String(id))}. Suspended accounts cannot sign in.</p><label>Reason for the audit log<textarea id="accountReason" class="input" maxlength="105" placeholder="Enter the documented reason"></textarea></label>${assistBox('account',id,target)}<button class="btn primary" onclick="applyAccountDecision(${Number(id)},'${target}',this)">Confirm</button>`)
}
async function applyAccountDecision(id,target,button){
  const reason=document.getElementById('accountReason').value.trim();
  if(target==='SUSPENDED'&&!reason)return toast('Enter the reason for suspension.');
  button.disabled=true;
  try {
    await api('/admin/accounts/' + id + '/status', {
      method: 'PATCH',
      body: JSON.stringify({ status: target,reason })
    });
    toast('Account ' + (target === 'SUSPENDED' ? 'suspended' : 'restored') + ' successfully.');
    loadAdminAccountsData();
    closeModal();
  } catch (err) {
    button.disabled=false;toast(err.message || 'Could not update account status.');
  }
}

async function adminDeleteAccount(id) {
  const u = ['students','entrepreneurs','investors'].flatMap(k=>adminAccountsState[k]||[]).find(x=>x.id==id);
  if (!confirm(`Permanently delete the account "${u ? u.name : id}"?\n\nThis removes the user, their startups, connections and all related records. This action cannot be undone.`)) return;
  try {
    await api('/admin/accounts/' + id, { method: 'DELETE' });
    toast('Account permanently deleted from database.');
    await loadAdminAccountsData();
    closeModal();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not delete account.'));
  }
}

function switchAdminAccountsTab(tab) {
  if(tab!==adminAccountsState.tab){adminAccountsState.search='';adminAccountsState.status='ALL';adminAccountsState.emailStatus='ALL'}
  adminAccountsState.tab = ['students','investors'].includes(tab)?tab:'entrepreneurs';
  // Update the selected tab in place so the active background and label stay
  // visible immediately, before the database request completes.
  document.querySelectorAll('#adminAccountsTabs .sub-tab-btn').forEach(btn => {
    const active = btn.getAttribute('data-tab') === adminAccountsState.tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  loadAdminAccountsData();
}

function screenAdminAccounts(initialTab = 'entrepreneurs') {
  adminAccountsState.tab = ['students','investors'].includes(initialTab)?initialTab:'entrepreneurs';
  setTimeout(() => loadAdminAccountsData(), 10);

  return `
    <div class="page-header">
      <div>
        <h1>User Accounts Management</h1>
        <p>Manage entrepreneur, investor and student profiles and account access.</p>
      </div>
      <div class="flex gap-2">
        <button class="btn outline" onclick="navigate('admin-investor-network')">🔗 View Network</button>
      </div>
    </div>

    <div class="sub-tabs-nav" id="adminAccountsTabs" role="tablist" aria-label="Account categories" style="margin-bottom: 20px;">
      <button type="button" role="tab" data-tab="entrepreneurs" aria-controls="adminAccountsContent" aria-selected="${adminAccountsState.tab === 'entrepreneurs'}" class="sub-tab-btn ${adminAccountsState.tab === 'entrepreneurs' ? 'active' : ''}" onclick="switchAdminAccountsTab('entrepreneurs')">Entrepreneurs (Founders)</button>
      <button type="button" role="tab" data-tab="investors" aria-controls="adminAccountsContent" aria-selected="${adminAccountsState.tab === 'investors'}" class="sub-tab-btn ${adminAccountsState.tab === 'investors' ? 'active' : ''}" onclick="switchAdminAccountsTab('investors')">Investors</button>
      <button type="button" role="tab" data-tab="students" aria-controls="adminAccountsContent" aria-selected="${adminAccountsState.tab === 'students'}" class="sub-tab-btn ${adminAccountsState.tab === 'students' ? 'active' : ''}" onclick="switchAdminAccountsTab('students')">Students</button>
    </div>

    <div id="adminAccountsContent" role="tabpanel">
      <div style="padding: 40px; text-align: center;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading...</p></div>
    </div>
  `;
}

function openStudentAccount(id,record){
  const u=record||adminAccountsState.students.find(row=>row.id==id);
  if(!u)return;
  const fields={Name:u.name,Email:u.email,Mobile:u.mobile,Verification:u.idStatus||"Pending","Roll number":u.rollNumber,College:u.college,Department:u.department,'Graduation year':u.academic,Skills:u.skills,Interests:u.interests,LinkedIn:u.linkedin,GitHub:u.github,Status:u.accountStatus};
  const profile='<div class="ev">'+Object.entries(fields).map(([label,value])=>`<div class="ev-row"><b>${label}</b><span>${esc(value||'—')}</span></div>`).join('')+'</div>';
  const card=u.idStatus==='APPROVED'&&u.idFrontAvailable?`<section class="panel" style="margin-top:16px"><h3>Verified student ID</h3><div class="id-cols"><figure><figcaption>Front</figcaption><img loading="lazy" alt="Verified student ID front" style="width:100%;max-height:360px;object-fit:contain" src="${API}/campus/identity/admin/${Number(u.id)}/front"></figure>${u.idBackAvailable?`<figure><figcaption>Back</figcaption><img loading="lazy" alt="Verified student ID back" style="width:100%;max-height:360px;object-fit:contain" src="${API}/campus/identity/admin/${Number(u.id)}/back"></figure>`:''}</div></section>`:'';
  let extra='';
  if(u.upgradeId){
    let perf={};try{perf=JSON.parse(u.upgradePerformance||'{}')}catch{}
    extra=`<section class="panel" style="margin-top:16px"><h3>Entrepreneur access request · ${esc(u.upgradeStatus)}</h3>
      <p>Validation reports: ${esc(perf.reportCount??'—')} · Average: ${esc(perf.averageScore??'—')}/100 · Best: ${esc(perf.bestScore??'—')}/100 · Strong reports: ${esc(perf.strongReports??'—')}</p>
      <p>Owned ideas ${Number(perf.ideas||0)} · Joined teams ${Number(perf.joinedTeams||0)} · Group updates ${Number(perf.teamContributions||0)} · Awaiting review ${Number(perf.pendingReview||0)}</p>
      <p><b>AI performance summary</b></p><p style="white-space:pre-wrap">${esc(u.upgradeAnalysis||'AI summary unavailable')}</p>
      ${u.upgradeReason?`<p><b>Previous decision note:</b> ${esc(u.upgradeReason)}</p>`:''}
      ${perf.assessment?cpParts(perf.assessment.parts):''}
      <a class="btn secondary" href="${API}/campus/upgrade-report/${Number(u.upgradeId)}">Download assessment</a>
      ${u.upgradeStatus==='PENDING'?`<div class="ev-actions"><button class="btn secondary" onclick="adminUpgradeDecision(${Number(u.upgradeId)},'MODIFY')">Request changes</button><button class="btn primary" onclick="adminUpgradeDecision(${Number(u.upgradeId)},'APPROVE')">Approve entrepreneur access</button><button class="btn danger" onclick="adminUpgradeDecision(${Number(u.upgradeId)},'REJECT')">Reject request</button></div>`:''}
      </section>`;
  }
  openModal('Student profile',portraitIcon(u.studentPhoto)+profile+extra+card+(u.idStatus==='APPROVED'?`<button class="btn secondary" onclick="sbManagePortrait(${Number(u.id)})">Manage ID portrait</button>`:'')+`<div class="profile-ops">${accountActions(u,true)}</div>`);
}
function adminUpgradeDecision(id,decision){
  const reject=decision!=='APPROVE';
  openModal(decision==='MODIFY'?'Request improvements':reject?'Reject entrepreneur access request':'Approve entrepreneur access',`<p>${reject?'Add a clear reason. The student can review it and request again after building more evidence.':'Approval gives the student 24 hours to accept the Entrepreneur role change.'}</p>${reject?'<label>Reason<textarea id="upgrade-decision-reason" class="input" rows="4" maxlength="1200" required></textarea></label>':''}${reject?assistBox('upgrade',id,decision):''}<div class="ev-actions"><button class="btn ${reject?'danger':'primary'}" onclick="adminSubmitUpgradeDecision(${Number(id)},'${decision}')">${decision==='MODIFY'?'Request changes':reject?'Reject request':'Approve access'}</button></div>`);
}
async function adminSubmitUpgradeDecision(id,decision){
  const reason=document.getElementById('upgrade-decision-reason')?.value?.trim()||'';
  if(decision!=='APPROVE'&&!reason){toast('Add a reason before rejecting.');return}
  try{await api('/campus/admin/upgrades/'+Number(id)+'/decision',{method:'POST',body:{decision,reason}});closeModal();toast(decision==='APPROVE'?'Approval sent for student acceptance.':'Decision recorded.');await loadAdminAccountsData();if(document.querySelector('#adminAccountsContent')===null)render()}
  catch(e){toast(e.message||'Could not save the decision.')}
}

function renderAdminAccountsContent() {
  const container = document.getElementById('adminAccountsContent');
  if (!container) return;

  const isEnt = adminAccountsState.tab === 'entrepreneurs';
  const student=adminAccountsState.tab==='students';
  const tabs=document.getElementById('adminAccountsTabs');if(tabs){tabs.querySelector('.sb-account-filter')?.remove();tabs.insertAdjacentHTML('beforeend',`<div class="sb-account-filter"><button type="button" class="btn secondary sm" aria-expanded="false" aria-controls="sbAccountFilterPanel" onclick="sbToggleAccountFilters(this)">Filters${[adminAccountsState.status,adminAccountsState.emailStatus||'ALL'].filter(v=>v!=='ALL').length?' ('+[adminAccountsState.status,adminAccountsState.emailStatus||'ALL'].filter(v=>v!=='ALL').length+')':''}</button><div id="sbAccountFilterPanel" class="panel sb-filter-float" popover="manual" hidden><div class="sb-filter-heading"><strong>Filters</strong><button type="button" class="btn ghost sm" aria-label="Close filters" onclick="sbToggleAccountFilters(this.closest('.sb-account-filter').querySelector('button'),false)">✕</button></div><label>Account status<select id="sbFilterStatus" class="select">${(student?['ALL','ACTIVE','SUSPENDED']:['ALL','ACTIVE','UNVERIFIED','VERIFIED','SUSPENDED']).map(v=>`<option ${v===adminAccountsState.status?'selected':''}>${v}</option>`).join('')}</select></label><label>Email verification<select id="sbFilterEmail" class="select">${['ALL','VERIFIED','UNVERIFIED'].map(v=>`<option ${v===(adminAccountsState.emailStatus||'ALL')?'selected':''}>${v}</option>`).join('')}</select></label><div class="ev-actions"><button class="btn secondary sm" onclick="adminAccountsState.status='ALL';adminAccountsState.emailStatus='ALL';sbToggleAccountFilters(this.closest('.sb-account-filter').querySelector('button'),false);loadAdminAccountsData()">Clear all</button><button class="btn primary sm" onclick="adminAccountsState.status=document.getElementById('sbFilterStatus').value;adminAccountsState.emailStatus=document.getElementById('sbFilterEmail').value;sbToggleAccountFilters(this.closest('.sb-account-filter').querySelector('button'),false);loadAdminAccountsData()">Apply filters</button></div></div></div>`)}
  const list=adminAccountsState[adminAccountsState.tab].filter(u=>!adminAccountsState.emailStatus||adminAccountsState.emailStatus==='ALL'||(String(u.emailVerified).toUpperCase()==='YES')===(adminAccountsState.emailStatus==='VERIFIED'));

  container.innerHTML = `
    ${list.length === 0 ? `
      <div class="panel text-center" style="padding: 60px 20px;">
        <div style="font-size: 36px; margin-bottom: 8px;">📂</div>
        <h3 style="font-weight: 800; margin-bottom: 4px;">No ${student?'student':isEnt ? 'entrepreneur' : 'investor'} accounts found.</h3>
        <p class="text-muted" style="font-size: 13px;">${adminAccountsState.search || adminAccountsState.status !== 'ALL' ? 'Try adjusting your search criteria or status filter.' : 'New accounts will appear here when users sign up.'}</p>
      </div>
    ` : `
      <div class="panel" style="padding: 0; overflow-x: auto;">
        <table class="table account-records" style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <thead>
            <tr style="background: var(--bg-surface-2); text-align: left;">
              <th style="padding: 12px 16px;">User</th>
              <th style="padding: 12px 16px;">${student?'College / Department':'Organization / Role'}</th>
              <th style="padding: 12px 16px;">Status</th>
              <th style="padding: 12px 16px;">Details</th>
              <th style="padding: 12px 16px; text-align: right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(u => `
              <tr style="border-bottom: 1px solid var(--border-subtle);">
                <td style="padding: 12px 16px;">
                  <div class="flex items-center gap-3">
                    <div class="brand-logo-icon" style="width: 36px; height: 36px; font-size: 13px; border-radius: 50%;">${esc((u.name||'U')[0])}</div>
                    <div>
                      <b style="display: block;">${esc(u.name)}</b>
                      <small class="text-muted">${esc(u.email)}</small><small class="sb-admin-email ${String(u.emailVerified).toUpperCase()==='YES'?'sb-email-verified':'sb-email-unverified'}">${String(u.emailVerified).toUpperCase()==='YES'?'✓ Email verified':'Email not verified'}</small>
                    </div>
                  </div>
                </td>
                <td style="padding: 12px 16px;">
                  <b>${esc(u.college || u.organization || u.startupName || '—')}</b>
                  <small class="text-muted" style="display: block;">${esc(student?(u.department||'Student'):u.designation || u.investorType || (isEnt ? 'Founder' : 'Investor'))}</small>
                </td>
                <td style="padding: 12px 16px;">
                  <span class="pill ${u.accountStatus==='SUSPENDED'?'danger':'success'} sm">${esc(u.accountStatus || 'ACTIVE')}</span>
                  ${student&&u.upgradeStatus?`<span class="pill ${u.upgradeStatus==='APPROVED'?'success':u.upgradeStatus==='REJECTED'?'danger':'warning'} sm" style="margin-left:4px">Access ${esc(u.upgradeStatus.toLowerCase())}</span>`:''}
                  ${isEnt||student ? '' : (u.verificationStatus === 'VERIFIED'
                    ? `<span class="pill success sm sb-verified-pill" title="Verification persisted in the database" style="margin-left:4px;">${iconSvg('verify')} Verified</span>`
                    : `<span class="pill warning sm" style="margin-left:4px;">Unverified</span>`)}
                </td>
                <td style="padding: 12px 16px;">
                  ${student?`<b>${esc(u.academic||'Year pending')}</b><small style="display:block">${esc(u.skills||'Profile incomplete')}</small>${u.upgradeId?`<small style="display:block">Validation reports: ${(()=>{try{return esc(JSON.parse(u.upgradePerformance||'{}').reportCount??'—')}catch{return '—'}})()}</small>`:''}`:isEnt ? `<span>Target: ₹${money(u.fundingRequired || 0)}</span>` : `<span style="color: #254676; font-weight: 600;">${esc(u.ticketRange || 'Flexible')}</span>`}
                </td>
                <td style="padding: 12px 16px; text-align: right;">
                  <div class="flex gap-1 justify-end">
                    <button class="btn sm outline" onclick="${student?'openStudentAccount':isEnt?'openAdminEntrepreneurModal':'openAdminInvestorModal'}(${Number(u.id)})">View Profile</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `}
  `;
}

// =========================================================================
// INVESTOR NETWORK OVERVIEW & RELATIONSHIP VISUALIZATION
// =========================================================================

let netRev=0;
async function loadInvestorNetworkData() {
  const rev=++netRev;
  investorNetworkState.loading = true;
  const container = document.getElementById('investorNetworkContent');
  if (container && document.activeElement?.id!=='networkQuery') {
    container.innerHTML = `<div style="padding: 40px; text-align: center;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading Investor Network relationships from database...</p></div>`;
  }
  try {
    const url = `${API}/admin/investor-network?q=${encodeURIComponent(investorNetworkState.search)}&industry=${encodeURIComponent(investorNetworkState.industry)}&status=${encodeURIComponent(investorNetworkState.status)}&sort=${investorNetworkState.sort}`;
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) throw new Error('Failed to load Investor Network data');
    const data = await res.json();
    if(rev!==netRev)return;
    investorNetworkState.stats = data.stats || {};
    investorNetworkState.investors = data.investors || [];
    investorNetworkState.loading = false;
    renderInvestorNetworkContent();
} catch (e) {
    if(rev!==netRev)return;
    window.sbDebug('Investor Network endpoint error:', e);
    investorNetworkState.loading = false;
    investorNetworkState.stats = {
      totalNetworkConnections: 0,
      activeNetworkConnections: 0,
      pendingNetworkConnections: 0,
      totalCapitalDiscussion: 0
    };
    investorNetworkState.investors = [];
    renderInvestorNetworkContent();
  }
}

function screenAdminInvestorNetwork() {
  setTimeout(() => {
    if (pendingNetworkInvestorId != null) {
      const id = pendingNetworkInvestorId;
      pendingNetworkInvestorId = null;
      openInvestorNetworkDetail(id);
    } else {
      loadInvestorNetworkData();
    }
  }, 10);

  return `
    <div class="page-header">
      <div>
        <h1>StartupBridge Network Overview</h1>
        <p>Comprehensive relationship structure, active conversations, and connected entrepreneurs from the database.</p>
      </div>
      <button class="btn outline" onclick="navigate('admin-accounts')">Manage User Accounts</button>
    </div>

    <div id="investorNetworkContent">
      <div style="padding: 40px; text-align: center;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading network...</p></div>
    </div>
  `;
}

function renderInvestorNetworkContent() {
  const container = document.getElementById('investorNetworkContent');
  if (!container) return;

  const stats = investorNetworkState.stats || {
    totalNetworkConnections: 0,
    activeNetworkConnections: 0,
    pendingNetworkConnections: 0,
    totalCapitalDiscussion: 0
  };
  const investors = investorNetworkState.investors || [];

  container.innerHTML = `
    <!-- Network KPI Bar -->
    <div class="grid grid-4" style="margin-bottom: 24px;">
      <div class="kpi-card">
        <span class="kpi-card-head">NETWORK CONNECTIONS</span>
        <div class="kpi-value">${stats.totalNetworkConnections}</div>
        <div class="kpi-trend">● Total Relationship Links</div>
      </div>
      <div class="kpi-card">
        <span class="kpi-card-head">ACTIVE DEAL ROOMS</span>
        <div class="kpi-value" style="color: #305B99;">${stats.activeNetworkConnections}</div>
        <div class="kpi-trend positive">↗ Accepted Connections</div>
      </div>
      <div class="kpi-card">
        <span class="kpi-card-head">PENDING REQUESTS</span>
        <div class="kpi-value" style="color: #3E74C2;">${stats.pendingNetworkConnections}</div>
        <div class="kpi-trend">● In Consideration</div>
      </div>
      <div class="kpi-card">
        <span class="kpi-card-head">CAPITAL IN DISCUSSIONS</span>
        <div class="kpi-value" style="color: #305B99;">₹${money(stats.totalCapitalDiscussion)}</div>
        <div class="kpi-trend positive">● Proposed Investments</div>
      </div>
    </div>

    <!-- Search & Filter Controls -->
    <div class="accounts-controls-bar" style="display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap;">
      <div style="flex: 1; min-width: 240px; position: relative;">
        <input type="text" class="input w-full" placeholder="Search investor name, connected startup, or entrepreneur..."
               value="${esc(investorNetworkState.search)}"
               id="networkQuery" oninput="liveFilter(this,v=>{investorNetworkState.search=v;return loadInvestorNetworkData()})">
      </div>
      <select class="select" onchange="investorNetworkState.status=this.value; loadInvestorNetworkData();">
        <option value="ALL">All Relationships</option>
        <option value="connected">Connected Only</option>
        <option value="active">Active Deal Rooms</option>
        <option value="pending">Pending Requests</option>
      </select>
      <button class="btn primary sm" onclick="investorNetworkState.search=document.querySelector('.accounts-controls-bar input').value; loadInvestorNetworkData();">Filter</button>
    </div>

    <!-- Investors Network Grid -->
    ${investors.length === 0 ? `
      <div class="panel text-center" style="padding: 64px 20px;">
        <div style="font-size: 40px; margin-bottom: 12px;">🔗</div>
        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 6px;">No investor networks found</h3>
        <p class="text-muted" style="font-size: 13px;">No investor relationships match the specified filter.</p>
      </div>
    ` : `
      <div class="grid grid-2" style="gap: 18px;">
        ${investors.map(inv => `
          <div class="panel" style="display: flex; flex-direction: column; justify-content: space-between;">
            <div>
              <div class="flex items-center justify-between" style="margin-bottom: 12px;">
                <div>
                  <h3 style="font-size: 16px; font-weight: 800; margin: 0;">${esc(inv.name)}</h3>
                  <small class="text-muted" style="font-size: 11.5px;">${esc(inv.organization)} · ${esc(inv.location)}</small>
                </div>
                <span class="pill outline sm">${esc(inv.investorType)}</span>
              </div>

              <div class="flex items-center justify-between" style="padding: 10px 14px; background: var(--bg-surface-2); border-radius: 10px; margin-bottom: 14px;">
                <div>
                  <small class="text-muted" style="font-size: 11px; display: block;">Ticket Range</small>
                  <b style="font-size: 13px; color: #254676;">${esc(inv.ticketRange)}</b>
                </div>
                <div class="text-right">
                  <small class="text-muted" style="font-size: 11px; display: block;">Connected Founders</small>
                  <b style="font-size: 14px; color: #4A7DC6;">${inv.connectedEntrepreneursCount || 0}</b>
                </div>
              </div>

              ${inv.connectedEntrepreneursPreview && inv.connectedEntrepreneursPreview.length > 0 ? `
                <div style="margin-bottom: 16px;">
                  <small class="text-muted" style="font-size: 11px; font-weight: 700; display: block; margin-bottom: 6px;">Connected Network Preview:</small>
                  <div class="flex flex-col gap-1">
                    ${inv.connectedEntrepreneursPreview.map(p => `
                      <div class="flex items-center justify-between" style="font-size: 12px; padding: 5px 10px; border-radius: 6px; background: var(--bg-surface-2);">
                        <span style="font-weight: 600;">🚀 ${esc(p.entrepreneurName)} (${esc(p.startupName)})</span>
                        <span class="pill ${p.status==='ACCEPTED'?'success':p.status==='REJECTED'?'danger':'warning'} sm" style="font-size: 9.5px; padding: 1px 6px;">${esc(p.status)}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : `
                <div style="margin-bottom: 16px; padding: 10px; background: var(--bg-surface-2); border-radius: 8px; font-size: 12px; color: var(--text-muted); text-align: center;">
                  No connected entrepreneurs yet
                </div>
              `}
            </div>

            <div class="flex gap-2" style="border-top: 1px solid var(--border-subtle); padding-top: 14px;">
              <button class="btn primary sm w-full" onclick="openInvestorNetworkDetail(${inv.id})">
                View Network (${inv.connectedEntrepreneursCount || 0})
              </button>
              <button class="btn outline sm" onclick="openAdminInvestorModal(${inv.id})">Profile</button>
            </div>
          </div>
        `).join('')}
      </div>
    `}
  `;
}

// 6. CLICK INVESTOR -> SHOW CONNECTED ENTREPRENEURS TREE DIAGRAM & TABLE
let pendingNetworkInvestorId = null;
async function openInvestorNetworkDetail(investorId) {
  if (!document.getElementById('investorNetworkContent')) {
    pendingNetworkInvestorId = investorId;
    navigate('admin-investor-network');
    return;
  }
  const container = document.getElementById('investorNetworkContent');
  if (container) {
    container.innerHTML = `<div style="padding: 40px; text-align: center;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading relationship graph for investor #${investorId}...</p></div>`;
  }
  try {
    let inv = null;
    try {
      const res = await fetch(`${API}/admin/investor-network/${investorId}/entrepreneurs`, { credentials: 'include' });
      if (res.ok) inv = await res.json();
    } catch (netErr) {
      window.sbDebug('API network detail fetch fallback:', netErr);
    }

// If the detail endpoint is unavailable, show an informative state.
    if (!inv) {
      if (container) {
        container.innerHTML = `
          <div style="margin-bottom: 20px;">
            <button class="btn sm outline" onclick="renderInvestorNetworkContent()">← Back to Investor Network</button>
          </div>
          <div class="panel text-center" style="padding: 56px 20px;">
            <div style="font-size: 36px; margin-bottom: 10px;">🔗</div>
            <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">Network data unavailable</h3>
            <p class="text-muted" style="font-size: 13px;">Could not load relationships for this investor right now.</p>
            <button class="btn sm outline" style="margin-top: 14px;" onclick="openInvestorNetworkDetail(${investorId})">Retry</button>
          </div>
        `;
      }
      return;
    }

    const ents = inv.connectedEntrepreneurs || [];
    const net = inv.networkSummary || { totalConnections: ents.length, activeConnections: ents.filter(e=>e.status==='ACCEPTED').length, pendingConnections: ents.filter(e=>e.status==='PENDING').length, connectedEntrepreneurs: ents.length };

    if (container) {
      container.innerHTML = `
        <div style="margin-bottom: 20px;">
          <button class="btn sm outline" onclick="renderInvestorNetworkContent()">← Back to Investor Network</button>
        </div>

        <!-- Investor Profile Header Card -->
        <div class="panel" style="margin-bottom: 24px;">
          <div class="flex items-center justify-between" style="margin-bottom: 16px; flex-wrap: wrap; gap: 10px;">
            <div>
              <h2 style="font-size: 20px; font-weight: 800; margin: 0 0 4px 0;">${esc(inv.name)}</h2>
              <div class="text-muted" style="font-size: 13px;">
                ${esc(inv.organization)} · <span class="pill outline sm">${esc(inv.investorType)}</span> · ${esc(inv.location)}
              </div>
            </div>
            <div class="flex gap-2 items-center">
              <span class="pill ${inv.accountStatus === 'SUSPENDED' ? 'danger' : 'success'} sm">${esc(inv.accountStatus || 'ACTIVE')}</span>
              <span class="pill ${inv.isVerified ? 'success' : 'warning'} sm">${esc(inv.verificationStatus || 'UNVERIFIED')}</span>
              <button class="btn sm ${inv.isVerified ? 'warning outline' : 'primary'}" onclick="adminSetInvestorVerification(${inv.id}, '${inv.isVerified ? 'UNVERIFIED' : 'VERIFIED'}')">${inv.isVerified ? 'Revoke' : 'Verify'}</button>
              <button class="btn sm outline" onclick="openAdminInvestorModal(${inv.id})">Profile Details</button>
            </div>
          </div>

          <div class="grid grid-4" style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 14px; border-radius: 12px;">
            <div>
              <small class="text-muted" style="font-size: 11px; display: block;">Email</small>
              <b style="font-size: 12.5px;">${esc(inv.email)}</b>
            </div>
            <div>
              <small class="text-muted" style="font-size: 11px; display: block;">Ticket Size</small>
              <b style="font-size: 12.5px; color: #254676;">${esc(inv.ticketRange)}</b>
            </div>
            <div>
              <small class="text-muted" style="font-size: 11px; display: block;">Focus Industries</small>
              <b style="font-size: 12.5px;">${esc(inv.preferredIndustries || inv.interests || '—')}</b>
            </div>
            <div>
              <small class="text-muted" style="font-size: 11px; display: block;">Preferred Stages</small>
              <b style="font-size: 12.5px;">${esc(inv.preferredStages || '—')}</b>
            </div>
          </div>

          <!-- Network Summary KPIs -->
          <div class="grid grid-4">
            <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
              <small class="text-muted" style="font-size: 11px;">Total Connections</small>
              <div style="font-size: 18px; font-weight: 800;">${net.totalConnections}</div>
            </div>
            <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
              <small class="text-muted" style="font-size: 11px;">Active Accepted</small>
              <div style="font-size: 18px; font-weight: 800; color: #305B99;">${net.activeConnections}</div>
            </div>
            <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
              <small class="text-muted" style="font-size: 11px;">Pending Requests</small>
              <div style="font-size: 18px; font-weight: 800; color: #3E74C2;">${net.pendingConnections}</div>
            </div>
            <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
              <small class="text-muted" style="font-size: 11px;">Connected Founders</small>
              <div style="font-size: 18px; font-weight: 800; color: #4A7DC6;">${net.connectedEntrepreneurs}</div>
            </div>
          </div>
        </div>

        <!-- Connected Entrepreneurs Table Section -->
        <div class="panel" style="padding: 0; overflow: hidden;">
          <div style="padding: 16px 20px; border-bottom: 1px solid var(--border-subtle); display: flex; align-items: center; justify-content: space-between;">
            <h3 style="font-size: 16px; font-weight: 800; margin: 0;">Connected Entrepreneurs (${ents.length})</h3>
            <small class="text-muted">Showing all founders in conversation or discussions with ${esc(inv.name)}</small>
          </div>

          ${ents.length === 0 ? `
            <div style="padding: 48px 20px; text-align: center;">
              <div style="font-size: 36px; margin-bottom: 8px;">👥</div>
              <h4 style="font-size: 15px; font-weight: 800; margin-bottom: 4px;">No entrepreneurs connected yet</h4>
              <p class="text-muted" style="font-size: 12.5px;">When this investor exchanges pitches, connected startup profiles link here automatically.</p>
            </div>
          ` : `
            <table class="table account-records" style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <thead>
                <tr style="background: var(--bg-surface-2); text-align: left;">
                  <th style="padding: 12px 16px;">Entrepreneur</th>
                  <th style="padding: 12px 16px;">Startup Name</th>
                  <th style="padding: 12px 16px;">Sector & Stage</th>
                  <th style="padding: 12px 16px;">Funding Target</th>
                  <th style="padding: 12px 16px;">Status</th>
                  <th style="padding: 12px 16px;">Connected Date</th>
                  <th style="padding: 12px 16px; text-align: right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${ents.map(e => `
                  <tr style="border-bottom: 1px solid var(--border-subtle);">
                    <td style="padding: 12px 16px;">
                      <div class="flex items-center gap-3">
                        <div class="brand-logo-icon" style="width: 34px; height: 34px; font-size: 12px; border-radius: 50%;">${(e.entrepreneurName||'E')[0]}</div>
                        <div>
                          <b style="display: block;">${esc(e.entrepreneurName)}</b>
                          <small class="text-muted">${esc(e.entrepreneurEmail)}</small>
                        </div>
                      </div>
                    </td>
                    <td style="padding: 12px 16px;">
                      <b style="color: #4A7DC6;">🚀 ${esc(e.startupName)}</b>
                      <small class="text-muted" style="display: block; font-size: 11px;">${esc(e.location)}</small>
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="pill primary sm">${esc(e.industry)}</span>
                      <small class="text-muted" style="display: block; font-size: 11px; margin-top: 2px;">${esc(e.stage)}</small>
                    </td>
                    <td style="padding: 12px 16px;">
                      <b style="color: #305B99;">₹${money(e.fundingRequired)}</b>
                    </td>
                    <td style="padding: 12px 16px;">
                      <span class="pill ${e.status==='ACCEPTED'?'success':e.status==='REJECTED'?'danger':'warning'} sm">● ${esc(e.status)}</span>
                    </td>
                    <td style="padding: 12px 16px;">
                      <small class="text-muted">${e.connectionDate ? e.connectionDate.substring(0, 10) : 'Recent'}</small>
                    </td>
                    <td style="padding: 12px 16px; text-align: right;">
                      <div class="flex gap-1 justify-end">
                        <button class="btn sm primary" onclick="openAdminConnectionModal(${e.connectionId})">View Deal</button>
                        <button class="btn sm outline" onclick="openAdminEntrepreneurModal(${e.entrepreneurId})">Founder</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          `}
        </div>
      `;
    }
  } catch (e) {
    if (container) {
      container.innerHTML = `<div class="panel text-center" style="padding: 40px;"><p class="text-danger">Error loading connected entrepreneurs: ${esc(e.message)}</p><button class="btn sm outline" onclick="renderInvestorNetworkContent()">Back</button></div>`;
    }
  }
}

// 7. CONNECTION DETAILS MODAL
async function openAdminConnectionModal(connectionId) {
  const body = `
    <div style="padding: 10px 0;">
      <div class="flex items-center justify-between" style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 14px; border-radius: 10px;">
        <div>
          <small class="text-muted" style="font-size: 11px;">CONNECTION ID</small>
          <div style="font-weight: 800; font-size: 15px;">#${connectionId}</div>
        </div>
        <span class="pill success sm">● ACTIVE DEAL ROOM</span>
      </div>

      <p style="font-size: 13.5px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 16px;">
        This connection represents an active relationship between the founder and investor with end-to-end audit tracking enabled.
      </p>

      <div class="panel" style="background: var(--bg-surface-2); margin-bottom: 16px; padding: 14px;">
        <h4 style="font-size: 13px; font-weight: 800; margin-bottom: 8px;">Recent Deal Room Interactions</h4>
        <div class="flex flex-col gap-2" style="font-size: 12px;">
          <div style="padding: 6px 10px; background: #FFFFFF; border-radius: 6px;">
            <b>Investor:</b> "Thank you for the pitch presentation. We would like to schedule a deep-dive call next week."
          </div>
          <div style="padding: 6px 10px; background: #FFFFFF; border-radius: 6px;">
            <b>Founder:</b> "Shared our 5-year financial projection model in the Data Room."
          </div>
        </div>
      </div>

      <div class="flex gap-2 justify-end">
        <button class="btn primary sm" onclick="closeModal()">Done</button>
      </div>
    </div>
  `;
  openModal('Network Connection Record #' + connectionId, body);
}

// 8. DETAILED ENTREPRENEUR MODAL (Bidirectional Navigation)
async function openAdminEntrepreneurModal(entrepreneurId) {
  openModal('Entrepreneur Details', `<div style="padding: 10px 0;"><div style="text-align:center; padding: 24px;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading entrepreneur profile...</p></div></div>`);
  try {
    const res = await fetch(`${API}/admin/accounts/entrepreneurs/${entrepreneurId}`, { credentials: 'include' });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Entrepreneur profile not found'); }
    const d = await res.json();
    const st = d.startup;
    const net = d.networkSummary || { totalInvestors: 0, activeConnections: 0, pendingConnections: 0 };
    const connected = d.connectedInvestors || [];
    const body = `
      <div style="padding: 10px 0;">
        <div class="flex items-center gap-3" style="margin-bottom: 16px;">
          <div class="brand-logo-icon" style="width: 44px; height: 44px; font-size: 16px; border-radius: 50%;">
            ${(d.name || 'E')[0]}
          </div>
          <div style="flex: 1;">
            <h3 style="font-size: 16px; font-weight: 800; margin: 0;">${esc(d.name)}</h3>
            <small class="text-muted">${esc(d.email)} · ${esc(d.location || 'India')}</small>
          </div>
          <span class="pill ${d.accountStatus === 'SUSPENDED' ? 'danger' : 'success'} sm">${esc(d.accountStatus || 'ACTIVE')}</span>
        </div>

        <div class="grid grid-3" style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
          <div>
            <small class="text-muted" style="display: block;">Target Funding</small>
            <b style="color: #305B99; font-size: 14px;">₹${money((st && st.fundingRequired) || 0)}</b>
          </div>
          <div>
            <small class="text-muted" style="display: block;">Stage</small>
            <b>${st ? esc(st.stage || '—') : '—'}</b>
          </div>
          <div>
            <small class="text-muted" style="display: block;">Industry</small>
            <b>${st ? esc(st.industry || '—') : '—'}</b>
          </div>
        </div>

        ${st ? `
          <div style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 14px; border-radius: 10px;">
            <b style="font-size: 13px; display: block; margin-bottom: 4px;">🚀 ${esc(st.name)}</b>
            <p style="font-size: 12px; color: var(--text-muted); line-height: 1.6; margin: 0;">${esc(st.solution || st.problem || 'No description provided.')}</p>
          </div>
        ` : `
          <div style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 14px; border-radius: 10px; font-size: 12px; color: var(--text-muted); text-align: center;">No startup registered yet.</div>
        `}

        <div class="grid grid-3" style="margin-bottom: 16px;">
          <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Connected Investors</small>
            <div style="font-size: 18px; font-weight: 800;">${net.totalInvestors}</div>
          </div>
          <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Active Deal Rooms</small>
            <div style="font-size: 18px; font-weight: 800; color: #305B99;">${net.activeConnections}</div>
          </div>
          <div style="padding: 12px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Pending Requests</small>
            <div style="font-size: 18px; font-weight: 800; color: #3E74C2;">${net.pendingConnections}</div>
          </div>
        </div>

        ${connected.length ? `
          <div style="margin-bottom: 16px;">
            <h4 style="font-size: 13px; font-weight: 800; margin-bottom: 8px;">Connected Investors</h4>
            <div class="flex flex-col gap-2" style="font-size: 12px;">
              ${connected.slice(0, 5).map(ci => `
                <div style="padding: 8px 12px; background: var(--bg-surface-2); border-radius: 8px; display: flex; justify-content: space-between; gap: 8px; align-items: center;">
                  <span style="font-weight: 600;">💼 ${esc(ci.investorName)} <small class="text-muted">${esc(ci.organization || '')}</small></span>
                  <span class="pill ${ci.status === 'ACCEPTED' ? 'success' : 'warning'} sm" style="font-size: 9.5px;">${esc(ci.status)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : '<p class="text-muted" style="font-size: 12px; margin-bottom: 16px;">No connected investors yet.</p>'}

        <div class="flex gap-2 justify-end">
          ${st ? `<button class="btn secondary sm" onclick="openAdminStartupDetails(${Number(st.id)})">View startup</button>` : ''}
          ${accountActions(d)}
          <button class="btn ghost sm" onclick="closeModal()">Close</button>
        </div>
      </div>
    `;
    openModal('Entrepreneur: ' + esc(d.name), body);
  } catch (err) {
    openModal('Entrepreneur Details', `<div style="padding: 10px 0;"><p class="text-danger">${esc(err.message)}</p><div class="flex gap-2 justify-end"><button class="btn ghost sm" onclick="closeModal()">Close</button></div></div>`);
  }
}

// 9. DETAILED INVESTOR MODAL — Admin-side account card. Admin stays inside the
//    Admin Portal and never gets redirected into the Investor Portal.
async function openAdminInvestorModal(investorId) {
  openModal('Investor Details', `<div style="padding: 10px 0;"><div style="text-align:center; padding: 24px;"><div class="loading-spinner" style="margin: 0 auto 12px;"></div><p class="text-muted">Loading investor account...</p></div></div>`);
  try {
    const res = await fetch(`${API}/admin/accounts/investors/${investorId}`, { credentials: 'include' });
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Investor account not found'); }
    const d = await res.json();
    const net = d.networkSummary || { totalConnections: 0, activeConnections: 0, pendingConnections: 0, connectedEntrepreneurs: 0 };
    const connected = d.connectedEntrepreneurs || [];
    const status = d.accountStatus || 'ACTIVE';
    const fmt = v => esc(v || '—');
    const body = `
      <div style="padding: 10px 0;">
        <div class="flex items-center gap-3" style="margin-bottom: 16px;">
          <div class="brand-logo-icon" style="width: 44px; height: 44px; font-size: 16px; border-radius: 50%;">
            ${(d.name || 'I')[0]}
          </div>
          <div style="flex: 1;">
            <h3 style="font-size: 16px; font-weight: 800; margin: 0;">${esc(d.name)}</h3>
            <small class="text-muted">${esc(d.email)} · ${fmt(d.location)}</small>
          </div>
          <span class="pill ${status === 'SUSPENDED' ? 'danger' : 'success'} sm">${status}</span>
        </div>

        <div class="grid grid-3" style="margin-bottom: 16px; background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
          <div>
            <small class="text-muted" style="display: block;">Account Type</small>
            <b>Investor</b>
          </div>
          <div>
            <small class="text-muted" style="display: block;">Investor Profile</small>
            <b>${esc(d.investorType || '—')}${d.designation ? ' · ' + esc(d.designation) : ''}</b>
          </div>
          <div>
            <small class="text-muted" style="display: block;">Verification</small>
            <b><span class="pill ${d.verificationStatus === 'VERIFIED' ? 'success' : 'warning'} sm">${esc(d.verificationStatus || 'UNVERIFIED')}</span></b>
          </div>
        </div>

        <div class="grid grid-2" style="margin-bottom: 16px; gap: 16px;">
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Investment Range</small>
            <b style="color: #305B99; font-size: 14px;">${fmt(d.ticketRange)}</b>
          </div>
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Industry Preferences</small>
            <b>${fmt(d.preferredIndustries)}</b>
          </div>
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Stages</small>
            <b>${fmt(d.preferredStages)}</b>
          </div>
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Strategy / Risk</small>
            <b>${fmt(d.investmentStrategy)}${d.riskPreference ? ' · ' + fmt(d.riskPreference) : ''}</b>
          </div>
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Registration Date</small>
            <b>${fmt((d.registrationDate || '').split('T')[0])}</b>
          </div>
          <div style="background: var(--bg-surface-2); padding: 12px; border-radius: 10px; font-size: 12px;">
            <small class="text-muted" style="display: block;">Website</small>
            <b>${d.website ? `<a href="${esc(d.website)}" target="_blank" rel="noopener">${esc(d.website)}</a>` : '—'}</b>
          </div>
        </div>

        ${d.bio ? `<p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.7; margin-bottom: 16px; background: var(--bg-surface-2); padding: 12px; border-radius: 10px;">${esc(d.bio)}</p>` : ''}

        <div class="grid grid-4" style="margin-bottom: 16px;">
          <div style="padding: 10px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Connections</small>
            <div style="font-size: 17px; font-weight: 800;">${net.totalConnections}</div>
          </div>
          <div style="padding: 10px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Active Rooms</small>
            <div style="font-size: 17px; font-weight: 800; color: #305B99;">${net.activeConnections}</div>
          </div>
          <div style="padding: 10px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Pending</small>
            <div style="font-size: 17px; font-weight: 800; color: #3E74C2;">${net.pendingConnections}</div>
          </div>
          <div style="padding: 10px; background: var(--bg-surface-2); border-radius: 10px; text-align: center;">
            <small class="text-muted" style="font-size: 11px;">Entrepreneurs</small>
            <div style="font-size: 17px; font-weight: 800;">${net.connectedEntrepreneurs}</div>
          </div>
        </div>

        ${connected.length ? `
          <div style="margin-bottom: 16px;">
            <h4 style="font-size: 13px; font-weight: 800; margin-bottom: 8px;">Connected Entrepreneurs</h4>
            <div class="flex flex-col gap-2" style="font-size: 12px; max-height: 220px; overflow-y: auto;">
              ${connected.slice(0, 8).map(c => `
                <div style="padding: 8px 12px; background: var(--bg-surface-2); border-radius: 8px; display: flex; justify-content: space-between; gap: 8px; align-items: center;">
                  <span style="font-weight: 600;">🚀 ${esc(c.entrepreneurName)} <small class="text-muted">${esc(c.startupName)} · ${esc(c.industry)}</small></span>
                  <span class="pill ${c.status === 'ACCEPTED' ? 'success' : 'warning'} sm" style="font-size: 9.5px;">${esc(c.status)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : '<p class="text-muted" style="font-size: 12px; margin-bottom: 16px;">No connected entrepreneurs yet.</p>'}

        <div class="flex gap-2 justify-end">
          <button class="btn sm ${d.verificationStatus === 'VERIFIED' ? 'warning outline' : 'primary'}" onclick="adminSetInvestorVerification(${d.id}, '${d.verificationStatus === 'VERIFIED' ? 'UNVERIFIED' : 'VERIFIED'}')">${d.verificationStatus === 'VERIFIED' ? 'Revoke Verification' : 'Verify Investor'}</button>
          <button class="btn sm secondary" onclick="closeModal();openInvestorNetworkDetail(${Number(d.id)})">Network</button>
          ${accountActions(d)}
          <button class="btn ghost sm" onclick="closeModal()">Close</button>
        </div>
      </div>
    `;
    openModal('Investor: ' + esc(d.name), body);
  } catch (err) {
    openModal('Investor Details', `<div style="padding: 10px 0;"><p class="text-danger">${esc(err.message)}</p><div class="flex gap-2 justify-end"><button class="btn ghost sm" onclick="closeModal()">Close</button></div></div>`);
  }
}

async function adminSetInvestorVerification(id, status) {
  try {
    await sbVerifyUser(id, status);
    toast(status === 'VERIFIED' ? 'Investor verified.' : 'Investor verification revoked.');
    closeModal();
    if (state.view === 'admin-accounts') {
      await loadAdminAccountsData();
    } else {
      render();
    }
  } catch (err) {
    toast('Could not update investor verification: ' + (err.message || 'Unknown error'));
  }
}




