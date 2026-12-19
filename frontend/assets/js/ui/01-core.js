/* --------------------------------------------------------------------------
   SECTION: 01-core.js
   -------------------------------------------------------------------------- */
// 01-core.js - split from app.js (source lines 1-620).
/**
 * STARTUPBRIDGE - COMPLETE APPLICATION ARCHITECTURE & UI/UX DESIGN SYSTEM
 * Implements all 44+ distinct wireframe screens, dual Light/Dark themes,
 * interactive charts, real-time messaging,

 */

// Global API & Server Configuration
const API = SB_CONFIG.apiBase;
const app = document.getElementById('app');


// Global Application State
let state = {
  theme: (localStorage.getItem('sb_appearance_mode') === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : localStorage.getItem(SB_THEME_KEY) === 'dark' ? 'dark' : SB_DEFAULT_THEME),
  user: {
    id: null,
    name: '',
    email: '',
    role: '',
    title: '',
    company: '',
    location: '',
    bio: '',
    skills: [],
    phone: '',
    website: '',
    linkedin: '',
    photoUrl: ''
  },
  view: 'dashboard',
  portalName: '',
  portalTab: '',
  authRole: '',
  activePitchTab: 'all',
  activeReqTab: 'pending',
  activeInvReqTab: 'pending',
  activeApprovalTab: 'pending',
  activeDocTab: 'all',

  activeSavedTab: 'investors',
  activeChatRoom: null,
  chatOpeningUserId: null,
  chatSuppressAutoOpen: false,
  chatScrollOnRender: false,
  chatListFilter: 'all',
  chatListQuery: '',
  chatMobilePane: 'list',
  chatShowDetails: false,
  chatDetails: null,
  chatDetailsLoading: false,
  chatDetailsTab: 'overview',
  chatDrafts: {},
  chatSearchOpen: false,
  chatSearchQuery: '',
  chatSearchResults: null,
  chatSearchLoading: false,
  chatMessagesLoading: false,
  chatLoadingOlder: false,
  chatHasMore: false,
  chatUpload: null,
  chatSending: false,
  chatRealtimeConnected: true,
  chatTypingName: '',
  activeInvestorId: null,
  selectedStartupId: null,

  loading: false,
  stats: {},

  startups: [],
  investors: [],
  pitches: [],
  requests: [],
  documents: [],

  chatThreads: [],
  notifications: [],
  preferences: null,
  feedPosts: [],
  auditLogs: [],
  supportTickets: [],
  supportSummary: {}
};
let sessionRestoreComplete = false;

// Utilities
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[m]);
const money = n => Number(n || 0).toLocaleString('en-IN');
// Silent debug hook — keeps browser console clean in production; enable locally if needed.
window.sbDebug = window.sbDebug || function () {};

