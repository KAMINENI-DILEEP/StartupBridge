/* --------------------------------------------------------------------------
   SECTION: 04-shell.js
   -------------------------------------------------------------------------- */
// 04-shell.js - split from app.js (source lines 2708-3046).
// ==========================================================================
// 3. MAIN DASHBOARD SHELL & NAVIGATION
// ==========================================================================

// Role-specific dashboard sidebar. Each portal sees only its own navigation;
// extra views (detail pages) are mapped to the parent menu entry for the
// active-highlight state.
function sidebarNavItems(role) {
  return (SB_NAV_BY_ROLE[role] || [])
    .filter(item => role === 'ADMIN' ? !['messages', 'settings'].includes(item.view) : item.view !== 'my-support')
    .map(item => Object.assign({}, item, { match: (item.match || []).slice() }));
}

function sidebarNavSections(items) {
  const sections = [];
  items.forEach(item => {
    const label=({dashboard:'Overview',admin:'Overview',teamchat:'Communication',messages:'Communication','my-support':'Communication',upgrade:'Development',validation:'Development','assessment-history':'Development',assessments:'Reviews',originality:'Reviews','admin-verification':'Reviews'})[item.view]||item.section||'Workspace';
    let group = sections.find(entry => entry.label === label);
    if (!group) {
      group = { label, items: [] };
      sections.push(group);
    }
    group.items.push(item);
  });
  return sections;
}

