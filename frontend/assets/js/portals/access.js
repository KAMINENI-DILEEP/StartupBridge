async function studentDeparture(){
  try{
    const [last]=await cpGet('deletion');
    const pending=last?.state==='PENDING';
    openModal('Account deletion',`
      <p>Administrator approval is required. Approval permanently removes your account, ID, student profile, owned projects and directly attached records. Closed support and administrative audit history remain. Resolve team ownership before approval.</p>
      ${last?`<p><b>${esc(last.ticket)} · ${esc(last.state)}</b> ${esc(last.decision||'Track this request in Contact Support.')}</p>`:''}
      ${pending?cpButton('Withdraw request',`withdrawDeparture('${esc(last.ticket)}')`):cpForm(`
        <label>Reason<textarea name="reason" class="input" required maxlength="800"></textarea></label>
        <label>Current password<input class="input" name="password" type="password" required autocomplete="current-password"></label>`,'requestDeparture','Request deletion').replace('btn primary','btn danger')}`);
  }catch(e){openModal('Account deletion',`<p class="field-error">${esc(e.message)}</p><button class="btn secondary" onclick="studentDeparture()">Retry</button>`)}
}
async function requestDeparture(data){
  if(!confirm('Submit this account deletion request for administrator approval?'))return;
  const r=await cpPost('deletion',data);
  closeModal();toast('Track '+r.ticket+' in Contact Support.');
  try{state.supportTickets=await api('/support/my');render()}catch{toast('Request saved. Refresh Contact Support to see the ticket.')}
}
async function withdrawDeparture(number){
  try{await cpPost('deletion/'+number,{state:'WITHDRAWN'});closeModal();toast('Request withdrawn.');state.supportTickets=await api('/support/my');render()}
  catch(e){toast(e.message)}
}
function departurePanel(d){
  const t=esc(d.ticketNumber);
  return `<section class="panel"><h3>Deletion · ${esc(d.deletion.state)}</h3>
    <p>${esc(d.deletion.reason)}</p>${d.deletion.state==='PENDING'?`
    <button class="btn secondary" onclick="summarizeDeparture('${t}',this)">AI summary</button>
    <p role="status"></p><label>Decision reason<textarea id="departureReason" class="input" maxlength="800"></textarea></label>
    <div class="ev-actions">${cpButton('Approve deletion',`decideDeparture('${t}','APPROVED')`,'danger')}${cpButton('Reject',`decideDeparture('${t}','REJECTED')`)}</div>`:`<p>${esc(d.deletion.decision||'')}</p>`}</section>`
}
async function summarizeDeparture(t,button){
  button.disabled=true;
  try{const {note,counts}=await cpPost('deletion/'+t+'/summary',{});
    button.nextElementSibling.textContent=`Ideas ${counts.ideas} · Team memberships ${counts.memberships} · Members on owned teams ${counts.teammates}. ${note}`;
  }catch(e){toast(e.message)}finally{button.disabled=false}
}
async function decideDeparture(t,state){
  const reason=document.getElementById('departureReason').value.trim();
  if(!reason)return toast('Enter a decision reason.');
  if(state==='APPROVED'&&!confirm('Permanently delete this student account, profile, ID, owned projects and attached records? Closed support and administrative audit history remain.'))return;
  try{await cpPost('deletion/'+t,{state,reason});if(document.getElementById('studentDepartureReview')){closeModal();loadAdminAccountsData();toast('Deletion decision saved.')}else openAdminTicket(t)}
  catch(e){toast(e.message)}
}

