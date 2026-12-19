/* --------------------------------------------------------------------------
   SECTION: 12-discovery-init.js
   -------------------------------------------------------------------------- */
// 12-discovery-init.js - split from app.js (source lines 10162-10566).
// ==========================================================================
// STARTUPBRIDGE AI NETWORK — 100% code-generated 3D background (no images)
// (Previous animated scene removed — static content-first background.)
// ==========================================================================
let bg3dHandle = null;






// ==========================================================================
// STATIC BACKGROUND — content-first. No WebGL, no animation loops, no cursor
// effects. The page atmosphere is pure CSS gradients (#bg-diagonal); the hero
// network is a static inline SVG (aiVisual). This function only clears any
// legacy motion state so nothing can run.
// ==========================================================================
function initBackground3D() {
  try { document.body.classList.add('sb-static-bg'); } catch (e) { /* ignore */ }
  try { if (typeof bg3dHandle !== 'undefined' && bg3dHandle && bg3dHandle.destroy) bg3dHandle.destroy(); } catch (e) { /* ignore */ }
  bg3dHandle = null;
}

// AI-visual parallax removed: the hero network is intentionally static.
function aiVisualParallax() { /* static by design — no cursor tracking */ }

// ==========================================================================
// GLOBAL LISTENERS (dropdown close, Escape, resize)
// ==========================================================================
// ==========================================================================
// AI-DRIVEN DISCOVERY SCREENS (semantic search, analysis, admin
// analytics/verification)
// ==========================================================================
function cr(v) {
  if (v == null || isNaN(v)) return '—';
  const n = Number(v);
  if (n >= 10000000) return '₹' + (n / 10000000).toFixed(1).replace('.0', '') + ' Cr';
  if (n >= 100000) return '₹' + (n / 100000).toFixed(1).replace('.0', '') + ' L';
  return '₹' + money(n);
}

function openApplyUrl(url) { if (url) window.open(url, '_blank'); }