function shell() {
  if(typeof sbCloseFloating==='function')sbCloseFloating(false);
  const isInv = state.user.role === 'INVESTOR';
  const isAdmin = state.user.role === 'ADMIN';
  const navItems = sidebarNavItems(state.user.role);
  const navSections = sidebarNavSections(navItems);
  const pageName=state.view==='profile'?'My Profile':navItems.find(it=>it.match.includes(state.view))?.label||state.view.replace(/[-_]/g,' ');
  document.title=pageName+' · '+SB_ROLE_LABELS[state.user.role]+' | StartupBridge';
  const portalLabel = state.user.role==='STUDENT'?'Student Portal':isAdmin ? 'Admin Console' : isInv ? 'Investor Portal' : 'Entrepreneur Portal';
  const sidebarRoleLabel = state.user.role==='STUDENT'?'STUDENT':isAdmin ? 'ADMINISTRATOR' : isInv ? 'INVESTOR' : 'ENTREPRENEUR';
  const messagesUnread = (state.chatThreads || []).reduce((sum, thread) => sum + Number(thread.unread || 0), 0);
  const notificationsUnread = (state.notifications || []).filter(x => !x.read).length;
  // The brand button controls the sidebar.
  const collapsed = isSidebarCollapsed();
  const themeIcon = state.theme === 'dark' ? 'sun' : 'moon';
  const themeLabel = state.theme === 'dark' ? 'Light mode' : 'Dark mode';
  const u = state.user || {};
  const name = (u.name || '').trim() || SB_ROLE_LABELS[u.role] || 'User';
  const userInitials = typeof sbInitials === 'function' ? sbInitials(name) : initials(name);
  const profilePhoto = /^data:image\/(?:jpeg|png|webp|gif);base64,/i.test(u.photoUrl||'') ? '<img src="'+esc(u.photoUrl)+'" alt="">' : /^https?:\/\//i.test(u.photoUrl||'') ? '<img src="'+esc(u.photoUrl)+'" alt="">' : '';
  const profileEmail = (u.email || '').trim() || 'Email unavailable';
  const profileRole = SB_ROLE_LABELS[u.role] || 'Member';
  const canDeleteOwnAccount = ['STUDENT','ENTREPRENEUR', 'INVESTOR'].includes(u.role);

  app.innerHTML = `
    <div class="app${state.user.role==='STUDENT'?' student-portal':''}${isAdmin ? ' admin-portal' : ''}${collapsed ? ' sidebar-collapsed' : ''}">
      <div class="sidebar-backdrop" id="sidebarBackdrop" onclick="closeSidebar()"></div>
      <aside class="sidebar" id="appSidebar" aria-label="Primary">
        <div class="brand sb-side-brand">
          <div class="sb-side-brand-home sb-brand-lockup" aria-label="StartUpBridge">
            <button class="sb-side-brand-logo logo-switch" type="button" data-sidebar-collapse aria-controls="appSidebar" onclick="toggleSidebar()"><img src="assets/brand/emerald-mark.webp" alt=""><span aria-hidden="true">${iconSvg('sidebar')}</span></button>
            <span class="sb-side-brand-copy">
              <b>StartUpBridge</b>
              <small>${esc(sidebarRoleLabel)}</small>
            </span>
          </div>
          <button type="button" class="rail-fold" data-sidebar-collapse aria-controls="appSidebar" onclick="toggleSidebar()" aria-label="Collapse sidebar">${iconSvg('sidebar')}</button>
          <button type="button" class="sb-rail-close" onclick="closeSidebar()" aria-label="Close navigation menu">${iconSvg('close')}</button>
        </div>

        <label class="rail-search">${iconSvg('search')}<input type="search" autocomplete="off" aria-label="Filter navigation" placeholder="Search navigation" oninput="filterRail(this.value)"></label>
        <nav id="nav" aria-label="${portalLabel} navigation" style="display:flex;flex-direction:column;gap:4px;flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain">
          ${navSections.map(section => `
            <div class="nav-label">${esc(section.label)}</div>
            ${section.items.map(it => {
              const badgeCount = it.badgeId === 'messagesBadge'
                ? messagesUnread
                : it.badgeId === 'supportBadge' ? Number((state.supportSummary || {}).unread || 0)
                  : it.badgeId === 'requestsBadge' ? Number((state.stats || {}).pendingRequests || 0) : 0;
              const active = it.match.includes(state.view);
              return `
                <button type="button" class="nav-item ${active ? 'is-active' : ''}" data-page="${esc(it.view)}" data-goto="${esc(it.view)}" aria-label="${esc(it.label)}"${active ? ' aria-current="page"' : ''}>
                  ${iconSvg(it.icon)}
                  <span>${esc(it.label)}</span>
                  ${it.pill ? `<span class="pill">${esc(it.pill)}</span>` : ''}
                  ${it.badgeId && badgeCount > 0 ? `<span class="pill" id="${it.badgeId}">${badgeCount > 99 ? '99+' : badgeCount}</span>` : ''}
                </button>
              `;
            }).join('')}
          `).join('')}
        </nav>

      </aside>

      <main class="main" id="appMain">
        <header class="topbar">
          <button type="button" class="sb-mobile-menu-btn" id="menuToggleBtn" onclick="toggleSidebar()" aria-label="Open navigation menu" aria-expanded="false" aria-controls="appSidebar" style="background:none;border:none;color:var(--text);cursor:pointer;padding:6px">${iconSvg('menu')}</button>

          <div class="search portal-search">
            <svg class="ic" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
            <input type="search" value="${state.view==='admin-support'?esc(supportState.search):''}" placeholder="${esc(sbSearchPlaceholder(state.view))}" aria-label="Search current workspace" data-portal-search onfocus="if(this.value.trim())livePortal(this)" oninput="livePortal(this)" autocomplete="off" aria-controls="portalSearchResults" aria-expanded="false" />

            <kbd aria-hidden="true">Ctrl K</kbd>
            <section id="portalSearchResults" class="live-results" aria-live="polite" hidden></section>
          </div>
          ${sbRadiantButton(true)}
          <button id="sbAiTopBtn" class="portal-alert" type="button" data-sidebar-action="ai" aria-label="StartupBridge AI" aria-expanded="false">${iconSvg('sparkles')}</button>
          <button class="portal-alert" aria-label="Notifications, ${notificationsUnread} unread" type="button" data-sidebar-action="notifications">${iconSvg('bell')}${notificationsUnread?'<i></i>':''}</button>
        <div class="sb-top-profile">
          <div class="sb-rail-profile" id="profileDropdownWrap">
            <button type="button" class="sb-rail-profile-trigger profile-trigger" aria-expanded="false" aria-controls="profileDropdownMenu">
              <span class="avatar sb-rail-profile-avatar">${profilePhoto||esc(userInitials)}</span>
              <span class="sb-rail-profile-copy">
                <b title="${esc(name)}">${esc(name)}</b>
                <small>${esc(profileRole)}</small>
              </span>
              <span class="sb-rail-profile-chevron" aria-hidden="true">${iconSvg('chevron')}</span>
            </button>
            <div class="profile-dropdown-menu sb-rail-profile-menu" id="profileDropdownMenu" role="menu" aria-label="Account options" aria-hidden="true" style="display:none">
              <div class="profile-dropdown-header">
                <strong class="profile-dropdown-name">${esc(name)}</strong>
                <small class="profile-dropdown-email">${esc(profileEmail)}</small>
              </div>
              <div class="profile-dropdown-divider"></div>
              <button type="button" class="dropdown-item-btn" role="menuitem" data-profile-action="profile">${iconSvg('profile')}<span>My Profile</span></button>
              <button type="button" class="dropdown-item-btn" role="menuitem" data-profile-action="changepassword" title="Account Settings" aria-label="Account Settings">${iconSvg('key')}<span>Account Settings</span></button>
              <button type="button" class="dropdown-item-btn" data-profile-submenu-trigger data-profile-submenu="preferences" aria-expanded="false" aria-controls="profileSubmenuPreferences">
                ${iconSvg('sliders')}<span>Preferences</span><span class="sb-profile-menu-chevron" aria-hidden="true">⌄</span>
              </button>
            <div class="sb-profile-inline" id="profileSubmenuPreferences" role="menu" aria-label="Preferences" aria-hidden="true" hidden>

              <button type="button" class="dropdown-item-btn" role="menuitem" data-profile-action="privacy">${iconSvg('shield')}<span>Profile Visibility &amp; Privacy</span></button>
              <button type="button" class="dropdown-item-btn" role="menuitem" data-profile-action="notification-preferences">${iconSvg('bell')}<span>Notification Preferences</span></button>
            </div>
              ${!isAdmin?`<button type="button" class="dropdown-item-btn" role="menuitem" data-profile-action="support">${iconSvg('tickets')}<span>Contact Support</span></button>`:''}<button type="button" class="dropdown-item-btn sb-logout-menu" role="menuitem" onclick="sbLogout()">${iconSvg('logout')}<span>Logout</span></button>
            </div>


          </div>
        </div>
        </header>

        <div class="content" id="appContent">
          ${renderActiveView()}
        </div>
      </main>
      <div class="sb-rail-tooltip" id="sbRailTooltip" role="tooltip" aria-hidden="true"></div>
    </div>
  `;
  if(state.view!=='teamchat'&&typeof sbMobileChatOpen!=='undefined')sbMobileChatOpen=false;
  if(typeof sbPlaceMobileProfile==='function')sbPlaceMobileProfile();
  syncSidebarCollapseControls(collapsed);
  syncSidebarA11y();
  initSidebarTooltips();
  refreshMessagesBadge();
  if(typeof sbRefreshWorkspaceBadges==='function')sbRefreshWorkspaceBadges();
  if (typeof sbInitCharts === 'function') sbInitCharts();
  if (typeof sbInitInteractiveControls === 'function') sbInitInteractiveControls();
  if (isAdmin && typeof sbAdminSupportSummary === 'function') {
    sbAdminSupportSummary().then(s => updateSupportBadge(s.unread || 0)).catch(() => {});
  }
}

