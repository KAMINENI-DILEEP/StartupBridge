/* --------------------------------------------------------------------------
   SECTION: 02-mappers.js
   -------------------------------------------------------------------------- */
// 02-mappers.js - split from data.js (source lines 55-300).
// ---------------------------------------------------------------------------
// Mappers — convert backend/DTO shapes into the shapes the existing UI expects
// ---------------------------------------------------------------------------
function mapUser(d) {
  if (!d) return Object.assign({}, state.user);
  return {
    checkID: d.role==="STUDENT"&&state.user?.id===d.id?state.user.checkID:undefined,
    id: d.id,
    mobileNumber: d.mobileNumber || d.phone || '',
    name: d.name || '',
    email: d.email || '',
    emailVerified: d.emailVerified,
    accountStatus: d.accountStatus,
    createdAt: d.createdAt,
    role: d.role || '',
    title: d.designation || (d.role === 'INVESTOR' ? (d.investorType || 'Investor') : d.role==='ADMIN'?'Administrator':d.role==='STUDENT'?'Student':'Founder'),
    company: d.organization || '',
    location: d.locationPreferences || d.locationPreferred || d.location || '',
    bio: d.bio || '',
    skills: String(d.industryPreferences || '').split(',').map(x => x.trim()).filter(Boolean),
    phone: d.phone || '',
    website: d.website || '',
    linkedin: d.linkedin || '',
    photoUrl: d.photoUrl || '',
    investorType: d.investorType || '',
    oneLiner: d.oneLiner || '',
    designation: d.designation || '',
    industryPreferences: d.industryPreferences || '',
    stagePreferences: d.stagePreferences || '',
    locationPreferences: d.locationPreferences || '',
    riskPreference: d.riskPreference || '',
    investmentStrategy: d.investmentStrategy || '',
    investmentMin: d.investmentMin ?? null,
    investmentMax: d.investmentMax ?? null,
    investmentInterests: d.investmentInterests || '',
    preferredGeography: d.preferredGeography || '',
    businessModels: d.businessModels || '',
    whatIOffer: d.whatIOffer || '',
    portfolioSummary: d.portfolioSummary || '',
    startupsInvestedCount: d.startupsInvestedCount ?? null,
    successfulExitsCount: d.successfulExitsCount ?? null,
    yearsExperience: d.yearsExperience ?? null,
    acceptingPitches:d.acceptingPitches||'YES',
    investorQuote: d.investorQuote || '',
    profileCompletion: typeof d.profileCompletion === 'number' ? d.profileCompletion : null,
    verificationStatus: d.verificationStatus || ''
  };
}

function mapStartup(s) {
  return {
    stealth: !!s.stealth, masked: !!s.masked, technology:s.technology||'', monthlyExpenses:s.monthlyExpenses,
    id: s.id,
    startupCode: s.startupCode || '',
    name: s.name || '',
    category: s.category || s.industry || '',
    industry: s.industry || '',
    stage: s.fundingStage || s.stage || '',
    location: s.location || '',
    foundedYear: s.foundedYear,
    fundingRequired: s.fundingRequired,
    valuation: s.valuation,
    equityOffered: s.equityOffered,
    minimumInvestment: s.minimumInvestment,
    fundingProgress: s.fundingProgress || 0,
    marketSize: s.marketSize,
    currentRevenue: s.currentRevenue,
    burnRate: s.burnRate,
    runwayMonths: s.runwayMonths,
    previousFunding: s.previousFunding || '',
    tractionMetrics: s.tractionMetrics || '',
    customerStatistics: s.customerStatistics || '',
    website: s.website || '',
    logoUrl: s.logoUrl || '',
    bannerUrl: s.bannerUrl || '',
    status: s.status || 'PENDING',
    verificationStatus: s.verificationStatus || '',
    createdAt: s.createdAt || null,
    aiMatch: typeof s.platformScore === 'number' ? s.platformScore : (s.aiMatch || 0),
    views: 0,
    likes: 0,
    pitchesCount: 0,
    partnersCount: 0,
    problem: s.problem || '',
    solution: s.solution || '',
    productDetails: s.productDetails || '',
    businessModel: s.businessModel || '',
    revenueModel: s.revenueModel || '',
    targetCustomers: s.targetCustomers || '',
    competitors: s.competitors || '',
    competitiveAdvantage: s.competitiveAdvantage || '',
    team: s.team || [],
    updates: s.updates || [],
    milestones: s.milestones || [],
    fundingHistory: s.fundingHistory || [],
    founder: s.founder || null
  };
}

function mapRequest(r) {
  return {
    id: r.id,
    investorName: r.investor || 'Investor', terms: r.terms || [],
    investorId: r.investorId,
    startupName: r.startup || '',
    startupId: r.startupId,
    amount: r.investmentAmount || 0,
    equity: r.equityRequested != null ? r.equityRequested : null,
    status: r.status || 'PENDING',
    message: r.message || '',
    date: prettyDate(r.createdAt)
  };
}

// Display labels: the only request/startup states users should see are
// Pending, Accepted, and Rejected. Internal values remain DRAFT/PENDING/
// APPROVED/REJECTED because the Spring Boot API and MySQL schema use them.
function requestStatusLabel(status) {
  return SB_REQUEST_STATUS_LABELS[String(status || '').toUpperCase()] || 'Pending';
}