function screenSemanticSearch() {
  const results = state.searchResults || null;
  const parsed = state.searchParsed || null;
  const isInv = state.user.role === 'INVESTOR';
  return `
    <div class="page-header">
      <div>
        <h1>Semantic Search</h1>
        <p style="max-width: 620px;">Ask in plain language — “AI startups in Bangalore seeking seed funding under ₹1 Cr” — and get startups and investors from live platform data.</p>
      </div>
    </div>
    <form onsubmit="searchGoFromInput(event)" style="display: flex; gap: 10px; max-width: 680px; margin-bottom: 18px;">
      <input class="input" id="searchInput" oninput="liveFilter(this,()=>searchGoFromInput())" placeholder="e.g. fintech startups in Mumbai raising Series A over ₹5 Cr" style="flex: 1;" value="${esc(state.searchQuery || '')}">
      <button class="btn primary" type="submit">Search</button>
    </form>
    ${parsed ? `
    <div class="flex gap-1" style="flex-wrap: wrap; margin-bottom: 18px;">
      ${chip('Industry', parsed.industry)}${chip('Stage', parsed.stage)}${chip('City', parsed.city)}${chip('Country', parsed.country)}
      ${parsed.minAmount ? chip('Ask ≥', parsed.minAmount) : ''}${parsed.maxAmount ? chip('Ask ≤', parsed.maxAmount) : ''}
      ${(parsed.keywords || []).map(k => chip('kw', k)).join('')}
    </div>` : ''}
    ${!results ? `
      <div class="panel text-center" style="padding: 64px 20px;">
        <div style="font-size: 40px; margin-bottom: 12px;">🔍</div>
        <h3 style="margin-bottom: 6px;">Describe what you're looking for</h3>
        <p class="text-muted">Your query is parsed into filters (industry, stage, location, funding range) and matched against live platform data.</p>
      </div>`
    : `
    <div style="display: flex; flex-direction: column; gap: 14px;">
      <div>
        <h3 style="font-size: 15px; margin-bottom: 10px;">Startups (${(results.startups || []).length})</h3>
        ${(results.startups || []).length === 0 ? '<p class="text-muted">No startups found.</p>' : (results.startups || []).map(s => `
          <div class="panel" style="margin-bottom: 10px;">
            <div class="flex items-center justify-between">
              <div><b>${esc(s.name)}</b><br><small class="text-muted">${esc(s.industry)} · ${esc(s.fundingStage || '')} · ${esc(s.location || '')}</small></div>
              <span class="pill primary">${esc(s.fundingRequired != null ? cr(s.fundingRequired) : '—')}</span>
            </div>
            <p class="text-secondary" style="font-size: 12px; margin-top: 8px;">${esc(s.problem || s.solution || '')}</p>
            ${isInv ? `<button class="btn sm primary" style="margin-top: 6px;" onclick="viewStartupInvestor(${s.id})">View</button>` : ''}
          </div>`).join('')}
        <h3 style="font-size: 15px; margin: 16px 0 10px;">Investors (${(results.investors || []).length})</h3>
        ${(results.investors || []).length === 0 ? '<p class="text-muted">No investors found.</p>' : (results.investors || []).map(i => `
          <div class="panel" style="margin-bottom: 10px;">
            <div class="flex items-center justify-between">
              <div><b>${esc(i.name)}</b><br><small class="text-muted">${esc(i.organization || i.investorType || '')} · ${esc(i.location || '')}</small></div>
              <span class="pill primary">${i.investmentMin != null ? cr(i.investmentMin) + ' – ' + cr(i.investmentMax) : 'Flexible'}</span>
            </div>
            <button class="btn sm ghost" style="margin-top: 6px;" onclick="viewInvestorProfile(${i.id})">View profile</button>
          </div>`).join('')}
      </div>
    </div>`}
  `;
}
function chip(label, val) {
  if (!val) return '';
  return `<span class="pill" style="background: var(--bg-surface-2);">${esc(label)}: ${esc(val)}</span>`;
}
async function searchGoFromInput(e) {
  e?.preventDefault();
  const input=document.getElementById('searchInput'),q=input.value.trim();
  state.searchQuery=q;
  try {
    const res=q?await sbSearch(q):null;
    if(!input.isConnected||input.value.trim()!==q)return;
    state.searchResults=res;state.searchParsed=res?.parsed||null;
    render();
  }catch(err){if(input.isConnected)toast(err.message||'Search failed.')}
}

