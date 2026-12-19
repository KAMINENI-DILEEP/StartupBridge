/* --------------------------------------------------------------------------
   SECTION: 02-public.js
   -------------------------------------------------------------------------- */
// 02-public.js - split from app.js (source lines 621-1632).
// ==========================================================================
// 1. PUBLIC MARKETING PAGES (Screens 1 to 6)
// ==========================================================================
function landing(section = 'home') {
  const key = String(section || 'home').toLowerCase();
  if (PUBLIC_ANCHOR_TARGETS[key]) return publicNavGo(key);
  if (PUBLIC_LEGAL_ROUTES.includes(key)) return navigateTo('#' + key, { scrollTop: true });
  return navigateTo('#home', { scrollTop: true });
}

function renderLandingPage(section = 'home') {
  const authenticatedPortal = authenticatedPortalForSession();
  if (authenticatedPortal) {
    navigateTo('#' + authenticatedPortal, { replace: true });
    return;
  }
  const sections = {
    home: publicHome,
    features: publicFeatures,
    how: publicHow,
    founders: publicFounders,
    investors: publicInvestors,
    about: publicAbout,
    terms: () => screenLegalPage('terms'),
    privacy: () => screenLegalPage('privacy'),
    cookie: () => screenLegalPage('cookie')
  };
  const fn = sections[section] || publicHome;

  app.innerHTML = `
    <div class="public-site">
      <!-- Public Header Navigation -->
      <header class="public-nav" id="publicNav">
        <div class="public-nav-inner">
          <div class="public-nav-brand">${logoMarkup()}</div>
          <nav id="publicLinks" class="public-links-chassis" aria-label="Primary navigation">
            <button class="nav-item-btn ${section === 'home' ? 'sb-public-selected' : ''}" onclick="publicNavGo('home')">Home</button>
            <button class="nav-item-btn" onclick="publicNavGo('students')">For Students</button>
            <button class="nav-item-btn ${section === 'features' ? 'sb-public-selected' : ''}" onclick="publicNavGo('features')">Features</button>
            <button class="nav-item-btn ${section === 'how' ? 'sb-public-selected' : ''}" onclick="publicNavGo('how')">How It Works</button>
            <button class="nav-item-btn ${section === 'connect' ? 'sb-public-selected' : ''}" onclick="publicNavGo('connect')">Get Connected</button>
            <button class="nav-item-btn ${section === 'about' ? 'sb-public-selected' : ''}" onclick="publicNavGo('about')">About Us</button>
            <div class="public-mobile-actions">
              <button class="btn ghost w-full" onclick="publicNavGoAuth('login')">Sign In</button>
              <button class="btn primary w-full" onclick="publicNavGoAuth('register')">Create Account</button>
            </div>
          </nav>
          <div class="public-actions">
            ${publicThemeSwitchMarkup()}
            <button class="btn ghost public-desktop-only" onclick="auth('login')">Sign In</button>
            <button class="btn primary public-desktop-only" onclick="auth('register')">Create Account</button>
            <button class="btn icon-only ghost public-menu-btn" id="mobileMenuBtn" onclick="togglePublicMenu(event)" aria-label="Open navigation menu" aria-expanded="false" aria-controls="publicLinks">
              <span class="public-menu-icon" aria-hidden="true"><span></span><span></span><span></span></span>
            </button>
          </div>
        </div>
      </header>
      <div class="public-menu-backdrop" id="publicMenuBackdrop" onclick="closePublicMenu()"></div>

      <!-- Main Public Content -->
      <main class="public-main">
        ${fn()}
      </main>

      <!-- Public Footer -->
      ${publicFooter(section)}
    </div>
  `;
  const publicTitles = {
    home: 'Student Ideas & Startup Collaboration',
    features: 'Features',
    how: 'How It Works',
    founders: 'For Entrepreneurs',
    investors: 'For Investors',
    about: 'About Us',
    terms: 'Terms & Conditions',
    privacy: 'Privacy Policy',
    cookie: 'Cookie Policy'
  };
  document.title = section === 'home'
    ? 'StartUpBridge · Student Ideas & Startup Collaboration'
    : (publicTitles[section] || 'StartUpBridge') + ' · StartUpBridge';
  // Landing hero owns its contained visualization: park the roaming viewport
  // floats and soften the full-scene canvas so nothing overlaps the copy.
  document.body.classList.toggle('sb-hero-clean', section === 'home');
  positionPublicPill();
  syncPublicNavActive();
  publicStatsLoad(section);
  initPublicEffects();
  aiVisualParallax();
  if (section === 'terms' || section === 'privacy' || section === 'cookie') initLegalPage();
  // Legal pages are reached from the footer, far down the landing page. Reset
  // instantly instead of letting the global smooth-scroll CSS animate upward.
}

let publicStatsFetchedFor = null;

async function publicStatsLoad(section) {
  if (publicStatsFetchedFor === section) return;
  publicStatsFetchedFor = section;
  try {
    const data = await api('/public/stats');
    if (data && state.stats.public !== data) {
      state.stats.public = data;
      if (state.view === 'public-' + section) render();
    }
  } catch (e) { /* leave previous/blank stats */ }
}

function psNum(k) {
  const s = state.stats.public || {};
  const n = Number(s[k]);
  return Number.isFinite(n) ? n.toLocaleString('en-IN') : '—';
}
// True only when the backend supplied a real finite number — never render
// placeholder statistics. Sections hide entirely when no real data exists.
function psHas(k) {
  const s = state.stats.public || {};
  return s[k]!==null && s[k]!==undefined && s[k]!=='' && Number.isFinite(Number(s[k]));
}

// ==========================================================================
// SHARED PUBLIC-PAGE BUILDING BLOCKS (headers, cards, CTAs, footer, motion)
// ==========================================================================

function sectionHead(pillText, title, sub) {
  return `
    <div class="feature-section-header">
      ${pillText ? `<div class="pill primary" style="margin-bottom: 12px;">${pillText}</div>` : ''}
      <h2>${title}</h2>
      ${sub ? `<p class="text-secondary" style="font-size: 15px;">${sub}</p>` : ''}
    </div>`;
}

function pubCard(icon, title, desc, tone = '') {
  return `
    <div class="feature-card reveal" style="gap: 12px;">
      <div class="feature-icon-bubble ${tone}">${icon}</div>
      <h3 style="font-size: 16.5px; font-weight: 800; line-height: 1.35;">${title}</h3>
      <p class="text-secondary" style="font-size: 13px; line-height: 1.65;">${desc}</p>
    </div>`;
}

function socialSvg(kind) {
  const paths = {
    x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.77 7.74L23.2 22h-6.23l-4.88-6.38L6.5 22H3.4l7.24-8.28L2.8 2h6.39l4.41 5.83L18.9 2zm-1.09 18h1.72L7.68 3.9H5.84L17.81 20z"/></svg>',
    linkedin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 110-4.12 2.06 2.06 0 010 4.12zM7.12 20.45H3.55V9h3.57v11.45z"/></svg>',
    github: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.27-1.68-1.27-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.68 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 015.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.25 5.68.41.35.77 1.04.77 2.1v3.12c0 .3.21.66.8.55A11.51 11.51 0 0023.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>',
    mail: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>'
  };
  return paths[kind] || '';
}

function publicFooter(active = '') {
  const hl = (k) => active === k ? ' footer-legal-active' : '';
  return `
    <footer class="public-footer public-footer-compact" id="about">
      <div class="footer-inner">
        <div class="footer-brand-row">
          <div class="footer-brand">${logoMarkup()}</div>
          <p class="footer-brand-desc">Connecting ideas with opportunities.</p>
          <div class="footer-socials">
            <a class="footer-social" href="https://x.com/" target="_blank" rel="noopener" aria-label="X / Twitter">${socialSvg('x')}</a>
            <a class="footer-social" href="https://www.linkedin.com/" target="_blank" rel="noopener" aria-label="LinkedIn">${socialSvg('linkedin')}</a>
            <a class="footer-social" href="https://github.com/" target="_blank" rel="noopener" aria-label="GitHub">${socialSvg('github')}</a>
          </div>
        </div>

        <div class="footer-bottom">
          <span class="footer-copy">© 2026 StartupBridge. All rights reserved.</span>
          <div class="footer-bottom-links">
            <button class="footer-legal-link${hl('privacy')}" onclick="landing('privacy')">Privacy Policy</button>
            <span class="text-muted">|</span>
            <button class="footer-legal-link${hl('terms')}" onclick="landing('terms')">Terms &amp; Conditions</button>
            <span class="text-muted">|</span>
            <button class="footer-legal-link${hl('cookie')}" onclick="landing('cookie')">Cookie Policy</button>
            <span class="text-muted">|</span>
            <button class="footer-legal-link" onclick="openSupportModal()">Contact Support</button>
          </div>
        </div>
      </div>
    </footer>`;
}

function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ } }
}
function gotoSection(id, page = 'home') {
  if (state.view !== 'public-' + page) {
    landing(page);
    setTimeout(() => scrollToId(id), 180);
  } else scrollToId(id);
}

