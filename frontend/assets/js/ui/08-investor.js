/* --------------------------------------------------------------------------
   SECTION: 08-investor.js
   -------------------------------------------------------------------------- */
// 08-investor.js - split from app.js (source lines 6447-6920).
// ==========================================================================
// 5. INVESTOR PAGES (Screens 28 to 35)
// ==========================================================================

// Screen 28: Investor Dashboard
function screenInvestorDashboard() {
  const startups = state.startups;
  const deals = state.requests;
  const activeDeals = deals.filter(r => r.status === 'ACCEPTED');
  const totalInvested = activeDeals.reduce((sum, r) => sum + (r.amount || 0), 0);

  const sectors = {};
  startups.forEach(s => { const k = s.industry || 'Other'; sectors[k] = (sectors[k] || 0) + 1; });
  const sorted = Object.entries(sectors).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 3);
  const topTotal = top.reduce((s, [, v]) => s + v, 0) || 1;
  const donut = top.length === 3
    ? renderDonutChart(Math.round(top[0][1] / topTotal * 100), Math.round(top[1][1] / topTotal * 100), Math.round(top[2][1] / topTotal * 100))
    : renderDonutChart(startups.length ? 100 : 0, 0, 0);

  return `
    ${onboardingReminderBanner()}
    <div class="page-header">
      <div>
        <h1>Investor Dashboard</h1>
        <p>Welcome back! Here's your deal flow, portfolio overview, and discovery metrics.</p>
      </div>
      <div class="flex gap-2">
        <button class="btn primary" onclick="navigate('startups')">Discover Startups</button>
        <button class="btn secondary" onclick="navigate('messages')">Open Messages</button>
      </div>
    </div>

    <!-- 4 Investor KPIs -->
    <div class="grid grid-4" style="margin-bottom: 24px;">
      <div class="kpi-card sb-rich-kpi sb-tone-blue"><span class="kpi-card-head">STARTUPS AVAILABLE<i>${iconSvg('startup')}</i></span><div class="kpi-value">${startups.length}</div><div class="kpi-trend positive">Approved for review</div></div>
      <div class="kpi-card sb-rich-kpi sb-tone-green"><span class="kpi-card-head">ACTIVE DEALS<i>${iconSvg('connections')}</i></span><div class="kpi-value">${activeDeals.length}</div><div class="kpi-trend positive">Invested relationships</div></div>
      <div class="kpi-card sb-rich-kpi sb-tone-purple"><span class="kpi-card-head">TOTAL INVESTED<i>${iconSvg('investors')}</i></span><div class="kpi-value">₹${money(totalInvested)}</div><div class="kpi-trend positive">Across portfolio</div></div>
      <div class="kpi-card sb-rich-kpi sb-tone-amber"><span class="kpi-card-head">REQUESTS SENT<i>${iconSvg('requests')}</i></span><div class="kpi-value">${deals.length}</div><div class="kpi-trend ${deals.length ? 'positive' : ''}">${deals.length ? 'Awaiting responses' : 'No requests yet'}</div></div>
    </div>

    <!-- Industry Allocation & Recent Pitches -->
    <div class="grid grid-2-1" style="margin-bottom: 24px;">
      <div class="panel">
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">Startup Sector Allocation</h3>
        ${startups.length ? `
          <div class="flex items-center justify-around" style="padding: 20px 0;">
            ${donut}
            <div style="font-size: 13px; line-height: 2;">
              ${top.map(([k, v], i) => `<div><span class="sector-key tone-${i}" aria-hidden="true"></span> <b>${esc(k)}:</b> ${Math.round(v / topTotal * 100)}%</div>`).join('')}
            </div>
          </div>
        ` : '<p class="text-muted" style="font-size: 13px;">No approved startups to review yet.</p>'}
      </div>

      <div class="panel">
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 14px;">Recent Pitches Received</h3>
        <div class="flex flex-col gap-3" style="max-height: 260px; overflow-y: auto;">
          ${state.startups.slice(0, 5).map(s => `
            <div class="flex items-center justify-between" style="padding-bottom: 10px; border-bottom: 1px solid var(--border-subtle);">
              <div>
                <b style="font-size: 13px; display: block;">${esc(s.name)}</b>
                <small class="text-muted">${esc(s.industry)} · ₹${money(s.fundingRequired)}</small>
              </div>
              </div>
          `).join('') || '<p class="text-muted" style="font-size: 13px;">No pitches received yet.</p>'}
        </div>
      </div>
    </div>
  `;
}