function kpi(label, val) {
  return `<div class="panel text-center" style="padding: 18px 10px;"><div style="font-size: 24px; font-weight: 800;">${Number(val || 0).toLocaleString()}</div><small class="text-muted">${esc(label)}</small></div>`;
}
function bar(label, val, max, color) {
  const w = max ? Math.max(4, Math.round(val * 100 / max)) : 0;
  return `
    <div class="flex justify-between" style="font-size: 12.5px; margin-bottom: 7px;">
      <span>${esc(label)}</span><b>${val}</b>
    </div>
    <div style="height: 8px; background: var(--bg-surface-2); border-radius: 6px; margin-bottom: 12px;">
      <div style="height: 8px; width: ${w}%; border-radius: 6px; background: ${color || 'linear-gradient(90deg, var(--primary), var(--primary-2))'};"></div>
    </div>`;
}
function screenAdminVerification() {
  const startups = (state.startups || []).filter(s => s.verificationStatus);
  const users = (state.investors || []).filter(i => i.verificationStatus);
  return `
    <div class="page-header">
      <div>
        <h1>Verification Center</h1>
        <p>Verify startups and investors. Only an administrator can grant or revoke an investor verification badge.</p>
      </div>
    </div>
    <h3 style="font-size: 16px; margin-bottom: 10px;">Startups (${startups.length})</h3>
    ${startups.length ? `
    <div class="panel verification-table-panel" style="padding: 0; overflow-x: auto; margin-bottom: 24px;">
      <table class="verification-table verification-table-startups">
        <colgroup><col class="verification-col-name"><col class="verification-col-status"><col class="verification-col-verification"><col class="verification-col-actions"></colgroup>
        <thead><tr><th>Startup</th><th>Status</th><th>Verification</th><th>Action</th></tr></thead>
        <tbody>
          ${startups.map(s => `
            <tr>
              <td><b class="verification-table-text" title="${esc(s.name)}">${esc(s.name)}</b></td>
              <td><span class="pill ${requestStatusTone(s.status)}">${startupStatusLabel(s.status)}</span></td>
              <td><span class="pill ${s.verificationStatus === 'VERIFIED' ? 'primary' : ''}">${esc(s.verificationStatus)}</span></td>
              <td class="verification-table-action-cell">
                <div class="verification-table-actions">
                <button class="btn sm ghost" onclick="verifyStartupRecord(${s.id}, 'VERIFIED')">Verify</button>
                <button class="btn sm ghost" onclick="verifyStartupRecord(${s.id}, 'REVIEWING')">Review</button>
                <button class="btn sm ghost" onclick="verifyStartupRecord(${s.id}, 'REJECTED')">Reject</button>
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>` : '<div class="panel" style="margin-bottom: 24px;"><p class="text-muted">No startups to verify.</p></div>'}
    <h3 style="font-size: 16px; margin-bottom: 10px;">Investors (${users.length})</h3>
    ${users.length ? `
    <div class="panel verification-table-panel" style="padding: 0; overflow-x: auto;">
      <table class="verification-table verification-table-investors">
        <colgroup><col class="verification-col-name"><col class="verification-col-organization"><col class="verification-col-verification"><col class="verification-col-actions"></colgroup>
        <thead><tr><th>Investor</th><th>Organization</th><th>Verification</th><th>Action</th></tr></thead>
        <tbody>
          ${users.map(u => `
            <tr>
              <td><b class="verification-table-text" title="${esc(u.name)}">${esc(u.name)}</b></td>
              <td>${u.org ? `<span class="verification-table-text" title="${esc(u.org)}">${esc(u.org)}</span>` : '<span class="verification-table-empty" aria-label="Organization not provided">—</span>'}</td>
              <td><span class="pill ${u.verificationStatus === 'VERIFIED' ? 'success' : 'warning'}">${esc(u.verificationStatus || 'UNVERIFIED')}</span></td>
              <td class="verification-table-action-cell">
                <div class="verification-table-actions">
                ${u.verificationStatus === 'VERIFIED'
                  ? `<button class="btn sm warning outline" onclick="verifyUserRecord(${u.id}, 'UNVERIFIED')">Revoke</button>`
                  : `<button class="btn sm primary" onclick="verifyUserRecord(${u.id}, 'VERIFIED')">Verify</button>`}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>` : '<div class="panel"><p class="text-muted">No investor profiles to verify.</p></div>'}
  `;
}
async function verifyStartupRecord(id, st) {
  try { await sbVerifyStartup(id, st); toast('Startup verification updated.'); render(); }
  catch (e) { toast('⚠️ ' + (e.message || 'Update failed.')); }
}
async function verifyUserRecord(id, st) {
  try { await sbVerifyUser(id, st); toast(st === 'VERIFIED' ? 'Investor verified.' : 'Investor verification revoked.'); render(); }
  catch (e) { toast('⚠️ ' + (e.message || 'Update failed.')); }
}



function closePortalHeaderMenu(name) {
  const menuConfig = {
    profile: { menuId: 'topProfileMenu', action: 'profile-menu' },
    notifications: { menuId: 'portalNotificationsMenu', action: 'notifications-menu' }
  };
  const keys = name ? [name] : Object.keys(menuConfig);
  keys.forEach(key => {
    const config = menuConfig[key];
    if (!config) return;
    const menu = document.getElementById(config.menuId);
    const trigger = document.querySelector(`[data-portal-action="${config.action}"]`);
    if (menu) menu.hidden = true;
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  });
}

function togglePortalHeaderMenu(name, trigger) {
  const menuId = name === 'profile-menu' ? 'topProfileMenu' : 'portalNotificationsMenu';
  const menu = document.getElementById(menuId);
  if (!menu) return;
  const shouldOpen = menu.hidden;
  closePortalHeaderMenu();
  if (shouldOpen) {
    menu.hidden = false;
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
  }
}

async function refreshPortalVerification() {
  const user = await api('/auth/me');
  if (!user || !user.authenticated) {
    throw new Error('Your session could not be refreshed. Please sign in again.');
  }
  state.user = mapUser(user);
  if (state.user.role === 'ENTREPRENEUR') await sbLoadStartups();
}

function refreshPortalNavData(view) {
  const role = state.user && state.user.role;
  let loaders = [];
  if(role==='STUDENT')loaders=view==='my-support'?[sbSupportMy]:view==='notifications'?[sbLoadNotifications]:[];
  if (role === 'ADMIN') {
    const adminLoaders = {
      admin: [sbLoadAdminOverview, async()=>{state.supportSummary=await sbAdminSupportSummary()}],

      'admin-verification': [sbLoadAdminStartups, sbLoadInvestors],
      audit: [], // dedicated audit screen loads its selected archive page
      notifications: [sbLoadNotifications]
    };
    loaders = adminLoaders[view] || [];
  } else if (role === 'ENTREPRENEUR') {
    const founderLoaders = {
      dashboard: [sbLoadStartups, sbLoadRequests, sbLoadInvestors],
      mystartup: [sbLoadStartups],
      investors: [sbLoadInvestors],
      requests: [sbLoadRequests],
      messages: [sbLoadRooms],

      'my-support': [sbSupportMy],
      notifications: [sbLoadNotifications]
    };
    loaders = founderLoaders[view] || [];
  } else if (role === 'INVESTOR') {
    const investorLoaders = {
      startup_detail:[loadInvestorDetail, sbLoadRequests],
      dashboard: [sbLoadStartups, sbLoadRequests, sbLoadInvestors],
      startups: [sbLoadStartups],

      'startup-requests': [sbLoadRequests],
      messages: [sbLoadRooms],

      'my-support': [sbSupportMy],
      notifications: [sbLoadNotifications]
    };
    loaders = investorLoaders[view] || [];
  }

  if (!loaders.length) return;
  Promise.all(loaders.map(loader => loader()))
    .then(() => {
      if (state.view === view) render();
    })
    .catch(error => {
      if (state.view === view) toast('⚠️ ' + (error.message || 'Could not refresh this section.'));
    });
}

(function globalListeners() {
  window.addEventListener('scroll', syncPublicNavShadow, { passive: true });
  window.addEventListener('scroll', syncPublicNavActive, { passive: true });
  document.addEventListener('click', function (e) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    if (!target.closest('.investor-ref-topbar')) closeInvestorRefMenu();
    if (!target.closest('.public-nav')) closePublicMenu();
  });
  document.addEventListener('click', function (e) {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const hashLink = target.closest('a[href^="#"]');
    if (hashLink && !e.defaultPrevented && !hashLink.target && !hashLink.hasAttribute('download')) {
      const href = hashLink.getAttribute('href') || '';
      e.preventDefault();
      if (href !== '#') navigateTo(href);
      return;
    }

      const sidebarAction = target.closest('[data-sidebar-action]');
      if (sidebarAction) {
        e.preventDefault();
        closeProfileDropdown();
        const action = sidebarAction.getAttribute('data-sidebar-action');
        if (action === 'notifications') openSidebarNotifications();
        else if (action === 'ai') sbAiToggle();
        else if (action === 'theme') toggleTheme();
        return;
      }

      const profileTrigger = target.closest('.sb-rail-profile-trigger');
      if (profileTrigger) {
        e.preventDefault();
        toggleProfileDropdown();
        return;
      }

      const submenuBack = target.closest('[data-profile-submenu-back]');
      if (submenuBack) {
        e.preventDefault();
        closeProfileSubmenu(true);
        return;
      }

      const submenuTrigger = target.closest('[data-profile-submenu-trigger]');
      if (submenuTrigger) {
        e.preventDefault();
        openProfileSubmenu(submenuTrigger.getAttribute('data-profile-submenu'), submenuTrigger);
        return;
      }

      const sidebarNotificationAction = target.closest('[data-sidebar-notification-action]');
      if (sidebarNotificationAction) {
        e.preventDefault();
        if (sidebarNotificationAction.getAttribute('data-sidebar-notification-action') === 'mark-all') {
          markAllNotificationsRead();
        }
        return;
      }

      const sidebarNotification = target.closest('[data-sidebar-notification-index]');
      if (sidebarNotification) {
        e.preventDefault();
        const index = Number(sidebarNotification.getAttribute('data-sidebar-notification-index'));
        closeModal();
        openNotificationByIndex(index);
        return;
      }

    const goto = target.closest('[data-goto]');
    if (goto) {
      const view = goto.getAttribute('data-goto');
      if (view) {
        e.preventDefault();
        closePortalHeaderMenu();
        navigate(view);
      }
      return;
    }

    const profileAction = target.closest('[data-profile-action]');
    if (profileAction) {
      closePortalHeaderMenu('profile');
      profileMenuAction(profileAction.getAttribute('data-profile-action'),profileAction);
      return;
    }

    const notificationItem = target.closest('[data-portal-notification]');
    if (notificationItem) {
      closePortalHeaderMenu('notifications');
      openNotificationByIndex(Number(notificationItem.getAttribute('data-portal-notification')));
      return;
    }

    const portalAction = target.closest('[data-portal-action]');
    if (portalAction) {
      togglePortalHeaderMenu(portalAction.getAttribute('data-portal-action'), portalAction);
      return;
    }

    if (!target.closest('.top-user-wrap')) closePortalHeaderMenu('profile');
    if (!target.closest('.top-notification-wrap')) closePortalHeaderMenu('notifications');
    if (!target.closest('#profileDropdownWrap, #sbFloatingPanel')) closeProfileDropdown();
    if (target.closest('#profileDropdownWrap .profile-trigger')) return;
    if (!target.closest('.chat-ctx-menu')) chatHideCtx();
    if (!target.closest('.chat-emoji-picker')) chatHideEmoji();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      const topProfileMenu = document.getElementById('topProfileMenu');
      const notificationsMenu = document.getElementById('portalNotificationsMenu');
      if ((topProfileMenu && !topProfileMenu.hidden) || (notificationsMenu && !notificationsMenu.hidden)) {
        closePortalHeaderMenu();
        return;
      }
      if (document.getElementById('activeModal')) {
        closeModal();
        return;
      }
      if (document.querySelector('#profileSubmenuPreferences:not([hidden])')) {
        closeProfileSubmenu(true);
        return;
      }
      if (document.getElementById('profileDropdownMenu')?.classList.contains('open')) {
        closeProfileDropdown();
        return;
      }
      if (document.body.classList.contains('sidebar-open')) {
        closeSidebar();
        document.getElementById('menuToggleBtn')?.focus({ preventScroll: true });
        return;
      }
      if (sbAiIsOpen()) sbAiClose();
      else closeModal();
    }
  });
  window.addEventListener('resize', function () {
    if (document.querySelector('#profileSubmenuPreferences:not([hidden])')) closeProfileSubmenu(false);
    positionPublicPill();
    syncSidebarA11y();
  });
})();

(function initApp() {
  sbApplyPlatformPolicy(sbPlatformPolicy);
  initBackground3D();

  window.addEventListener('hashchange', handleRouteChange);

  async function boot() {
    await sbRefreshPlatformPolicy();
    if (typeof restoreSession === 'function') {
      restoreSession().then(ok => {
        sessionRestoreComplete = true;
        handleRouteChange();
        if (ok && typeof maybeOpenOnboarding === 'function') maybeOpenOnboarding();
      }).catch(error => {
        sessionRestoreComplete = true;
        console.error('Could not restore the current session.', error);
        toast('⚠️ Could not restore your session. Please try again.');
        handleRouteChange();
      });
    } else {
      sessionRestoreComplete = true;
      handleRouteChange();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