let revealObserver = null;
function initPublicEffects() {
  if (!('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('reveal-active');
  const els = document.querySelectorAll('.reveal:not(.in)');
  if (!els.length) return;
  if (revealObserver) revealObserver.disconnect();
  revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealObserver.unobserve(en.target); }
    });
  }, { threshold: 0.1 });
  els.forEach(el => revealObserver.observe(el));
}

// Screen 1: Landing / Home — AI-Powered Startup & Investor Intelligence
// Contained AI network visualization (SVG, code-only): AI core + globe rings +
// startup/investor/insight nodes + animated paths. Stays inside its
// box — never overlaps the hero copy. Real-data chips only.
function aiVisual(){return `<div class="sb-bridge-hero" id="aiVisual"><img src="assets/brand/landing-reference-bridge.webp" alt="Students and investors connected by the StartupBridge innovation bridge"></div>`;}
function publicHome() {
  return `
    <!-- Student-first hero with founder and investor pathways -->
    <section class="sb-reference-hero sb-landing-v3">
      <div class="sb-v3-inner">
        <div class="sb-v3-copy">
          <p class="sb-v3-eyebrow">A STUDENT-FIRST STARTUP COMMUNITY</p>
          <h1>Turn your ideas into<br>real startups.</h1>
          <p class="sb-v3-intro">Build with teammates, validate with AI, and move from college innovation to investor-ready startups on one platform.</p>
          <div class="sb-v3-cta"><button class="btn primary big" onclick="auth('register')">Get Started</button><button class="btn big secondary" onclick="publicNavGo('features')">Explore Platform</button></div>
          <div class="sb-v3-highlights">${['College ID check','Student teams','Evidence-based idea validation'].map(t=>`<span>${iconSvg('verify')}${esc(t)}</span>`).join('')}</div>
        </div>
        ${aiVisual()}
        <div class="sb-hero-journey sb-v3-journey"><div class="sb-v3-journey-heading"><h2>Your Startup Journey on StartupBridge</h2><p>From your first idea to your next opportunity.</p></div><div class="sb-v3-steps">${[['verification','Verify ID','students','Verify your college identity.'],['users','Build Team','students','Find teammates and collaborate.'],['zap','Validate','features','Test your idea with AI-guided evidence.'],['rocket','Grow','connect','Prepare for entrepreneur and investor access.']].map(([ic,title,route,description])=>`<button type="button" onclick="publicNavGo('${route}')"><span>${iconSvg(ic)}</span><b>${title}</b><small>${description}</small></button>`).join('')}</div></div>
      </div>
    </section>

    ${(() => {
      const items = [
        ...Object.entries({students:['Registered students','profile'],teams:['Teams with members','users'],validated:['Validated ideas','verification'],startups:['Startups created','rocket'],investors:['Registered investors','investors']}).map(([key,[label,icon]])=>psHas(key)?`<div class="ribbon-stat-item sb-stat-${key}"><i class="sb-stat-icon" aria-hidden="true">${iconSvg(icon)}</i><strong>${psNum(key)}</strong><span>${label}</span></div>`:'')
      ].join('');
      // Real data only: the ribbon is omitted entirely until the backend reports numbers.
      return items ? `<!-- Platform Statistics (live database aggregates) --><section class="stats-ribbon" id="stats">${items}</section>` : '';
    })()}

    <!-- Verified student workspace -->
    <section class="block-gap reveal" id="students">
      ${sectionHead('FOR STUDENTS', 'A verified place to turn ideas into team projects', 'StartupBridge helps students meet peers, find collaborators, and test ideas with clear evidence. Create an account first, then verify your college identity before entering the student workspace.')}
      <div class="overview-grid">
        ${pubCard('🪪', 'Verify your student account', 'Choose your college, enter your roll number and academic details, and submit the front of your college ID. The back is optional. If the check needs attention, see the reason in your account and use a support ticket to request review.')}
        ${pubCard('💡', 'Discover student ideas', 'Explore ideas shared by other students and see projects shared with your college or team.')}
        ${pubCard('👥', 'Form a working team', 'Lead one idea and join up to two other teams by invitation. Each team has room for the owner and four teammates.')}
        ${pubCard('🧪', 'Test ideas with evidence', 'Use the Validation Center to plan experiments and submit results. AI scores originality, problem validation, technical feasibility, customer validation, and business feasibility, with each category contributing 20 points.')}
      </div>
    </section>

    <!-- Platform Overview -->
    <section class="block-gap reveal">
      ${sectionHead('ONE COMMUNITY', 'Start with an idea. Grow through collaboration.', 'Students can build and validate ideas together. Entrepreneurs can present approved startups, and investors can discover opportunities that fit their sectors.')}
      <div class="overview-grid">
        ${pubCard('🎓', 'Start as a student', 'Verify your college identity, explore peer ideas, and find teammates who want to help build.')}
        ${pubCard('🧪', 'Validate with evidence', 'Run practical experiments and review AI feedback based on the results your team submits.', 'tone-success')}
        ${pubCard('🚀', 'Build as an entrepreneur', 'Create a structured startup profile and submit it for the platform’s review.', 'tone-warning')}
        ${pubCard('🤝', 'Connect with investors', 'Entrepreneurs can discover investors by sector and send structured investment requests.', 'tone-purple')}
      </div>
    </section>

    <!-- Student journey -->
    <section class="block-gap" id="how">
      ${sectionHead('HOW IT WORKS', 'From student account to a tested team idea', 'A clear student workflow keeps identity checks, collaboration, and idea testing in one place.')}
      <div class="mile-steps">
        <div class="mile-step reveal"><div class="mile-icon">👤</div><div class="mile-line"></div><b>Create a student account</b><span>Choose the Student role to begin</span></div>
        <div class="mile-step reveal"><div class="mile-icon">🪪</div><div class="mile-line"></div><b>Verify your college ID</b><span>Submit your details and card front; the back is optional</span></div>
        <div class="mile-step reveal"><div class="mile-icon">💡</div><div class="mile-line"></div><b>Share or explore ideas</b><span>Choose who can see your idea and explore shared projects</span></div>
        <div class="mile-step reveal"><div class="mile-icon">👥</div><div class="mile-line"></div><b>Build your team</b><span>Invite peers by registered email and roll number</span></div>
        <div class="mile-step reveal"><div class="mile-icon">🧪</div><b>Test and improve</b><span>Submit experiment results for AI-assisted feedback</span></div>
      </div>
      <p class="text-secondary" style="text-align:center;margin:20px auto 0;max-width:820px;">If ID verification can’t confirm your details, you can correct and resubmit them or raise a support ticket for admin review. You can track the ticket in your account.</p>
    </section>

    <!-- Key Features: AI capabilities -->
    <section class="block-gap" id="features">
      ${sectionHead('PLATFORM FEATURES', 'Tools for students, founders, and investors', 'Student identity checks, collaborative idea building, evidence-led validation, and structured startup-investor connections.')}
      <div class="feature-cards-grid feature-cards-6">
        <div class="feature-card reveal">
          <div class="feature-icon-bubble">🪪</div>
          <h3 style="font-size: 17px; font-weight: 800;">Student ID verification</h3>
          <p class="text-secondary" style="font-size: 13px;">Student accounts must pass an AI-assisted college ID check before entering the student workspace.</p>
        </div>
        <div class="feature-card reveal">
          <div class="feature-icon-bubble" style="background: var(--color-success-light); color: var(--color-success);">🎯</div>
          <h3 style="font-size: 17px; font-weight: 800;">Peer idea discovery</h3>
          <p class="text-secondary" style="font-size: 13px;">Students can explore projects shared publicly, with their college, or by invitation.</p>
        </div>
        <div class="feature-card reveal">
          <div class="feature-icon-bubble" style="background: var(--color-warning-light); color: var(--color-warning);">🎤</div>
          <h3 style="font-size: 17px; font-weight: 800;">Student teams</h3>
          <p class="text-secondary" style="font-size: 13px;">Invite verified students, manage your team, and coordinate project work in team messages.</p>
        </div>
        <div class="feature-card reveal">
          <div class="feature-icon-bubble" style="background: var(--color-purple-light); color: var(--color-purple);">📄</div>
          <h3 style="font-size: 17px; font-weight: 800;">Evidence-based validation</h3>
          <p class="text-secondary" style="font-size: 13px;">AI scores submitted student results across five dimensions, each worth 20 points toward a 100-point total.</p>
        </div>
        <div class="feature-card reveal">
          <div class="feature-icon-bubble">📊</div>
          <h3 style="font-size: 17px; font-weight: 800;">Startup review</h3>
          <p class="text-secondary" style="font-size: 13px;">Submitted startup profiles go through originality review before investor discovery.</p>
        </div>
        <div class="feature-card reveal">
          <div class="feature-icon-bubble" style="background: var(--color-success-light); color: var(--color-success);">🤖</div>
          <h3 style="font-size: 17px; font-weight: 800;">Investor discovery</h3>
          <p class="text-secondary" style="font-size: 13px;">Entrepreneurs can find investors whose sectors and investment stages fit their startup.</p>
        </div>
      </div>
    </section>

    <!-- Student workflow -->
    <section class="block-gap" id="journey">
      ${sectionHead('NEXT STEPS', 'From a tested idea to a startup connection', 'Student teams can test an idea first. If they continue as a startup, founders can submit it for review and connect with relevant investors.')}
      <div class="steps-grid steps-grid-5" style="margin-top: 0;">
        <div class="step-card reveal"><div class="step-num">01</div><h3>Create Startup</h3><p>Prepare a structured profile with your problem, solution, market and funding goal.</p></div>
        <div class="step-card reveal"><div class="step-num">02</div><h3>Originality review</h3><p>Review similarity evidence and receive an approval, change request, or rejection decision.</p></div>
        <div class="step-card reveal"><div class="step-num">03</div><h3>Find investors</h3><p>Explore investors whose sectors and investment stages align with your startup.</p></div>
        <div class="step-card reveal"><div class="step-num">04</div><h3>Review opportunities</h3><p>Investors discover startups approved for visibility on the platform.</p></div>
        <div class="step-card reveal"><div class="step-num">05</div><h3>Send a request</h3><p>Use investment requests and private messages to discuss a potential connection.</p></div>
      </div>
    </section>

    <!-- How StartupBridge Connects Entrepreneurs & Investors -->
    <section class="block-gap" id="connect">
      ${sectionHead('HOW IT CONNECTS', 'Student ideas can grow into startup connections', 'Students collaborate on early ideas. Entrepreneurs and investors use structured profiles and requests to explore potential connections.')}
      <div class="connect-flow">
        <div class="connect-side reveal" id="founders">
          <div class="pill primary" style="margin-bottom: 12px;">👨‍💻 ENTREPRENEURS</div>
          <h3>Join free and open a road to capital.</h3>
          <ul class="audience-features-list" style="margin: 18px 0 0;">
            <li><i>✓</i> Create an account and complete your startup profile</li>
            <li><i>✓</i> Publish your pitch, traction, and data room</li>
            <li><i>✓</i> Find investors whose sector and stage match your startup</li>
            <li><i>✓</i> Send connection requests and negotiate privately</li>
          </ul>
        </div>
        <div class="connect-mid reveal">
          <div class="connect-mid-badge">🧠</div>
          <b>Direct</b>
          <b>Connections</b>
        </div>
        <div class="connect-side reveal" id="investors">
          <div class="pill success" style="margin-bottom: 12px;">💼 INVESTORS</div>
          <h3>Meet high-quality, relevant deal flow.</h3>
          <ul class="audience-features-list" style="margin: 18px 0 0;">
            <li><i>✓</i> Create an investor profile and set your thesis</li>
            <li><i>✓</i> Review startups that fit your criteria</li>
            <li><i>✓</i> Run due diligence inside a secure data room</li>
            <li><i>✓</i> Save startups and follow your connection requests</li>
          </ul>
        </div>
      </div>
    </section>

    <!-- Entrepreneur & Investor Benefits -->
    <section class="block-gap">
      ${sectionHead('BUILT FOR BOTH ROLES', 'Designed Around Founders and Investors', 'Two dedicated portals, one shared ecosystem — every tool shaped around how each side actually works.')}
      <div class="audience-grid sb-home-benefits" style="margin-top: 0;">
        <div class="audience-box reveal">
          <div>
            <div class="pill primary">FOR ENTREPRENEURS</div>
            <h3 style="margin-top: 14px;">Built for Entrepreneurs</h3>
            <p class="text-secondary">Turn your innovative idea into a high-growth, venture-backed startup.</p>
            <ul class="audience-features-list">
              <li><i>✓</i> Showcase your ideas and traction</li>
              <li><i>✓</i> Get discovered by active investors</li>
              <li><i>✓</i> Raise pre-seed to Series A funding</li>
              <li><i>✓</i> Get discovered by investors browsing your sector</li>
            </ul>
          </div>
        </div>
        <div class="audience-box reveal">
          <div>
            <div class="pill success">FOR INVESTORS</div>
            <h3 style="margin-top: 14px;">Built for Investors</h3>
          <p class="text-secondary">Discover reviewed startups and manage connection requests that fit your investment focus.</p>
            <ul class="audience-features-list">
              <li><i>✓</i> Vetted startup marketplace with structured profiles</li>
              <li><i>✓</i> Side-by-side startup comparison matrix</li>
              <li><i>✓</i> Real-time deal flow tracker</li>
              <li><i>✓</i> Save startups you want to revisit</li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <!-- FAQ -->
    <section class="block-gap" id="faq">
      ${sectionHead('FAQ', 'Frequently Asked Questions', 'Quick answers about joining, discovery, security, and getting started.')}
      <div class="faq-list">
        <details class="faq-item">
          <summary>What is StartUpBridge?</summary>
          <div class="faq-answer"><p>StartUpBridge is a student-first idea and startup platform. Verified students can discover peer ideas, form teams, message collaborators, and test ideas. Entrepreneurs can submit startups for review, and investors can discover approved opportunities.</p></div>
        </details>
        <details class="faq-item">
          <summary>Who can join the platform?</summary>
          <div class="faq-answer"><p>Students, entrepreneurs, and investors can create separate accounts. Students must complete college ID verification before entering the student workspace. Entrepreneur and investor accounts use their own portals.</p></div>
        </details>
        <details class="faq-item">
          <summary>How much does it cost to get started?</summary>
          <div class="faq-answer"><p>The current platform has no subscription or payment step. Student registration and verification are part of the student onboarding process.</p></div>
        </details>
        <details class="faq-item">
          <summary>Are the founder and investor portals separate?</summary>
          <div class="faq-answer"><p>Yes. Students get tools for ideas, teams, validation, and messages. Entrepreneurs manage startup profiles and requests. Investors discover reviewed startups and manage saved startups and requests.</p></div>
        </details>
        <details class="faq-item">
          <summary>What if student ID verification needs attention?</summary>
          <div class="faq-answer"><p>The student account stays locked until verification is approved. The student can see the result, correct and resubmit details, or raise a support ticket to request admin review. The back of the college ID is optional.</p></div>
        </details>
        <details class="faq-item">
          <summary>How do I get help or support?</summary>
          <div class="faq-answer"><p>Need help? Contact StartupBridge Support. Submit a support request and our team will get back to you. <button class="btn primary sm" style="margin-top:8px;" onclick="openSupportModal()">Contact Support</button></p></div>
        </details>
      </div>
    </section>

  `;
}

