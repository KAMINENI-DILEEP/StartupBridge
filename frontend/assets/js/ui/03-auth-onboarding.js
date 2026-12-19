/* --------------------------------------------------------------------------
   SECTION: 03-auth-onboarding.js
   -------------------------------------------------------------------------- */
// 03-auth-onboarding.js - split from app.js (source lines 1633-2707).
// ==========================================================================
// 2. AUTHENTICATION SCREENS (Screens 7 to 10)
// ==========================================================================
// ==========================================================================
// Manually-composed auth hero illustrations (pure CSS/SVG — no raster images)
// ==========================================================================
function authBridgeIllustration() {
  return `
    <div class="sb-ref-bridge" aria-hidden="true">
      <div class="sb-ref-sky"></div>
      <div class="sb-ref-city"></div>
      <div class="sb-ref-card sb-ref-card-left">
        <span class="sb-ref-card-ico">${iconSvg('rocket')}</span>
        <b>Entrepreneurs</b>
      </div>
      <div class="sb-ref-card sb-ref-card-right">
        <span class="sb-ref-card-ico">${iconSvg('analytics')}</span>
        <b>Investors</b>
      </div>
      <div class="sb-ref-arc"></div>
      <div class="sb-ref-water"></div>
    </div>`;
}

function authHeroMarkup(isAdmin, isRegister) {
  if (isAdmin) {
    return `
      <div class="sb-ref-marketing">
        <div class="sb-auth-brandline">
          <span class="sb-auth-brandmark" aria-hidden="true"><img src="assets/brand/emerald-mark.webp" alt=""></span>
          <span class="sb-auth-wordmark"><b>StartUp</b><i>Bridge</i></span>
        </div>
        <div class="sb-ref-pill">Admin access</div>
        <h1 class="sb-ref-title">Admin Portal <span>Access</span></h1>
        <p class="sb-ref-sub">Secure access for StartUpBridge administrators. Review approvals, manage accounts, and keep the platform trusted.</p>
        <ul class="sb-ref-feats">
          <li><span class="sb-ref-feat-ico">${iconSvg('shield')}</span><span><b>Moderation</b><small>Review reports and keep the network safe</small></span></li>
          <li><span class="sb-ref-feat-ico">${iconSvg('clipboard')}</span><span><b>Approvals</b><small>Verify startups and investor profiles</small></span></li>
          <li><span class="sb-ref-feat-ico">${iconSvg('audit')}</span><span><b>Audit trail</b><small>Trace administrative actions</small></span></li>
        </ul>
      </div>`;
  }
  if(selectedAuthRole==='STUDENT')return `
    <div class="sb-ref-marketing">
      <div class="sb-auth-brandline"><span class="sb-auth-brandmark"><img src="assets/brand/emerald-mark.webp" alt=""></span><span class="sb-auth-wordmark"><b>StartUp</b><i>Bridge</i></span></div>
      <div class="sb-ref-pill">Student workspace</div>
      <h1 class="sb-ref-title">Find a team. <br><span>Test your idea.</span></h1>
      <p class="sb-ref-sub">Build a project with verified students.</p>
      <ul class="sb-ref-feats">
        <li><span class="sb-ref-feat-ico">${iconSvg('compass')}</span><span><b>Explore ideas</b><small>Browse projects from your college and beyond.</small></span></li>
        <li><span class="sb-ref-feat-ico">${iconSvg('users')}</span><span><b>Build a team</b><small>Invite friends by registered email and roll number.</small></span></li>
        <li><span class="sb-ref-feat-ico">${iconSvg('rocket')}</span><span><b>Validate your project</b><small>Run experiments and track your progress.</small></span></li>
      </ul>
      ${authBridgeIllustration()}
    </div>`;
  return `
    <div class="sb-ref-marketing">
      <div class="sb-auth-brandline">
        <span class="sb-auth-brandmark" aria-hidden="true"><img src="assets/brand/emerald-mark.webp" alt=""></span>
        <span class="sb-auth-wordmark"><b>StartUp</b><i>Bridge</i></span>
      </div>
      <div class="sb-ref-pill">${isRegister ? 'Create your account' : 'Welcome back'}</div>
      <h1 class="sb-ref-title">Your next big idea <br>starts with the <span>right connection.</span></h1>
      <p class="sb-ref-sub">StartUpBridge brings founders and investors together to turn ambitious ideas into funded, growing businesses.</p>
      <ul class="sb-ref-feats">
        <li><span class="sb-ref-feat-ico">${iconSvg('rocket')}</span><span><b>Founder-ready profiles</b><small>Showcase your traction, team, and vision</small></span></li>
        <li><span class="sb-ref-feat-ico">${iconSvg('compass')}</span><span><b>Investor discovery</b><small>Find aligned capital and expertise</small></span></li>
        <li><span class="sb-ref-feat-ico">${iconSvg('shield')}</span><span><b>Secure collaboration</b><small>Message and share in one place</small></span></li>
      </ul>
      ${authBridgeIllustration()}
    </div>`;
}

let selectedAuthRole = ['STUDENT','ENTREPRENEUR', 'INVESTOR'].indexOf(sessionStorage.getItem('sb_selected_auth_role')) >= 0
  ? sessionStorage.getItem('sb_selected_auth_role')
  : '';
let signupRoleDefault = selectedAuthRole || 'ENTREPRENEUR';

function resetAuthRoleSelection() {
  selectedAuthRole = '';
  signupRoleDefault = 'ENTREPRENEUR';
  sessionStorage.removeItem('sb_selected_auth_role');
}

function roleMeta(role) {
  if(role==='STUDENT')return {label:'Student',icon:'users',description:'Explore ideas, build a team and test your project with real users.'};
  if (role === 'INVESTOR') {
    return { label: 'Investor', icon: 'analytics', description: 'Discover startups, review pitches, and manage your investment requests.' };
  }
  if (role === 'ADMIN') {
    return { label: 'Admin', icon: 'shield', description: 'Review approvals, manage accounts, and keep the platform trusted.' };
  }
  return { label: 'Entrepreneur', icon: 'rocket', description: 'Build your startup profile, connect with investors, and grow your venture.' };
}

function authRoleContextMarkup(role) {
  const meta = roleMeta(role);
  return `
    <div class="auth-role-context">
      <span class="auth-role-context-icon" aria-hidden="true">${iconSvg(meta.icon)}</span>
      <span class="auth-role-context-copy">
        <small>${role === 'ADMIN' ? 'Admin access' : 'Continuing as'}</small>
        <b>${esc(meta.label)}</b>
      </span>
      <button type="button" class="auth-role-change" onclick="showRoleSelection()">Change Role</button>
    </div>`;
}

