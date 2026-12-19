/* Review, watchlist and negotiation views. Uses the portal session and modal helpers. */
const evPhase = {QUEUED:'Queued', RUNNING:'Checking sources', REVIEW:'Admin review',
  APPROVED:'Approved', MODIFY:'Changes requested', REJECTED:'Rejected'};
const evScore = n => n==null?'Unscored':Number(n)+'%';
const evDate = x => x?new Date(x).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}):'';
const evText = x => esc(Array.isArray(x)?x.join(', '):x??'—');
const evReport = id => '/evolution/reviews/'+Number(id);
const evWaiting = r => ['QUEUED','RUNNING'].includes(r.phase);
function evError(e){toast(e.message||'Please try again.');}
function evMount(loader) {
  const id='ev-'+(++evMount.counter);
  setTimeout(async()=>{
    const host=document.getElementById(id);
    if(!host)return;
    try {await loader(host);}
    catch(e){host.innerHTML=`<div class="ev-note">${esc(e.message)} <button class="btn sm secondary" onclick="render()">Retry</button></div>`;}
  },0);
  return `<div id="${id}" class="ev" aria-live="polite">Loading…</div>`;
}
evMount.counter=0;
function evRows(rows){
  return rows.map(r=>`<div class="ev-row">
    <div><b>${esc(r.name)}</b> · v${r.revision}
      <small>${evDate(r.created)} ${r.delivery?' · Email '+esc(r.delivery.toLowerCase()):''}</small></div>
    <div class="ev-actions">
      ${r.appeal_state==='OPEN'?'<span class="pill warning">Appeal open</span>':''}
      <span data-status="${esc(r.phase)}" class="pill ${r.phase==='APPROVED'?'success':r.phase==='REJECTED'?'danger':'warning'}">${esc(evPhase[r.phase]||r.phase)}</span>
      <b>${r.limited==='true'?'Limited estimate · ':''}${evScore(r.score)}</b>
      <button class="btn secondary sm" onclick="openReview(${r.id})">Details</button>
    </div></div>`).join('')||'<p>No submissions here yet.</p>';
}
async function openLatestReview(sid){
  try {
    const rows=await api('/evolution/reviews');
    const latest=rows.filter(x=>x.sid===sid).sort((a,b)=>b.revision-a.revision)[0];
    if(latest)openReview(latest.id);else toast('No review for this startup yet.');
  }catch(e){evError(e);}
}
function screenOriginality(){
  return `<header class="page-header"><div><h1>Originality review</h1>
    <p>Compare submissions with previous startups, public websites and research papers.</p></div>
    <button class="btn secondary" onclick="render()">Refresh</button></header>
    <section class="panel ev"><div class="ev-metrics">
    ${[['0–30%','Approve'],['31–50%','Admin review'],['51–75%','Request changes'],['76–100%','Reject']].map(([v,k])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}
    </div><p>Similarity estimates overlap with the closest source. Automatic approval also needs complete checks and a current readiness score of 90 with resolved evidence. Limited estimates and missing scores require review.</p>
    ${evMount(async host=>{
      const rows=await api('/evolution/reviews');
      host.innerHTML=`<div class="ev-actions"><input class="input" aria-label="Find submission" placeholder="Search startup name">
        <select class="select" aria-label="Filter reviews"><option value="">All versions</option><option value="action">Needs a decision</option>
        ${Object.entries(evPhase).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div><div class="ev-list"></div>`;
      const find=host.querySelector('input'),filter=host.querySelector('select');
      function update(){
        host.querySelector('.ev-list').innerHTML=sbGroupReviews(rows.filter(r=>r.name.toLowerCase().includes(find.value.toLowerCase().trim())&&(!filter.value||(filter.value==='action'?r.appeal_state==='OPEN'||r.phase==='REVIEW':r.phase===filter.value))),r=>String(r.sid??r.startupId??r.id),r=>evRows([r]),r=>`${esc(r.name)} · ${esc(String(r.score??'Pending'))}`);
      }
      find.oninput=filter.onchange=update; update();
    })}</section>`;
}
function founderReview(s){
  return `<section class="panel ev">
    <div class="ev-row"><div><h2>Submission history</h2><small>${s.stealth?'Private until acceptance':'Visible after approval'}</small></div>
      <div class="ev-actions"><button class="btn secondary sm" onclick="refreshFounder()">Refresh</button>
        ${s.status==='DRAFT'?`<button class="btn primary sm" onclick="this.disabled=true;submitStartupForApproval(${s.id}).finally(()=>this.disabled=false)">Submit for review</button>`:''}</div>
    </div>
    ${evMount(async host=>{
      const [rows,m,files]=await Promise.all([api('/evolution/reviews'),api('/evolution/engagement/'+s.id),api('/documents')]);
      const versions=rows.filter(r=>r.sid===s.id).sort((a,b)=>b.revision-a.revision);
      const locked=['PENDING','PAUSED'].includes(s.status)||versions[0]?.appeal_state==='OPEN';
      const edit=host.closest('section')?.previousElementSibling?.querySelector('[onclick^="openStartupModal"]');
      if(edit&&locked)edit.hidden=true;
      host.innerHTML=`${evRows(versions)}
        ${s.status==='MODIFY'?'<p>Read the latest feedback, edit your startup and submit the saved draft for a new check.</p>':''}
        <details ${s.status==='DRAFT'?'open':''}><summary>Supporting PDFs</summary>
          ${files.filter(d=>d.startupId===s.id).map(d=>`<div class="ev-row">
            <a href="${esc(API.replace(/\/api$/,'')+d.fileUrl)}" target="_blank" rel="noopener">${esc(d.fileName)}</a>
            ${!locked?`<button class="btn sm ghost" onclick="removeReviewFile(${d.id})">Remove</button>`:''}</div>`).join('')}
          ${locked?'Documents are locked for this version.':`<form onsubmit="addReviewFile(event,${s.id})">
           <label class="ev-field">Private pitch PDF · up to 5 MB<input name="file" type="file" accept=".pdf" required></label>
           <button class="btn secondary sm">Add document</button> <small>Document changes create a draft for review.</small></form>`}
        </details>
        <h3>Investor engagement</h3><div class="ev-metrics">
          ${[['Views',m.views],['Investors',m.visitors],['Saves',m.saves],['Requests',m.requests],['Accepted',m.accepted],
          ['Acceptance rate',m.requests?Math.round(100*m.accepted/m.requests)+'%':'—']].map(([k,v])=>`<div><b>${esc(v)}</b><small>${k}</small></div>`).join('')}
        </div>`;
      if(versions[0]&&evWaiting(versions[0]))setTimeout(()=>{if(host.isConnected&&!document.querySelector('.modal-overlay')&&!host.querySelector('details[open]'))refreshFounder();},15000);
    })}</section>`;
}
async function refreshFounder(){try{await sbLoadStartups();render();}catch(e){evError(e);}}
async function addReviewFile(e,sid){
  e.preventDefault();
  const data=new FormData(e.target);
  data.set('startupId',sid);data.set('type','Pitch deck');data.set('visibility','PRIVATE');
  e.submitter.disabled=true;
  try{await api('/documents/upload',{method:'POST',body:data});await refreshFounder();}
  catch(err){evError(err);}finally{e.submitter.disabled=false;}
}
async function removeReviewFile(id){
  if(!confirm('Remove this document and return the startup to draft?'))return;
  try{await api('/documents/'+id,{method:'DELETE'});await refreshFounder();}catch(e){evError(e);}
}
function evSource(s){
  const title=/^https:\/\//i.test(s.url||'')?`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a>`:esc(s.title);
  return `<article><small>${esc(s.kind)} · ${evScore(s.score)} ${s.overlap!=null?' · '+Number(s.overlap)+'% text overlap':''}</small>
    <b>${title}</b><p>${esc(s.reason||'')}</p>${s.excerpt?`<details><summary>Source text</summary>${esc(s.excerpt)}</details>`:''}</article>`;
}
async function openReview(id){
  const user=state.user,admin=user.role==='ADMIN';
  try{
    const r=await api(evReport(id));
    if(state.user!==user)return;
    const a=r.analysis||{},snap=r.snapshot||{},score=r.score,delta=score-r.previousScore;
    const options={APPROVED:'Approve',MODIFY:'Request changes',REJECTED:'Reject',RETRY:'Run checks again'};
    openModal('Submission review',`<div class="ev">
      <div class="ev-row"><div><h2>${esc(snap.Name)} · v${r.revision}</h2><small>${evDate(r.created)}</small></div>
      <span data-status="${esc(r.phase)}" class="pill ${requestStatusTone(r.phase)}">${esc(evPhase[r.phase])}</span></div>
      <div class="ev-note"><h3>${a.limited?"Limited text estimate":"Similarity"} · ${evScore(score)}</h3>
        ${score!=null?`<progress max="100" value="${Number(score)}"></progress>`:''}
        ${r.previousScore!=null&&score!=null?`<small>Previous ${evScore(r.previousScore)} · ${delta>0?'+':''}${delta} percentage points</small>`:''}
        <p>${esc(r.reason||a.summary||(evWaiting(r)?'Analysis is pending. Refresh the list to check progress.':'Review the supporting evidence.'))}</p>
        ${(a.warnings||[]).map(x=>`<small>${esc(x)}</small>`).join('')}
      </div>
      ${[['Innovation differences',a.differences],['Suggested improvements',a.guidance],['Changes since last submission',r.revision>1&&a.changes]].filter(x=>x[1]).map(([k,v])=>`<h3>${k}</h3><p>${esc(v)}</p>`).join('')}
      ${r.revision>1?`<details><summary>Compare versions · ${r.changed.length} changed fields</summary>
        ${r.changed.map(k=>`<article><b>${esc(k)}</b>${k!=='PDF text'?`<small>Before · ${evText(r.before[k])}</small><p>Now · ${evText(snap[k])}</p>`:''}</article>`).join('')}</details>`:''}
      <details><summary>Submitted information</summary>${Object.entries(snap).map(([k,v])=>`<p><b>${esc(k)}</b> · ${evText(v)}</p>`).join('')}</details>
      <details><summary>Sources · ${(a.sources||[]).length} references</summary><small>${Number(a.compared||0)} submissions checked. Private references are restricted to admins.</small>
        ${(a.sources||[]).map(evSource).join('')}</details>
      ${!evWaiting(r)?`<a class="btn secondary sm" href="${API+evReport(id)}/report" target="_blank" rel="noopener">Download PDF</a>`:''}
      ${r.appeal?`<h3>Appeal · ${esc(r.appeal_state)}</h3><p>${esc(r.appeal)}</p>
        ${admin&&r.hasFile?`<a href="${API+evReport(id)}/attachment" target="_blank" rel="noopener">Download evidence</a>`:''}`:''}
      ${r.history.map((h,i)=>`<article><b>${esc(evPhase[h.verdict])} · ${esc(h.actor)}</b><small>${evDate(h.created)} · Email ${esc(h.delivery.toLowerCase())}</small>
        <p>${esc(h.reason)}</p>${admin&&h.delivery==='DISABLED'?'<small>Enable MAIL_ENABLED and set STARTUPBRIDGE_MAIL_FROM in backend/.env. Restart and retry.</small>':''}${admin&&h.delivery==='FAILED'?'<small>Check your SMTP login and verified sender before retrying.</small>':''}${admin&&r.current&&i===0&&['FAILED','DISABLED','UNKNOWN'].includes(h.delivery)?`<button class="btn secondary sm" onclick="retryReviewMail(${h.id})">Retry email</button>`:''}</article>`).join('')}
      ${r.current&&admin&&!evWaiting(r)?`<form onsubmit="decideReview(event,${id},'${r.phase}')">
        <label class="ev-field">Decision<select class="select" name="verdict" onchange="evDecisionChange(this,${id})" required><option value="">Select a decision</option>
        ${Object.entries(options).filter(([k])=>(k!==r.phase||r.appeal_state==='OPEN')&&(k!=='RETRY'||r.phase==='REVIEW')).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="ev-field">Reason for rejection or requested changes<textarea class="textarea" name="reason" maxlength="1400"></textarea></label>
        ${assistBox('startup',id,'SELECT')}
        <small>Decisions queue an email to the registered founder. Approvals send congratulations only.</small>
        <button class="btn primary">Confirm decision</button></form>`:''}
      ${!admin&&r.current&&r.phase==='REJECTED'&&!r.appeal_state?`<form onsubmit="sendAppeal(event,${id})">
        <label class="ev-field">Explain why the decision should change<textarea class="textarea" name="explanation" required minlength="12" maxlength="2500"></textarea></label>
        <label class="ev-field">Evidence PDF · optional, up to 5 MB<input type="file" name="file" accept=".pdf"></label>
        <button class="btn primary">Submit appeal</button></form>`:''}
      </div>`);
  }catch(e){evError(e);}
}
async function evSubmit(e,path,body,method='POST'){
  e.preventDefault();const button=e.submitter;button.disabled=true;
  try{await api(path,{method,body}); closeModal();if(path.startsWith('/offers/'))await sbLoadRequests();render();toast('Saved.');}
  catch(error){evError(error);}finally{button.disabled=false;}
}
function decideReview(e,id,expected){
  e.preventDefault();
  const {reason,verdict}=Object.fromEntries(new FormData(e.target));
  if(['REJECTED','MODIFY'].includes(verdict)&&reason.trim().length<8)return toast('Give a specific reason for the founder.');
  return evSubmit(e,evReport(id)+'/decision',{expected,verdict,reason});
}
function sendAppeal(e,id){
  const data=new FormData(e.target);if(!data.get('file')?.size)data.delete('file');
  return evSubmit(e,evReport(id)+'/appeal',data);
}
async function retryReviewMail(id){
  try{await api('/evolution/mail/'+id+'/retry',{method:'POST'});closeModal();render();toast('Email queued.');}catch(e){evError(e);}
}


// Investment terms are versioned. Only the recipient can act on the latest terms.
function offerVersion(id){return state.requests.find(r=>r.id===id)?.terms?.at(-1)?.id||0;}
function canRespond(r){return r.status==='PENDING'&&Number(r.terms?.at(-1)?.author??r.investorId)!==Number(state.user.id);}
function compareOffers(rows){
  const groups=new Map();
  for(const r of rows){
    if(!groups.has(r.startupId))groups.set(r.startupId,[]);
    groups.get(r.startupId).push(r);
  }
  return [...groups.values()].filter(group=>group.length>1).map(group=>`<section class="ev panel"><h3>Compare offers · ${esc(group[0].startupName)}</h3>
    <div class="ev-scroll"><table><thead><tr><th>Investor</th><th>Amount</th><th>Equity</th><th>Implied post-money value</th><th>Next step</th></tr></thead>
    <tbody>${group.map(r=>`<tr><td>${esc(r.investorName)}</td><td>₹${money(r.amount)}</td><td>${esc(r.equity??'—')}%</td>
      <td>${r.equity>0?'₹'+money(Math.round(100*r.amount/r.equity)):'—'}</td><td><button class="btn sm secondary" onclick="openTerms(${r.id})">${canRespond(r)?'Respond':'View'}</button></td></tr>`).join('')}</tbody></table></div></section>`).join('');
}
function offerActions(r){
  return `<div class="ev-actions"><button class="btn sm secondary" onclick="openTerms(${r.id})">${canRespond(r)?'Review & counter':'Offer history'}</button>
    ${r.status==='ACCEPTED'?'<button class="btn sm primary" onclick="navigate(\'messages\')">Messages</button>':
      r.status==='PENDING'?`<small>${canRespond(r)?'Your turn':'Awaiting response'}</small>`:''}</div>`;
}
function openTerms(id){
  const r=state.requests.find(x=>x.id===id);
  if(!r)return;
  const terms=r.terms?.length?r.terms:[{...r,author:r.investorId}];
  openModal('Offer history',`<div class="ev"><h2>${esc(r.startupName)}</h2>
    ${terms.map(t=>`<article><small>${t.author===state.user.id?'You':t.author===r.investorId?esc(r.investorName):'Founder'} · ${evDate(t.created)||esc(r.date)}</small>
      <b>₹${money(t.amount)} for ${esc(t.equity??'—')}%</b><p>${esc(t.message)}</p></article>`).join('')}
    ${canRespond(r)?`<div class="ev-actions"><button class="btn success" onclick="evRespond(${id},'accept',${offerVersion(id)},this)">Accept latest terms</button>
      <button class="btn danger" onclick="evRespond(${id},'reject',${offerVersion(id)},this)">Reject</button></div>
      <form onsubmit="sendCounter(event,${id},${offerVersion(id)})"><h3>Make a counteroffer</h3>
        <label class="ev-field">Investment (₹)<input class="input" type="number" name="amount" min="1" required value="${Number(r.amount)}"></label>
        <label class="ev-field">Equity (%)<input class="input" type="number" name="equity" required min="0.0001" max="100" step="0.0001" value="${Number(r.equity)}"></label>
        <label class="ev-field">Note<textarea class="textarea" name="message" maxlength="1900"></textarea></label>
        <button class="btn primary">Send counteroffer</button></form>`:
        `<p>${r.status==='PENDING'?'Waiting for the other party to respond.':esc(requestStatusLabel(r.status))}</p>`}</div>`);
}
async function evRespond(id,action,version,button){
  if(version!==offerVersion(id))return toast('Terms changed. Reopen this offer.');
  button.disabled=true;
  try{await sbDecideRequest(id,action);closeModal();render();toast(action==='accept'?'Accepted. Messaging is unlocked.':'Request rejected.');}
  catch(e){evError(e);}finally{button.disabled=false;}
}
function sendCounter(e,id,version){
  const b=Object.fromEntries(new FormData(e.target));
  return evSubmit(e,'/offers/'+id+'/counter',{version,amount:Number(b.amount),equity:Number(b.equity),message:b.message});
}
async function syncWatchButtons(){
  if(state.user?.role!=='INVESTOR')return;
  try{
    const ids=new Set((await api('/evolution/watch')).map(r=>Number(r.sid)));
    document.querySelectorAll('[data-watch]').forEach(el=>{
      const saved=ids.has(Number(el.dataset.watch));
      el.textContent=saved?'Unsave':'Save';el.setAttribute('aria-pressed',String(saved));
    });
  }catch(e){evError(e);}
}
function screenWatchlist(){
  return `<div class="page-header"><div><h1>Watchlist</h1><p>Follow approved changes and set a revenue target for each listing.</p></div>
    <button class="btn primary" onclick="navigate('startups')">Discover startups</button></div>
    ${evMount(async host=>{
      const rows=await api('/evolution/watch');
      host.innerHTML=`<div class="ev-grid">${rows.map(r=>`<section class="panel"><h2>${esc(r.name)}</h2>
        <small>${esc(r.sector)} · ${esc(r.stage)}</small><form onsubmit="saveWatch(event,${r.sid})">
        <label><input name="alerts" type="checkbox" ${r.change_alerts?'checked':''}> Notify me of approved changes</label>
        ${r.masked?'<p>Revenue alerts unlock after acceptance.</p>':`<label class="ev-field">Revenue target (₹)<input type="number" min="1" name="threshold" class="input" placeholder="Optional" value="${esc(r.threshold??'')}"></label>
        ${r.reached?'<small>Target reached</small>':''}`}
        <div class="ev-actions"><button class="btn primary sm">Save alerts</button>
        <button type="button" class="btn secondary sm" onclick="viewStartupInvestor(${r.sid})">Details</button>
        <button type="button" class="btn ghost sm" onclick="toggleFollowStartup(${r.sid})">Remove</button></div></form></section>`).join('')||'<div class="panel">Save a startup from Discover startups to track it here.</div>'}</div>`;
    })}`;
}
function saveWatch(e,id){
  const f=new FormData(e.target);
  return evSubmit(e,'/evolution/watch/'+id,{threshold:f.get('threshold')?Number(f.get('threshold')):null,alerts:f.has('alerts')},'PUT');
}


function evSectorMatch(preferences,sector){
  const key=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  if(!key(sector))return false;
  return String(preferences||'').split(',').some(x=>key(x)===key(sector));
}

function evDecisionChange(select,id){
 const box=select.form.querySelector('.ai-assist'),field=select.form.elements.reason;
 box.sequence=(box.sequence||0)+1;
 if(field.value===box.generated)field.value=box.original||'';
 box.dataset.intent=select.value||'SELECT';
 box.querySelector('small').textContent='';
 box.querySelector('button').disabled=false;
 box.hidden=!['MODIFY','REJECTED'].includes(select.value);
 if(!box.hidden)box.querySelector('button').textContent='💡 Generate explanation'
}