function refreshMessagesBadge() {
  const count = (state.chatThreads || []).reduce((sum, thread) => sum + Number(thread.unread || 0), 0);
  const badge = document.getElementById('messagesBadge');
  if (!badge) return;
  badge.textContent = count > 99 ? '99+' : String(count);
  badge.style.display = count > 0 ? 'grid' : 'none';
}

function renderActiveView() {
  const role = state.user && state.user.role;
  const view = state.view;

  if(role==='ADMIN'&&view==='validation-settings')return sbValidationSettingsScreen();
  if(role==='ADMIN'&&view==='platform-settings')return sbPlatformSettingsScreen();
  if(role==='ADMIN'&&view==='audit')return sbAuditScreen();
  if(view==='validation')return campusValidation();
  if(role==='STUDENT'&&view==='assessment-history')return sbAssessmentHistory();
  if(view==='upgrade')return campusUpgrade();
  if(view==='students')return screenAdminAccounts('students');
  if(view==='assessments')return campusAdmin(view);
  if(['teams','ideas','mine','teamchat'].includes(view)||role==='STUDENT'&&view==='dashboard')return campusIdeas(view);
  // Role portal delegate
  if (role === 'ADMIN' && typeof renderAdminConsole === 'function') {
    return renderAdminConsole(view);
  }
  if (role === 'INVESTOR' && typeof renderInvestorPortal === 'function') {
    return renderInvestorPortal(view);
  }
  if (role === 'ENTREPRENEUR' && typeof renderEntrepreneurPortal === 'function') {
    return renderEntrepreneurPortal(view);
  }

  // Fallback map if portal renderers not loaded
  const views = {
    // Entrepreneur Screens (11-27)
    dashboard: screenDashboard,
    profile: myProfileView,
    investor_profile: () => screenInvestorProfile(state.activeInvestorId),
    investor_profile_edit: () => { state.activeInvestorId = 'me'; return screenInvestorProfile('me'); },
    mystartup: screenMyStartup,
    'new-startup': screenCreateStartup,
    'my-startups': screenMyStartups,
    pitches: screenMyPitches,
    requests: screenInvestmentRequests,
    investors: screenExploreInvestors,
    'investor-profiles': screenInvestorProfiles,
    connections: screenConnections,
    messages: screenMessages,
    originality:screenOriginality, watchlist:screenWatchlist,
    documents: screenDataRoom,
    saved: screenSavedItems,
    notifications: screenNotifications,
    feed: screenFeed,

    // Investor Screens (28-35)
    startups: screenDiscoverStartups,
    startup_detail: screenStartupDetailInvestor,
    compare: screenCompareStartups,

    pitches_received: screenPitchesReceived,
    'startup-requests': screenStartupRequestsInvestor,
    saved_startups: screenWatchlist,

    // Account & Settings Screens (36-38)
    profile_settings: screenProfileSettings,
    password: screenPasswordSecurity,
    preferences: screenPreferences,
    'privacy-preferences': screenPrivacyPreferences,
    'notification-preferences': screenNotificationPreferences,

    // Admin Screens (39-42) + Accounts & Investor Network
    admin: screenAdminDashboard,
    'admin-accounts': () => screenAdminAccounts(adminAccountsState.tab),
    'admin-entrepreneurs': () => screenAdminAccounts('entrepreneurs'),
    'admin-investors': () => screenAdminAccounts('investors'),
    'admin-investor-network': screenAdminInvestorNetwork,
    'admin-startups': screenOriginality,
    'admin-startup-management': screenAdminStartupManagement,
    'admin-verification': ()=>navigateTo('#admin/accounts',{replace:true}),
    'admin-support': screenAdminSupport,
    support: screenMySupport,
    'my-support': screenMySupport,

    approval: screenOriginality,

    audit: screenAuditLog,

    // AI / Discovery Screens (shared)
    search: screenSemanticSearch,

  };

  const fn = views[state.view] || screenDashboard;
  const markup=fn();
  if(role==='INVESTOR'&&view==='startup_detail'&&state.selectedStartupId)return markup+campusPublished(state.selectedStartupId);
  if(role==='ENTREPRENEUR'&&['dashboard','mystartup','my-startups'].includes(view))return campusSnapshot()+markup;
  if(view==='admin'||view==='dashboard')return campusBanner(role)+markup;
  return markup;
}