function roleSelection() {
  state.view = 'role-select';
  document.body.classList.remove('sb-hero-clean');
  document.title = 'Choose Your Role | StartupBridge';
  const closure=sbAccessClosure();
  if(closure){app.innerHTML=sbUnavailableMarkup(closure);try{window.scrollTo(0,0);}catch{}return;}
  const cards = [
    { role: 'ENTREPRENEUR', tag: 'Login or create account' },
    { role: 'INVESTOR', tag: 'Login or create account' },
    { role: 'STUDENT', tag: 'Login or create account' }
  ];
  app.innerHTML = `
    <div class="role-select-page">
      <header class="role-select-top">
        ${logoMarkup()}

      </header>
      <main class="role-select-main">
        <div class="role-select-heading">
          <span class="role-select-eyebrow">StartupBridge access</span>
          <h1>How do you want to continue?</h1>
          <p>Choose your role to sign in or create the right account. You can switch roles at any time before signing in.</p>
        </div>
        <div class="role-select-grid">
          ${cards.map(card => {
            const meta = roleMeta(card.role);
            const art = card.role === 'ENTREPRENEUR'
              ? `<svg viewBox="0 0 180 160" aria-hidden="true">
                  <defs>
                    <linearGradient id="rocketBody" x1="0" x2="1"><stop stop-color="#E5ECF7"/><stop offset="1" stop-color="#749BD3"/></linearGradient>
                    <linearGradient id="rocketBlue" x1="0" x2="1"><stop stop-color="#789ED4"/><stop offset="1" stop-color="#305B98"/></linearGradient>
                  </defs>
                  <ellipse cx="86" cy="145" rx="62" rx="62" ry="8" fill="#88A9D9" opacity=".18"/>
                  <circle cx="48" cy="54" r="23" fill="#88AADA" opacity=".9"/>
                  <circle cx="48" cy="54" r="10" fill="#31578E"/>
                  <circle cx="48" cy="54" r="5" fill="#BBCEEA"/>
                  <path d="M73 128c-10-20-7-49 12-69 15-16 36-25 43-19 8 8 2 31-11 48-15 20-35 36-44 40z" fill="url(#rocketBody)" stroke="#B6CBE8" stroke-width="3"/>
                  <circle cx="109" cy="58" r="10" fill="#729AD3" stroke="#D0DDF0" stroke-width="3"/>
                  <path d="M77 112l-25 12 13-25m52-33l21-20-2 28" fill="#84A7D8" stroke="#CBD9EE" stroke-width="3"/>
                  <path d="M69 111l-18 27c-4 7 5 13 12 8l18-20" fill="#608CCA"/>
                  <rect x="55" y="85" width="48" height="38" rx="7" transform="rotate(-15 55 85)" fill="url(#rocketBlue)" stroke="#C1D2EB" stroke-width="3"/>
                  <path d="M63 105l14-4m-10-4l13-4m-8 16l12-4" stroke="#1E3960" stroke-width="3" stroke-linecap="round"/>
                </svg>`
              : card.role === 'INVESTOR'
                ? `<svg viewBox="0 0 180 160" aria-hidden="true">
                    <defs>
                      <linearGradient id="invSuit" x1="0" x2="1"><stop stop-color="#6591CF"/><stop offset="1" stop-color="#264777"/></linearGradient>
                      <linearGradient id="invScreen" x1="0" x2="1"><stop stop-color="#7CA1D6"/><stop offset="1" stop-color="#2A4F84"/></linearGradient>
                    </defs>
                    <ellipse cx="90" cy="145" rx="58" ry="8" fill="#6591CF" opacity=".18"/>
                    <rect x="27" y="28" width="126" height="82" rx="12" fill="url(#invScreen)" stroke="#A2BCE1" stroke-width="3" opacity=".82"/>
                    <rect x="39" y="42" width="11" height="50" rx="5" fill="#22406B"/>
                    <rect x="58" y="56" width="11" height="36" rx="5" fill="#BCCFEA"/>
                    <rect x="77" y="47" width="11" height="45" rx="5" fill="#6389BF"/>
                    <path d="M103 82l14-18 10 7 14-22" fill="none" stroke="#EFF4FA" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
                    <circle cx="90" cy="117" r="18" fill="#759CD3"/>
                    <path d="M70 145c3-23 13-33 20-33 8 0 20 10 23 33" fill="url(#invSuit)"/>
                    <circle cx="90" cy="103" r="12" fill="#789ED4"/>
                    <path d="M80 98c2-16 20-16 22 0" fill="#313740"/>
                    <path d="M62 133l-25 16m61-16l25 16" stroke="#5585C9" stroke-width="14" stroke-linecap="round"/>
                  </svg>`
                : `<svg viewBox="0 0 180 160" aria-hidden="true">
                    <defs>
                      <linearGradient id="shieldGold" x1="0" x2="1"><stop stop-color="#C9D8EE"/><stop offset=".55" stop-color="#759CD3"/><stop offset="1" stop-color="#455D80"/></linearGradient>
                    </defs>
                    <ellipse cx="90" cy="146" rx="58" ry="8" fill="#759CD3" opacity=".18"/>
                    <path d="M90 24l48 18v31c0 38-20 60-48 73-28-13-48-35-48-73V42z" fill="url(#shieldGold)" stroke="#D4E0F2" stroke-width="4"/>
                    <path d="M90 38l34 13v23c0 28-14 45-34 56-20-11-34-28-34-56V51z" fill="#616D7D" opacity=".82"/>
                    <circle cx="90" cy="82" r="16" fill="#AEC5E6"/>
                    <circle cx="90" cy="82" r="7" fill="#3D506B"/>
                    <path d="M87 96v22m-4-5h8" stroke="#AEC5E6" stroke-width="5" stroke-linecap="round"/>
                    <circle cx="128" cy="119" r="24" fill="#83A6D8"/>
                    <circle cx="128" cy="119" r="9" fill="#D1DEF0"/>
                    <path d="M128 127v24m0-14l12 12" stroke="#83A6D8" stroke-width="8" stroke-linecap="round"/>
                  </svg>`;
            return `
              <button type="button" class="role-card role-card-${card.role.toLowerCase()}" data-access-blocked="${sbRoleAvailabilityState(card.role).blocked}" ${sbRoleAvailabilityState(card.role).blocked?'disabled aria-disabled="true"':'aria-disabled="false"'} onclick="chooseAuthRole('${card.role}')" aria-label="Continue as ${esc(meta.label)}">
                <span class="role-card-icon" aria-hidden="true">${iconSvg(meta.icon)}</span>
                ${sbRoleStatusMarkup(card.role)}
                <h2>${esc(meta.label)}</h2>
                <p>${esc(meta.description)}</p>
                <span class="role-card-cta">${sbRoleAvailabilityState(card.role).blocked?'Temporarily unavailable':`Continue as ${esc(meta.label)} <span aria-hidden="true">&rarr;</span>`}</span>
              </button>`;
          }).join('')}
        </div>
        <p class="role-select-note">${iconSvg('shield')} Your account determines which workspace you can access.</p>
      </main>
    </div>`;
  try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
}

function showRoleSelection(mode) {
  resetAuthRoleSelection();
  return navigateTo('#select-role'+(mode==='register'?'?mode=register':mode==='login'?'?mode=login':''));
}

function chooseAuthRole(role) {
  if(role!=='ADMIN'&&sbRoleAvailabilityState(role).blocked)return toast('Access for this role is temporarily unavailable.','warning');
  if(parseHashRoute().query.get('mode')==='register'){if(sbPlatformAllowed(role,'registration'))return auth('register',role);return toast('Account creation is temporarily unavailable for this role.');}
  if(!sbPlatformAllowed(role,'login')){if(sbPlatformAllowed(role,'registration'))return auth('register',role);return toast('Access for this role is temporarily unavailable.');}
  if(role==='STUDENT')return navigateTo('#auth-student');
  if (role !== 'ENTREPRENEUR' && role !== 'INVESTOR' && role !== 'ADMIN') return;
  if (role === 'ADMIN') return navigateTo('#auth-admin');
  selectedAuthRole = role;
  signupRoleDefault = role;
  sessionStorage.setItem('sb_selected_auth_role', role);
  return navigateTo('#auth-' + role.toLowerCase());
}