// Screen 2: Features
function publicFeatures() {
  const features = [
    ['📇', 'Startup Profile Management', 'Build a complete, investor-ready profile with your pitch, traction, funding goal, valuation, team, and target customers — all in one structured place founders can update in real time.'],
    ['💼', 'Investor Profile Management', 'Showcase your background, fund history, and investment thesis so founders can quickly understand your stage, sectors, and how you like to work with startups.'],
    ['🔍', 'Startup Discovery', 'Search and filter a marketplace of vetted startups by industry, stage, location, traction, and funding ask — with clear filters instead of an endless unsorted list.'],
    ['🧭', 'Investor Discovery', 'Find investors who actually fit your round. Filter by thesis, ticket size, industry focus, and stage so founders target the right people instead of blasting emails.'],
    ['🤝', 'Connection Requests', 'Start the conversation with a structured request. Accept, decline, or park connections, and every interaction keeps founders, investors, and deal context together.'],
    ['💬', 'Messaging', 'Private messages keep a conversation connected to its startup and investment request.'],
    ['📈', 'Startup / Investment Opportunity Tracking', 'Follow the life of a deal from Interested through Due Diligence, Negotiation, Term Sheet, and Closed funding events.'],
    ['🔔', 'Notifications', 'Stay current with targeted alerts for new connections, connection requests, messages, request status changes, and document shares — without inbox noise.'],
    ['🔐', 'Secure Authentication', 'Salted-hash password storage, session-aware sign-in, role-based access control, and an audit trail keep every portal and public action protected.'],
    ['🛡️', 'Student ID Verification', 'Students submit college details and an ID card for AI-assisted review before student features unlock.'],
    ['💡', 'Peer Idea Discovery', 'Students can share ideas with their college, invite a team, or make an idea visible to other students.'],
    ['👥', 'Team Collaboration', 'Invite up to four classmates, manage invitations, and coordinate project work through team messages.'],
    ['🧪', 'Student Validation Center', 'Student teams submit experiment results and receive AI-assisted feedback across five readiness areas.'],
  ];
  return `
    <section>
      ${sectionHead('PLATFORM FEATURES', 'A student-first idea and startup platform', 'Explore the tools for college ID checks, student collaboration, idea validation, startup review, and investor discovery.')}
      <div class="grid grid-3">
        ${features.map(f => pubCard(f[0], f[1], f[2])).join('')}
      </div>
      <div class="text-center" style="margin-top: 44px;">
        <button class="btn primary big" onclick="auth('register')">Experience All Features →</button>
      </div>
    </section>

  `;
}