function startupStatusLabel(status) {
  return SB_STARTUP_STATUS_LABELS[String(status || '').toUpperCase()] || 'Pending';
}

function requestStatusTone(status) {
  const value = String(status || '').toUpperCase();
  if (value === 'ACCEPTED' || value === 'APPROVED') return 'success';
  if (['REJECTED','FAILED','DECLINED','SUSPENDED'].includes(value)) return 'danger';
  if (['MODIFY','RETRY'].includes(value)) return 'modify';
  if (['DRAFT','UNSCORED','PAUSED','WITHDRAWN','CANCELLED'].includes(value)) return 'neutral';
  return 'warning';
}

// The current investor's request for a startup, if one exists. Used to stop
// duplicate submissions before the modal opens and to show the live status.
function requestForStartup(startupId) {
  const id = Number(startupId);
  return (state.requests || []).find(r => Number(r.startupId) === id) || null;
}

function mapInvestor(i) {
  return {
    id: i.id,
    name: i.name || 'Investor',
    type: i.investorType || i.type || 'Investor',
    org: i.organization || i.org || '',
    organization: i.organization || i.org || '',
    location: i.location || 'India',
    ticketMin: i.investmentMin || i.ticketMin || 0,
    ticketMax: i.investmentMax || i.ticketMax || 0,
    ticketRange: i.ticketRange || '',
    industries: i.industries || '',
    stages: i.stages || '',
    score: typeof i.profileCompletion === 'number' ? i.profileCompletion : (i.score || 0),
    status: i.verificationStatus || '',
    photoUrl: i.photoUrl || '',
    oneLiner: i.oneLiner || '',
    isVerified: !!i.isVerified,
    email: i.email || '',
    bio: i.bio || '',
    quote: i.quote || '',
    designation: i.designation || '',
    investorType: i.investorType || '',
    startupsInvested: i.startupsInvested || i.startupsInvestedCount || '',
    successfulExits: i.successfulExits || i.successfulExitsCount || '',
    yearsExperience: i.yearsExperience || i.yearsExperienceCount || '',
    verificationStatus: i.verificationStatus || '',
    profileCompletion: i.profileCompletion || 0
  };
}

function mapNotification(n) {
  return {
    id: n.id,
    title: n.text || 'Notification',
    desc: '',
    time: prettyDate(n.createdAt),
    read: !!n.read,
    category: n.category || 'GENERAL',
    targetType: n.targetType || '',
    targetId: n.targetId || null
  };
}

function mapRoom(x) {
  const me = state.user;
  const isEnt = me && me.role === 'ENTREPRENEUR';
  const name = x.name || (isEnt ? (x.investor || 'Investor') : (x.startup || 'Startup'));
  const lastMsgAt = x.lastMsgTime || null;
  return {
    id: x.id,
    name: name,
    avatar: x.avatar || initials(name),
    photoUrl: x.photoUrl || null,
    lastMsg: x.lastMsg || '',
    lastMsgAt: lastMsgAt,
    lastMsgMine: !!x.lastMsgMine,
    time: lastMsgAt ? prettyTime(lastMsgAt) : '',
    unread: Number(x.unread || 0),
    messages: [],
    messagesLoaded: false,
    hasMore: false,
    startup: x.startup || '',
    startupId: x.startupId,
    investor: x.investor || '',
    investorId: x.investorId,
    founder: x.founder || '',
    founderId: x.founderId,
    otherUserId: x.otherUserId,
    status: x.status || 'ACCEPTED',
    muted: !!x.muted,
    archived: !!x.archived,
    pinned: !!x.pinned,
    readReceiptsDisabled: !!x.readReceiptsDisabled,
    blockedByMe: !!x.blockedByMe,
    blockedMe: !!x.blockedMe,
    online: !!x.online,
    lastSeen: x.lastSeen || null
  };
}

function mapMessage(m) {
  return {
    id: m.id,
    sender: m.sender || '',
    senderId: m.senderId,
    mine: !!m.mine,
    text: m.message || '',
    time: prettyTime(m.createdAt),
    createdAt: m.createdAt,
    readAt: m.readAt || null,
    deletedForEveryone: !!m.deletedForEveryone,
    delivered: !!m.delivered,
    seen: !!m.seen,
    edited: !!m.edited,
    type: m.type || 'TEXT',
    replyTo: m.replyTo || null,
    replyPreview: m.replyPreview || '',
    attachmentName: m.attachmentName || '',
    attachmentUrl: m.attachmentUrl || '',
    attachmentType: m.attachmentType || '',
    attachmentSize: m.attachmentSize || 0,
    clientMessageId: m.clientMessageId || '',
    payload: m.payload || '',
    reactions: (m.reactions || []).map(r => ({ emoji: r.emoji, count: r.count, mine: !!r.mine })),
    pinned: !!m.pinned,
    saved: !!m.saved
  };
}



function mapAudit(a) {
  return {
    id: a.id || a.entityId,
    action: a.action || '',
    user: a.user || 'Admin',
    ip: a.ip || '',
    time: a.time || a.createdAt || '',
    entityType: a.entityType || '',
    entityId: a.entityId,
    archived: !!a.archived
  };
}