function roleSelectBackHome() {
  resetAuthRoleSelection();
  navigateTo('#home', { scrollTop: true });
}

function auth(mode = 'login', preselectRole = null) {
  const requestedRole = preselectRole === 'STUDENT' || preselectRole === 'ENTREPRENEUR' || preselectRole === 'INVESTOR' || preselectRole === 'ADMIN'
    ? preselectRole
    : selectedAuthRole || state.authRole;
  if (mode === 'admin-login' || requestedRole === 'ADMIN') return navigateTo('#auth-admin');
  if (requestedRole !== 'STUDENT' && requestedRole !== 'ENTREPRENEUR' && requestedRole !== 'INVESTOR') return navigateTo('#select-role'+(mode==='register'?'?mode=register':'?mode=login'));
  selectedAuthRole = requestedRole;
  signupRoleDefault = requestedRole;
  sessionStorage.setItem('sb_selected_auth_role', requestedRole);
  return navigateTo('#auth-' + requestedRole.toLowerCase() + (mode === 'register' ? '?mode=register' : ''));
}

function renderAuthScreen(mode = 'login', preselectRole = null) {
  state.view = 'auth-' + mode;
  state.authRole = preselectRole || selectedAuthRole || '';
  const isAdmin = mode === 'admin-login';
  const isRegister = mode === 'register';

  if (!isAdmin && (mode === 'login' || mode === 'register')) {
    const requested = (preselectRole === 'INVESTOR' || preselectRole === 'STUDENT' || preselectRole === 'ENTREPRENEUR')
      ? preselectRole
      : ((['STUDENT','INVESTOR','ENTREPRENEUR'].includes(selectedAuthRole)) ? selectedAuthRole : '');
    if (!requested) {
      showRoleSelection();
      return;
    }
    selectedAuthRole = requested;
    signupRoleDefault = requested;
    sessionStorage.setItem('sb_selected_auth_role', requested);
  }
  const defRole = selectedAuthRole || 'ENTREPRENEUR';
  document.title = isAdmin ? 'Admin Login | StartupBridge' : isRegister ? 'Create Account | StartupBridge' : 'Sign In | StartupBridge';

  const heroVariants = isAdmin
    ? `<div class="auth-hero-variant auth-hero-variant-admin">${authHeroMarkup(true, false)}</div>`
    : `
      <div class="auth-hero-variant auth-hero-variant-login">${authHeroMarkup(false, false)}</div>
      <div class="auth-hero-variant auth-hero-variant-signup">${authHeroMarkup(false, true)}</div>`;

  const activeForm = isAdmin
    ? authFormMarkup('admin')
    : (isRegister ? authFormMarkup('signup', defRole) : authFormMarkup('login', defRole));

  app.innerHTML = `
    <div class="auth-page sb-ref-auth sb-auth-v2${isAdmin ? ' auth-admin' : ''}${isRegister ? ' auth-show-signup' : ''}">
      <div class="auth-brand sb-ref-topbar">
        ${logoMarkup()}
        <button type="button" class="sb-auth-home" onclick="landing('home')" aria-label="Back to Home"><span aria-hidden="true">&larr;</span> <span class="sb-auth-home-label">Back to Home</span></button>
      </div>
      <div class="auth-main sb-ref-main">
        <div class="auth-hero sb-ref-hero">
          ${heroVariants}
        </div>
        <div class="auth-form-area sb-ref-form-area">
          <div class="auth-window sb-ref-window" id="authWindow">${activeForm}</div>
        </div>
        <div class="sb-auth-legal">
            <span>&copy; ${new Date().getFullYear()} StartUpBridge</span>
            <span class="sb-auth-legal-sep" aria-hidden="true">&middot;</span>
            <button type="button" onclick="landing('terms')">Terms &amp; Conditions</button>
            <span class="sb-auth-legal-sep" aria-hidden="true">&middot;</span>
            <button type="button" onclick="landing('privacy')">Privacy Policy</button>
        </div>
      </div>
    </div>
  `;
}

function authHeader(k) {
  const mark = `<div class="sb-ref-card-logo sb-brand-lockup" aria-label="StartUpBridge"><span class="sb-logo-app"><img class="brand-logo-img" src="assets/brand/emerald-mark.webp" alt=""></span><span class="brand-text brand-name">StartUpBridge</span></div>`;
  if (k === 'signup') return `<div class="sb-ref-card-head text-center">${mark}<h2>Create Your Account</h2><p>Join StartupBridge and start your journey</p></div>`;
  if (k === 'admin') return `<div class="sb-ref-card-head text-center">${mark}<h2>Admin Access</h2><p>Authorized administrators only</p></div>`;
  return `<div class="sb-ref-card-head text-center">${mark}<h2>Welcome Back</h2><p>Sign in to your StartupBridge account</p></div>`;
}