// Screen 3: How It Works
function publicHow() {
  const entSteps = [
    ['👤', 'Create Account', 'Register for free as an Entrepreneur and confirm your identity and contact details.'],
    ['📋', 'Complete Startup Profile', 'Add your company name, industry, stage, and a summary of what your startup does.'],
    ['🧩', 'Add Business Details', 'Expand with your problem, solution, market opportunity, business model, funding requirements, and team.'],
    ['🧭', 'Discover Relevant Investors', 'Use search and filters to shortlist investors aligned with your round and sector.'],
    ['🤝', 'Send Connection Requests', 'Send structured connection requests with a personal note and shared access to your data room.'],
    ['💬', 'Connect & Communicate', 'Use private messages to discuss a startup and its investment request.'],
  ];
  const invSteps = [
    ['👤', 'Create Account', 'Register for free as an Investor and verify who you are and how you invest.'],
    ['📇', 'Complete Investor Profile', 'Add your fund background, experience, and the story that helps founders understand your thesis.'],
    ['🎚️', 'Set Investment Preferences', 'Define preferred industries, investment stage, ticket range, and geographic focus.'],
    ['🔍', 'Discover Startups', 'Browse and filter the marketplace of vetted startups with clear filters and relevance signals.'],
    ['📋', 'Review Startup Information', 'Dig into profiles, traction metrics, financials, and documents inside a secure data room.'],
    ['🤝', 'Connect with Entrepreneurs', 'Send or accept connection requests, run conversations, and manage the deal through to investment.'],
  ];
  const timeline = (steps, accent) => steps.map((s, i) => `
    <div class="tstep reveal">
      <div class="tstep-node" style="border-color: ${accent};">${s[0]}</div>
      <div class="tstep-card">
        <span class="tstep-count" style="color: ${accent};">Step ${String(i + 1).padStart(2, '0')}</span>
        <h4>${s[1]}</h4>
        <p>${s[2]}</p>
      </div>
    </div>`).join('');
  return `
    <section>
      ${sectionHead('STEP-BY-STEP ROADMAP', 'How It Works', 'Students can verify their account, form teams, and test ideas. Entrepreneurs and investors can use their own platform workflows.')}

      <div class="journey-grid">
        <div class="journey-col">
          <div class="journey-col-head">
            <div class="pill primary" style="margin-bottom: 10px;">FOR ENTREPRENEURS</div>
            <h3>Your Road to Funded</h3>
            <p class="text-secondary">From a blank profile to a negotiated investment, the whole journey is guided.</p>
          </div>
          <div class="journey-timeline">${timeline(entSteps, 'var(--color-primary)')}</div>
          <button class="btn primary big w-full" style="margin-top: 24px;" onclick="auth('register','ENTREPRENEUR')">Create Your Startup Profile →</button>
        </div>

        <div class="journey-col">
          <div class="journey-col-head">
            <div class="pill success" style="margin-bottom: 10px;">FOR INVESTORS</div>
            <h3>Your Road to Great Deals</h3>
            <p class="text-secondary">From thesis to term sheet, discover and evaluate the right opportunities.</p>
          </div>
          <div class="journey-timeline">${timeline(invSteps, 'var(--color-success)')}</div>
          <button class="btn primary big w-full" style="margin-top: 24px;" onclick="auth('register','INVESTOR')">Explore Startups →</button>
        </div>
      </div>
    </section>
  `;
}

// Screen 4: For Entrepreneurs
function publicFounders() {
  const tools = [
    ['📇', 'Create & Manage Startup Profile', 'A living profile you control — update your pitch, traction, valuation, and team in real time as your startup evolves.'],
    ['💡', 'Showcase Your Business Idea', 'Present the idea behind your company in a structured, investor-friendly format that reads clearly in seconds.'],
    ['🧩', 'Problem & Solution', 'Articulate the problem you solve and why your solution wins — the two questions every investor asks first.'],
    ['🌍', 'Market Opportunity', 'Back your story with market size, target customers, and growth trajectory so the opportunity is easy to size.'],
    ['🧮', 'Business Model', 'Explain how you make money today and how unit economics and pricing will evolve as you scale.'],
    ['💰', 'Funding Requirements', 'State your funding ask, current valuation, planned runway, and how capital will be deployed across the roadmap.'],
    ['👥', 'Team Information', 'Showcase the people behind the venture — founders, advisors, and key hires that build investor confidence.'],
    ['🔍', 'Investor Discovery', 'Search, filter, and get smart-matched with investors whose stage, sector, and ticket size fit your round.'],
    ['🤝', 'Connection Management', 'Send structured connection requests and keep every investor conversation organized around your deal.'],
    ['💬', 'Communication', 'Private messaging keeps conversations connected to startup requests.'],
    ['🧪', 'Idea Validation', 'Use the Validation Center to plan experiments and evaluate the evidence your team collects.'],
    ['🔎', 'Originality Review', 'See the similarity review outcome for a submitted startup and follow the requested next steps.'],
  ];
  return `
    <!-- Header Hero -->
    <section class="audience-grid" style="align-items: center;">
      <div>
        <div class="pill primary">ENTREPRENEUR HUB</div>
        <h1 style="font-size: 42px; font-weight: 900; margin: 16px 0; letter-spacing: -1px;">Turn Your Vision Into a Funded Reality.</h1>
        <p class="text-secondary" style="font-size: 16px; line-height: 1.7; margin-bottom: 24px;">StartUpBridge gives you the tools to craft fundable pitch decks, discover matched investors, track pitch views, and negotiate investment requests in private conversations.</p>
        <div class="grid grid-2" style="margin-bottom: 30px;">
          <div class="panel" style="padding: 16px;">
            <b>🚀 5-Step Pitch Wizard</b>
            <p class="text-muted" style="font-size: 12px;">Problem, solution, market size, team, and docs.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>🧮 Funding Readiness</b>
            <p class="text-muted" style="font-size: 12px;">Live readiness checks from your profile and traction.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>🔒 Private Data Room</b>
            <p class="text-muted" style="font-size: 12px;">Controlled access to confidential financial audits.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>🤖 AI Assistant</b>
            <p class="text-muted" style="font-size: 12px;">Get quick answers on fundraising and valuation.</p>
          </div>
        </div>
        <button class="btn primary big" onclick="auth('register','ENTREPRENEUR')">Create Your Startup Profile →</button>
      </div>
      <div class="hero-art-box">
        <div class="panel" style="width: 100%; max-width: 440px; padding: 28px;">
          <div class="pill primary" style="margin-bottom: 12px;">LIVE FOUNDER STATS</div>
          ${psHas('startups')
            ? `<h3 style="font-size: 24px; font-weight: 800;">${psNum('startups') + ' Startups'}</h3>
          <p class="text-muted" style="margin-bottom: 20px;">Actively pitching on StartUpBridge</p>
          <div class="chart-container" style="height: 160px;">
            ${renderSplineChart(growthSeries(Number(state.stats.public?.startups) || 0))}
          </div>`
            : `<p class="text-muted">Startup statistics will appear here once founders start publishing on StartUpBridge.</p>`}
        </div>
      </div>
    </section>

    <!-- Showcase Your Startup -->
    <section class="block-gap">
      ${sectionHead('SHOWCASE YOUR STARTUP', 'Your Startup Story, Structured', 'Turn scattered spreadsheets and slide decks into one compelling, verifiable story that investors can evaluate in minutes.')}
      <div class="showcase-grid">
        <div class="panel showcase-note reveal">
          <div class="pill primary" style="margin-bottom: 10px;">WHAT YOU BUILD</div>
          <h3 style="font-size: 20px; font-weight: 800; margin-bottom: 10px;">A pitch, not a profile page.</h3>
          <p class="text-secondary" style="line-height: 1.7;">Every field on StartUpBridge is designed to help investors say yes faster — clear problem framing, credible market sizing, honest traction, and a funding ask that adds up. No attachments lost in inboxes, no unstructured decks.</p>
        </div>
        <div class="showcase-panel reveal">
          <div class="showcase-chip"><b>🧩</b><span><b>Problem</b><small>Who feels it, how badly</small></span></div>
          <div class="showcase-chip"><b>💡</b><span><b>Solution</b><small>Why you win</small></span></div>
          <div class="showcase-chip"><b>🌍</b><span><b>Market</b><small>Size, customers, traction</small></span></div>
          <div class="showcase-chip"><b>🧮</b><span><b>Business Model</b><small>Revenue &amp; unit economics</small></span></div>
          <div class="showcase-chip"><b>💰</b><span><b>Funding</b><small>Ask, valuation, runway</small></span></div>
          <div class="showcase-chip"><b>👥</b><span><b>Team</b><small>Founders &amp; advisors</small></span></div>
          <button class="btn primary w-full" style="margin-top: 18px;" onclick="auth('register','ENTREPRENEUR')">Start Building Your Profile →</button>
        </div>
      </div>
    </section>

    <!-- Entrepreneur Toolkit -->
    <section class="block-gap">
      ${sectionHead('ENTREPRENEUR TOOLKIT', 'Everything You Need to Raise, Connect, and Grow', 'A founder portal designed around the real moves of a fundraising journey — from pitch to close and beyond.')}
      <div class="grid grid-3">
        ${tools.map(t => pubCard(t[0], t[1], t[2])).join('')}
      </div>
    </section>
  `;
}