// Screen 29: Discover Startups
function screenDiscoverStartups() {
  setTimeout(syncWatchButtons,0);
  const isMatch = s => evSectorMatch(state.user.industryPreferences,s.industry);
  return `
    <div class="page-header">
      <div>
        <h1>Discover Startups</h1>
        <p>Browse curated, verified startups filtered by stage, sector, and location.</p>
      </div>
      <div class="flex gap-2">
        <input class="input" style="max-width: 260px;" placeholder="Search startups or keywords..." oninput="filterStartups(this.value)">
        <button class="btn secondary" onclick="navigate('compare')">Compare first two</button>
      </div>
    </div>

    <div class="grid grid-3" id="startupGrid">
      ${state.startups.length === 0 ? `
        <div class="panel text-center" style="grid-column: 1 / -1; padding: 56px 20px;">
          <div style="font-size: 38px; margin-bottom: 12px;">🚀</div>
          <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">No startups yet</h3>
          <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">No approved startup ideas are available yet. Startups appear here once entrepreneurs publish and admins approve them.</p>
        </div>` : [...state.startups].sort((a,b)=>isMatch(b)-isMatch(a)).map(s => `
        <div class="panel startup-card">
          <div>
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <span class="pill primary">${esc(s.category)}</span>
              ${isMatch(s)?'<span class="pill success">Sector match</span>':''}
            </div>
            <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 4px;">${esc(s.name)}</h3>
            <p class="text-muted" style="font-size: 12px; margin-bottom: 12px;">📍 ${esc(s.location)} · Stage: ${esc(s.stage)}</p>

            <p class="text-secondary" style="font-size: 12px; line-height: 1.6; margin-bottom: 14px;">${esc(s.problem)}</p>

            <div class="grid grid-2" style="background: var(--bg-surface-2); padding: 10px; border-radius: 12px; margin-bottom: 14px;">
              <div><small class="text-muted">Funding Ask</small><b style="display:block;">₹${money(s.fundingRequired)}</b></div>
              <div><small class="text-muted">Equity</small><b style="display:block;">${s.equityOffered}%</b></div>
            </div>
          </div>

          <div class="flex gap-2">
            <button class="btn sm primary w-full" onclick="viewStartupInvestor(${s.id})">View Details</button>
            <button class="btn sm ghost" data-watch="${s.id}" onclick="toggleFollowStartup(${s.id})">Save</button>
          </div>

        </div>
      `).join('')}
    </div>
  `;
}

function filterStartups(q) {
  const term = q.toLowerCase();
  document.querySelectorAll('#startupGrid .panel').forEach(card => {
    card.style.display = card.innerText.toLowerCase().includes(term) ? 'block' : 'none';
  });
}

function viewStartupInvestor(id) {
  state.selectedStartupId=Number(id);
  navigate('startup_detail');
}
async function loadInvestorDetail(){
  const id=state.selectedStartupId,userId=state.user.id;
  if(!id)return;
  const item=mapStartup(await api('/startups/'+id));
  if(state.user?.id!==userId||state.selectedStartupId!==id||state.view!=='startup_detail')return;
  const index=state.startups.findIndex(s=>s.id===id);
  if(index<0)state.startups.push(item);else state.startups[index]=item;
}