function authFormMarkup(kind, defRole) {
  if(kind!=='admin'&&!sbPlatformAllowed(defRole,kind==='signup'?'registration':'login'))return sbRestrictedAuth(kind,defRole);
  if (kind === 'admin') {
    return `
    <form id="authForm" onsubmit="handleAuthSubmit(event, 'admin-login')" novalidate>
      <div class="auth-card-box">
        ${authHeader('admin')}
        ${authRoleContextMarkup('ADMIN')}
        <div class="input-group">
          <label class="input-label">Admin Email</label>
          <input class="input" id="email" name="email" type="email" placeholder="admin@example.invalid" autocomplete="email" required value="">
        </div>
        <div class="input-group" style="margin-top: 12px;">
          <label class="input-label">Password</label>
          ${passwordInput('authPassword', 'At least 8 characters', 'required', 'current-password')}
        </div>
        <div class="auth-inline-error" id="authError" role="alert"></div>
        <button type="submit" id="authSubmitBtn" class="btn primary big w-full" style="margin-top: 10px;">Sign In as Admin</button>
        <div class="text-center" style="margin-top: 18px;">
          <p class="text-secondary" style="font-size: 12px;">Secure access only for authorized StartUpBridge administrators.</p>
        </div>
      </div>
    </form>`;
  }
  if (kind === 'signup') {
    return `
    <form id="authFormSignup" class="sb-ref-form" onsubmit="handleAuthSubmit(event, 'register')" novalidate>
      <div class="sb-ref-card auth-card">
        <div class="auth-header">${authHeader('signup')}</div>
        <div class="auth-form">
        ${authRoleContextMarkup(defRole)}
        <input type="hidden" id="suRole" name="role" value="${defRole}">
        <div class="sb-ref-grid2 signup-form-grid">
          <div class="input-group sb-ref-field form-field">
            <label class="input-label" for="suName">Full Name</label>
            <input class="input" id="suName" name="name" type="text" placeholder="Enter your full name" autocomplete="name" required value="" ${defRole==='STUDENT'?'aria-describedby="sbNameHint"':''}>
            ${defRole==='STUDENT'?'<small id="sbNameHint" class="sb-name-hint">Name must match your college ID.</small>':''}
          </div>
          <div class="input-group sb-ref-field form-field">
            <label class="input-label" for="suEmail">Email Address</label>
            <input class="input" id="suEmail" name="email" type="email" placeholder="Enter your email address" autocomplete="email" required value="">
          </div>
          <div class="input-group sb-ref-field form-field">
            <label class="input-label" for="suMobile">Mobile Number</label>
            <span class="sb-ref-mobile">
              <span class="sb-ref-prefix">+91</span>
              <input class="input" id="suMobile" name="mobileNumber" type="tel" placeholder="10-digit mobile" inputmode="numeric" maxlength="10" autocomplete="tel" oninput="mobileInputChanged()" value="">
            </span>
            <div class="mobile-feedback sb-ref-feedback" id="mobileFeedback" role="status"></div>
          </div>
          <div class="input-group sb-ref-field form-field">
            <label class="input-label" for="suPassword">Password</label>
            ${passwordInput('suPassword', 'Min. 8 characters', 'required oninput="pwStrengthChanged()"', 'new-password')}
          </div>
          <div class="input-group sb-ref-field form-field form-field-full">
            <label class="input-label" for="suConfirmPassword">Confirm Password</label>
            ${passwordInput('suConfirmPassword', 'Confirm your password', 'required oninput="pwConfirmChanged()"', 'new-password')}
          </div>
        </div>
        <div class="mobile-feedback sb-ref-feedback" id="suConfirmFeedback" role="status"></div>
        <div class="auth-inline-error" id="authError" role="alert"></div>
        </div>
        <div class="auth-actions">
        <label class="sb-ref-terms"><input type="checkbox" id="termsCheck" required checked> <span>I agree to the <a href="#" onclick="landing('terms'); return false;">Terms &amp; Conditions</a> and <a href="#" onclick="landing('privacy'); return false;">Privacy Policy</a></span></label>
        <button type="submit" id="suSubmitBtn" class="sb-ref-primary">Create Account <span aria-hidden="true">\u2192</span></button>
        </div>
        <div class="auth-footer">
        <p class="sb-ref-switch">Already have an account? <a href="#" onclick="switchAuthForm('login'); return false;">Sign In</a></p>
        </div>
      </div>
    </form>`;
  }
  return `
    <form id="authFormLogin" class="sb-ref-form" onsubmit="handleAuthSubmit(event, 'login')" novalidate>
      <div class="sb-ref-card auth-card">
        <div class="auth-header">${authHeader('login')}</div>
        <div class="auth-form">
        ${authRoleContextMarkup(defRole)}
        <input type="hidden" id="authRole" name="role" value="${defRole}">
        <div class="input-group sb-ref-field form-field">
          <label class="input-label" for="email">${defRole==='STUDENT'?'Roll number or email':'Email or mobile number'}</label>
          <input class="input" id="email" name="identifier" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
        </div>
        <div class="input-group sb-ref-field form-field">
          <label class="input-label" for="authPassword">Password</label>
          ${passwordInput('authPassword', 'Enter your password', 'required', 'current-password')}
        </div>
        <div class="sb-ref-row">
          <label class="sb-ref-remember"><input type="checkbox" id="rememberCheck" checked> Remember me</label>
          <a href="#" onclick="openSupportRecoveryModal(); return false;">Forgot Password?</a>
        </div>
        <div class="auth-inline-error" id="authError" role="alert"></div>
        </div>
        <div class="auth-actions">
        <button type="submit" id="authSubmitBtn" class="sb-ref-primary">Sign In <span aria-hidden="true">\u2192</span></button>
        </div>
        <div class="auth-footer">
        <p class="sb-ref-switch">Don&apos;t have an account? <a href="#" onclick="switchAuthForm('signup'); return false;">Create Account</a></p>
        </div>
      </div>
    </form>`;
}

// One-visible-form switching. The active <form> slides out of the auth window in
// its own width (-100%/100%), is removed from the DOM, and only then the opposite
// <form> slides in from the other side. Only a single form ever exists at a time,
// so Login and Signup can never be seen together and the inactive panel cannot
// affect the page width.
function switchAuthForm(target) {
  const page = document.querySelector('.auth-page');
  const win = document.getElementById('authWindow');
  if (!page || !win) return;
  const toSignup = target === 'signup';
  const role=selectedAuthRole||state.authRole;
  if(!sbPlatformAllowed(role,toSignup?'registration':'login')||!win.querySelector('form'))return auth(toSignup?'register':'login',role);
  if ((toSignup && state.view === 'auth-register') || (!toSignup && state.view === 'auth-login')) return;
  const activeRole = selectedAuthRole || state.authRole || 'ENTREPRENEUR';
  navigateTo('#auth-' + activeRole.toLowerCase() + (toSignup ? '?mode=register' : ''), { preserveAuthForm: true });
  page.classList.toggle('auth-show-signup', toSignup);

  let inserted = false;
  const enter = (side) => {
    if (inserted) return;
    inserted = true;
    const wrap = document.createElement('div');
    const formRole = selectedAuthRole || signupRoleDefault || 'ENTREPRENEUR';
    wrap.innerHTML = authFormMarkup(toSignup ? 'signup' : 'login', formRole);
    const formEl = wrap.firstElementChild;
    if (!formEl) return;
    formEl.classList.add('enter-from-' + side);
    win.appendChild(formEl);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      formEl.classList.add('is-active');
      formEl.classList.remove('enter-from-' + side);
    }));
  };

  const old = win.querySelector('form');
  if (!old) { enter(toSignup ? 'right' : 'left'); return; }
  old.classList.add('is-leave-' + (toSignup ? 'left' : 'right'));
  const done = () => {
    if (old.parentNode === win) old.remove();
    enter(toSignup ? 'right' : 'left');
  };
  old.addEventListener('transitionend', done, { once: true });
  setTimeout(done, 260);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9][0-9]{9}$/;

function selectAuthRole(role) {
  if (role !== 'ENTREPRENEUR' && role !== 'INVESTOR') return;
  selectedAuthRole = role;
  signupRoleDefault = role;
  const f = document.getElementById('authFormSignup');
  if (!f) return;
  const h = f.querySelector('#suRole');
  if (h) h.value = role;
  const ent = f.querySelector('#suRoleEntBtn');
  const inv = f.querySelector('#suRoleInvBtn');
  ent?.classList.toggle('active', role === 'ENTREPRENEUR');
  inv?.classList.toggle('active', role === 'INVESTOR');
  ent?.setAttribute('aria-checked', String(role === 'ENTREPRENEUR'));
  inv?.setAttribute('aria-checked', String(role === 'INVESTOR'));
}

// Live password-strength meter for signup: length, upper, lower, digit, symbol.
function pwStrengthScore(pw) {
  let s = 0;
  if (!pw) return 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 5);
}
function pwStrengthChanged() {
  const pw = document.getElementById('suPassword')?.value || '';
  const bar = document.getElementById('suPwMeterBar');
  const hints = document.getElementById('suPwHints');
  const score = pwStrengthScore(pw);
  if (bar) {
    bar.style.width = (score * 20) + '%';
    bar.dataset.level = String(score);
  }
  if (hints) {
    if (!pw) hints.textContent = 'Use 8+ characters with upper & lower case, a number and a symbol.';
    else if (score <= 2) hints.textContent = 'Weak password — add length, mixed case, numbers or symbols.';
    else if (score <= 3) hints.textContent = 'Fair password — a little more complexity makes it strong.';
    else hints.textContent = 'Strong password. Nice.';
  }
  pwConfirmChanged();
}
function pwConfirmChanged() {
  const fb = document.getElementById('suConfirmFeedback');
  if (!fb) return;
  const pw = document.getElementById('suPassword')?.value || '';
  const cf = document.getElementById('suConfirmPassword')?.value || '';
  if (!cf) { fb.textContent = ''; fb.className = 'mobile-feedback'; return; }
  if (pw === cf) { fb.textContent = 'Passwords match ✓'; fb.className = 'mobile-feedback ok'; }
  else { fb.textContent = 'Passwords do not match'; fb.className = 'mobile-feedback err'; }
}

