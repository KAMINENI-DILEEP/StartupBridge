/* ==========================================================================
   STARTUPBRIDGE SHARED DATA, CONFIGURATION & NAVIGATION
   Loaded in <head> before styles.css and app.js so the saved theme is applied
   before the first paint. This file contains no application behavior beyond
   the tiny theme bootstrap.
   ========================================================================== */

(function bootstrapTheme() {
  try {
    const saved = localStorage.getItem('sb_theme');
    const theme = saved === 'dark' && localStorage.getItem('sb_dark_allowed') !== 'false' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();

const SB_CONFIG = Object.freeze({
  apiBase: location.hostname === '127.0.0.1'
    ? 'http://127.0.0.1:8080/api'
    : 'http://localhost:8080/api',
  themeKey: 'sb_theme',
  defaultTheme: 'light'
});

const SB_THEME_KEY = SB_CONFIG.themeKey;
const SB_DEFAULT_THEME = SB_CONFIG.defaultTheme;

const SB_ROLE_LABELS = Object.freeze({
  ENTREPRENEUR: 'Entrepreneur',
  INVESTOR: 'Investor',
  STUDENT:'Student', ADMIN: 'Administrator'
});

const SB_STARTUP_STATUS_LABELS = Object.freeze({
  DRAFT: 'Draft', MODIFY: 'Changes requested',
  PENDING: 'Pending',
  APPROVED: 'Accepted',
  REJECTED: 'Rejected',
  PAUSED: 'Paused'
});

const SB_REQUEST_STATUS_LABELS = Object.freeze({
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected'
});

const SB_NAV_BY_ROLE = Object.freeze({
  STUDENT:Object.freeze([
    {label:'Dashboard',view:'dashboard',icon:'dashboard',match:['dashboard'],section:'Startup'},
    {label:'Explore ideas',view:'ideas',icon:'search',match:['ideas'],section:'Startup'},
    {label:'My ideas',view:'mine',icon:'startup',match:['mine'],section:'Startup'},
    {label:'My teams',view:'teams',icon:'users',match:['teams'],section:'Startup'},
    {label:'Validation center',view:'validation',icon:'ai',match:['validation'],section:'Startup'},
    {label:'Assessment history',view:'assessment-history',icon:'history',match:['assessment-history'],section:'Startup'},
    {label:'Request entrepreneur access',view:'upgrade',icon:'startup',match:['upgrade'],section:'Startup'},
    {label:'Messages',view:'teamchat',icon:'messages',match:['teamchat'],section:'Startup'},
    {label:'Help & support',view:'my-support',icon:'tickets',match:['my-support'],section:'Startup'},
  ]),
  ENTREPRENEUR: Object.freeze([
    { label: 'Dashboard', icon: 'dashboard', view: 'dashboard', match: ['dashboard'], section: 'Startup' },
    { label: 'My startup', icon: 'startup', view: 'mystartup', match: ['mystartup', 'my-startups', 'new-startup'], section: 'Startup' },
    {label:'Validation center',view:'validation',icon:'ai',match:['validation'],section:'Startup'},
    { label: 'Find investors', icon: 'users', view: 'investors', match: ['investors', 'investor-profiles', 'investor_profile'], section: 'Startup' },
    { label: 'Investment requests', icon: 'requests', view: 'requests', match: ['requests'], badgeId: 'requestsBadge', section: 'Startup' },
    { label: 'Messages', icon: 'messages', view: 'messages', match: ['messages'], badgeId: 'messagesBadge', section: 'Startup' },

    { label: 'Help & support', icon: 'tickets', view: 'my-support', match: ['my-support'], section: 'Operations' }
  ]),
  INVESTOR: Object.freeze([
    { label: 'Dashboard', icon: 'dashboard', view: 'dashboard', match: ['dashboard'], section: 'Portal' },
    { label: 'Discover startups', icon: 'search', view: 'startups', match: ['startups', 'startup_detail'], badgeId: 'discoverBadge', section: 'Portal' },
    { label: 'Watchlist', icon: 'startup', view: 'watchlist', match: ['watchlist','saved_startups'], section: 'Portal' },
    { label: 'Investment requests', icon: 'requests', view: 'startup-requests', match: ['startup-requests'], badgeId: 'requestsBadge', section: 'Portal' },
    { label: 'Messages', icon: 'messages', view: 'messages', match: ['messages'], badgeId: 'messagesBadge', section: 'Portal' },
    { label: 'Help & support', icon: 'tickets', view: 'my-support', match: ['my-support'], section: 'Workspace' }
  ]),
  ADMIN: Object.freeze([
    { label: 'Dashboard', icon: 'dashboard', view: 'admin', match: ['admin'], badgeId: 'adminOverviewBadge', section: 'Management' },
    { label: 'Startups', icon: 'startup', view: 'admin-startup-management', match: ['admin-startup-management'], section: 'Management' },
    { label: 'Accounts', icon: 'users', view: 'admin-accounts', match: ['admin-accounts','admin-investors','admin-entrepreneurs','students'], section: 'Management' },
    {label:'Validation review',view:'assessments',icon:'dashboard',match:['assessments'],section:'Management'},
    { label: 'Originality review', icon: 'ai', view: 'originality', match: ['originality','admin-startups','approval'], section: 'Management' },
    { label: 'Support tickets', icon: 'tickets', view: 'admin-support', match: ['admin-support'], badgeId: 'supportBadge', section: 'Operations' },
    { label: 'Audit logs', icon: 'audit', view: 'audit', match: ['audit', 'admin-audit'], section: 'Operations' },
    { label: 'Validation Settings', icon: 'clipboard-check', view: 'validation-settings', match: ['validation-settings'], section: 'Operations' },
    { label: 'Platform Settings', icon: 'settings', view: 'platform-settings', match: ['platform-settings'], section: 'Operations' }
  ])
});

const SB_INDUSTRIES = Object.freeze([
  'FinTech', 'HealthTech', 'EdTech', 'SaaS', 'AI / Machine Learning', 'E-Commerce',
  'CleanTech', 'AgriTech', 'Logistics', 'Consumer', 'DeepTech', 'Other'
]);

const SB_FUNDING_STAGES = Object.freeze([
  'Pre-Seed', 'Seed', 'Series A', 'Series B', 'Series C+', 'Bootstrapped'
]);