// Screen 30: Startup Details (Investor View)
function screenStartupDetailInvestor() {
  setTimeout(syncWatchButtons,0);
  const s = state.startups.find(x => x.id === state.selectedStartupId);
  if (!s) {
    return `
      <div class="page-header">
        <div>
          <button class="btn sm ghost" onclick="navigate('startups')" style="margin-bottom: 8px;">← Back to Marketplace</button>
          <h1>Startup Details</h1>
        </div>
      </div>
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 38px; margin-bottom: 12px;">🚀</div>
        <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">No startup selected</h3>
        <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">Browse the marketplace to review a startup's full profile.</p>
        <button class="btn primary" onclick="navigate('startups')">Discover Startups</button>
      </div>
    `;
  }
  const existingRequest = requestForStartup(s.id);
  return `
    <div class="page-header">
      <div>
        <button class="btn sm ghost" onclick="navigate('startups')" style="margin-bottom: 8px;">← Back to Marketplace</button>
        <h1>${esc(s.name)}</h1>
      </div>
      <div class="ev-actions">
        ${existingRequest
          ? `<span class="pill ${requestStatusTone(existingRequest.status)}" style="align-self:center;">Request ${requestStatusLabel(existingRequest.status)}</span>`
          : `<button class="btn primary big" onclick="openInvestInterestModal(${s.id})">Send Investment Request</button>`}
        ${existingRequest?.status==='ACCEPTED' && s.founder && s.founder.id ? `<button class="btn secondary" onclick="openSendMessageModal(${s.founder.id}, '${esc(s.founder.name || 'Founder')}')">Message Founder</button>` : ''}
        <button class="btn secondary" data-watch="${s.id}" onclick="toggleFollowStartup(${s.id})">Save to Watchlist</button>
        ${s.masked?'<span class="pill primary">Private listing</span>':''}
      </div>
    </div>

    <div class="grid grid-2-1">
      <div class="panel">
        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 10px;">Company Overview & Traction</h3>
        <p class="text-secondary" style="line-height: 1.7; margin-bottom: 20px;">${esc(s.masked?s.problem:s.solution)}</p>

        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 10px;">Market Opportunity & Customers</h3>
        <p class="text-secondary" style="line-height: 1.7; margin-bottom: 20px;">${esc(s.targetCustomers)}</p>

        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 14px;">Leadership Team</h3>
        ${(s.team || []).map(t => `
          <div style="margin-bottom: 10px;">
            <b>${esc(t.name)}</b> — <span class="text-muted">${esc(t.role)}</span>
          </div>
        `).join('') || '<p class="text-muted" style="font-size: 13px;">No team members added yet.</p>'}
      </div>

      <div class="panel">
        <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 14px;">Investment Terms</h3>
        <div class="flex flex-col gap-3">
          <div class="flex justify-between"><span class="text-muted">Target Ask:</span><b>₹${money(s.fundingRequired)}</b></div>
          <div class="flex justify-between"><span class="text-muted">Valuation:</span><b>${s.valuation != null ? '₹' + money(s.valuation) : '—'}</b></div>
          <div class="flex justify-between"><span class="text-muted">Equity Offered:</span><b>${s.equityOffered != null ? s.equityOffered + '%' : '—'}</b></div>
          <div class="flex justify-between"><span class="text-muted">Monthly Burn:</span><b>${s.burnRate != null ? '₹' + money(s.burnRate) : '—'}</b></div>
          <div class="flex justify-between"><span class="text-muted">Runway:</span><b>${s.runwayMonths != null ? s.runwayMonths + ' Months' : '—'}</b></div>
        </div>

        ${existingRequest
          ? `<div class="pref-note" style="margin-top: 24px;">You already sent a request. Current status: <b>${requestStatusLabel(existingRequest.status)}</b>.</div>`
          : `<button class="btn primary w-full" style="margin-top: 24px;" onclick="openInvestInterestModal(${s.id})">
          Send Investment Request
        </button>`}
      </div>
    </div>
  `;
}

async function toggleFollowStartup(id) {
  try {
    const res = await api('/startups/' + id + '/follow', { method: 'POST' });
    toast(res.following ? 'Added to watchlist.' : 'Removed from watchlist.');
    if(state.view==='watchlist'||state.view==='saved_startups')render();
    else syncWatchButtons();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not update watchlist.'));
  }
}