// Chart Helpers
// Derive a 7-point cumulative growth curve that ends exactly at the real total
// (so the hero chart reflects live data instead of a fabricated spike).
function growthSeries(total) {
  if (!total || total <= 0) return [0, 0, 0, 0, 0, 0, 0];
  const n = 7;
  const step = Math.max(Math.floor(total / n), 1);
  return Array.from({ length: n }, (_, i) => Math.min(step * (i + 1), total));
}

function renderSplineChart(dataPoints = growthSeries(0)) {
  const max = Math.max(...dataPoints, 100);
  const pts = dataPoints.map((val, i) => {
    const x = (i / (dataPoints.length - 1)) * 360 + 20;
    const y = 140 - (val / max) * 110;
    return `${x},${y}`;
  });
  const pathD = 'M ' + pts.join(' L ');
  const areaD = `${pathD} L 380,150 L 20,150 Z`;

  return `
    <svg class="chart-svg" viewBox="0 0 400 160">
      <defs>
        <linearGradient id="chartGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="var(--color-primary)" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="var(--color-primary)" stop-opacity="0.0"/>
        </linearGradient>
      </defs>
      <!-- Grid lines -->
      <line x1="20" y1="30" x2="380" y2="30" stroke="var(--border-subtle)" stroke-width="1" />
      <line x1="20" y1="80" x2="380" y2="80" stroke="var(--border-subtle)" stroke-width="1" />
      <line x1="20" y1="130" x2="380" y2="130" stroke="var(--border-subtle)" stroke-width="1" />
      <!-- Area & Line -->
      <path d="${areaD}" fill="url(#chartGrad)"/>
      <path d="${pathD}" fill="none" stroke="var(--chart-line)" stroke-width="3" stroke-linecap="round"/>
      <!-- Interactive Points -->
      ${pts.map((p, i) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4.5" fill="var(--bg-surface)" stroke="var(--color-primary)" stroke-width="2.5" class="chart-point"/>`).join('')}
    </svg>
  `;
}

function renderDonutChart(founderPct = 0, investorPct = 0, esopPct = 100) {
  return `
    <svg width="140" height="140" viewBox="0 0 42 42" class="donut">
      <circle class="donut-ring" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="var(--border-subtle)" stroke-width="4.5"></circle>
      <circle class="donut-segment" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="var(--color-primary)" stroke-width="4.5" stroke-dasharray="${founderPct} ${100 - founderPct}" stroke-dashoffset="25"></circle>
      <circle class="donut-segment" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="var(--color-accent)" stroke-width="4.5" stroke-dasharray="${investorPct} ${100 - investorPct}" stroke-dashoffset="${25 - founderPct}"></circle>
      <circle class="donut-segment" cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="var(--color-purple)" stroke-width="4.5" stroke-dasharray="${esopPct} ${100 - esopPct}" stroke-dashoffset="${25 - founderPct - investorPct}"></circle>
    </svg>
  `;
}




function filterRail(query) {
  const nav=document.getElementById('nav');
  const q=query.trim().toLowerCase();
  for(const item of nav.querySelectorAll('.nav-item'))item.hidden=!item.textContent.toLowerCase().includes(q);
  for(const label of nav.querySelectorAll('.nav-label')){
    let item=label.nextElementSibling;
    while(item?.matches('.nav-item')&&item.hidden)item=item.nextElementSibling;
    label.hidden=!item?.matches('.nav-item');
  }
}
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!document.querySelector('.modal-box')){
    const field=document.querySelector('[data-portal-search]');
    if(field){event.preventDefault();field.focus();field.select()}
  }
});

// Switch the portal appearance in place so drafts and active conversations are not reset.
function sbSwitchPortalTheme(button){if(!sbPlatformPolicy.darkMode)return;state.theme=state.theme==='light'?'dark':'light';document.documentElement.setAttribute('data-theme',state.theme);try{localStorage.setItem(SB_THEME_KEY,state.theme);localStorage.setItem('sb_appearance_mode',state.theme)}catch{}button.setAttribute('aria-pressed',String(state.theme==='dark'));}