// Screen 5: For Investors
function publicInvestors() {
  const tools = [
    ['👤', 'Investor Profile', 'Tell founders who you are — your background, experience, and the way you like to engage with startups before a round.'],
    ['🎚️', 'Investment Preferences', 'Curate your deal flow with clear preferences that guide discovery from day one.'],
    ['🏭', 'Preferred Industries', 'Focus on the sectors you know best — from SaaS and fintech to climate and deep tech.'],
    ['🪜', 'Investment Stage', 'Define the stages you back, from pre-seed and seed through Series A and growth.'],
    ['💵', 'Investment Range', 'Set your ticket range so cohort-relevant startups surface and your diligence is productive.'],
    ['🔍', 'Startup Discovery', 'Search a vetted marketplace with rich filters and relevance signals instead of a random feed.'],
    ['📋', 'Startup Evaluation', 'Evaluate startup quality with traction metrics, team, market sizing, and structured financial data.'],
    ['🤝', 'Connection Requests', 'Engage intentionally — accept, decline, or reply to requests, packed with the context you need.'],
    ['💬', 'Communication', 'Negotiate and diligence in private conversations with messaging and document exchange in context.'],
    ['💼', 'Saved Startups', 'Save startups you want to revisit and organize opportunities that interest you.'],
    ['📊', 'Startup Comparison', 'Compare startup profiles and review available information before sending a request.'],
  ];
  return `
    <!-- Header Hero -->
    <section class="audience-grid" style="align-items: center;">
      <div>
        <div class="pill success">INVESTOR NETWORK</div>
        <h1 style="font-size: 42px; font-weight: 900; margin: 16px 0; letter-spacing: -1px;">Discover Startups That Fit Your Focus.</h1>
        <p class="text-secondary" style="font-size: 16px; line-height: 1.7; margin-bottom: 24px;">Explore startups approved for investor discovery, compare available information, save interesting opportunities, and manage your connection requests.</p>
        <div class="grid grid-2" style="margin-bottom: 30px;">
          <div class="panel" style="padding: 16px;">
            <b>🎯 Thesis Filters</b>
            <p class="text-muted" style="font-size: 12px;">Narrow startups by sector, stage and ticket size.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>📊 Compare Matrix</b>
            <p class="text-muted" style="font-size: 12px;">Side-by-side revenue, team, and market size metrics.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>🤝 Requests</b>
            <p class="text-muted" style="font-size: 12px;">Manage your startup connection requests.</p>
          </div>
          <div class="panel" style="padding: 16px;">
            <b>🔖 Saved Startups</b>
            <p class="text-muted" style="font-size: 12px;">Keep relevant startups easy to find.</p>
          </div>
        </div>
        <button class="btn primary big" onclick="auth('register','INVESTOR')">Explore Startups →</button>
      </div>
      <div class="hero-art-box">
        <div class="panel" style="width: 100%; max-width: 440px; padding: 28px;">
          <div class="pill success" style="margin-bottom: 12px;">INVESTOR NETWORK</div>
          ${psHas('fundingRaised')
            ? `<h3 style="font-size: 24px; font-weight: 800;">₹${psNum('fundingRaised')} Deployed</h3>
          <p class="text-muted" style="margin-bottom: 20px;">Total funding reported on StartUpBridge</p>`
            : `<p class="text-muted" style="margin-bottom: 20px;">Funding totals will appear here once deals are reported on StartUpBridge.</p>`}
          <div class="flex items-center justify-center">
            ${(function () {
              const s = state.stats.public || {};
              const tot = (Number(s.investors) || 0) + (Number(s.founders) || 0);
              if (!tot) return '<p class="text-muted">No community yet.</p>';
              const pI = Math.round((s.investors / tot) * 100);
              const pF = Math.round((s.founders / tot) * 100);
              const pR = Math.max(0, 100 - pI - pF);
              return `${renderDonutChart(pI, pF, pR)}<div style="margin-left: 16px; text-align: left; font-size: 12px;"><div><b>${s.investors}</b> Investors</div><div><b>${s.founders}</b> Founders</div></div>`;
            })()}
          </div>
        </div>
      </div>
    </section>

    <!-- Investment Toolkit -->
    <section class="block-gap">
      ${sectionHead('INVESTOR TOOLKIT', 'Everything You Need to Source, Evaluate, and Track', 'An investor portal tuned for high-quality deal flow — set your thesis once and let discovery, diligence, and deal flow do the heavy lifting.')}
      <div class="grid grid-3">
        ${tools.map(t => pubCard(t[0], t[1], t[2])).join('')}
      </div>
    </section>
  `;
}

// Screen 6: About Us
function publicAbout() {
  const values = [
    ['🎓', 'Student-First Building', 'We help students verify their access, meet collaborators, and test ideas with evidence.'],
    ['🔍', 'Radical Transparency', 'Structured, verifiable profiles and clear provenance replace vague claims.'],
    ['🔐', 'Trust & Security', 'Student ID checks, startup review, access controls, and audit trails support trust across the platform.', 'security'],
    ['⚡', 'Speed to Signal', 'AI ranking and clean data get founders and investors to a yes — or a pass — faster.'],
    ['🤝', 'Mutual Respect', 'Both sides bring capital or craft; the platform exists to make their handshake inevitable.'],
    ['📈', 'Continuous Evolution', 'A living roadmap driven by real founder and investor feedback.'],
  ];
  const roadmap = [
    ['Q4 2026', 'Deal Room 2.0', 'Rich e-signatures, term-sheet templates, and milestone-triggered automated updates.'],
    ['Q1 2027', 'Debt & SAFE Instruments', 'Support for SAFEs, convertible notes, and revenue-based financing structures.'],
    ['Q2 2027', 'Sector Discovery Hubs', 'Dedicated vertical hubs for climate tech, healthtech, fintech, and deep tech.'],
    ['Q3 2027', 'Investor Syndicates', 'Syndicate formation, shared diligence workflows, and co-investment analytics.'],
  ];
  return `
    <!-- What is StartupBridge -->
    <section>
      ${sectionHead('OUR MISSION', 'What is StartupBridge?', 'A student-first idea and startup platform where students can form teams and test ideas, while entrepreneurs and investors connect through structured workflows.')}
      <div class="stats-ribbon">
        <div class="ribbon-stat-item"><strong>${psNum('startups')}</strong><span>Startups Empowered</span></div>
        <div class="ribbon-stat-item"><strong>${psNum('investors')}</strong><span>Active Investors</span></div>
        <div class="ribbon-stat-item"><strong>${psNum('founders')}</strong><span>Active Founders</span></div>
        <div class="ribbon-stat-item"><strong>${psNum('connections')}</strong><span>Deal Rooms Opened</span></div>
      </div>
    </section>

    <!-- Mission & Vision -->
    <section class="block-gap">
      <div class="grid grid-2" style="margin-top: 10px;">
        <div class="mission-card reveal">
          <div class="pill primary" style="margin-bottom: 12px;">OUR MISSION</div>
          <h3>Help students take the first step</h3>
          <p class="text-secondary">Students can verify their college identity, discover peers’ ideas, form a team, and test a project with evidence before deciding what to build next.</p>
        </div>
        <div class="mission-card reveal">
          <div class="pill success" style="margin-bottom: 12px;">OUR VISION</div>
          <h3>A path from student ideas to startup opportunities</h3>
          <p class="text-secondary">A future where students can collaborate and validate early ideas, founders can present reviewed startups, and investors can discover opportunities that match their focus.</p>
        </div>
      </div>
    </section>

    <!-- Why StartupBridge Exists -->
    <section class="block-gap">
      ${sectionHead('WHY STARTUPBRIDGE EXISTS', 'Fixing a Broken Connection', 'Early-stage fundraising is noisy, unstructured, and biased toward who you already know. We rebuilt the funnel around data.')}
      <div class="panel why-panel reveal">
        <p class="text-secondary" style="line-height: 1.85; font-size: 15px; margin-bottom: 16px;">Early-stage founders spend over 60% of their time cold-emailing investors with poor response rates. Investors, in turn, receive hundreds of unvetted pitches in unorganized formats. StartUpBridge fixes this disconnect through <b>structured pitch architecture</b>, <b>verifiable data rooms</b>, and <b>clear discovery filters</b>.</p>
        <p class="text-secondary" style="line-height: 1.85; font-size: 15px;">Whether you are a student building your first SaaS prototype or an established angel syndicate looking for climate tech deals, StartUpBridge provides the enterprise-grade foundation you need.</p>
      </div>
    </section>

    <!-- How We Help Each Side -->
    <section class="block-gap">
      ${sectionHead('HOW WE HELP', 'Built for Both Sides of the Table')}
      <div class="audience-grid" style="margin-top: 0;">
        <div class="audience-box reveal">
          <div>
            <div class="pill primary">FOR ENTREPRENEURS</div>
            <h3 style="margin-top: 14px;">How the platform helps founders</h3>
            <ul class="audience-features-list">
              <li><i>✓</i> Structured profiles that read like a fundable pitch</li>
              <li><i>✓</i> Discovery by thesis-aligned investors, not luck</li>
              <li><i>✓</i> Secure data rooms with granular access control</li>
              <li><i>✓</i> Tools for valuation, dilution, and runway planning</li>
              <li><i>✓</i> Guided fundraising support from pitch to close</li>
            </ul>
          </div>
          <button class="btn primary big w-full" onclick="auth('register','ENTREPRENEUR')">Join as Entrepreneur</button>
        </div>
        <div class="audience-box reveal">
          <div>
            <div class="pill success">FOR INVESTORS</div>
            <h3 style="margin-top: 14px;">How the platform helps investors</h3>
            <ul class="audience-features-list">
              <li><i>✓</i> Ranked, filterable deal flow built around your thesis</li>
              <li><i>✓</i> Comparable metrics for faster screening</li>
              <li><i>✓</i> Startups reviewed before investor discovery</li>
              <li><i>✓</i> Saved startups and connection request tracking</li>
              <li><i>✓</i> Diligence workflows inside secure conversations</li>
            </ul>
          </div>
          <button class="btn primary big w-full" onclick="auth('register','INVESTOR')">Explore Startups</button>
        </div>
      </div>
    </section>

    <!-- Platform Values / Security -->
    <section class="block-gap" id="security">
      ${sectionHead('PLATFORM VALUES', 'The Principles We Build On', 'The standards behind every discovery tool, data-room permission, and roadmap decision.')}
      <div class="grid grid-3">
        ${values.map(v => `<div class="feature-card reveal">
          <div class="feature-icon-bubble">${v[0]}</div>
          <h3 style="font-size: 16.5px; font-weight: 800;">${v[1]}</h3>
          <p class="text-secondary" style="font-size: 13px; line-height: 1.65;">${v[2]}</p>
        </div>`).join('')}
      </div>
    </section>

    <!-- Future Roadmap -->
    <section class="block-gap">
      ${sectionHead('FUTURE ROADMAP', 'Where We Are Headed', 'A living product roadmap shaped by founder and investor feedback from the community.')}
      <div class="roadmap-grid">
        ${roadmap.map((r, i) => `
          <div class="roadmap-item reveal">
            <span class="roadmap-flag">${r[0]}</span>
            <h4>${r[1]}</h4>
            <p class="text-secondary">${r[2]}</p>
            <span class="roadmap-dot" style="animation-delay: ${(i * 0.4)}s;"></span>
          </div>`).join('')}
      </div>
    </section>
  `;
}