// Optional explicit tone takes priority over legacy text classification.
function sbToastTone(text) {
  if (/temporarily unavailable|temporarily (?:disabled|restricted|blocked)|try again later|currently unavailable|maintenance|rate limit|too many requests/i.test(text)) return 'warning';
  if (/\b(?:invalid|failed|incorrect|mismatch|error|rejected|denied|expired|suspended)\b|could not|unable to|not match|not found|does not exist|cannot|wrong password|already (?:exists?|in use|registered|taken|used)|not supported/i.test(text)) return 'error';
  if (/\b(?:pending|queued|awaiting)\b|under review|for review/i.test(text)) return 'pending';
  if (/\b(?:not verified|not approved|not saved|not created|unverified|incomplete|required)\b|please (?:enter|choose|select|fill|complete)/i.test(text)) return 'warning';
  if (/\b(?:successfully|approved|accepted|verified|saved|created|updated|restored|archived|sent|completed|uploaded|copied|deleted|cleared|joined|forwarded|pinned|unblocked)\b/i.test(text)) return 'success';
  return 'info';
}
function toast(msg, tone) {
  let text = String(msg ?? '').trim();
  let prefixTone;
  if (/^[\u2713\u2705]\s*/u.test(text)) {prefixTone='success';text=text.replace(/^[\u2713\u2705]\s*/u,'');}
  else if (/^\u26A0\uFE0F?\s*/u.test(text)) {prefixTone='warning';text=text.replace(/^\u26A0\uFE0F?\s*/u,'');}
  else if (/^[\u2715\u2716\u274C]\s*/u.test(text)) {prefixTone='error';text=text.replace(/^[\u2715\u2716\u274C]\s*/u,'');}
  const inferred=sbToastTone(text);
  const kind = ['success','error','warning','pending','info'].includes(tone)?tone:prefixTone==='warning'&&inferred==='error'?'error':prefixTone||inferred;
  const icon = kind==='success'?'check':kind==='warning'?'alert':kind==='error'?'close':kind==='pending'?'clock':'info';
  const el = document.createElement('div');
  el.className = 'toast-msg toast-' + kind;
  el.dataset.tone=kind;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<span class="toast-icon" aria-hidden="true">${iconSvg(icon)}</span><span class="toast-text">${esc(text)}</span>`;
  let stack = document.getElementById('sbToastStack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'sbToastStack';
    stack.className = 'sb-toast-stack';
    document.body.appendChild(stack);
  }
  stack.appendChild(el);
  setTimeout(() => {
    el.remove();
    const rest = stack.querySelectorAll('.toast-msg');
    if (!rest.length) stack.remove();
  }, 3800);
}

// Keep full-height app screens sized to the *visible* viewport. On mobile the
// visualViewport shrinks when the virtual keyboard opens, which keeps the
// message composer above the keyboard instead of behind it.
function syncAppViewportHeight() {
  const vv = window.visualViewport;
  const height = vv && vv.height ? vv.height : window.innerHeight;
  document.documentElement.style.setProperty('--sb-vvh', Math.round(height) + 'px');
}

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncAppViewportHeight);
  window.visualViewport.addEventListener('scroll', syncAppViewportHeight);
}
window.addEventListener('resize', syncAppViewportHeight);
window.addEventListener('orientationchange', syncAppViewportHeight);
document.addEventListener('focusin', function (event) {
  if (event.target && event.target.closest && event.target.closest('.sb-msg-composer-form')) {
    setTimeout(syncAppViewportHeight, 120);
  }
});
syncAppViewportHeight();

// Theme Management (Dual Light & Dark Themes)
function toggleTheme() {
  if(!sbPlatformPolicy.darkMode)return;
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);
  try {
    localStorage.setItem(SB_THEME_KEY, state.theme);
    localStorage.setItem('sb_appearance_mode',state.theme);
  } catch (error) {
    toast('⚠️ Theme changed for this session, but could not be saved to this browser.');
  }
  render();
}

function themeSwitchMarkup() { return publicThemeSwitchMarkup(); }
function publicThemeSwitchMarkup() { return sbRadiantButton(false); }

function logoMarkup() {
  return `
    <div class="public-brand sb-brand-lockup" aria-label="StartUpBridge">
      <div class="brand-logo-app-icon sb-logo-app"><img class="brand-logo-img" src="assets/brand/emerald-mark.webp" alt="StartUpBridge logo"></div>
      <span class="brand-text brand-name">StartUpBridge</span>
    </div>
  `;
}

// SVG Icon Library (Lucide-style, consistent stroke-weight, aligned 18px grid)
function iconSvg(name) {
  const icons = {
    'clipboard-check': '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2m-7 9 2 2 4-4"/></svg>',
    history: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/></svg>',
    dashboard: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    rocket: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    startup: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>',
    pitches: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    investors: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>',
    requests: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M11 17l2 2a1 1 0 001.5 0L20 14a2.24 2.24 0 00-3-3.18l-.5.5"/><path d="M9 7l-2-2a1 1 0 00-1.5 0L2 8.5a2.24 2.24 0 003 3l.5-.5"/><path d="M12 15l3 3a1 1 0 001-1 1 1 0 001-1"/></svg>',
    connections: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>',
    messages: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>',

    documents: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/><path d="M8 8h7M8 12h5M8 16h2"/></svg>',
    saved: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>',
    notifications: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>',
    feed: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>',
    ai: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2M20 14h2M15 13v2M9 13v2"/></svg>',
    profile: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    settings: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>',
    sliders: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
    admin: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    compare: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
    portfolio: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21.21 15.89A10 10 0 118 2.83M22 12A10 10 0 0012 2v10z"/></svg>',
    reports: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',

    verification: '<svg class="ic" viewBox="0 0 24 24"><path d="M12 3l7 3v5.5c0 4.3-2.9 7.8-7 9.5-4.1-1.7-7-5.2-7-9.5V6l7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    tickets: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5V8Z"/></svg>',
    audit: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/></svg>',
    screens: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
    users: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>',
    network: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="12" x2="5" y2="16"/><line x1="12" y1="12" x2="19" y2="16"/></svg>',
    zap: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    key: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
    logout: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
    chevron: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>',
    send: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    bot: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1"/><path d="M8 14h.01M16 14h.01"/></svg>',
    sparkles: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.4L22 18.3l-2.1.9L19 21.5l-.9-2.3-2.1-.9 2.1-.9L19 15z"/></svg>',
    calendar: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    compass: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    briefcase: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v16"/></svg>',
    clipboard: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><polyline points="9 14 11 16 15 12"/></svg>',
    folder: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>',
    bell: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>',
    shield: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    search: '<svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    minimize: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    menu: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 24 24"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>',
    sidebar: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>',
    sun: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></svg>',
    moon: '<svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>',
    close: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    user: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    eye: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    'eye-off': '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    inbox: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/></svg>',
    trophy: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v7a5 5 0 01-10 0z"/><path d="M7 6H4a2 2 0 002 4"/><path d="M17 6h3a2 2 0 01-2 4"/></svg>',
    analytics: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="7" width="3" height="11"/><rect x="17" y="10" width="3" height="8"/></svg>',
    verify: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
    'arrow-left': '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
    info: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    paperclip: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/></svg>',
    camera: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M14.5 4h-5L7 7H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    download: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    more: '<svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
    check: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>',
    'check-check': '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="18 6 8 17 3 12"/><polyline points="22 8 13 17"/></svg>',
    clock: '<svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
    alert: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
    pin: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 17v5"/><path d="M5 17h14l-1.5-3V6l2-2H4.5l2 2v8z"/></svg>',
    'volume-x': '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    volume: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 010 7.07"/><path d="M19.07 4.93a10 10 0 010 14.14"/></svg>',
    archive: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5" rx="1"/><line x1="10" y1="12" x2="14" y2="12"/></svg>',
    trash: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>',
    reply: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 00-4-4H4"/></svg>',
    forward: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 014-4h12"/></svg>',
    copy: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>',
    edit: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4z"/></svg>',
    flag: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>',
    file: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    image: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
    video: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><rect x="2" y="5" width="14" height="14" rx="2"/><polygon points="16 10 22 7 22 17 16 14 16 10"/></svg>',
    plus: '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    refresh: '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 11-2.12-9.36L23 10"/></svg>'
  };
  return icons[name] || icons.dashboard;
}

// Password input with a built-in show/hide (eye) toggle — used on every password field
function passwordInput(id, placeholder, extra = '', autoComplete = '', name = id) {
  return `
    <span class="pw-wrap">
      <input class="input" id="${esc(id)}" name="${esc(name)}" type="password" placeholder="${esc(placeholder)}" ${autoComplete ? `autocomplete="${esc(autoComplete)}"` : ''} ${extra}>
      <button type="button" class="pw-toggle" onclick="togglePw('${esc(id)}', this)" aria-label="Show password" aria-pressed="false" aria-controls="${esc(id)}">
        ${iconSvg('eye')}
      </button>
    </span>
  `;
}

function togglePw(id, btn) {
  const el=btn.closest('.pw-wrap')?.querySelector('input')||document.getElementById(id);
  if(!el)return;
  const visible=el.type==='password';
  el.type=visible?'text':'password';
  btn.setAttribute('aria-pressed',String(visible));
  btn.setAttribute('aria-label',visible?'Hide password':'Show password');
  btn.innerHTML=iconSvg(visible?'eye-off':'eye');
}

// Role-based portal access map. Every protected view lists the roles allowed to
// enter it. Crossing portals (e.g. an INVESTOR opening an entrepreneur screen)
// is bounced back to the route owner's own dashboard instead of rendering the
// other portal's content.
const ROUTE_ROLES = {
  validation:'STUDENT,ENTREPRENEUR','assessment-history':'STUDENT',students:'ADMIN',assessments:'ADMIN',ideas:'STUDENT,ENTREPRENEUR',mine:'STUDENT,ENTREPRENEUR',teams:'STUDENT,ENTREPRENEUR',teamchat:'STUDENT,ENTREPRENEUR',
  entrepreneur: 'ENTREPRENEUR',
  investor: 'INVESTOR',
  dashboard: 'ENTREPRENEUR,INVESTOR,ADMIN',
  overview: 'ENTREPRENEUR,INVESTOR,ADMIN',
  profile: 'ENTREPRENEUR,INVESTOR,ADMIN,STUDENT',
  profile_settings: 'ENTREPRENEUR,INVESTOR,ADMIN',
  password: 'ENTREPRENEUR,INVESTOR,ADMIN,STUDENT',
  preferences: 'ENTREPRENEUR,INVESTOR,ADMIN',
  settings: 'ENTREPRENEUR,INVESTOR,ADMIN',
  'privacy-preferences': 'ENTREPRENEUR,INVESTOR,ADMIN',
  'notification-preferences': 'ENTREPRENEUR,INVESTOR,ADMIN',

  originality:'ADMIN', watchlist:'INVESTOR',
  notifications: 'ENTREPRENEUR,INVESTOR,ADMIN,STUDENT',
  messages: 'ENTREPRENEUR,INVESTOR',

  documents: 'ENTREPRENEUR,INVESTOR',
  requests: 'ENTREPRENEUR,ADMIN',
  'startup-requests': 'INVESTOR',
  investor_profile: 'ENTREPRENEUR,INVESTOR,ADMIN',

  mystartup: 'ENTREPRENEUR',
  'new-startup': 'ENTREPRENEUR',
  'my-startups': 'ENTREPRENEUR',
  'investor-profiles': 'ENTREPRENEUR',
  pitches: 'ENTREPRENEUR',
  investors: 'ENTREPRENEUR,ADMIN',
  connections: 'ENTREPRENEUR',
  saved: 'ENTREPRENEUR',
  feed: 'ENTREPRENEUR',
  search: 'ENTREPRENEUR,INVESTOR,ADMIN',


  startups: 'INVESTOR,ADMIN',
  startup_detail: 'INVESTOR',
  compare: 'INVESTOR',
  pitches_received: 'INVESTOR',
  saved_startups: 'INVESTOR',
  investor_profile_edit: 'INVESTOR',

  admin: 'ADMIN',
  'admin-accounts': 'ADMIN',
  'admin-entrepreneurs': 'ADMIN',
  'admin-investors': 'ADMIN',
  'admin-investor-network': 'ADMIN',
  'admin-verification': 'ADMIN',
  'admin-startups': 'ADMIN',
  'admin-startup-management': 'ADMIN',
  'admin-support': 'ADMIN',
  'admin-audit': 'ADMIN',
  'platform-settings': 'ADMIN',
  'validation-settings': 'ADMIN',

  tickets: 'ADMIN',

  approval: 'ADMIN',

  audit: 'ADMIN',
  support: 'ENTREPRENEUR,INVESTOR',
  'my-support': 'ENTREPRENEUR,INVESTOR,STUDENT'
};

// All top-level route and portal-tab changes pass through this hash router.
const PORTAL_ROUTE_CONFIG = Object.freeze({
  student:{role:'STUDENT',defaultView:'dashboard'},
  admin: { role: 'ADMIN', defaultView: 'admin' },
  entrepreneur: { role: 'ENTREPRENEUR', defaultView: 'dashboard' },
  investor: { role: 'INVESTOR', defaultView: 'dashboard' }
});
const PORTAL_ROUTE_BY_ROLE = Object.freeze({
  STUDENT:'student',
  ADMIN: 'admin',
  ENTREPRENEUR: 'entrepreneur',
  INVESTOR: 'investor'
});
const PUBLIC_ANCHOR_TARGETS = Object.freeze({
  features: 'features',
  how: 'how',
  students: 'students',
  connect: 'connect',
  founders: 'founders',
  investors: 'investors',
  about: 'about',
  contact: 'about'
});
const PUBLIC_LEGAL_ROUTES = ['terms', 'privacy', 'cookie'];

function defaultViewForRole(role) {
  return role === 'ADMIN' ? 'admin' : 'dashboard';
}

function portalRouteForRole(role) {
  return PORTAL_ROUTE_BY_ROLE[role] || '';
}

function authenticatedPortalForSession() {
  const user = state.user;
  return user && user.id ? portalRouteForRole(user.role) : '';
}

function isPublicLandingRoute(route) {
  const parsed = parseHashRoute(route);
  const firstSegment = (parsed.segments[0] || '').toLowerCase();
  return !parsed.path || parsed.path === 'home' ||
    !!PUBLIC_ANCHOR_TARGETS[firstSegment] ||
    PUBLIC_LEGAL_ROUTES.includes(firstSegment);
}

function decodeRouteSegment(segment) {
  try { return decodeURIComponent(segment); } catch (e) { return segment; }
}

function parseHashRoute(value) {
  const fragment = String(value == null ? window.location.hash : value).replace(/^#/, '');
  const queryIndex = fragment.indexOf('?');
  const rawPath = queryIndex < 0 ? fragment : fragment.slice(0, queryIndex);
  const rawQuery = queryIndex < 0 ? '' : fragment.slice(queryIndex + 1);
  const segments = rawPath.split('/').filter(Boolean).map(segment =>
    decodeRouteSegment(segment).trim().replace(/\s+/g, '-')
  );
  return {
    segments: segments,
    query: new URLSearchParams(rawQuery),
    path: segments.map(segment => segment.toLowerCase()).join('/')
  };
}

function normalizedRouteFragment(value) {
  const parsed = parseHashRoute(value);
  const path = parsed.segments.map(segment => encodeURIComponent(segment)).join('/');
  const query = parsed.query.toString();
  return (path || 'home') + (query ? '?' + query : '');
}

function portalRouteSlug(value) {
  return String(value || '').trim().toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function portalItemsForRole(role) {
  return typeof sidebarNavItems === 'function' ? sidebarNavItems(role) : [];
}

function portalRouteKeyForView(role, viewName) {
  const config = PORTAL_ROUTE_CONFIG[portalRouteForRole(role)];
  if (!config || viewName === config.defaultView || (role === 'ADMIN' && viewName === 'dashboard')) return '';
  const item = portalItemsForRole(role).find(entry => entry.view === viewName);
  if (item) return portalRouteSlug(item.label);
  if(viewName==='startup_detail' && state.selectedStartupId)return 'startup-detail/'+state.selectedStartupId;
  if (viewName === 'investor_profile') {
    const id = state.activeInvestorId ? '/' + encodeURIComponent(String(state.activeInvestorId)) : '';
    return 'investor-profile' + id;
  }
  const matchedItem = portalItemsForRole(role).find(entry => (entry.match || []).includes(viewName));
  if (matchedItem) return String(viewName).toLowerCase().replace(/_/g, '-');
  return String(viewName || '').toLowerCase().replace(/_/g, '-');
}

function resolvePortalTab(role, segments) {
  if (!segments.length) {
    return { view: defaultViewForRole(role), investorId: null };
  }
  const key = segments.map(segment => segment.toLowerCase()).join('/');
  if(role==='INVESTOR' && /^startup-detail\/[1-9]\d*$/.test(key))return {view:'startup_detail',startupId:Number(segments[1])};
  if(key==='help-and-support'&&role!=='ADMIN')return {view:'my-support',investorId:null};
  if (key === 'overview' || key === 'dashboard') {
    return { view: defaultViewForRole(role), investorId: null };
  }
  if (key === 'investor-profile' || key === 'investor_profile' || key.indexOf('investor-profile/') === 0) {
    return { view: 'investor_profile', investorId: segments.length > 1 ? segments.slice(1).join('/') : null };
  }
  const items = portalItemsForRole(role);
  const item = items.find(entry =>
    portalRouteSlug(entry.label) === key ||
    String(entry.view || '').toLowerCase().replace(/_/g, '-') === key
  );
  if (item) return { view: item.view, investorId: null };
  const matchedView = items.reduce((result, entry) => result || (entry.match || []).find(match =>
    String(match).toLowerCase().replace(/_/g, '-') === key
  ), '');
  if (matchedView) return { view: matchedView, investorId: null };

  const directView = key.replace(/-/g, '_');
  const allowed = ROUTE_ROLES[directView] || ROUTE_ROLES[key];
  if (allowed && allowed.split(',').includes(role)) {
    return { view: ROUTE_ROLES[directView] ? directView : key, investorId: null };
  }
  return null;
}

function setRouteHash(fragment, replace) {
  const target = window.location.pathname + window.location.search + '#' + fragment;
  if (window.location.hash === '#' + fragment) return;
  try {
    history[replace ? 'replaceState' : 'pushState'](null, '', target);
  } catch (e) {
    window.location.hash = fragment;
  }
}

function navigateTo(route, options) {
  let opts = options || {};
  const parsedRoute = parseHashRoute(route);
  const authenticatedPortal = authenticatedPortalForSession();
  if (authenticatedPortal && isPublicLandingRoute(parsedRoute.path)) {
    route = '#' + authenticatedPortal;
    opts = Object.assign({}, opts, { replace: true, scrollTop: false, scrollTo: null });
  }
  if (parsedRoute.segments.length === 1 && PUBLIC_ANCHOR_TARGETS[parsedRoute.segments[0].toLowerCase()]) {
    if (!authenticatedPortal) return publicNavGo(parsedRoute.segments[0].toLowerCase());
  }
  const fragment = normalizedRouteFragment(route);
  const hash = '#' + fragment;
  if (window.location.hash !== hash) setRouteHash(fragment, !!opts.replace);
  handleRouteChange({ preserveAuthForm: !!opts.preserveAuthForm });
  // Every page/tab link opens from the top unless it explicitly targets a
  // section or opts out (e.g. preserving the auth form while switching).
  const shouldScrollTop = opts.scrollTop === true ||
    (opts.scrollTop !== false && !opts.scrollTo && !opts.preserveAuthForm);
  if (shouldScrollTop) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } else if (opts.scrollTo) {
    requestAnimationFrame(() => scrollToId(opts.scrollTo));
  }
}

function switchPortalTab(portalName, tabName, options) {
  const portalKey = String(portalName || '').replace(/^#/, '').toLowerCase();
  const config = PORTAL_ROUTE_CONFIG[portalKey];
  if (!config) return navigateTo('#home', options);
  if (!state.user || !state.user.id || state.user.role !== config.role) {
    return navigateTo('#auth-' + config.role.toLowerCase(), Object.assign({}, options, { replace: true }));
  }
  const items = portalItemsForRole(config.role);
  const rawTab = String(tabName || '').trim();
  const item = items.find(entry =>
    entry.view === rawTab ||
    portalRouteSlug(entry.label) === portalRouteSlug(rawTab) ||
    (entry.match || []).includes(rawTab)
  );
  const viewName = rawTab==='startup_detail' ? rawTab : item ? item.view : rawTab;
  const routeKey = portalRouteKeyForView(config.role, viewName);
  return navigateTo('#' + portalKey + (routeKey ? '/' + routeKey : ''), options);
}

function navigate(viewName, options) {
  const name = String(viewName || '').trim();
  if (!name || name === 'home') return navigateTo('#home', Object.assign({ scrollTop: true }, options));
  if (name === 'role-select' || name === 'select-role') return navigateTo('#select-role', options);
  if (name.indexOf('public-') === 0) return landing(name.slice(7));
  if (name.indexOf('auth-') === 0) {
    const authType = name.slice(5);
    if (authType === 'admin-login') return navigateTo('#auth-admin', options);
    const role = selectedAuthRole || state.authRole;
    return auth(authType, role);
  }
  const portal = portalRouteForRole(state.user && state.user.role);
  if (!portal) return navigateTo('#select-role', options);
  return switchPortalTab(portal, name, options);
}

function handleRouteChange(options) {
  if (!sessionRestoreComplete) return;
  const opts = options || {};
  const canonicalFragment = normalizedRouteFragment(window.location.hash || '#home');
  if (window.location.hash && window.location.hash !== '#' + canonicalFragment) {
    setRouteHash(canonicalFragment, true);
    return handleRouteChange(opts);
  }
  const route = parseHashRoute();
  const path = route.path;
  const firstSegment = (route.segments[0] || '').toLowerCase();
  const authenticatedPortal = authenticatedPortalForSession();

  if (authenticatedPortal && isPublicLandingRoute(path)) {
    setRouteHash(authenticatedPortal, true);
    return handleRouteChange(opts);
  }

  if (!path || path === 'home') {
    state.portalName = '';
    state.portalTab = '';
    state.authRole = '';
    const wasHome = state.view === 'public-home';
    state.view = 'public-home';
    renderLandingPage('home');
    if (!wasHome) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return;
  }

  if (PUBLIC_ANCHOR_TARGETS[firstSegment] && route.segments.length === 1) {
    const targetId = PUBLIC_ANCHOR_TARGETS[firstSegment];
    if (path !== 'home') setRouteHash('home', true);
    state.portalName = '';
    state.portalTab = '';
    state.authRole = '';
    state.view = 'public-home';
    renderLandingPage('home');
    setPublicNavActive(firstSegment);
    requestAnimationFrame(() => scrollToId(targetId));
    return;
  }

  if (PUBLIC_LEGAL_ROUTES.includes(firstSegment) && route.segments.length === 1) {
    state.portalName = '';
    state.portalTab = '';
    state.authRole = '';
    state.view = 'public-' + firstSegment;
    renderLandingPage(firstSegment);
    // Legal pages are often opened from the footer of a long landing page;
    // always show the new page from its top instead of the old offset.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return;
  }

  if (firstSegment === 'select-role') {
    state.portalName = '';
    state.portalTab = '';
    state.authRole = '';
    resetAuthRoleSelection();
    roleSelection();
    return;
  }

  if(path==='admin/students'&&state.user?.role==='ADMIN'){adminAccountsState.tab='students';return navigateTo('#admin/accounts',{replace:true})}
  const requestedRole = firstSegment.indexOf('auth-') === 0
    ? ({ student:'STUDENT', entrepreneur: 'ENTREPRENEUR', investor: 'INVESTOR', admin: 'ADMIN' }[firstSegment.slice(5)] || '')
    : firstSegment === 'login'
      ? ({ student:'STUDENT', entrepreneur: 'ENTREPRENEUR', investor: 'INVESTOR', admin: 'ADMIN' }[String(route.query.get('role') || '').toLowerCase()] || '')
      : '';
  if (requestedRole) {
    state.portalName = '';
    state.portalTab = '';
    state.authRole = requestedRole;
    selectedAuthRole = requestedRole === 'ADMIN' ? '' : requestedRole;
    signupRoleDefault = selectedAuthRole || 'ENTREPRENEUR';
    if (requestedRole !== 'ADMIN') sessionStorage.setItem('sb_selected_auth_role', requestedRole);
    const mode = requestedRole === 'ADMIN' ? 'admin-login' : (route.query.get('mode') === 'register' ? 'register' : 'login');
    state.view = 'auth-' + mode;
    if (opts.preserveAuthForm) {
      document.title = mode === 'admin-login' ? 'Admin Login | StartupBridge' :
        mode === 'register' ? 'Create Account | StartupBridge' : 'Sign In | StartupBridge';
    } else {
      renderAuthScreen(mode, requestedRole);
    }
    return;
  }

  const portalConfig = PORTAL_ROUTE_CONFIG[firstSegment];
  if (portalConfig) {
    if (!state.user || !state.user.id || state.user.role !== portalConfig.role) {
      navigateTo('#auth-' + portalConfig.role.toLowerCase(), { replace: true });
      return;
    }
    const tab = resolvePortalTab(portalConfig.role, route.segments.slice(1));
    if (!tab) {
      navigateTo('#' + firstSegment, { replace: true });
      return;
    }
    state.portalName = firstSegment;
    state.portalTab = tab.view;
    state.activeInvestorId = tab.investorId || null;
    if(tab.startupId)state.selectedStartupId=tab.startupId;
    state.view = tab.view;
    const routeKey = portalRouteKeyForView(portalConfig.role, tab.view);
    const canonical = firstSegment + (routeKey ? '/' + routeKey : '');
    if (tab.investorId) {
      state.activeInvestorId = tab.investorId;
      const hasInvestorProfileRoute = route.segments.length >= 3 &&
        route.segments[1].toLowerCase() === 'investor-profile' &&
        route.segments.slice(2).join('/') === String(tab.investorId);
      if (!hasInvestorProfileRoute) {
        navigateTo('#' + firstSegment + '/investor-profile/' + encodeURIComponent(tab.investorId), { replace: true });
        return;
      }
    } else if (path !== canonical) {
      navigateTo('#' + canonical, { replace: true });
      return;
    }
    closeSidebar();
    closeProfileDropdown();
    closeModal();
    render();
    if (portalConfig.role === 'INVESTOR' && tab.view==='dashboard') maybeOpenOnboarding();
    refreshPortalNavData(tab.view);
    return;
  }

  const legacyAliases = {
    'investor-profile': 'investor_profile',
    'investor_profile': 'investor_profile',
    'investor-network': 'admin-investor-network',
    network: 'admin-investor-network',
    accounts: 'admin-accounts',

    'admin-entrepreneurs': 'admin-investors'
  };
  let legacyView = legacyAliases[path] || path;
  if (firstSegment.indexOf('investor-') === 0 && firstSegment.length > 'investor-'.length) {
    state.activeInvestorId = route.segments[0].slice('investor-'.length);
    legacyView = 'investor_profile';
  }
  if (legacyView === 'dashboard' || legacyView === 'overview') {
    const currentPortal = portalRouteForRole(state.user && state.user.role);
    if (currentPortal) {
      navigateTo('#' + currentPortal, { replace: true });
      return;
    }
  }
  if (ROUTE_ROLES[legacyView]) {
    const allowedRoles = ROUTE_ROLES[legacyView].split(',');
    if (!state.user || !state.user.id) {
      if (allowedRoles.length === 1) navigateTo('#auth-' + allowedRoles[0].toLowerCase(), { replace: true });
      else navigateTo('#select-role', { replace: true });
      return;
    }
    if (!allowedRoles.includes(state.user.role)) {
      const requiredRole = allowedRoles[0];
      navigateTo('#auth-' + requiredRole.toLowerCase(), { replace: true });
      return;
    }
    const currentPortal = portalRouteForRole(state.user.role);
    if (currentPortal) {
      navigateTo('#' + currentPortal + '/' + portalRouteKeyForView(state.user.role, legacyView), { replace: true });
      return;
    }
  }

  const currentPortal = portalRouteForRole(state.user && state.user.role);
  navigateTo(currentPortal ? '#' + currentPortal : '#home', { replace: true });
}

// Keeps the sticky public navbar shadow in sync with the page scroll.
function positionPublicPill() {
  if (typeof syncPublicNavShadow === 'function') syncPublicNavShadow();
}

// Public mobile menu — hamburger toggles nav drawer; links close it on navigate.
function togglePublicMenu(e) {
  if (e) { e.stopPropagation(); }
  const nav = document.getElementById('publicLinks');
  const btn = document.getElementById('mobileMenuBtn');
  const backdrop = document.getElementById('publicMenuBackdrop');
  if (!nav) return;
  const open = nav.classList.toggle('open');
  document.body.classList.toggle('public-menu-open', open);
  if (btn) { btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu'); }
  if (backdrop) backdrop.classList.toggle('show', open);
}
function closePublicMenu() {
  const nav = document.getElementById('publicLinks');
  const btn = document.getElementById('mobileMenuBtn');
  const backdrop = document.getElementById('publicMenuBackdrop');
  if (nav) nav.classList.remove('open');
  document.body.classList.remove('public-menu-open');
  if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Open navigation menu'); }
  if (backdrop) backdrop.classList.remove('show');
}
function syncPublicNavShadow() {
  const nav = document.getElementById('publicNav');
  if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 8);
}
function syncPublicNavActive() {
  if (state.view !== 'public-home') return;
  const nav = document.getElementById('publicNav');
  if (!nav) return;

  const activationLine = window.scrollY + nav.offsetHeight + 24;
  const targets = [
    ['students', 'students'],
    ['features', 'features'],
    ['how', 'how'],
    ['connect', 'connect'],
    ['about', 'about']
  ];
  let activeSection = 'home';
  targets.forEach(([section, id]) => {
    const target = document.getElementById(id);
    if (target && target.getBoundingClientRect().top + window.scrollY <= activationLine) {
      activeSection = section;
    }
  });
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    activeSection = 'about';
  }
  setPublicNavActive(activeSection);
}
function toggleInvestorRefMenu(e) {
  if (e) e.stopPropagation();
  const nav = document.getElementById('investorRefNavLinks');
  const btn = document.getElementById('investorRefMenuBtn');
  if (!nav) return;
  const open = nav.classList.toggle('open');
  if (btn) btn.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('investor-ref-nav-open', open);
}
function closeInvestorRefMenu() {
  const nav = document.getElementById('investorRefNavLinks');
  const btn = document.getElementById('investorRefMenuBtn');
  if (nav) { nav.classList.remove('open'); nav.classList.remove('investor-ref-nav-open'); }
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
function publicNavGo(section) {
  closePublicMenu();
  const key = String(section || 'home').toLowerCase();
  if (key === 'home') {
    navigateTo('#home', { scrollTop: true });
    setPublicNavActive('home');
    return;
  }
  const targetId = PUBLIC_ANCHOR_TARGETS[key];
  if (!targetId) {
    navigateTo('#home', { scrollTop: true });
    return;
  }
  if (state.view !== 'public-home') {
    navigateTo('#home', { scrollTo: targetId });
  } else {
    scrollToId(targetId);
  }
  setPublicNavActive(key);
  if (key === 'contact') setTimeout(openSupportModal, 250);
}
function setPublicNavActive(section) {
  const nav = document.getElementById('publicLinks');
  if (!nav) return;
  nav.querySelectorAll('.nav-item-btn').forEach(button => button.classList.remove('sb-public-selected'));
  const labels = {
    home: 'Home',
    features: 'Features',
    how: 'How It Works',
    students: 'For Students',
    connect: 'Get Connected',
    founders: 'Get Connected',
    investors: 'Get Connected',
    about: 'About Us',
    contact: 'About Us'
  };
  const label = labels[section];
  const buttons = Array.from(nav.querySelectorAll('.nav-item-btn'));
  const button = buttons.find(item => item.textContent.trim() === label);
  if (button && button.classList.contains('sb-public-selected')) return;
  buttons.forEach(item => item.classList.remove('sb-public-selected'));
  buttons.forEach(item=>item.removeAttribute('aria-current'));
  if (button) { button.classList.add('sb-public-selected'); button.setAttribute('aria-current','location'); }
  positionPublicPill();
}
function publicNavGoAuth(mode) {
  closePublicMenu();
  if (mode === 'register' && selectedAuthRole) auth('register', selectedAuthRole);
  else navigateTo('#select-role'+(mode==='register'?'?mode=register':'?mode=login'));
}

const SIDEBAR_COLLAPSE_KEY = 'sb_enterprise_sidebar_collapsed';
function isSidebarCollapsed() {
  try { return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1'; } catch (e) { return false; }
}
function syncSidebarCollapseControls(collapsed) {
  document.querySelectorAll('[data-sidebar-collapse]').forEach(btn => {
    const mobile=window.matchMedia('(max-width: 900px)').matches;
    const label = mobile?'Close sidebar':collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    btn.setAttribute('aria-expanded', String(mobile||!collapsed));
    btn.setAttribute('aria-label', label);
    btn.setAttribute('title', label);
    if (collapsed) btn.setAttribute('data-sidebar-tooltip', label);
    else btn.removeAttribute('data-sidebar-tooltip');
  });
  const sidebar = document.getElementById('appSidebar');
  if (!sidebar) return;
  sidebar.querySelectorAll('.nav-item, .sb-tool-btn').forEach(btn => {
    if (collapsed) btn.setAttribute('data-sidebar-tooltip', btn.getAttribute('aria-label') || btn.textContent.trim());
    else btn.removeAttribute('data-sidebar-tooltip');
  });
}
function toggleSidebarCollapse() {
  if (!window.matchMedia || !window.matchMedia('(min-width: 901px)').matches) return;
  const layout = document.querySelector('.app') || document.querySelector('.app-layout');
  if (!layout) return;
  const collapsed = layout.classList.toggle('sidebar-collapsed');
  try { localStorage.setItem(SIDEBAR_COLLAPSE_KEY, collapsed ? '1' : '0'); } catch (e) { /* ignore */ }
  syncSidebarCollapseControls(collapsed);
  const tip = document.getElementById('sbRailTooltip');
  if (tip) {
    tip.classList.remove('show');
    tip.setAttribute('aria-hidden', 'true');
  }
}

/**
 * Compact, theme-aware tooltip for the collapsed icon rail. A single fixed
 * element is used instead of native title attributes so the label is never
 * clipped by the sidebar's scroll container and never covers the active item.
 */
function initSidebarTooltips() {
  const sidebar = document.getElementById('appSidebar');
  const tip = document.getElementById('sbRailTooltip');
  if (!sidebar || !tip) return;
  let current = null;
  const isCollapsed = () => {
    const layout = document.querySelector('.app') || document.querySelector('.app-layout');
    return !!layout && layout.classList.contains('sidebar-collapsed')
      && window.matchMedia('(min-width: 901px)').matches;
  };
  const hide = () => {
    current = null;
    tip.classList.remove('show');
    tip.setAttribute('aria-hidden', 'true');
  };
  const show = (el) => {
    if (!isCollapsed()) return;
    // The rail expands on hover/focus, so the label is already visible.
    const label = el.getAttribute('data-sidebar-tooltip');
    if (!label) return;
    current = el;
    tip.textContent = label;
    tip.classList.add('show');
    tip.setAttribute('aria-hidden', 'false');
    const rect = el.getBoundingClientRect();
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;
    let left = rect.right + 10;
    if (left + tipWidth > window.innerWidth - 8) {
      left = Math.max(8, rect.left - tipWidth - 10);
    }
    let top = rect.top + rect.height / 2;
    top = Math.min(Math.max(top, tipHeight / 2 + 8), window.innerHeight - tipHeight / 2 - 8);
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  };
  sidebar.addEventListener('mouseover', event => {
    const el = event.target.closest('[data-sidebar-tooltip]');
    if (el && sidebar.contains(el)) show(el);
  });
  sidebar.addEventListener('mouseout', event => {
    const el = event.target.closest('[data-sidebar-tooltip]');
    if (!el) return;
    const to = event.relatedTarget;
    if (to && el.contains(to)) return;
    if (current === el) hide();
  });
  sidebar.addEventListener('focusin', event => {
    const el = event.target.closest('[data-sidebar-tooltip]');
    if (el) show(el);
  });
  sidebar.addEventListener('focusout', event => {
    const el = event.target.closest('[data-sidebar-tooltip]');
    if (el && current === el) hide();
  });
  sidebar.addEventListener('scroll', hide, true);
  if (window.__sbRailTooltipCleanup) {
    try { window.__sbRailTooltipCleanup(); } catch (e) { /* ignore */ }
  }
  window.addEventListener('resize', hide);
  window.__sbRailTooltipCleanup = function () {
    window.removeEventListener('resize', hide);
    hide();
  };
}

// Bottom sidebar profile menu helpers
let profileSubmenuReturnFocus = null;
let profileSubmenuCloseTimer = null;
function clearProfileSubmenuCloseTimer() {
  if (profileSubmenuCloseTimer !== null) {
    window.clearTimeout(profileSubmenuCloseTimer);
    profileSubmenuCloseTimer = null;
  }
}
function openProfileSubmenu(name, trigger) {
  const panel = document.getElementById('profileSubmenuPreferences');
  const menu = document.getElementById('profileDropdownMenu');
  if (name !== 'preferences' || !panel || !menu?.classList.contains('open')) return;
  if (!panel.hidden) { closeProfileSubmenu(false); return; }
  panel.hidden = false;
  panel.setAttribute('aria-hidden','false');
  trigger?.setAttribute('aria-expanded','true');
  trigger?.classList.add('active');
  profileSubmenuReturnFocus = trigger || null;
}
function closeProfileSubmenu(returnFocus) {
  const panel = document.getElementById('profileSubmenuPreferences');
  const trigger = document.querySelector('[data-profile-submenu="preferences"]');
  if(panel){panel.hidden=true;panel.setAttribute('aria-hidden','true');const appearance=panel.querySelector?.('#sbInlineAppearance');if(appearance)appearance.hidden=true;panel.querySelector?.('[data-profile-action="appearance"]')?.setAttribute('aria-expanded','false');}
  if(trigger){trigger.setAttribute('aria-expanded','false');trigger.classList.remove('active');}
  document.getElementById('profileDropdownWrap')?.classList.remove('profile-submenu-open');
  document.getElementById('profileDropdownMenu')?.classList.remove('profile-menu-nested');
  if(returnFocus)profileSubmenuReturnFocus?.focus({preventScroll:true});
  profileSubmenuReturnFocus=null;
}
function toggleProfileDropdown() {
  const menu = document.getElementById('profileDropdownMenu');
  const trigger = document.querySelector('.sb-rail-profile-trigger');
  if (!menu) return;
  clearProfileSubmenuCloseTimer();
  const open = menu.classList.contains('open');
  if (open) closeProfileDropdown();
  else {
    closeProfileSubmenu(false);
    menu.classList.add('open');
    menu.style.display = 'block';
    menu.setAttribute('aria-hidden', 'false');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => { menu.classList.add('show'); });
  }
}
function closeProfileDropdown() {
  clearProfileSubmenuCloseTimer();
  const menu = document.getElementById('profileDropdownMenu');
  const trigger = document.querySelector('.sb-rail-profile-trigger');
  if (trigger) trigger.setAttribute('aria-expanded', 'false');
  closeProfileSubmenu(false);
  if (!menu) return;
  menu.classList.remove('show');
  menu.classList.remove('open');
  menu.style.display = 'none';
  menu.setAttribute('aria-hidden', 'true');
}
// One handler for every profile-menu row: my profile / settings / deletion / sign out
function profileMenuAction(action, anchor) {
  if (action === 'profile') {
    closeProfileDropdown();
    navigate('profile');
  } else if (action === 'support') {
    closeProfileDropdown();
    navigate('my-support');
  } else if (action === 'appearance') {
    sbAppearance(anchor);
  } else if (action === 'preferences') {
    closeProfileDropdown();
    navigate('preferences');
  } else if (action === 'privacy') {
    closeProfileDropdown();
    openPrivacyPreferencesModal();
  } else if (action === 'notification-preferences') {
    closeProfileDropdown();
    openNotificationPreferencesModal();
  } else if (action === 'changepassword') {
    closeProfileDropdown();
    navigate('password');
  } else if (action === 'permanent') {
    closeProfileDropdown();
    if(state.user?.role==='STUDENT')return studentDeparture();
    if (!state.user || !['ENTREPRENEUR', 'INVESTOR'].includes(state.user.role)) {
      toast('Account deletion is only available to entrepreneur and investor accounts.');
      return;
    }
    openDeleteAccountModal();
  } else if (action === 'signout') {
    closeProfileDropdown();
    sbLogout();
  } else if (action === 'switch-role') {
    closeProfileDropdown();
    sbLogout({ selectRole: true });
  }
}
// Wipe everything stored for the signed-in session, then strip the URL hash so
// browser Back/Refresh can never land on a protected route after sign-out.
function clearAuthState() {
  cpItems=[];cpRoom=cpPeer=0;cpQuery='';Object.assign(adminAccountsState,{tab:'entrepreneurs',search:'',status:'ALL',students:[],entrepreneurs:[],investors:[]});
  try {
    ['sb_token', 'sb_access_token', 'sb_refresh_token', 'sb_user', 'sb_role', 'sb_session', 'auth_token', 'access_token', 'refresh_token', 'token', 'user', 'role']
      .forEach(key => localStorage.removeItem(key));
  } catch (error) {
    toast('⚠️ Could not clear saved authentication data from this browser.');
  }
  state.user = { id: null, name: '', email: '', role: '', title: '', company: '', location: '', bio: '', skills: [], phone: '', website: '', linkedin: '', photoUrl: '' };
  state.startups = []; state.investors = []; state.pitches = []; state.requests = [];
  state.documents = []; state.chatThreads = []; state.notifications = [];
  state.feedPosts = []; state.auditLogs = []; state.stats = {}; state.preferences = null;
  state.searchResults = null; state.searchParsed = null; state.supportSummary={};
  state.searchQuery = ''; state.analysisData = null; state.analysisLoading = false; state.analysisError = null; state.analytics = null;
  state.founderSelection=null; state.selectedStartupId = null; state.activeInvestorId = null;
  state.portalName = ''; state.portalTab = ''; state.authRole = '';
  document.getElementById('obOverlay')?.remove();
  try { window.__obOwner = ''; obUserClosedAt = 0; } catch (_x) {}
  resetChatbotForAuth();
  closeModal();
  closeProfileDropdown();
  if (typeof resetAuthRoleSelection === 'function') resetAuthRoleSelection();
}
function render() {
  if(typeof sbCloseFloating==='function')sbCloseFloating(false);
  document.querySelector('.sb-chat-context')?.remove();
  if(state.user?.role==="STUDENT"&&state.user.checkID?.record?.outcome!=="APPROVED")return studentCheck();

  closeProfileDropdown();
  if (state.view.startsWith('public-')) {
    renderLandingPage(state.view.replace('public-', ''));
  } else if (state.view === 'role-select') {
    document.body.classList.remove('sb-hero-clean');
    roleSelection();
  } else if (state.view.startsWith('auth-')) {
    document.body.classList.remove('sb-hero-clean');
    const mode = state.view === 'auth-admin-login' ? 'admin-login' : state.view.slice(5);
    renderAuthScreen(mode, state.authRole || selectedAuthRole);
  } else {
    document.body.classList.remove('sb-hero-clean');
    shell();
  }
  ensureChatbotWidget();
}

function setSidebarDrawerOpen(open) {
  const sb = document.getElementById('appSidebar');
  if (!sb) return;
  sb.classList.toggle('open', !!open);
  const backdrop = document.getElementById('sidebarBackdrop');
  if (backdrop) backdrop.classList.toggle('show', !!open);
  const btn = document.getElementById('menuToggleBtn');
  if (btn) {
    btn.setAttribute('aria-expanded', String(!!open));
    btn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  }
  document.body.classList.toggle('sidebar-open', !!open);
  syncSidebarA11y();
  if (open && window.matchMedia('(max-width: 900px)').matches) {
    const closeBtn = sb.querySelector('.logo-switch');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }
}

function toggleSidebar() {
  const sb = document.getElementById('appSidebar');
  if (!sb) return;
  if (window.matchMedia('(max-width: 900px)').matches) {
    setSidebarDrawerOpen(!sb.classList.contains('open'));
    return;
  }
  toggleSidebarCollapse();
}

function closeSidebar() {
  setSidebarDrawerOpen(false);
}

// Keep the off-canvas drawer out of the tab order while it is closed on mobile.
function syncSidebarA11y() {
  const layout=document.querySelector('.app');
  if(layout)syncSidebarCollapseControls(layout.classList.contains('sidebar-collapsed'));
  const sb = document.getElementById('appSidebar');
  if (!sb) return;
  const isDrawer = window.matchMedia('(max-width: 900px)').matches;
  if (!isDrawer && sb.classList.contains('open')) {
    sb.classList.remove('open');
    document.getElementById('sidebarBackdrop')?.classList.remove('show');
    document.getElementById('menuToggleBtn')?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sidebar-open');
  }
  const hidden = isDrawer && !sb.classList.contains('open');
  if (hidden) {
    sb.setAttribute('inert', '');
    sb.setAttribute('aria-hidden', 'true');
  } else {
    sb.removeAttribute('inert');
    sb.removeAttribute('aria-hidden');
  }
}