function openInvestInterestModal(startupId) {
  const existing = requestForStartup(startupId);
  if (existing) {
    toast('You already sent a request for this startup. Current status: ' + requestStatusLabel(existing.status) + '.');
    return;
  }
  openModal('Send Investment Request', `
    <form id="interestForm" onsubmit="submitInterest(event, ${startupId})">
      <div class="input-group" style="margin-bottom: 12px;"><label class="input-label">Investment Amount (₹)</label><input class="input" id="interestAmount" required min="1" type="number" placeholder="e.g. 5000000"></div>
      <div class="input-group" style="margin-bottom: 12px;"><label class="input-label">Requested Equity (%)</label><input class="input" id="interestEquity" type="number" required min="0.0001" max="100" step="0.0001" placeholder="e.g. 5.0"></div>
      <div class="input-group" style="margin-bottom: 16px;"><label class="input-label">Note to Founder</label><textarea class="textarea" id="interestMessage" placeholder="Optional — introduce yourself and why you want to invest..."></textarea></div>
      <button class="btn primary big w-full" id="interestSubmitBtn">Send Investment Request</button>
    </form>
  `);
}

async function submitInterest(e, startupId) {
  e.preventDefault();
  const amount = document.getElementById('interestAmount').value;
  const equity = document.getElementById('interestEquity').value;
  const message = document.getElementById('interestMessage').value;
  const btn = document.getElementById('interestSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
  try {
    const res = await sbSendInterest(startupId, {
      investmentAmount: Number(amount) || 0,
      equityRequested: Number(equity) || 0,
      message: message
    });
    closeModal();
    if (res && res.alreadyRequested) {
      toast('You already sent a request for this startup. Current status: ' + requestStatusLabel(res.status) + '.');
    } else {
      toast('Investment request sent. Status: Pending.');
    }
    render();
  } catch (err) {
    toast('⚠️ ' + (err.message || 'Could not send request.'));
    if (btn) { btn.disabled = false; btn.textContent = 'Send Investment Request'; }
  }
}

// Screen 31: Compare Startups
function screenCompareStartups() {
  const match=s=>evSectorMatch(state.user.industryPreferences,s.industry);
  const [s1,s2]=[...state.startups].sort((a,b)=>match(b)-match(a));

  if (!s1 || !s2) {
    return `
      <div class="page-header">
        <div>
          <h1>Startup Comparison Matrix ⚖️</h1>
          <p>Side-by-side financial, traction, and team metric evaluation.</p>
        </div>
      </div>
      <div class="panel text-center" style="padding: 56px 20px;">
        <div style="font-size: 38px; margin-bottom: 12px;">⚖️</div>
        <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px;">Not enough startups to compare</h3>
        <p class="text-muted" style="font-size: 13px; margin-bottom: 18px;">You need at least two approved startups to run a comparison.</p>
        <button class="btn primary" onclick="navigate('startups')">Discover Startups</button>
      </div>
    `;
  }

  const cell = (v) => esc(v == null || v === '' ? '—' : v);
  return `
    <div class="page-header">
      <div>
        <h1>Startup Comparison Matrix ⚖️</h1>
        <p>Side-by-side financial, traction, and team metric evaluation.</p>
      </div>
    </div>

    <div class="panel" style="overflow-x: auto; padding: 0;">
      <table class="compare-matrix-table">
        <thead>
          <tr>
            <th>Factor / Metric</th>
            <th>${esc(s1.name)}</th>
            <th>${esc(s2.name)}</th>
          </tr>
        </thead>
        <tbody>
          <tr><td><b>Industry / Sector</b></td><td>${cell(s1.industry)}</td><td>${cell(s2.industry)}</td></tr>
          <tr><td><b>Round Stage</b></td><td>${cell(s1.stage)}</td><td>${cell(s2.stage)}</td></tr>
          <tr><td><b>Funding Ask</b></td><td>₹${money(s1.fundingRequired || 0)}</td><td>₹${money(s2.fundingRequired || 0)}</td></tr>
          <tr><td><b>Valuation</b></td><td>₹${money(s1.valuation || 0)}</td><td>₹${money(s2.valuation || 0)}</td></tr>
          <tr><td><b>Equity Offered</b></td><td>${s1.equityOffered ?? '—'}</td><td>${s2.equityOffered ?? '—'}</td></tr>
          <tr><td><b>Runway</b></td><td>${s1.runwayMonths != null ? s1.runwayMonths + ' Months' : '—'}</td><td>${s2.runwayMonths != null ? s2.runwayMonths + ' Months' : '—'}</td></tr>
        </tbody>
      </table>
    </div>
  `;
}

// Screen: Startup Requests (investor) — the investor's own sent requests.
function screenStartupRequestsInvestor() {
  const tab = state.activeInvReqTab || 'pending';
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
        <h1>Startup Requests</h1>
        <p>Track the investment requests you have sent and the founder's response.</p>
      </div>
      <button class="btn primary" onclick="navigate('startups')">Discover Startups</button>
    </div>

    <div class="sub-tabs-nav">
      <button class="sub-tab-btn ${tab === 'pending' ? 'active' : ''}" onclick="state.activeInvReqTab='pending'; render();">Pending (${counts.pending})</button>
      <button class="sub-tab-btn ${tab === 'accepted' ? 'active' : ''}" onclick="state.activeInvReqTab='accepted'; render();">Accepted (${counts.accepted})</button>
      <button class="sub-tab-btn ${tab === 'rejected' ? 'active' : ''}" onclick="state.activeInvReqTab='rejected'; render();">Rejected (${counts.rejected})</button>
    </div>

    <div class="grid grid-3">
      ${filtered.map(r => `
        <div class="panel">
          <div class="flex items-center justify-between" style="margin-bottom: 12px;">
            <b style="font-size: 16px;">${esc(r.startupName || 'Startup')}</b>
            <span class="pill ${requestStatusTone(r.status)}">${requestStatusLabel(r.status)}</span>
          </div>

          <div class="grid grid-2" style="background: var(--bg-surface-2); padding: 12px; border-radius: 12px; margin-bottom: 12px;">
            <div><small class="text-muted">Offered Amount</small><b style="display:block;">₹${money(r.amount || 0)}</b></div>
            <div><small class="text-muted">Equity Asked</small><b style="display:block;">${r.equity ?? '—'}%</b></div>
          </div>

          <p class="text-secondary" style="font-size: 12px; line-height: 1.6; margin-bottom: 16px;">"${esc(r.message || '—')}"</p>
          <small class="text-muted" style="display:block; margin-bottom: 12px;">${esc(r.date || '')}</small>

          ${offerActions(r)}
        </div>
      `).join('') || `<div class="panel" style="grid-column: 1 / -1; text-align:center; padding: 42px 20px;">
        <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 6px;">No ${requestStatusLabel(tab).toLowerCase()} requests</h3>
        <p class="text-muted" style="font-size: 13px;">Browse approved startups and send one clear investment request when you find a fit.</p>
      </div>`}
    </div>
  `;
}


function screenPitchesReceived() {
  return `
    <div class="page-header">
      <div>
        <h1>Pitches Received</h1>
        <p>Inbound pitches submitted directly to your fund for investment consideration.</p>
      </div>
    </div>

    <div class="grid grid-3">
      ${state.startups.map(s => `
        <div class="panel startup-card">
          <div>
            <div class="flex items-center justify-between" style="margin-bottom: 10px;">
              <span class="pill success">${startupStatusLabel(s.status)}</span>
            </div>
            <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 4px;">${esc(s.name)}</h3>
            <p class="text-muted" style="font-size: 12px; margin-bottom: 12px;">${esc(s.industry || '—')} · ₹${money(s.fundingRequired || 0)}</p>
            <p class="text-secondary" style="font-size: 12px; line-height: 1.6; margin-bottom: 14px;">${esc(s.problem || '—')}</p>
          </div>

          <div class="flex gap-2">
            <button class="btn sm primary w-full" onclick="openInvestInterestModal(${s.id})">Send Investment Request</button>
            <button class="btn sm ghost" onclick="viewStartupInvestor(${s.id})">Review</button>
          </div>
        </div>
      `).join('') || '<p class="text-muted" style="font-size: 13px;">No approved startups to review yet.</p>'}
    </div>
  `;
}

// Screen 34: Portfolio Management