// Returns the password typed in the active auth form. The field is resolved by
// its stable id (authPassword for Sign In / Admin Sign In, suPassword for Sign
// Up) instead of by input[type="password"], because the show/hide toggle flips
// the field between type="password" and type="text" — a type-based selector
// returns nothing (or the wrong field) as soon as the user reveals the value,
// making the app falsely claim the password is empty. The raw value is returned
// untrimmed so passwords with intentional surrounding whitespace are preserved.
function readAuthPassword(form) {
  if (!form) return '';
  const pw = form.querySelector('#authPassword') || form.querySelector('#suPassword');
  if (pw) return pw.value || '';
  return form.querySelector('input[type="password"], input[type="text"][name$="assword"]')?.value || '';
}

async function handleAuthSubmit(e, mode) {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form) return;
  const btn = form.querySelector('button[type=submit]');
  const q = (n) => (form.querySelector(n)?.value || '').trim();
  const email = q('[name="email"]');
  const mobileNumber = q('[name="mobileNumber"]');
  const password = readAuthPassword(form);
  const name = q('[name="name"]');
  const role = form.querySelector('[name="role"]')?.value || (mode === 'admin-login' ? 'ADMIN' : (selectedAuthRole || 'ENTREPRENEUR'));
  const origBtnHtml = btn ? btn.innerHTML : '';
  const errorBox = form.querySelector('#authError');
  if (errorBox) { errorBox.textContent = ''; errorBox.classList.remove('show'); }

  if (!password) { toast('Please enter your password.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = mode === 'register' ? 'Creating Account...' : 'Signing In...'; }

  try {
    if (mode === 'register') {
      if (!name) { toast('Please enter your full name.'); return; }
      if (!mobileNumber) { toast('Please enter your mobile number.'); return; }
      if (!MOBILE_RE.test(mobileNumber)) { toast('Mobile number must be 10 digits starting with 6, 7, 8, or 9.'); return; }
      if (!email) { toast('Please enter your email address.'); return; }
      if (!EMAIL_RE.test(email)) { toast('Please enter a valid email address.'); return; }
      const confirmPassword = form.querySelector('#suConfirmPassword')?.value || '';
      const pwFeedback = document.getElementById('suConfirmFeedback');
      if (!confirmPassword) {
        if (pwFeedback) { pwFeedback.textContent = 'Please re-enter your password.'; pwFeedback.className = 'mobile-feedback err'; }
        toast('Please re-enter your password.');
        return;
      }
      if (password !== confirmPassword) {
        if (pwFeedback) { pwFeedback.textContent = 'Passwords do not match'; pwFeedback.className = 'mobile-feedback err'; }
        toast('Passwords do not match.');
        return;
      }
      const check = await sbCheckMobile(mobileNumber);
      if (!check.available) { toast('⚠️ ' + (check.message || 'That mobile number is not available.')); return; }
      const registered=await sbRegister(name, mobileNumber, email, password, role);
      if(registered.authenticated===false){navigateTo('#home',{replace:true});toast(registered.message);return;}
      toast('Account created. Welcome to StartupBridge!');
    } else if (mode === 'admin-login') {
      if (!email) { toast('Please enter your admin email.'); return; }
      if (!EMAIL_RE.test(email)) { toast('Please enter a valid email address.'); return; }
      await sbLogin(email, password, role);
      toast('Signed in successfully as ' + state.user.role);
    } else {
      const identifier=document.getElementById('email').value.trim();
      if(!identifier){toast('Enter your sign-in details.');return}
      await sbLogin(identifier,password,role);
      toast('Signed in successfully as ' + state.user.role);
    }
    navigateTo('#' + portalRouteForRole(state.user.role), { replace: true });
    maybeOpenOnboarding();
    if(state.user?.role==='STUDENT' && typeof sbShowUpgradeApproval==='function') sbShowUpgradeApproval();
  } catch (err) {
    const message = err.message || 'Sign-in could not be completed.';
    if (errorBox) { errorBox.textContent = message; errorBox.classList.add('show'); }
    if(!errorBox) toast(message);
  } finally {
    if (btn) { btn.disabled = false; if (origBtnHtml) btn.innerHTML = origBtnHtml; }
  }
}

// Mobile number availability check (debounced) for the registration form.
let mobileCheckTimer = null;
function mobileInputChanged() {
  clearTimeout(mobileCheckTimer);
  const input = document.getElementById('suMobile');
  const fb = document.getElementById('mobileFeedback');
  const btn = document.getElementById('suSubmitBtn');
  const raw = (input?.value || '').trim();
  if (!raw) { if (fb) fb.textContent = ''; return; }
  if (fb) { fb.textContent = 'Checking availability...'; fb.className = 'mobile-feedback checking'; }
  mobileCheckTimer = setTimeout(async () => {
    let check;
    try {
      check = await sbCheckMobile(raw);
    } catch (err) {
      if (fb) { fb.textContent = 'Could not check availability right now.'; fb.className = 'mobile-feedback err'; }
      return;
    }
    if (fb) {
      fb.textContent = check.message || (check.valid && check.available ? 'Mobile number available!' : 'Mobile number unavailable.');
      fb.className = check.valid && check.available ? 'mobile-feedback ok' : 'mobile-feedback err';
    }
    if (btn) { btn.disabled = !(check.valid && check.available); }
  }, 400);
}

// Registration completes directly — no email-verification OTP step. The backend
// creates the account and logs the new session in (see data.js sbRegister).

// ==========================================================================
// PROFILE ONBOARDING — "Complete Your Profile" (role-specific, data-driven)
// Completion is derived from actual stored data (state.user + startups),
// never from a localStorage flag. localStorage only records "Continue Anyway"
// dismissal per user+role so the reminder stays subtle.
// ==========================================================================
function onboardingDismissKey() {
  const u = state.user;
  if (!u || !u.id) return '';
  return 'sb_onboarding_user_' + (u.role || '') + '_' + u.id;
}

function pfLog() {
  try {
    if (window.console && window.console.info) window.console.info.apply(window.console, ['[ProfileFlow]'].concat([].slice.call(arguments)));
  } catch (_x) {}
}

// ONE shared Entrepreneur profile field model — Complete Profile, My Profile
// and Edit Profile all use these same fields/labels/backend keys.
// (Startup fields live in the Startup submission flow, never here.)
const ENTREPRENEUR_PROFILE_FIELDS = [
  { key: 'photoUrl', label: 'Profile Photo', required: true, type: 'photo', api: 'photoUrl' },
  { key: 'name', label: 'Full Name', required: true, api: 'name' },
  { key: 'location', label: 'Location', required: true, api: 'locationPreferences' },
  { key: 'bio', label: 'Professional Bio', required: true, type: 'textarea', api: 'bio' },
  { key: 'skills', label: 'Skills / Expertise', required: false, api: 'industryPreferences' },
  { key: 'yearsExperience', label: 'Experience', required: false, api: 'yearsExperience' },
  { key: 'organization', label: 'Organization / Firm', required: false, api: 'organization' },
  { key: 'website', label: 'Website', required: false, api: 'website' },
  { key: 'linkedin', label: 'LinkedIn / Social', required: false, api: 'linkedin' },
  { key: 'designation', label: 'Designation / Title', required: false, api: 'designation' },
  { key: 'additional', label: 'Additional Information', required: false, type: 'textarea', api: 'portfolioSummary' }
];

function entProfileValues() {
  const u = state.user || {};
  const skills = Array.isArray(u.skills) ? u.skills.join(', ') : (u.industryPreferences || '');
  return {
    photoUrl: u.photoUrl || '',
    name: (u.name || '').trim(),
    location: (u.location || '').trim(),
    bio: (u.bio || '').trim(),
    skills: (skills || '').trim(),
    yearsExperience: u.yearsExperience ?? '',
    organization: u.company || '',
    website: u.website || '',
    linkedin: u.linkedin || '',
    designation: u.designation || u.title || '',
    additional: u.portfolioSummary || ''
  };
}

function onboardingInvestorState() {
  const u = state.user || {};
  const skills = Array.isArray(u.skills) ? u.skills.join(', ') : (u.industryPreferences || '');
  return {
    name: (u.name || '').trim(),
    photoUrl: u.photoUrl || '',
    bio: (u.bio || '').trim(),
    location: (u.location || '').trim(),
    investorType: (u.investorType || '').trim(),
    industries: (skills || '').trim(),
    stage: (u.stagePreferences || '').trim(),
    investPrefs: ((u.investmentStrategy || u.investmentInterests || '') + '').trim()
  };
}

// Returns { pct, done, total, missing[] } from REAL stored data.
function onboardingProgress() {
  const u = state.user || {};
  if (!u.id || u.role === 'ADMIN') return { pct: 100, done: 1, total: 1, missing: [] };
  let fields = [];
  if (u.role === 'INVESTOR') {
    const s = onboardingInvestorState();
    fields = [
      ['Full Name', !!s.name],
      ['Profile Photo', !!s.photoUrl],
      ['Professional Bio', !!s.bio],
      ['Location', !!s.location],
      ['Investor Type', !!s.investorType],
      ['Industries of Interest', !!s.industries],
      ['Preferred Investment Stage', !!s.stage],
      ['Investment Preferences', !!s.investPrefs]
    ];
  } else {
    const req = ENTREPRENEUR_PROFILE_FIELDS.filter(f => f.required);
    const vals = entProfileValues();
    fields = req.map(f => [f.label, !!String(vals[f.key] ?? '').trim()]);
  }
  const done = fields.filter(f => f[1]).length;
  const missing = fields.filter(f => !f[1]).map(f => f[0]);
  return { pct: Math.round((done / fields.length) * 100), done, total: fields.length, missing };
}

let obUserClosedAt = 0;
let onboardingOpenRequest = 0;
let onboardingDismissedPortal = '';

function onboardingPortalKey() {
  const user = state.user || {};
  return [onboardingDismissKey(), user.role || '', state.portalName || ''].join(':');
}

// Profile context and portal markup arrive on slightly different turns after
// login/session restoration. Queue the dialog until the matching portal has
// rendered, then discard stale requests instead of opening over a later route.
function maybeOpenOnboarding(options) {
  const settings = options || {};
  const request = ++onboardingOpenRequest;
  const attemptOpen = (attempt) => {
    requestAnimationFrame(() => {
      try {
        if (request !== onboardingOpenRequest) return;
        const user = state.user;
        if (!user || !user.id || user.role === 'ADMIN') return;
        const expectedPortal = portalRouteForRole(user.role);
        if (state.portalName !== expectedPortal) {
          if (attempt < 4) window.setTimeout(() => attemptOpen(attempt + 1), 80);
          return;
        }

        if(user.role==='STUDENT')return;
        const owner = onboardingDismissKey();
        const portalKey = onboardingPortalKey();
        if (!settings.force && onboardingDismissedPortal === portalKey) return;
        const existing = document.getElementById('obOverlay');
        if (existing) {
          if (window.__obOwner === owner) return;
          closeOnboarding(true);
        }

        const progress = onboardingProgress();
        if (progress.pct >= 100) return;
        window.__obOwner = owner;
        openOnboarding();
      } catch (error) {
        if (window.console && window.console.error) window.console.error('[ProfileFlow] trigger failed', error);
      }
    });
  };
  attemptOpen(0);
}

function onboardingReminderBanner() {
  const u = state.user || {};
  if (!u.id || u.role === 'ADMIN') return '';
  if (document.getElementById('obOverlay')) return '';
  const p = onboardingProgress();
  if (p.pct >= 100) return '';
  return `
    <div class="ob-reminder" role="status">
      <span aria-hidden="true">⚠️</span>
      <span>Your profile is ${p.pct}% complete — complete your profile to improve visibility.</span>
      <button class="btn primary sm" onclick="openOnboarding()">Complete Profile</button>
    </div>`;
}

// SHARED PROFILE FORM — one modal design per portal.
// Complete Mode (onboarding) and Edit Mode use the SAME fields/layout/CSS.
// Only title/buttons/post-save behavior differ by mode.
function entProfileFieldsHtml() {
  const u = state.user || {};
  return `
        <h3 class="ob-sec">BASIC INFORMATION</h3>
        <div class="ob-photo-row">
          <div class="ob-avatar" id="obAvatar">${u.photoUrl ? `<img src="${esc(u.photoUrl)}" alt="" onerror="this.remove()">` : '👤'}</div>
          <div>
            <button type="button" class="btn secondary sm" onclick="document.getElementById('obPhoto').click()">Upload Photo</button>
            <input type="file" id="obPhoto" accept="image/*" style="display:none;" onchange="onboardingPhotoChanged(this)">
            <p class="text-muted ob-hint">Required: JPG/PNG, max 2 MB</p>
          </div>
        </div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Full Name *</label><input class="input ob-live" id="obName" value="${esc(u.name || '')}" placeholder="Your full name"></div>
          <div class="input-group"><label class="input-label">Location *</label><input class="input ob-live" id="obLocation" value="${esc(u.location || '')}" placeholder="City, Country"></div>
        </div>
        <div class="input-group"><label class="input-label">Professional Bio *</label><textarea class="input ob-live" id="obBio" rows="3" placeholder="A short professional bio">${esc(u.bio || '')}</textarea></div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Skills / Expertise</label><input class="input" id="obSkills" value="${esc(Array.isArray(u.skills) ? u.skills.join(', ') : (u.industryPreferences || ''))}" placeholder="Product, Marketing, Java…"></div>
          <div class="input-group"><label class="input-label">Experience</label><input class="input" id="obExperience" value="${esc(u.yearsExperience ?? '')}" placeholder="Years of experience"></div>
        </div>
        <div class="ob-grid">
          <div class="input-group"><label class="input-label">Organization / Firm</label><input class="input" id="obOrg" value="${esc(u.company || '')}" placeholder="Optional"></div>
          <div class="input-group"><label class="input-label">Website</label><input class="input" id="obWebsite" value="${esc(u.website || '')}" placeholder="Optional"></div>
          <div class="input-group"><label class="input-label">LinkedIn / Social</label><input class="input" id="obLinkedin" value="${esc(u.linkedin || '')}" placeholder="Optional"></div>
          <div class="input-group"><label class="input-label">Designation / Title</label><input class="input" id="obTitle" value="${esc(u.designation || u.title || '')}" placeholder="Optional"></div>
        </div>
        <div class="input-group"><label class="input-label">Additional Information</label><textarea class="input" id="obAdditional" rows="2" placeholder="Anything else (optional)">${esc(u.portfolioSummary || '')}</textarea></div>
        <div class="ob-notice ob-notice-ok"><span aria-hidden="true">${iconSvg('check')}</span><p>Looking to showcase your venture? Create and manage your startup anytime from <b>My Startups</b> in the Entrepreneur portal.</p></div>
  `;
}

// SHARED INVESTOR PROFILE FORM — used by BOTH Complete and Edit modal modes.
// Same fields/layout/validation as the former investor edit page.
function initInvestorPortfolioState() {
  const u = state.user || {};
  try {
    if (u.portfolioSummary) {
      const parsed = typeof u.portfolioSummary === 'string' ? JSON.parse(u.portfolioSummary) : u.portfolioSummary;
      investorFormPortfolioState = Array.isArray(parsed) ? [...parsed] : [];
    } else {
      investorFormPortfolioState = [];
    }
  } catch (e) {
    investorFormPortfolioState = [];
  }
}

function invProfileFieldsHtml(){
  const u=state.user;
  const current=(u.stagePreferences||'').toLowerCase().split(/[,/]/).map(s=>s.trim());
  const field=(key,label,value,hint='',type='text',wide=false)=>{
    const attrs=`id="invForm${key}" class="input ob-live" placeholder="${esc(hint)}"`;
    return `<label class="${wide?'iv-full':''}"><span>${label}</span>${type==='area'?`<textarea ${attrs} rows="3">${esc(value)}</textarea>`:`<input ${attrs} type="${type}" ${type==='number'?'min="0"':''} value="${esc(value??'')}">`}</label>`;
  };
  const select=(key,label,value,options)=>`<label><span>${label}</span><select class="select ob-live" id="invForm${key}">${options.map(([k,v])=>`<option value="${k}" ${value===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
  const names=['Profile','Investment criteria','Experience','Companies'];
  return `<div class="iv-nav" aria-label="Profile sections">${names.map((n,i)=>`<button type="button" aria-controls="iv-pane-${i}" aria-pressed="${!i}" onclick="ivShow(${i})"><b>${i+1}</b>${n}</button>`).join('')}</div>
   <section class="iv-pane" id="iv-pane-0">
    <div class="iv-photo iv-full"><div id="invPhotoPreviewBox">${u.photoUrl?`<img alt="" src="${esc(u.photoUrl)}">`:esc((u.name||'I')[0])}</div>
      <div><b>Profile photo *</b><small>JPG, PNG or WebP · up to 4 MB</small></div>
      <button type="button" class="btn secondary sm" onclick="document.getElementById('invPhotoFileInput').click()">Choose photo</button>
      <input hidden type="file" id="invPhotoFileInput" accept="image/jpeg,image/png,image/webp" onchange="handleInvestorPhotoUpload(event)">
      <details class="iv-link"><summary>Use a photo link</summary><input class="input" type="url" aria-label="Photo URL" placeholder="https://…" value="${esc(/^https?:/i.test(u.photoUrl)?u.photoUrl:'')}" onchange="ivPhotoLink(this)"></details>
      <input type="hidden" id="invFormPhotoUrl" value="${esc(u.photoUrl)}"></div>
    ${field('Name','Full name *',u.name)}
    ${select('Type','Investor type *',u.investorType||'Angel & VC Investor',['Angel Investor','Angel & VC Investor','Venture Capitalist','Syndicate Lead','Family Office'].map(x=>[x,x]))}
    ${field('Designation','Title',u.designation,'Managing partner')}
    ${field('Org','Organization',u.company||u.organization,'Firm or fund name')}
    ${field('Location','Location *',u.location,'Bengaluru, India')}
    ${field('OneLiner','Headline',u.oneLiner,'Your investment focus in one line')}
    ${field('Bio','About you *',u.bio,'Describe your background and the founders you support.','area',true)}
   </section>
   <section class="iv-pane" id="iv-pane-1" hidden>
    <div class="iv-full"><b>Investment stages *</b><div id="invStagePills">${['Pre-Seed','Seed','Series A','Series B','Growth'].map(stage=>{
      const selected=current.includes(stage.toLowerCase());
      return `<button type="button" class="btn sm ${selected?'primary':'outline'}" aria-pressed="${selected}" onclick="toggleSelectBtn(this);this.setAttribute('aria-pressed',this.classList.contains('primary'));onboardingLiveProgress()">${stage}</button>`
    }).join('')}</div></div>
    ${field('Min','Minimum investment (₹)',u.investmentMin,'100000','number')}
    ${field('Max','Maximum investment (₹)',u.investmentMax,'5000000','number')}
    ${field('Sectors','Sectors *',u.industryPreferences,'FinTech, EdTech')}
    ${field('Geography','Preferred geography',u.preferredGeography,'India, Southeast Asia')}
    ${field('Models','Business models',u.businessModels,'B2B, SaaS')}
    ${field('Offer','Support offered',u.whatIOffer,'Mentoring, introductions')}
    ${field('InvestPrefs','Investment preferences *',u.investmentStrategy,'What do you look for in a startup?','area',true)}
   </section>
   <section class="iv-pane" id="iv-pane-2" hidden>
    ${field('YearsExp','Years of experience',u.yearsExperience,'0','number')}
    ${field('StartupsCount','Startups backed',u.startupsInvestedCount,'0','number')}
    ${field('ExitsCount','Successful exits',u.successfulExitsCount,'0','number')}
    ${select('Accepting','Pitch availability',u.acceptingPitches||'YES',[['YES','Open to pitches'],['NO','Temporarily paused']])}
    ${field('Quote','Investment philosophy',u.investorQuote,'What guides your decisions?','area',true)}
   </section>
   <section class="iv-pane" id="iv-pane-3" hidden>
     <div class="iv-full ev-row"><b>Previous investments</b><button type="button" class="btn secondary sm" onclick="addInvestorPortfolioRow()">+ Add Company</button></div>
     <div class="iv-full" id="investorPortfolioRowsContainer">${renderPortfolioEditorRows()}</div>
   </section>`;
}
function ivShow(index){
  const box=document.querySelector('#obOverlay .ob-investor-card');
  if(!box)return;
  box.querySelectorAll('.iv-pane').forEach((p,i)=>p.hidden=i!==index);
  box.querySelectorAll('.iv-nav button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
  box.querySelector('.ob-body').scrollTop=0;
}

function openProfileForm(mode) {
  const edit = mode === 'edit';
  closeProfileForm();
  const u = state.user || {};
  const isInv = u.role === 'INVESTOR';
  const isAdmin = u.role === 'ADMIN';
  if (isInv) initInvestorPortfolioState();
  const p = onboardingProgress();
  const overlay = document.createElement('div');
  overlay.id = 'obOverlay';
  overlay.className = 'ob-overlay';
  overlay.innerHTML = `
    <div class="ob-card${isInv ? ' ob-investor-card' : ''}" role="dialog" aria-modal="true" aria-label="${edit ? 'Edit Profile' : 'Complete Your Profile'}">
      <div class="ob-head">
        <div>
          <h2>${edit ? 'Edit Profile' : 'Complete Your Profile'}</h2>
          <p class="text-secondary">${edit ? 'Update your profile information.' : (isAdmin ? 'Update your administrator details.' : `Finish ${isInv ? 'your investor' : 'your entrepreneur'} profile to get discovered.`)}</p>
        </div>
        <button class="btn icon-only ghost ob-close-btn" type="button" onclick="${edit ? 'closeProfileForm();render();' : 'onboardingCloseNow()'}" aria-label="Close warning" title="Close warning">${iconSvg('close')}</button>
      </div>
      ${p.pct < 100 ? `<div class="ob-notice"><span aria-hidden="true">${iconSvg('alert')}</span><p>Your profile is incomplete. Add your details so other StartupBridge users can understand your background, interests, and opportunities.</p></div>` : ''}
      <div class="ob-progress-row"><span>Profile completion</span><b id="obPct">${p.pct}%</b></div>
      <div class="ob-progress"><div class="ob-progress-bar" id="obBar" style="width:${p.pct}%"></div></div>
      <div class="ob-body">
        ${isInv ? invProfileFieldsHtml() : (isAdmin ? adminProfileFieldsHtml() : entProfileFieldsHtml())}
        <div class="ob-err" id="obErr" role="status"></div>
      </div>
      <div class="ob-foot">
        ${edit
          ? `<div class="flex gap-2"><button class="btn primary big w-full" id="obSaveBtn" onclick="${isInv ? `saveInvestorProfileForm(event,'edit')` : (isAdmin ? `saveAdminProfileForm('edit')` : `onboardingSave('edit')`)}">Save Changes</button><button class="btn outline big" type="button" onclick="closeProfileForm();render();">Cancel</button></div>`
          : `<button class="btn primary big w-full" id="obSaveBtn" onclick="${isInv ? `saveInvestorProfileForm(event,'complete')` : `onboardingSave('complete')`}">Save &amp; Continue</button>`}
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const toggle = target?.closest('[data-investor-onboarding-toggle]');
    if (!toggle) return;
    event.preventDefault();
    event.stopPropagation();
    toggleInvestorOnboardingSection(
      toggle.getAttribute('data-investor-onboarding-toggle'),
      toggle
    );
  });
  overlay.querySelectorAll('.ob-live').forEach(el => {
    el.addEventListener('input', onboardingLiveProgress);
    el.addEventListener('change', onboardingLiveProgress);
  });
  (overlay.querySelector('#obName') || overlay.querySelector('#invFormName'))?.focus();
}

function openOnboarding() {
  openProfileForm('complete');
}

function closeProfileForm() {
  document.getElementById('obOverlay')?.remove();
}

function toggleInvestorOnboardingSection(id, control) {
  const overlay = document.getElementById('obOverlay');
  if (!overlay || !id || !control) return;
  const section = overlay.querySelector(`#${id}`);
  if (!section) return;
  const body = section.querySelector('.investor-onboarding-section-body');
  if (!body) return;
  const willExpand = section.classList.contains('is-collapsed');
  section.classList.toggle('is-collapsed', !willExpand);
  body.hidden = !willExpand;
  if (willExpand) body.style.display = 'block';
  else body.style.removeProperty('display');
  control.setAttribute('aria-expanded', String(willExpand));
}

function onboardingLiveProgress() {
  const u = state.user || {};
  let all = [];
  if (u.role === 'INVESTOR') {
    const stages = document.querySelectorAll('#invStagePills button.primary').length;
    all = [
      (document.getElementById('invFormName')?.value || '').trim(),
      (document.getElementById('invFormPhotoUrl')?.value || '').trim(),
      (document.getElementById('invFormBio')?.value || '').trim(),
      (document.getElementById('invFormLocation')?.value || '').trim(),
      (document.getElementById('invFormType')?.value || '').trim(),
      (document.getElementById('invFormSectors')?.value || '').trim(),
      stages ? 'x' : '',
      (document.getElementById('invFormInvestPrefs')?.value || '').trim()
    ];
  } else {
    const photo = !!document.getElementById('obAvatar')?.querySelector('img');
    all = [
      (document.getElementById('obName')?.value || '').trim(),
      photo ? 'x' : '',
      (document.getElementById('obBio')?.value || '').trim(),
      (document.getElementById('obLocation')?.value || '').trim()
    ];
  }
  const done = all.filter(Boolean).length;
  const pct = Math.round((done / all.length) * 100);
  const bar = document.getElementById('obBar');
  const lab = document.getElementById('obPct');
  if (bar) bar.style.width = pct + '%';
  if (lab) lab.textContent = pct + '%';
}

function onboardingPhotoChanged(input) {
  const f = input.files && input.files[0];
  if (!f) return;
  if (!f.type.startsWith('image/')) { toast('Please choose an image file.'); return; }
  if (f.size > 2 * 1024 * 1024) { toast('Photo must be under 2 MB.'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const av = document.getElementById('obAvatar');
    if (av) av.innerHTML = `<img src="${esc(reader.result)}" alt="">`;
    onboardingLiveProgress();
  };
  reader.readAsDataURL(f);
}

function onboardingPhotoValue() {
  const img = document.getElementById('obAvatar')?.querySelector('img');
  return img ? img.getAttribute('src') : (state.user.photoUrl || '');
}

function onboardingCloseNow() {
  obUserClosedAt = Date.now();
  onboardingDismissedPortal = onboardingPortalKey();
  onboardingOpenRequest += 1;
  pfLog('popup closed by user; profile stays incomplete');
  closeOnboarding(true);
  render();
}

function closeOnboarding(silent) {
  document.getElementById('obOverlay')?.remove();
  window.__obOwner = '';
  if (!silent) render();
}

// Entrepreneur shared-form save. Used by BOTH Complete and Edit modal modes
// (same fields/validation; only post-save behavior differs by mode).
async function onboardingSave(mode) {
  const edit = mode === 'edit';
  const err = document.getElementById('obErr');
  const btn = document.getElementById('obSaveBtn');
  const fail = (m) => { if (err) err.textContent = m; toast(m); };
  const name = (document.getElementById('obName')?.value || '').trim();
  const bio = (document.getElementById('obBio')?.value || '').trim();
  const loc = (document.getElementById('obLocation')?.value || '').trim();
  const photo = onboardingPhotoValue();
  if (!name) return fail('Full name is required.');
  if (!photo) return fail('Please upload a profile photo.');
  if (!bio) return fail('Please provide a short professional bio.');
  if (!loc) return fail('Location is required.');
  const payload = {
    name, bio, photoUrl: photo,
    organization: (document.getElementById('obOrg')?.value || '').trim(),
    website: (document.getElementById('obWebsite')?.value || '').trim(),
    linkedin: (document.getElementById('obLinkedin')?.value || '').trim(),
    designation: (document.getElementById('obTitle')?.value || '').trim(),
    locationPreferences: loc
  };
  const skills = (document.getElementById('obSkills')?.value || '').trim();
  if (skills) payload.industryPreferences = skills;
  const exp = parseInt((document.getElementById('obExperience')?.value || '').trim(), 10);
  if (!isNaN(exp) && exp >= 0) payload.yearsExperience = exp;
  const add = (document.getElementById('obAdditional')?.value || '').trim();
  if (add) payload.portfolioSummary = add;
  if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  try {
    pfLog('saving profile for user=' + (state.user && state.user.id) + ' mode=' + (edit ? 'edit' : 'complete'));
    const updated = await api('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
    state.user = mapUser(updated);
    const p = onboardingProgress();
    pfLog('profile reloaded; completion=' + p.pct + '%');
    if (!edit && p.pct < 100) {
      onboardingLiveProgress();
      fail('Saved. Still missing: ' + p.missing.join(', '));
      render();
      if (!document.getElementById('obOverlay')) openOnboarding();
      return;
    }
    pfLog('profile saved: closing form');
    closeOnboarding(true);
    render();
    toast(edit ? 'Profile updated successfully.' : 'Profile completed. Welcome to StartupBridge!');
  } catch (e) {
    fail('⚠️ ' + (e.message || 'Could not save profile.'));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = edit ? 'Save Changes' : 'Save & Continue'; }
  }
}