// ==========================================================================
// LEGAL PAGES — Public Terms & Conditions and Privacy Policy
// ==========================================================================
function screenLegalPage(type = 'terms') {
  const isTerms = type === 'terms';

  const termsContents = [
    { t: 'Introduction', body: '<p>Welcome to StartupBridge, a platform for student projects, startup validation and founder–investor connections. These Terms &amp; Conditions govern your access to and use of the StartupBridge website, portals, and related features including startup profiles, investor discovery, messaging, data rooms, AI assistance, and support. By creating an account or using any part of the platform, you agree to these terms and to our Privacy Policy and Cookie Policy. If you do not agree, do not create an account or continue using the platform.</p>' },
    { t: 'Eligibility', body: '<p>You must be at least 18 years old and capable of entering into a legally binding agreement to register for StartupBridge. By registering you confirm that the information you provide — your name, email address, mobile number, organization, and profile details — is accurate, current, and complete, and you will keep it up to date.</p>' },
    { t: 'Creating an Account', body: '<p>To use StartupBridge you register as a Student, Entrepreneur or Investor using your full name, a valid email address, a 10-digit mobile number, and a password of at least 8 characters. Each person may maintain only the accounts they genuinely need; you must not create accounts for others or with false identities. Administrator accounts are created by StartupBridge only and cannot be self-registered.</p>' },
    { t: 'Account Responsibilities', body: '<p>You are responsible for safeguarding your login credentials and for all activity under your account, including anything done through your student, entrepreneur, investor or admin portal. Use a strong unique password, do not share it, and notify support immediately if you suspect unauthorized access. You can change your password at any time under Account Settings, and you remain responsible until you do so or delete the account.</p>' },
    { t: 'Student verification and appeals', body: '<p>Use your own current college ID and accurate academic details. The front is required and the back is optional. Your workspace opens after approval. One college and roll number can verify only one account. You may retry an unsuccessful check or request an administrator review in Support. Track the ticket in the portal. Contact support to correct verified education details.</p>' },
    { t: 'Student ideas and teams', body: '<p>You can own one idea and join up to two other teams. A team has five places, including the owner. The owner invites a verified student using their registered email and roll number. An invitation reserves a place until accepted, declined or cancelled. Editing an idea cancels outstanding invitations. Only accepted members can use team chat. Members may leave and owners may remove teammates.</p><p>Use teammate details only for project work. Agree on attribution and publication before sharing joint work. Membership alone does not transfer rights in a project.</p>' },
    { t: 'Validation and entrepreneur access', body: '<p>Submit genuine results that you have permission to share. Validation assigns up to 20 points each for originality, problem validation, technical feasibility, customer validation and business feasibility. Scores reflect the evidence supplied. You may appeal an assessment. Score at least 80 on your latest current idea assessment and resolve evidence flags before requesting entrepreneur access. Startup publication requires a separate 90-point founder assessment and originality approval. An administrator reviews your performance and AI summary. Approval creates one private startup draft linked to your idea, evidence and team. Teammates choose whether to appear publicly.</p>' },
    { t: 'Entrepreneur Responsibilities', body: '<p>As an entrepreneur you are responsible for the accuracy of your profile and every startup you publish, including the problem, solution, traction, team, funding requirement, and documents you share. New startups are submitted for review and become visible to investors only after approval through the originality review process. Keep your startup information current, respond to investor interest in good faith, and only share materials you have the right to disclose.</p>' },
    { t: 'Investor Responsibilities', body: '<p>As an investor you are responsible for keeping your profile, investment thesis, preferences, and verification details accurate so founders understand how you invest. Investment requests and messages must be genuine and lawful. Any funding decision you make is entirely your own; StartupBridge introduces parties but never executes, guarantees, or intermediates investments.</p>' },
    { t: 'Startup Ideas and Content', body: '<p>When you publish a startup you confirm the idea, pitch, metrics, and files are truthful, do not infringe third-party rights, and do not contain malicious content. Documents uploaded to data rooms must be valid PDF files within the stated size limits. StartupBridge administrators review submissions and may approve, pause, or reject them; approval reflects a basic review, not an endorsement of quality or investment merit.</p>' },
    { t: 'User-Generated Content', body: '<p>You retain ownership of the content you submit — profiles, pitches, messages, documents, and support requests — and you grant StartupBridge a limited licence to host, display, and process that content solely to operate the platform and provide its features. You must not publish unlawful, harmful, fraudulent, or harassing material, and you must not upload files you have no right to share.</p>' },
    { t: 'Investor/Entrepreneur Connections', body: '<p>Investors discover approved startups and send investment interest; founders review requests and may accept or decline. Accepting a request opens a private conversation between the parties. Connections generated by the platform are introductions and recommendations only — they are not guarantees of funding, partnership, or any outcome.</p>' },
    { t: 'Messaging and Communication', body: '<p>Private conversations, and data-room sharing are provided for connected users to evaluate opportunities. You agree to communicate professionally, keep confidential material confidential, and use reporting tools if another user misbehaves. StartupBridge may review reported content and take moderation action, but it does not monitor every message in real time.</p>' },
    { t: 'AI Features', body: '<p>StartupBridge offers an AI assistant that can answer questions, analyze startups and pitches, summarize documents, surface insights, and help with fundraising guidance. AI features process your messages together with relevant information from your account — such as your profile, startups, and preferences — to generate responses. AI output is generated automatically, may be incomplete or incorrect, and must be independently verified before you rely on it.</p>' },
    { t: 'Prohibited Activities', body: '<ul><li>Do not use the platform for unlawful, harmful, or fraudulent purposes.</li><li>Do not attempt to access another user&apos;s account, private data, or chatbot conversations.</li><li>Do not scrape, harvest, or mass-extract user, startup, or investor information.</li><li>Do not upload malicious software, oversized files, or non-PDF documents where PDFs are required.</li><li>Do not abuse, harass, spam, or misrepresent yourself to other members.</li><li>Do not circumvent approvals, access controls, or rate limits.</li></ul>' },
    { t: 'Intellectual Property', body: '<p>The StartupBridge platform, branding, design, and original content are owned by or licensed to StartupBridge. You receive a limited, revocable, non-transferable right to use the platform for its intended purpose. You must not copy, resell, reverse-engineer, or remove proprietary notices from the service, except as permitted by law.</p>' },
    { t: 'Third-Party Links and Services', body: '<p>The platform may reference or integrate third-party services such as AI content providers and email delivery. Your use of those services is subject to their own terms. StartupBridge is not responsible for third-party content, availability, or practices, including external websites opened from AI-provided sources.</p>' },
    { t: 'Platform Availability', body: '<p>We aim to keep StartupBridge available but do not guarantee uninterrupted, error-free operation. Features may be updated, limited, or discontinued, and access may be temporarily restricted for maintenance, security, or abuse prevention. We may apply request rate limits to protect the service.</p>' },
    { t: 'Disclaimers', body: '<p>The platform is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. StartupBridge is a connecting platform — not a broker, dealer, investment adviser, bank, or financial institution. Nothing on the platform constitutes investment, financial, legal, or tax advice, or an offer or solicitation to buy or sell securities. Always perform your own due diligence and consult qualified professionals before entering any investment agreement.</p>' },
    { t: 'Limitation of Liability', body: '<p>To the maximum extent permitted by law, StartupBridge is not liable for decisions you make based on platform content, AI output, or third-party information; for failed connections or unavailable features; or for indirect, incidental, or consequential damages arising from use of the service. Where liability cannot be excluded, it is limited to the greatest extent allowed by applicable law.</p>' },
    { t: 'Account Suspension or Termination', body: '<p>We may suspend or terminate accounts that breach these terms, submit false information, abuse features, or are reported for misuse. You may delete your account permanently at any time through your profile settings, which removes your account and directly attached data in line with the Privacy Policy. Provisions that by nature should survive — including intellectual property, disclaimers, and liability limits — continue after termination.</p>' },
    { t: 'Changes to These Terms', body: '<p>We may update these Terms &amp; Conditions to reflect platform or legal changes. Substantive changes will be reflected here with an updated effective date. Continued use of the platform after changes take effect constitutes acceptance of the revised terms. If you disagree with changes, stop using the platform and delete your account.</p>' },
    { t: 'Governing Law / Jurisdiction', body: '<p>These terms are governed by the laws applicable in the jurisdiction in which StartupBridge operates. Any dispute should first be raised through StartupBridge Support so it can be reviewed promptly.</p>' },
    { t: 'Contact Information', body: '<p>Questions about these terms? Contact StartupBridge Support from the website footer and our team will get back to you. For account-specific requests, sign in and use the support form so your message is linked to your account.</p>' }
  ];

  const privacyContents = [
    { t: 'Introduction', body: '<p>StartupBridge supports student teams and connects entrepreneurs with investors through startup profiles, discovery, messaging, data rooms, AI assistance, and support. This Privacy Policy explains what personal information we collect, why we collect it, how it is used and shared, and the choices you have. It applies to everyone who visits the public website or registers for an account. By using StartupBridge you agree to the practices described here.</p>' },
    { t: 'Information We Collect', body: '<p>We collect information you provide directly, information generated when you use the platform, and limited technical information from your browser. This includes account details, profile content, startup and deal information, communications, support requests, and preference data. We do not collect payment details because StartupBridge does not currently offer paid subscriptions.</p>' },
    { t: 'Information You Provide', body: '<ul><li><b>Registration:</b> full name, email address, mobile number, password, and role (Student, Entrepreneur or Investor).</li><li><b>Support and feedback:</b> subject, category, and message content you submit, linked to your account when signed in.</li></ul>' },
    { t: 'Account Information', body: '<p>Your account record stores your name, email, mobile number, role, and account/verification status. Passwords are stored only as salted hashes and are never kept in readable form. Login sessions are maintained through an HttpOnly session cookie. You can review your account details from your profile and change your password under Account Settings.</p>' },
    { t: 'College ID and education', body: '<p>We process your name, college, department, graduation year, roll number and ID images to check student access and prevent duplicate registration. Google Gemini receives the supplied images and academic context. The server checks the transcribed name and roll number. A consistency check can be wrong. You can retry or open an appeal without entering a reason.</p><p>An automated crop of your student ID portrait is used as a locked profile image visible to teammates and administrators. Contact support for corrections. Approved ID images are kept with your account for authorized administrators. Unappealed failed checks are scheduled for removal after seven days. An appeal keeps the images for review. Rejection of the appeal clears the images. ID decisions and support updates appear in the portal.</p>' },
    { t: 'Student profiles and teams', body: '<p>Profiles include skills, interests and optional GitHub and LinkedIn links. Your idea audience can be your private team, invitees and members, your college or all verified students. Shared ideas display the owner name and college. An invitation checks email and roll number together. Confirmed teammates can see one another’s names, roll numbers and colleges. Team messages and files are stored for the group or the selected recipient. We do not show ID images to teammates.</p>' },
    { t: 'Validation evidence and access requests', body: '<p>We process project descriptions and submitted text results with Gemini to create validation objectives, scores, explanations and reports. New validation submissions do not accept PDF uploads. Previously submitted supporting documents remain subject to the original access restrictions. Other document-sharing and verification features retain their existing access controls. Administrators can review evidence and appeals. Gemini may process support messages, review records and administrator notes to suggest responses. The system logs drafts separately from final actions. Do not include passwords or API keys in support requests. Investor reports omit private evidence and feedback. For an entrepreneur access request we store assessment history, workspace counts, an AI summary and the administrator decision. Avoid uploading unnecessary personal information.</p>' },
    { t: 'Startup and Investor Information', body: '<p>Entrepreneurs provide startup profiles (name, industry, stage, problem, solution, traction, team, funding requirement, valuation, documents) and investors provide profiles (type, designation, organization, preferences, investment range, portfolio details). Profile photos may be uploaded as images. Startup submissions move through pending, approved, paused, or rejected states, and approved startups become visible to investors per the platform&apos;s authorization rules.</p>' },
    { t: 'Messages and Communications', body: '<p>We store investment requests, private conversation messages (including edits, reactions, and file attachments), notifications, connection records, and reported content. Founder and investor conversations open after a founder accepts an investment request, and documents marked private remain restricted to authorized viewers. Message metadata (participants, timestamps, status) is retained to operate these features.</p>' },
    { t: 'Support Requests', body: '<p>When you contact support, we store your ticket identifier, subject, category, source, status, timestamps, and the full conversation including administrator replies. Signed-in requests are linked to your user account; public landing-page requests store the name, email, and optional mobile number you provide. Support history persists so past issues remain traceable.</p>' },
    { t: 'How We Use Information', body: '<p>We use your information to create and maintain accounts, authenticate sessions, render profiles, review and publish startups, operate investor discovery, deliver messages, notifications, and documents, provide support, record administrative audit logs, keep the platform secure, and improve our services. We do not sell your personal information.</p>' },
    { t: 'AI Features and Data Processing', body: '<p>The originality review sends startup descriptions, extracted PDF text and matching excerpts to Gemini. Search terms go to Google Search and Crossref. Private listings restrict investor visibility. They still participate in originality checks. Similarity is an estimate and a founder can appeal a rejection.</p><p>The AI assistant may process your messages together with relevant information from your account — such as your profile, startups, preferences, and recent conversation context — to answer questions, analyze ideas, summarize documents, and generate recommendations. AI processing happens on the backend using our AI provider (Gemini); conversation history is stored so follow-up questions keep their context. The assistant has no live web access and cannot verify current external events. AI responses are generated automatically, can be inaccurate, and are not professional investment, legal, financial, or tax advice — always verify important information independently.</p>' },
    { t: 'How We Share Information', body: '<p>Information is shared only as needed to run the platform: approved startup profiles with investors, investor summaries with founders, conversation content with its participants, support tickets with administrators handling them, and account data with service providers that host our systems, deliver email, or power AI features. We disclose information when required by law or to protect the security of the platform and its users.</p>' },
    { t: 'Data Storage and Security', body: '<p>Application data is stored in protected MySQL databases with access controls. Passwords are hashed, sessions use HttpOnly cookies, administrative actions are recorded in audit logs, and uploaded documents are restricted by visibility rules. No system is completely secure, so you should also protect your credentials and avoid sharing highly sensitive material unnecessarily.</p>' },
    { t: 'Cookies and Similar Technologies', body: '<p>Our Cookie Policy covers tab storage for role selection, an HttpOnly session cookie that keeps you signed in, and browser local storage for your theme preference, desktop sidebar state, and AI conversation reference. We do not use advertising cookies and we do not run third-party analytics or tracking pixels.</p>' },
    { t: 'User Choices and Rights', body: '<p>Use My Profile to view your details and Edit Profile to update editable fields. Contact support about verified education details, change your password under Account Settings, manage cookie and local-storage data through your browser settings, and permanently delete your account — with its directly attached data — from your profile settings. For other access, correction, or deletion requests, contact StartupBridge Support.</p>' },
    { t: 'Data Retention', body: '<p>Account and profile data is retained while your account is active. Startup, message, support, and audit records are kept for as long as needed to operate the platform and meet legitimate administrative needs. When you permanently delete your account, your account and the personal data directly attached to it are removed through the platform&apos;s deletion flow, including startups you own and their dependent records.</p>' },
    { t: 'Children&apos;s Privacy', body: '<p>StartupBridge is intended for users aged 18 and over. We do not knowingly collect personal information from children. If you believe a child has provided personal information, contact support so it can be reviewed and removed.</p>' },
    { t: 'Third-Party Services', body: '<p>The platform uses Google Fonts and service providers including hosting infrastructure, an email delivery provider for verification and notification messages, and an AI content provider for assistant responses. External websites opened from links are governed by their own privacy practices.</p>' },
    { t: 'Changes to This Privacy Policy', body: '<p>We may update this Privacy Policy to reflect platform or legal changes. Material updates will be reflected here with a revised effective date. Continued use of StartupBridge after changes take effect means you accept the updated policy.</p>' },
    { t: 'Contact Us', body: '<p>Questions about privacy or your personal information? Contact StartupBridge Support from the website footer. Signed-in users should use the in-portal support form so the request is linked to the correct account.</p>' }
  ];

  const cookieContents = [
    { t: 'What Cookies Are', body: '<p>Cookies are small pieces of data stored in your browser when you visit a website. StartupBridge also uses browser local storage — a similar technology that websites can use to remember preferences on your device. This policy explains exactly what StartupBridge stores, based on the current implementation.</p>' },
    { t: 'How StartupBridge Uses Cookies', body: '<p>StartupBridge uses only the minimum storage needed to sign you in, remember your preferences, and operate the assistant. There are no advertising cookies, no third-party analytics scripts, and no tracking pixels on the platform. Everything listed below reflects what the code actually stores today.</p>' },
    { t: 'Essential Cookies', body: '<p>The platform sets an HttpOnly session cookie when you sign in. It identifies your authenticated session as you move between public pages and your portal. It cannot be read by page scripts, which protects it from cross-site scripting theft. Deleting it signs you out.</p>' },
    { t: 'Authentication / Session Cookies', body: '<p>Your session cookie is marked HttpOnly with a Lax same-site policy and is created on login and registration. It keeps you signed in while the session is active; signing out, clearing cookies, or allowing the session to expire ends it. StartupBridge does not set a separate persistent advertising or tracking cookie, and account recovery requests are handled by the support team.</p>' },
    { t: 'Preference Cookies', body: '<p>Your light/dark theme choice is saved in browser local storage under the <code>sb_theme</code> key so the site renders with your preferred appearance on your next visit. Clearing site data resets the theme to the default. No preference data is used for advertising.</p>' },
    { t: 'Analytics and Advertising', body: '<p>StartupBridge does not currently use analytics cookies or advertising cookies. There are no Google Analytics, Meta Pixel, or similar tracking scripts in the frontend. If analytics are introduced in the future, this policy will be updated before they are enabled.</p>' },
    { t: 'Third-Party Services', body: '<p>StartupBridge does not set third-party advertising or tracking cookies. The browser requests Google Fonts for typography. Our server also uses Gemini for AI features, search providers for originality checks and the configured mail provider to deliver email.</p>' },
    { t: 'Local Storage / Similar Technologies', body: '<p>In addition to cookies, the frontend keeps small values in browser local storage under these keys: <code>sb_theme</code> (light/dark preference), <code>sb_sidebar_collapsed</code> (desktop sidebar state), and <code>startupbridge_ai_chat_*</code> (a reference to your current AI assistant conversation, scoped per user and portal). A legacy <code>sb_ai_conversation</code> key may be read once to migrate an older conversation reference. Local storage can also hold per-account notification choices. Session storage remembers the selected public sign-in role under <code>sb_selected_auth_role</code> for the current tab. The student verification form does not save ID images in these storage keys. Clearing local storage resets these conveniences but never deletes your server-side account data.</p>' },
    { t: 'Managing Cookies', body: '<p>You can block or clear cookies and local storage at any time through your browser settings. Blocking the session cookie will prevent signing in; clearing storage signs you out and resets preferences such as your theme. Your account information stored on the server is unaffected — use profile settings or account deletion for server-side data.</p>' },
    { t: 'Changes to the Cookie Policy', body: '<p>If StartupBridge introduces new cookies or storage (for example analytics), the change will be described here with a revised effective date before it takes effect. Continued use of the platform after changes means you accept the updated policy.</p>' },
    { t: 'Contact Information', body: '<p>Questions about cookies or stored data? Contact StartupBridge Support from the website footer. Signed-in users should use the in-portal support form so the request is linked to the correct account.</p>' }
  ];

  const sectionList = type === 'terms' ? termsContents : type === 'cookie' ? cookieContents : privacyContents;
  const pageTitle = type === 'terms' ? 'Terms & Conditions' : type === 'cookie' ? 'Cookie Policy' : 'Privacy Policy';
  const pageBadgeIcon = type === 'terms' ? 'clipboard' : type === 'cookie' ? 'file' : 'shield';
  const pageIntro = type === 'terms'
    ? 'The rules for using StartupBridge — accounts, content, connections, AI features, and responsibilities for students, founders and investors.'
    : type === 'cookie'
    ? 'Exactly what StartupBridge stores in your browser — no advertising cookies, no tracking pixels, only what the platform needs to run.'
    : 'How StartupBridge collects, uses, shares, and protects your information across accounts, startups, messages, AI features, and support.';
  const siblingLinks = [
    { key: 'privacy', label: 'Privacy Policy' },
    { key: 'terms', label: 'Terms & Conditions' },
    { key: 'cookie', label: 'Cookie Policy' }
  ].filter(s => s.key !== type);

  const sections = sectionList;

  return `
    <div class="legal-page" data-legal="${type}">
      <div class="legal-progress" id="legalProgress" aria-hidden="true"></div>
      <div class="legal-topbar">
        <span class="legal-topbar-note">Legal &amp; Policies</span>
        <button class="btn ghost sm legal-back-btn" onclick="landing('home')">${iconSvg('arrow-left')}<span>Back to Home</span></button>
      </div>

      <header class="legal-hero">
        <div class="legal-hero-kicker">
          <span class="legal-meta-badge">${iconSvg(pageBadgeIcon)}<span>${pageTitle}</span></span>
          <span class="legal-updated">Last updated: 14 December 2026 · Applies to all StartupBridge accounts</span>
        </div>
        <h1>${type === 'terms' ? 'StartupBridge Terms & Conditions' : type === 'cookie' ? 'StartupBridge Cookie Policy' : 'StartupBridge Privacy Policy'}</h1>
        <p class="legal-intro">${pageIntro}</p>
        <div class="legal-hero-meta">
          ${iconSvg('info')}
          <span>${type === 'terms'
            ? 'These terms apply to the StartupBridge website, portals, and the features described below.'
            : type === 'cookie'
            ? 'This policy reflects the cookies and browser storage actually used by the current StartupBridge frontend.'
            : 'This policy applies to the StartupBridge website and every StartupBridge account type.'}</span>
        </div>
      </header>

      <div class="legal-layout">
        <aside class="legal-toc" aria-label="Table of contents">
          <b>On this page</b>
          <nav>
            ${sections.map((s, i) => `<button class="legal-toc-link" onclick="sbLegalGo(${i});return false;"><span class="legal-toc-num">${String(i + 1).padStart(2, '0')}</span> ${esc(s.t)}</button>`).join('')}
          </nav>
        </aside>

        <div class="legal-main">
          <details class="legal-toc-mobile">
            <summary>Contents ▾</summary>
            <nav>
              ${sections.map((s, i) => `<button class="legal-toc-link" onclick="sbLegalGo(${i});return false;"><span class="legal-toc-num">${String(i + 1).padStart(2, '0')}</span> ${esc(s.t)}</button>`).join('')}
            </nav>
          </details>

          <div class="legal-sections">
            ${sections.map((s, i) => `
              <section class="legal-section-block" id="legal-sec-${i}" tabindex="-1" aria-labelledby="legal-h-${i}">
                <h2 class="legal-section-title" id="legal-h-${i}"><span class="legal-section-number">${String(i + 1).padStart(2, '0')}</span><span>${s.t}</span></h2>
                <div class="legal-section-text">${s.body}</div>
              </section>
            `).join('')}
          </div>

        </div>
      </div>


    </div>
  `;
}

function initLegalPage(){
  const reader=document.querySelector('.legal-main'), sections=[...document.querySelectorAll('.legal-section-block')], links=[...document.querySelectorAll('.legal-toc .legal-toc-link')];
  if(!reader||!sections.length)return;
  const update=()=>{let i=0;const top=reader.getBoundingClientRect().top;sections.forEach((s,j)=>{if(s.getBoundingClientRect().top<=top+55)i=j});if(reader.scrollTop+reader.clientHeight>=reader.scrollHeight-3)i=sections.length-1;links.forEach((l,j)=>{l.classList.toggle('active',j===i);l.setAttribute('aria-current',j===i?'location':'false')});const link=links[i],toc=document.querySelector('.legal-toc');if(link&&toc){const a=link.getBoundingClientRect(),b=toc.getBoundingClientRect();if(a.bottom>b.bottom)toc.scrollTop+=a.bottom-b.bottom+10;else if(a.top<b.top)toc.scrollTop-=b.top-a.top+10;}const bar=document.getElementById('legalProgress');if(bar)bar.style.width=(100*reader.scrollTop/Math.max(1,reader.scrollHeight-reader.clientHeight))+'%';};
  reader.addEventListener('scroll',update,{passive:true});update();
}