function liveFilter(input,load){
  clearTimeout(input.filterTimer);
  if(input.id==='accountQuery')adminAccountsState.requestId++;
  if(input.id==='networkQuery')netRev++;
  if(input.id==='adminStartupSearchInput')adminStartupManagementState.requestSeq++;
  const id=input.id,value=input.value;
  input.filterTimer=setTimeout(async()=>{
    if(!input.isConnected)return;
    const caret=input.selectionStart;
    await load(value);
    const next=document.getElementById(id);
    if(next&&next!==input&&document.activeElement===document.body){
      next.focus({preventScroll:true});next.setSelectionRange(caret,caret);
    }
  },230);
}
let liveRevision=0;
function livePortal(input){
  if(state.view==='assessment-history'&&state.user?.role==='STUDENT'){const target=document.querySelector('[data-history-search]');if(target){target.value=input.value;target.dispatchEvent(new Event('input',{bubbles:true}));}const results=document.getElementById('portalSearchResults');if(results)results.hidden=true;input.setAttribute('aria-expanded','false');return;}
  const rev=++liveRevision,viewer=state.user,q=input.value.trim().toLowerCase();
  let host=document.getElementById('portalSearchResults');
  if(input.id==='investorRefSearchInput'){
    host=document.getElementById('profileMatches');
    if(!host){host=document.createElement('section');host.id='profileMatches';host.className='live-results';input.parentElement.parentElement.after(host)}
  }
  if(!host)return;
  host.hidden=!q;host.textContent=q?'Searching…':'';
  input.setAttribute('aria-expanded',String(!!q));
  if(!q)return;
  setTimeout(async()=>{
    const current=()=>rev===liveRevision&&viewer?.id===state.user?.id&&viewer?.role===state.user?.role&&host.isConnected&&!host.hidden;
    if(!current())return;
    const cards=[];let partial=false;
    function push(name,info,action){
      if(![name,...info].join(' ').toLowerCase().includes(q))return;
      cards.push({name,info:info.filter(Boolean).join(' · '),action})
    }
    try{
      if(viewer.role==='STUDENT'){
        const {items}=await cpGet('ideas');
        for(const a of items)push(a.title,[a.name,a.college,a.sector],()=>{cpQuery=a.title;navigate('ideas')});
      }else{
        if(viewer.role==='ADMIN'){
          const query=encodeURIComponent(q);
          const sources=['students','entrepreneurs','investors'].map(tab=>'/admin/accounts/'+tab+'?q='+query+'&status=ALL&sort=newest');
          sources.push('/admin/support/messages?q='+query,'/admin/startups/page?q='+query+'&status=ALL&verification=ALL&page=0&size=20');
          const settled=await Promise.allSettled(sources.map(path=>api(path)));
          if(!current())return;
          partial=settled.some(r=>r.status==='rejected');
          const results=settled.map(r=>r.status==='fulfilled'?r.value:null);
          if(results.every(r=>!r))throw new Error('Search unavailable. Please retry.');
          for(const t of results[3]||[])push(t.ticketNumber,[t.subject,t.email,t.name,t.status],()=>{navigate('admin-support');setTimeout(()=>{if(state.view==='admin-support')openAdminTicket(t.ticketNumber)},200)});
          for(const a of results[4]?.items||[])push(a.name,[a.founderName,a.industry,a.startupCode],()=>openAdminStartupDetails(a.id));
          for(const [i,group] of results.slice(0,3).entries())for(const u of group?.items||[]){
            push(u.name,[['Student','Entrepreneur','Investor'][i],u.email,u.college,u.organization,u.department,u.rollNumber,u.mobile],()=>{
              if(i===0)openStudentAccount(u.id,u);
              else if(i===1)openAdminEntrepreneurModal(u.id);else openAdminInvestorModal(u.id)
            });
          }
        }
        if(viewer.role!=='ADMIN')for(const a of state.startups||[])push(a.name,[a.industry,a.location,a.stage],viewer.role==='INVESTOR'?()=>viewStartupInvestor(a.id):()=>navigate('mystartup'));
        if(viewer.role==='ENTREPRENEUR')for(const u of state.investors||[])push(u.name,[u.organization,u.location,u.industryPreferences],()=>openInvestorProfileModal(u.id));
      }
      if(!current())return;
      host.textContent=partial?'Some results are unavailable.':cards.length?'':'No matching records.';
      for(const {name,info,action} of cards){
        const card=document.createElement(action?'button':'article');
        card.className='panel live-card';card.innerHTML=`<b>${esc(name||'Profile')}</b><small>${esc(info)}</small>`;
        if(action){card.type='button';card.onclick=()=>{host.hidden=true;input.setAttribute('aria-expanded','false');input.value='';action()}}
        host.appendChild(card);
      }
    }catch(e){if(current())host.textContent=e.message||'Search unavailable.'}
  },200)
}

function dismissPortalResults(){
  const host=document.getElementById('portalSearchResults');
  if(host&&!host.hidden){host.hidden=true;document.querySelector('[data-portal-search]')?.setAttribute('aria-expanded','false')}
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.portal-search'))dismissPortalResults()});
document.addEventListener('keydown',e=>{
  const box=e.target.closest?.('.portal-search');if(!box)return;
  const input=box.querySelector('input'),results=box.querySelector('#portalSearchResults');
  if(e.key==='Escape'){dismissPortalResults();input.focus();return}
  if(!results||results.hidden)return;
  const items=[input,...results.querySelectorAll('button')];
  if(e.key==='Enter'&&e.target===input){e.preventDefault();items[1]?.click()}
  if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();items[(items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}
});