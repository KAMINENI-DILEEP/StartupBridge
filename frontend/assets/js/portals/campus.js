// Student workspace and validation, rendered inside the existing session shell.
const cpPath='/campus/', cpGet=path=>api(cpPath+path), cpPost=(path,body)=>api(cpPath+path,{method:'POST',body,...(/^(challenge\/-?\d+)$/.test(path)?{signal:AbortSignal.timeout(195000)}:{})});
const cpLink=(text,view)=>`<button class="btn secondary sm" data-goto="${view}">${text}</button>`;
const cpButton=(label,js,style='secondary')=>`<button type="button" class="btn sm ${style}" onclick="${js}">${label}</button>`;
const cpFields=(names,data={})=>names.map(([key,label,type='text',limit=160])=>`<label>${label}${type==='area'?`<textarea class="input" rows="4" name="${key}" maxlength="${limit}" required>${esc(data[key]||'')}</textarea>`:`<input class="input" type="${type}" name="${key}" maxlength="${limit}" value="${esc(data[key]||'')}" required>`}</label>`).join('');
const cpForm=(fields,action,label='Save')=>`<form class="cp-form" novalidate onsubmit="cpSubmit(event,${action})">${fields}<div class="cp-error" role="alert"></div><button class="btn primary">${label}</button></form>`;
async function cpSubmit(e,fn){
  e.preventDefault();const f=e.currentTarget,b=f.querySelector('button[type=submit],button:not([type])'),err=f.querySelector('.cp-error');
  if(b.disabled)return;
  const invalid=Array.from(f.elements).find(el=>el.willValidate&&!el.validity.valid);
  if(invalid){
    const msg=document.createElement('small');msg.className='field-error';msg.textContent=invalid.validationMessage;
    f.querySelectorAll('.field-error').forEach(el=>el.remove());invalid.after(msg);invalid.setAttribute('aria-invalid','true');invalid.focus();
    invalid.addEventListener('input',()=>{msg.remove();invalid.removeAttribute('aria-invalid')},{once:true});return
  }
  const label=b.textContent;b.disabled=true;b.textContent='Working…';err.textContent='';
  try{await fn(Object.fromEntries(new FormData(f)),f)}
  catch(x){err.textContent=x.message||'Unable to save. Try again.'}
  finally{b.disabled=false;b.textContent=label}
}
const cpProfileFields=d=>`<label>Skills<input class="input" type="text" name="skills" maxlength="500" required value="${esc(d.skills||'')}"></label><label>Interests<input class="input" type="text" name="interests" maxlength="500" required value="${esc(d.interests||'')}"></label><label>LinkedIn profile (optional)<input class="input" type="url" name="linkedin" maxlength="300" placeholder="https://www.linkedin.com/in/your-profile" value="${esc(d.linkedin||'')}"></label><label>GitHub profile (optional)<input class="input" type="url" name="github" maxlength="300" placeholder="https://github.com/your-name" value="${esc(d.github||'')}"></label>`;
async function cpSaveProfile({skills,interests,linkedin,github}){await cpPost('profile',{skills,interests,linkedin,github})}
function campusBanner(role,summary=''){
  const [label,description,view,cta]=role==='ADMIN'?['Review queue','Check evidence and resolve student appeals.','assessments','Review validation']:role==='INVESTOR'?['Investment discovery','Explore approved startups and their validation scores.','startups','Discover startups']:role==='STUDENT'?['Student workspace','Find collaborators and test your idea.','ideas','Explore ideas']:['Startup readiness','Validate your latest draft before submitting it.','validation','Validation center'];
  return `<div class="cp-banner sb-rich-banner"><div><small>${label}</small><h2>${esc(state.user.name)}</h2><p>${esc(summary||description)}</p></div>${cpLink(cta,view)}</div>`;
}
function campusSnapshot(){return evMount(async h=>{
  const {projects,student}=await cpGet('projects');
  h.innerHTML=campusBanner('ENTREPRENEUR',projects.filter(x=>x.history.length).map(x=>x.title+' · '+x.history[0].total+'/100').join('   /   '))+(student?`<div class="ev-actions">${cpLink('My teams','teams')}${cpLink('Team messages','teamchat')}${cpLink('My ideas','mine')}</div>`:'')
})}
let cpQuery='',cpItems=[],cpRoom=0,cpPeer=0;
const cpMember=r=>['OWNER','MEMBER'].includes(r.kind);
const cpVisibility={ALL:'All students',COLLEGE:'My college',INVITE:'Invite only',PRIVATE:'Private team'};
function campusIdeas(view){return evMount(async host=>{
  const viewer=state.user;
  const {items,profile}=await cpGet('ideas');if(viewer!==state.user||host.isConnected===false)return;
  cpItems=items;sbPendingBadge(items.filter(r=>r.kind==='INVITED').length);
  if(state.user.role==='STUDENT'){
    state.user.studentDetails=profile[0]||{};

  }
  const mine=items.filter(r=>r.kind==='OWNER'),teams=items.filter(cpMember),pending=items.filter(r=>r.kind==='INVITED');
  if(view==='teamchat')return cpChat(host,teams);
  if(view==='teams')return sbRenderTeams(host,mine,teams,pending);
  const home=view==='dashboard';
  let shown=view==='mine'?mine:view==='teams'?items.filter(cpMember):home?pending:items.filter(r=>r.kind!=='OWNER'&&r.kind!=='INVITED');
  const [title,tip,symbol]=({
    mine:['My ideas','You can own one idea. Edit it here as your project develops.','startup'],
    teams:['My teams','Lead one idea and join up to two other teams. Each team has five places including its owner.','users'],
    ideas:['Explore ideas','Browse student projects. The idea owner sends invitations.','search'],
    dashboard:['Team invitations','Accept or decline a private invitation from an idea owner.','messages']
  })[view];
  host.classList.add('studio');
  host.innerHTML=`${home&&!studentComplete(state.user.studentDetails)?'<div class="sb-profile-warning">Complete your profile by adding skills and interests. <button class="btn secondary sm" onclick="navigate(&quot;profile&quot;)">Complete profile</button></div>':''}${home?studentHome(mine,teams,pending):''}
    <div class="studio-heading"><div>${studioIcon(symbol)}<div><h2>${title}</h2><p>${tip}</p></div></div>
    <div class="ev-actions">${cpButton('Refresh','render()')}${home||mine.length||state.user.role!=='STUDENT'?'':cpButton('+ New idea','cpIdea()','primary')}</div></div>
    
    ${['teams','dashboard'].includes(view)?`<small class="cp-limits">Own idea ${mine.length} / 1 &nbsp; · &nbsp; Other teams ${teams.length-mine.length} / 2</small>`:''}
    <div class="cp-grid" id="cp-list">${shown.map(r=>cpCard(r,view)).join('')||studentEmpty(view)}</div>
    <p id="cp-no-results" hidden>No matching ideas. Try another title or sector.</p>`;
  if(view==='ideas'&&cpQuery){cpFilter(cpQuery);cpQuery=''}
})}
function cpFilter(value){
  const cards=[...document.querySelectorAll('#cp-list article')];
  for(const card of cards)card.hidden=!card.textContent.toLowerCase().includes(value.trim().toLowerCase());
  document.getElementById('cp-no-results').hidden=!cards.length||cards.some(c=>!c.hidden);
}
function cpCard(r,view){
  const lead=r.kind==='OWNER',id=Number(r.id),uid=Number(state.user.id);
  const act=(text,action,target=uid)=>cpButton(text,`cpTeam(${id},'${action}',${target})`);
  const team=r.team||[],count=team.filter(cpMember).length;
  const people=team.map(t=>`<div class="ev-row"><div class="sb-team-person"><span class="sb-chat-initial">${portraitIcon(t.photoUrl)||esc((t.name||'?').slice(0,2).toUpperCase())}</span><div><b>${esc(t.name)}</b><small>${t.kind==='INVITED'?'Invitation pending':esc(t.job)+' · '+Number(t.updates||0)+' updates'}</small></div></div>
    ${lead&&t.kind!=='OWNER'&&!r.sid?`<div class="ev-actions">${t.kind==='MEMBER'?act('Set role','role',t.uid):''}${act(t.kind==='INVITED'?'Cancel invitation':'Remove','remove',t.uid)}</div>`:''}</div>`).join('');
  const members=`<details class="sb-member-details"><summary>Team members · ${count}/5</summary>${people||'<p>No member details available.</p>'}</details>`;
  const joined=cpItems.filter(x=>x.kind==='MEMBER').length;
  let controls='';
  if(r.sid){
    const listed=Number(team.find(t=>t.uid==uid)?.consent);
    controls='<b>Transferred to startup</b>'+(lead?'':cpButton(listed?'Hide my name':'Allow public name listing',`cpTeamForm(${id},{action:'consent',value:'${listed?'no':'yes'}'}).catch(evError)`)+act('Leave team','remove'));
  }
  else if(lead){
    controls=cpButton('Edit',`cpIdea(${id})`)+cpLink('Validate','validation');
    if(r.visibility==='PRIVATE')controls+='<small>This legacy private idea is restricted. Contact support to change access.</small>';
    else if(team.length<5)controls+=act('Invite student','invite');
    else controls+='<small>All five places are filled or reserved.</small>';
  }else if(r.kind==='INVITED'){
    controls=cpButton('View Profile',`cpInvitation(${id},'profile')`)+cpButton('View Idea',`cpInvitation(${id},'idea')`)+(joined<2?act('Accept invite','accept'):'<small>You’ve joined two teams. Leave one before accepting.</small>')+act('Decline','remove');
  }else if(r.kind==='MEMBER')controls=act('Leave team','remove');
  if(view==='mine')return `<article class="panel studio-card"><div class="studio-meta"><span>${esc(r.sector)}</span><small>Idea owner</small></div><h2>${esc(r.title)}</h2><h3>Problem and proposed solution</h3><p class="sb-idea-summary">${esc(r.details)}</p>${cpButton('View Details',`cpIdeaDetails(${id})`,'primary sb-view-details')}<div class="studio-skills">${String(r.skills||'').split(',').filter(Boolean).map(x=>`<span>${esc(x.trim())}</span>`).join('')}</div>${members}<div class="ev-actions">${r.sid?'<b>Transferred to startup</b>':cpButton('Edit idea',`cpIdea(${id})`)+cpLink('Validate','validation')+cpLink('Validation history','validation')}</div></article>`;
  if(view==='teams')return `<article class="panel studio-card"><div class="studio-meta"><span>${lead?'Team owner':'Joined team'}</span><small>${count}/5 members</small></div><h2>${esc(r.title)} Team</h2><progress max="5" value="${count}"></progress>${members}<div class="ev-actions">${cpButton('Team chat',`cpRoom=${id};cpPeer=0;navigate('teamchat')`)}${lead&&!r.sid&&r.visibility!=='PRIVATE'&&team.length<5?act('Invite student','invite'):''}${!lead?act('Leave team','remove'):''}${r.sid&&lead?'Transferred to startup':''}</div></article>`;
  return `<article class="panel studio-card"><div class="studio-meta"><span>${esc(r.sector)}</span><small>${cpVisibility[r.visibility]}</small></div><h2>${esc(r.title)}</h2><div class="cp-owner-summary">${r.kind==='INVITED'&&r.ownerPhoto?`<img class="cp-owner-photo" src="${esc(r.ownerPhoto)}" alt="">`:r.kind==='INVITED'?`<span class="cp-owner-photo cp-owner-initial">${esc((r.name||'?')[0])}</span>`:''}<small>${esc(r.name)} · ${esc(r.college)}${r.kind==='INVITED'?` · ${esc(r.department||'')} · Invitation pending`: ''}</small></div><p class="sb-idea-summary">${esc(r.details)}</p>${cpButton('View Details',`cpIdeaDetails(${id})`,'primary sb-view-details')}
    <div class="studio-skills">${String(r.skills||'').split(',').filter(s=>s.trim()).map(s=>`<span>${esc(s.trim())}</span>`).join('')}</div>
    ${(cpMember(r)||r.kind==='INVITED')?`<b>${count} / 5 members${team.length>count?' · '+(team.length-count)+' invited':''}</b>`:''}
    ${members}<div class="ev-actions">
    ${cpMember(r)?cpButton('Team chat',`cpRoom=${id};cpPeer=0;navigate('teamchat')`):''}
    ${controls}</div></article>`;
}
async function cpInvitation(id,view){
  try{
    const d=await cpGet('invitation/'+Number(id));
    const fields=view==='profile'?[['Full name',d.name],['College',d.college],['Department',d.department],['Graduation year',d.graduationYear],['Skills',d.ownerSkills],['Interests',d.interests],['GitHub',d.github],['LinkedIn',d.linkedin],['Mobile number',d.mobile],['Verification',d.verificationStatus]]:[['Idea title',d.title],['Problem and proposed solution',d.details],['Industry',d.sector],['Technologies / skills',d.skills],['Expected responsibilities','Contributor; specific roles assigned by the idea owner'],['Unreserved positions',d.availablePositions],['Existing team members',(d.members||[]).map(m=>m.name+' · '+m.job).join(', ')]];
    if(view==='profile'){sbOwnerProfile(d);return}
    openModal('Startup idea',`<div class="sb-idea-detail"><h2>${esc(d.title||'Startup idea')}</h2><div class="sb-idea-detail-grid">${fields.filter(([k,v])=>k!=='Idea title'&&v!=null&&String(v).trim()).map(([k,v])=>`<section class="sb-idea-detail-section ${k==='Problem and proposed solution'?'sb-idea-major sb-idea-full':''}"><h3>${esc(k)}</h3><p>${esc(String(v??'Not specified'))}</p></section>`).join('')}</div><footer class="sb-idea-detail-footer">${cpButton('Close','closeModal()','primary')}</footer></div>`);sbIdeaModalFinish();
  }catch(e){toast(e.message)}
}
function cpIdea(id=0){
  if(!id&&(state.user.role!=='STUDENT'||cpItems.some(x=>x.kind==='OWNER')))return toast('You can own one idea. Open My ideas to edit it.');
  const r=cpItems.find(x=>x.id==id)||{};
  openModal(id?'Edit idea':'New idea',ideaComposer(id,r));document.querySelector('#activeModal .modal-box')?.classList.add('sb-idea-modal');
}
async function cpSaveIdea(d,form){const data=new FormData(form);if(!data.get('reference')?.size)data.delete('reference');await cpPost('idea/structured',data);closeModal();navigate('mine')}
async function cpTeam(id,action,uid){
  let body={action,uid:String(uid)};
  if(action==='remove'&&!confirm('End this membership or cancel this invitation?'))return;
  if(action==='invite'||action==='role'){
    const invite=action==='invite';
    const fields=invite?`<p>Enter both details for the same verified student. A pending invitation reserves one of the four teammate places.</p>${cpFields([['email','Registered student email','email',254],['roll','Roll number','text',64]])}`:cpFields([['job','Team role','text',80]]);
    return openModal(invite?'Invite a student':'Team role',cpForm(`<input type="hidden" name="action" value="${action}"><input type="hidden" name="uid" value="${uid}">${fields}`,`d=>cpTeamForm(${id},d)`,invite?'Send invitation':'Save role'))
  }
  try{await cpTeamForm(id,body)}catch(e){evError(e)}
}
async function cpTeamForm(id,d){
  await cpPost('team/'+id,d);closeModal();
  delete state.user.studentTeams;
  render();toast(({invite:'Invitation sent.',accept:'You joined the team.',remove:'Team updated.',role:'Role saved.'})[d.action])
}
function sbUpgradeAnalysis(raw){
  const source=String(raw||'').trim();if(!source)return {recommendation:'',strengths:'',gaps:'',source:''};
  const blocks={};let key='other';
  for(const line of source.split(/\r?\n/)){
    const m=line.match(/^\s*(?:[-#*]+\s*)?(Recommendation|Performance Summary|Demonstrated Strengths|Evidence Gaps)\s*[:：]\s*(.*)$/i);
    if(m){key=m[1].toLowerCase();blocks[key]=m[2]+'\n'}else blocks[key]=(blocks[key]||'')+line+'\n';
  }
  return {recommendation:(blocks.recommendation||'').trim(),strengths:(blocks['demonstrated strengths']||'').trim(),gaps:(blocks['evidence gaps']||'').trim(),source};
}
function sbUpgradeProgress(data){
  const e=data.eligibility||{},s=String(data.request?.status||'').toUpperCase(),approved=['AWAITING_ACCEPTANCE','ACCEPTED'].includes(s);
  const submitted=approved||s==='PENDING',official=!!(e.officialQualified||e.eligible||submitted),demo=!!(data.demoReady||official);
  const statuses=[demo?'Complete':'Required',official?'Complete':'Pending',submitted?'Submitted':e.eligible?'Ready to request':'Pending',approved?'Approved':s==='PENDING'?'In review':'Pending',s==='ACCEPTED'?'Activated':s==='AWAITING_ACCEPTANCE'?'Action required':'Pending'];
  const next=s==='ACCEPTED'?-1:s==='AWAITING_ACCEPTANCE'?4:s==='PENDING'?3:!demo?0:!official?1:2;
  return statuses.map((status,i)=>({label:['Demo assessment','Official assessment','Request access','Admin approval','Activate access'][i],status,i,next:next===i,done:['Complete','Submitted','Approved','Activated'].includes(status)}));
}
function sbUpgradeMarkup(data){
  const req=data.request||{},m=data.performance||{},e=data.eligibility||{},s=String(req.status||'').toUpperCase(),active=['PENDING','AWAITING_ACCEPTANCE','ACCEPTED'].includes(s),eligible=!!e.eligible,a=sbUpgradeAnalysis(req.ai_analysis);
  const headline=s==='PENDING'?'Request under review':s==='AWAITING_ACCEPTANCE'?'Your approval is ready':s==='ACCEPTED'?'Entrepreneur access activated':eligible?'Ready to request access':s==='EXPIRED'?'Complete a new validation cycle':s==='DECLINED'?'Start a new validation cycle':s==='REJECTED'||s==='MODIFY'?'Additional evidence required':'Build your readiness record';
  const tone=s==='ACCEPTED'||eligible&&!active?'success':s==='PENDING'||s==='AWAITING_ACCEPTANCE'?'info':'warning';
  const badge=s==='PENDING'?'In review':s==='AWAITING_ACCEPTANCE'?'Awaiting acceptance':s==='ACCEPTED'?'Accepted':eligible?'Eligible':s==='EXPIRED'?'Expired':s==='DECLINED'?'Declined':s==='REJECTED'?'Rejected':s==='MODIFY'?'Changes requested':'Not eligible';
  const action=s==='AWAITING_ACCEPTANCE'?cpButton('Review approval','sbShowUpgradeApproval()','primary'):active?'':eligible?cpButton(s==='REJECTED'?'Request review again':'Request entrepreneur access','cpRequestUpgrade(this)','primary'):'<button class="btn primary sm" data-goto="validation">Continue validation</button>';
  const explanation=s==='PENDING'?'An administrator is reviewing your recorded performance.':s==='AWAITING_ACCEPTANCE'?'Review and accept before '+(req.expires_at?evDate(req.expires_at):'the 24-hour acceptance window closes')+'.':s==='ACCEPTED'?'Your role upgrade has been accepted.':e.reason||'Complete the required validation steps.';
  return `<div class="page-header"><div><h1>Entrepreneur access</h1><p>Track your upgrade eligibility and next steps.</p></div>${cpButton('Refresh','render()')}</div>
  <div class="sb-upgrade-layout"><section class="panel sb-upgrade-hero"><div class="sb-upgrade-hero-main"><span class="sb-status" data-tone="${tone}">${badge}</span><h2>${esc(headline)}</h2><p>${esc(explanation)}</p>${active&&s!=='ACCEPTED'&&!e.eligible&&e.reason?`<small>Current validation: ${esc(e.reason)}</small>`:''}<div class="ev-actions">${action}</div></div><div class="sb-upgrade-score"><small>Latest recorded official score</small><strong>${e.score==null?'—':Number(e.score)+'/100'}</strong><span>Qualification target ${data.target??'—'}/100</span><progress max="100" value="${Number(e.score)||0}"></progress></div></section>
  <section class="panel sb-upgrade-progress"><div class="sb-settings-head"><h2>Upgrade progress</h2></div><ol>${sbUpgradeProgress(data).map(r=>`<li class="${r.done?'done':r.next?'current':''}"><span class="sb-upgrade-dot">${r.done?iconSvg('check'):r.i+1}</span><div><b>${r.label}</b><small>${r.next&&!r.done?'Next · ':''}${r.status}</small></div></li>`).join('')}</ol></section>
  <section class="panel sb-upgrade-performance"><div class="sb-settings-head"><div><h2>Performance overview</h2><p>Last three finalized official assessments</p></div>${cpLink('View history','assessment-history')}</div><div class="sb-upgrade-metrics">${[['Best score',m.bestScore==null?'—':m.bestScore+'/100'],['Average score',m.averageScore==null?'—':m.averageScore+'/100'],['Assessments',m.reportCount??0]].map(([label,value])=>`<div><small>${label}</small><strong>${esc(value)}</strong></div>`).join('')}</div><details><summary>Other activity</summary><div class="sb-upgrade-extra">${[['Strong reports (90+)',m.strongReports],['My ideas',m.ideas],['Group updates',m.teamContributions],['Joined teams',m.joinedTeams],['Pending review',m.pendingReview]].map(([k,v])=>`<span>${k}<b>${esc(v??0)}</b></span>`).join('')}</div></details></section>
  <section class="panel sb-upgrade-ai"><div class="sb-settings-head"><div><h2>AI readiness</h2><p>Advisory summary from the latest access request, not the current eligibility decision.</p></div>${a.recommendation?`<span class="sb-status" data-tone="${/^READY$/i.test(a.recommendation)?'success':'info'}">${esc(a.recommendation)}</span>`:''}</div>${a.source?`<div class="sb-upgrade-insights">${[['Demonstrated strengths',a.strengths,'success'],['Evidence gaps',a.gaps,'warning']].filter(x=>x[1]).map(([title,body,tone])=>`<div><h3><span class="sb-status" data-tone="${tone}">${esc(title)}</span></h3><p>${esc(body)}</p></div>`).join('')}</div><details><summary>Full original AI summary</summary><p class="sb-upgrade-original">${esc(a.source)}</p></details>`:'<p>No AI performance summary yet. It is prepared when you request access.</p>'}</section>
  <section class="panel sb-upgrade-decision"><div class="sb-settings-head"><h2>Latest access decision</h2>${req.id&&['REJECTED','MODIFY','DECLINED','EXPIRED','ACCEPTED','AWAITING_ACCEPTANCE'].includes(s)?`<a class="btn secondary sm" href="${API}/campus/upgrade-report/${Number(req.id)}">Download decision report</a>`:''}</div>${req.id?`<div class="sb-upgrade-decision-row"><div><b>${esc(s.replaceAll('_',' '))}</b><p>${evDate(req.reviewed_at||req.created)}</p></div><p>${esc(req.decision_reason||'No administrator note.')}</p></div>`:'<p>No access request submitted.</p>'}${(data.history||[]).length>1?`<details><summary>Previous decisions</summary>${data.history.slice(1).map(h=>`<div class="sb-upgrade-decision-row"><div><b>${esc(h.status)}</b><p>${evDate(h.created)}</p></div><p>${esc(h.decision_reason||'')}</p></div>`).join('')}</details>`:''}</section></div>`;
}
function campusUpgrade(){return evMount(async host=>{const data=await cpGet('upgrade');if(host.isConnected===false)return;host.innerHTML=sbUpgradeMarkup(data);})}
async function cpRequestUpgrade(btn){
  btn.disabled=true;const label=btn.textContent;btn.textContent='Analyzing performance…';
  try{await cpPost('upgrade',{});toast('Request sent to the administrator for review.');render()}
  catch(e){evError(e);btn.disabled=false;btn.textContent=label}
}
async function cpChat(h,teams){return sbStudentChat(h,teams)}
function cpSend(d,f){return f.sendChat(f)}
const cpCriteria=['Originality','Problem validation','Technical feasibility','Customer validation','Business feasibility'];
const cpDownload=id=>`<a class="btn secondary sm" href="${API}/campus/report/${Number(id)}">Download PDF</a>`;
const cpStatus=s=>`<span class="cp-status" data-status="${esc(s)}">${esc(s)}</span>`;
const cpNotes=notes=>(notes||[]).map(x=>`<p><b>${esc(x.action_name)}</b> · ${esc(x.note)}</p>`).join('');
function band(n,t){return n>=80?'good':n>=70?'fair':n>=50?'work':'early'}
function guidance(x,previous){
 if(!Array.isArray(x.marks))return '';
 return `<details class="coach"><summary>How the score was calculated · ${20-x.score} points deducted</summary>
 ${previous?`<p>Previous ${previous.score}/20 · Change ${x.score-previous.score>0?'+':''}${x.score-previous.score}</p>`:''}
 ${x.evidenceType?`<p><b>Evidence type</b> · ${esc(x.evidenceType)}</p>`:''}
 <p><b>Strengths</b> · ${esc(x.strengths)}</p>
 <ul>${x.marks.map(m=>`<li><b>${esc(m.criterion)} · ${m.points}/5</b> (−${5-m.points})<br>${esc(m.why)}${m.considered?`<br><small>Evidence considered: ${esc(m.considered)}<br>Missing: ${esc(m.missing)}<br>Target: ${esc(m.target)}<br>Next action: ${esc(m.action)}</small>`:''}</li>`).join('')}</ul>
 <p><b>Missing evidence</b> · ${esc(x.missing)}</p>
 <b>Steps for your next submission</b><ol>${x.steps.map(v=>`<li>${esc(String(v).replace(/^(?:\s*(?:step\s+)?\d{1,2}[.):]\s+)+/i,''))}</li>`).join('')||'<li>No scoring deductions to address.</li>'}</ol>
 ${x.tools?.length?`<p><b>Tools and resources</b> · ${esc(x.tools.join(' · '))}</p>`:''}${x.targets?.length?`<b>Interim milestones</b><ul>${x.targets.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:''}</details>`
}
function cpParts(parts,threshold=80,prior=[]){
  return parts.map((x,i)=>`<div class="cp-part" data-band="${band(x.score*5,threshold)}"><div><b>${iconSvg("clipboard")} ${esc(x.name)}</b><strong>${x.score}/20</strong></div><progress max="20" value="${x.score}"></progress>${x.reason?`<p>${esc(x.reason)}</p><small>Next step · ${esc(x.next)}</small>`:''}${x.sourceMapping?`<small>Source: ${x.sourceMapping.manual?'Manual answer · ':''}${x.sourceMapping.pdfPage?'PDF page '+Number(x.sourceMapping.pdfPage)+' · ':''}${x.sourceMapping.pdfQuote?'PDF text excerpt':''}${!x.sourceMapping.manual&&!x.sourceMapping.pdfPage&&!x.sourceMapping.pdfQuote?'No mapped evidence':''}</small>`:''}${guidance(x,prior[i])}</div>`).join('')
}
function cpHistory(r,i,all){
  const prev=all[i+1],diff=prev?r.total-prev.total:0;
  const t=r.outcome.threshold||(r.project<0?80:90),pending=!['SCORED','CLEARED'].includes(r.decision);
  const status=pending?'Needs review · '+r.decision:r.total>=t?'Threshold met':r.total>=t-20?'Minor improvements':r.total>=t-40?'Major improvements':'Early development';
  const sorted=[...r.outcome.parts].sort((a,b)=>a.score-b.score);
  return `<details ${i?'':'open'}><summary>Assessment ${r.version||all.length-i} · ${r.total}/100 · ${esc(status)} · ${evDate(r.created)}</summary>
  <div class="sb-result" data-band="${pending?'fair':band(r.total,t)}"><strong>${r.total}/100</strong> ${esc(status)} · Target ${t} · ${Math.max(0,t-r.total)} points needed ${prev?' · Change '+(diff>0?'+':'')+diff:''}</div>
  <p>${esc(r.outcome.summary||'')}</p>
  <details><summary>Original validation targets</summary><p>${esc(sbCleanPlan(r.challenge))}</p></details>
  <div class="sb-parts">${cpParts(r.outcome.parts,t,r.outcome.priorScores)}</div>${sbAuthenticity(r.outcome)}
  <details><summary>Improvement priorities</summary><ol>${sorted.filter(x=>x.score<20).map(x=>`<li><b>${esc(x.name)}</b> · ${esc(x.next)}</li>`).join('')}</ol></details>
  ${cpNotes(r.notes)}<div class="ev-actions">${cpDownload(r.id)}${r.hasPdf?`<a class="btn secondary sm" href="${API}/campus/evidence/${Number(r.id)}">Evidence PDF</a>`:''}${!i&&r.decision!=='APPEAL'&&(!r.project||r.project>0||state.user.role==='STUDENT')?cpButton('Appeal',`cpDecision(${r.id},'APPEAL')`):''}</div></details>`
}
function campusValidation(){return evMount(async h=>{
  const {projects}=await cpGet('projects');
  window.sbAssessmentPolicy=await cpGet('assessment-settings');
  h.plans=projects;h.innerHTML=`<div class="page-header"><h1>${studioIcon('ai')}Validation center</h1><div class="ev-actions sb-validation-actions">${projects.filter(x=>x.project<0).length>1?`<select class="input" aria-label="Choose project" data-validation-project><option value="all">All projects</option>${projects.filter(x=>x.project<0).map(x=>`<option value="${Number(x.project)}">${esc(x.title)}</option>`).join('')}</select>`: ''}${cpButton('Validation Guide','sbValidationGuide(this)')}${cpButton('Refresh','render()')}</div></div>
    ${projects.length?'':`<section class="panel">Start with a saved idea or startup. ${state.user.role==='STUDENT'?cpLink('My ideas','mine'):cpLink('My startup','mystartup')}</section>`}
    ${projects.map(x=>x.project<0?sbSimpleValidation(x):`<section class="panel cp-project"><div class="ev-row"><h2>${esc(x.title)}</h2>${cpButton(x.project<0?'Test demo':x.history.length?'Test again':'Generate challenges',`cpChallenge(${x.project},this)`,'primary')}</div>
    ${x.origin?`<details><summary>Student project and previous reports</summary><p>${esc(x.origin.details)}</p><p>${esc(x.origin.skills)}</p>${x.studentHistory.map(cpHistory).join('')}</details>`:''}
    ${x.project<0?sbAssessmentModes(x):''}<div class="cp-plan" data-project="${Number(x.project)}">${x.plan?cpButton('Continue saved challenge',`cpChallenge(${x.project},this,true)`):''}</div>${sbValidationInsights(x.history)}${x.history.slice(0,3).map(cpHistory).join('')}
    ${x.practice?.length?`<details><summary>Demo reports · ${x.practice.length} · Excluded from eligibility</summary>${x.practice.slice(0,3).map(d=>`<details><summary>DEMO · ${evDate(d.created)} · ${d.outcome.total}/100</summary><p><b>Practice only — not an official assessment.</b> This score is excluded from upgrades and official approvals.</p><p>${esc(d.outcome.level||'')}</p><p>${esc(d.outcome.summary)}</p>${cpParts(d.outcome.parts,d.outcome.threshold,d.outcome.priorScores)}${sbAuthenticity(d.outcome)}<a class="btn secondary" href="${API}/campus/practice/${Number(d.id)}">Download demo PDF</a></details>`).join('')}</details>`:''}</section>`).join('')}`;
  const picker=h.querySelector("[data-validation-project]");if(picker)picker.onchange=()=>h.querySelectorAll(".cp-project").forEach(card=>{card.hidden=picker.value!=="all"&&Number(card.querySelector(".cp-plan")?.dataset.project)!==Number(picker.value)});
  sbDemoClock(h);
})}
async function cpChallenge(id,btn,resume=false){
  const host=btn.closest('.cp-project').querySelector('.cp-plan');
  if(host.querySelector('form')){host.hidden=false;host.scrollIntoView({block:'nearest'});return;}
  host.hidden=false;sbEnterAssessment(host);btn.disabled=true;host.innerHTML=`<p>Preparing your objectives…</p><button type="button" class="btn secondary" onclick="sbLeaveAssessment(this.closest('.cp-plan'))">Back</button>`;
  try{
    const project=host.closest('.ev').plans.find(x=>Number(x.project)===Number(id));
    const r=await cpPost('challenge/'+id,{});if(!host.isConnected)return;if(!r?.plan)throw Error('No objectives received. Try again.');if(project)project.plan=r.plan;
    const objectives=String(r.plan).split(/\n/).filter(x=>/^\s*[1-5][.)]/.test(x));
    const draftKey='sb-validation-draft:'+state.user.id+':'+id;
    const formTitle=id<0?'Demo Validation':'Validation';
    host.innerHTML=`<section class="sb-writing-workspace"><div class="sb-writing-header"><div><h3>${formTitle}</h3><p>Describe your own actual work for this specific startup and objective. Team reports are visible to accepted members; do not include personal or confidential information.</p></div><button type="button" class="btn secondary sm" data-work-close>Back to Validation Center</button></div><div class="sb-writing-progress"><span data-work-progress>0 of 5 completed</span><span data-work-draft>Draft</span></div><progress max="5" value="0"></progress><div class="sb-writing-tabs" role="tablist" aria-label="Validation stages">${cpCriteria.map((k,i)=>`<button type="button" role="tab" data-stage="${i}" aria-selected="false"><span>${i+1}</span>${esc(k)}</button>`).join('')}</div><form class="sb-writing-form" novalidate>${id<0?'<input type="hidden" name="mode" value="demo">':'<label>Assessment type<select class="input" name="mode"><option value="actual">Official Assessment</option><option value="demo">Demo Validation</option></select></label>'}<input type="hidden" name="plan"><div data-work-edit>${cpCriteria.map((k,i)=>`<section class="sb-writing-stage" data-stage-panel="${i}" hidden><div class="sb-writing-title"><h3>${i+1}. ${esc(k)}</h3><span>20 marks</span></div><div class="sb-writing-objective"><b>Objective</b><p>${esc((objectives[i]||r.plan).replace(/^\s*[1-5][.)]\s*/,''))}</p></div><div class="sb-writing-label"><label for="sb-answer-${id}-${i}">Your findings and results</label><button type="button" class="btn secondary sm" data-work-expand>Expand editor</button>${id<0?`<button type="button" class="btn secondary sm" data-reuse="${i}">Reuse previous answer</button>`: ''}</div><textarea id="sb-answer-${id}-${i}" class="input" name="${esc(k)}" maxlength="6000" required placeholder="Describe your work, observations, results and conclusion…"></textarea><div class="sb-writing-count" data-count="${i}"></div></section>`).join('')}</div><section data-work-review hidden></section><div class="cp-error" role="alert"></div><div class="sb-writing-footer"><button type="button" class="btn secondary" data-work-prev>Previous</button><button type="button" class="btn primary" data-work-next>Next stage</button><button type="submit" class="btn primary" hidden>${id<0?'Submit Demo Validation':'Submit assessment'}</button></div></form></section>`;
    const ws=host.querySelector('.sb-writing-workspace'),f=ws.querySelector('form');f.elements.plan.value=r.plan;
    let active=0,review=false,expanded=false,sending=false;
    const fields=cpCriteria.map(k=>f.elements[k]);const submit=f.querySelector('[type=submit]'),prev=f.querySelector('[data-work-prev]'),next=f.querySelector('[data-work-next]');
    const revised=id<0&&project?.revisionPlan===r.plan&&Array.isArray(project.revisionAnswers)&&project.revisionAnswers.length===5;
    const locks=new Set(revised?project.revisionLocks||[]:[]);
    if(revised)fields.forEach((el,i)=>el.value=project.revisionAnswers[i]||'');
    try{const d=JSON.parse(localStorage.getItem(draftKey)||'null');if(d&&Array.isArray(d.answers)&&(!revised||!d.plan||d.plan===r.plan&&(!d.revisionVersion||d.revisionVersion===JSON.stringify(project.revisionAnswers)))){fields.forEach((el,i)=>{if(!locks.has(i))el.value=String(d.answers[i]||'').slice(0,6000)});if(f.elements.mode.tagName==='SELECT'&&['actual','demo'].includes(d.mode))f.elements.mode.value=d.mode;}}catch{}
    locks.forEach(i=>{fields[i].value=project.revisionAnswers[i];fields[i].readOnly=true;ws.querySelector('[data-reuse="'+i+'"]')?.remove();});
    if(revised){const first=fields.findIndex((_,i)=>!locks.has(i));if(first>=0)active=first;ws.querySelectorAll('.sb-writing-title span').forEach((el,i)=>{const n=project.revisionOutcome?.parts?.[i]?.score;if(n!=null){el.textContent=n+'/20 · '+(locks.has(i)?'Locked':'Previous');el.classList.add(locks.has(i)?'sb-tone-good':'sb-tone-warning');}});}
    function save(){try{localStorage.setItem(draftKey,JSON.stringify({answers:fields.map(x=>x.value),mode:f.elements.mode.value,plan:r.plan,revisionVersion:JSON.stringify(project?.revisionAnswers||[])}));ws.querySelector('[data-work-draft]').textContent='Draft saved';}catch{ws.querySelector('[data-work-draft]').textContent='Draft available in this form';}}
    function show(){const complete=fields.map(x=>!!x.value.trim());ws.querySelector('progress').value=complete.filter(Boolean).length;ws.querySelector('[data-work-progress]').textContent=complete.filter(Boolean).length+' of 5 completed';ws.querySelectorAll('[data-stage]').forEach((b,i)=>{b.setAttribute('aria-selected',String(!review&&i===active));b.querySelector('span').textContent=locks.has(i)?'🔒':complete[i]?'✓':i+1;b.classList.toggle('complete',complete[i]);b.disabled=sending;});fields.forEach((x,i)=>{ws.querySelector('[data-stage-panel="'+i+'"]').hidden=review||i!==active;ws.querySelector('[data-count="'+i+'"]').textContent=(x.value.trim()?x.value.trim().split(/\s+/).length:0)+' words · '+x.value.length+'/6000 characters';});f.querySelector('[data-work-edit]').hidden=review;const rv=f.querySelector('[data-work-review]');rv.hidden=!review;if(review)rv.innerHTML='<h3>Review your answers</h3>'+fields.map((x,i)=>`<article><div><b>${i+1}. ${esc(cpCriteria[i])}</b>${locks.has(i)?'<span class="sb-tone-good">Locked</span>':`<button type="button" class="btn secondary sm" data-edit="${i}">Edit</button>`}</div><p>${esc(x.value)}</p></article>`).join('');rv.querySelectorAll('[data-edit]').forEach(b=>{b.disabled=sending;b.onclick=()=>{if(!sending){review=false;active=Number(b.dataset.edit);show();}}});prev.hidden=!review&&active===0;prev.disabled=sending;next.hidden=review;next.disabled=sending;next.textContent=active===4?'Review submission':'Next stage';submit.hidden=!review;submit.disabled=sending||!complete.every(Boolean);}
    ws.querySelectorAll('[data-reuse]').forEach(b=>b.onclick=async()=>{
      const i=Number(b.dataset.reuse),latest=project?.practice?.[0]||(project?.owner!==false?project?.history?.[0]:null);
      if(!latest){toast('No previous assessment available.');return;}
      if(fields[i].value.trim()&&!confirm('Replace this answer with the previous submission?'))return;
      b.disabled=true;try{
        const report=await cpGet('assessment-history/'+(project?.practice?.[0]?'demo':'official')+'/'+Number(latest.id));
        if(!host.isConnected)return;
        if(report.mine===false)throw Error('Only your own previous answers can be reused.');
        if(!report.answers?.[i])throw Error('The previous answer snapshot is unavailable.');
        fields[i].value=report.answers[i];save();show();toast('Previous answer copied into your draft.');
      }catch(err){toast(err.message);}finally{b.disabled=false;}
    });
    fields.forEach(el=>el.addEventListener('input',()=>{save();show();}));f.elements.mode.addEventListener('change',save);
    ws.querySelectorAll('[data-stage]').forEach(b=>b.onclick=()=>{review=false;active=Number(b.dataset.stage);show();});
    prev.onclick=()=>{if(review){review=false;active=4;}else active=Math.max(0,active-1);show();};
    next.onclick=()=>{if(active<4)active++;else{const missing=fields.findIndex(x=>!x.value.trim());if(missing>=0){active=missing;f.querySelector('.cp-error').textContent='Complete all five stages before submitting.';}else{review=true;f.querySelector('.cp-error').textContent='';}}show();};
    function collapse(){expanded=false;ws.classList.remove('sb-writing-expanded');ws.querySelectorAll('[data-work-expand]').forEach(b=>b.textContent='Expand editor');}
    ws.querySelectorAll('[data-work-expand]').forEach(b=>b.onclick=()=>{if(expanded)collapse();else{expanded=true;ws.classList.add('sb-writing-expanded');ws.querySelectorAll('[data-work-expand]').forEach(x=>x.textContent='Exit full screen');}});
    ws.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded)collapse();});
    ws.querySelector('[data-work-close]').onclick=()=>{if(sending)return;save();collapse();if(id<0)sbLeaveAssessment(host);else host.hidden=true;};
    f.onsubmit=async e=>{e.preventDefault();if(sending)return;const missing=fields.findIndex(x=>!x.value.trim());if(missing>=0){review=false;active=missing;show();return;}if(!review){review=true;show();return;}save();sending=true;fields.forEach(el=>el.readOnly=true);show();f.querySelector('.cp-error').textContent='';try{await cpEvaluate(id,Object.fromEntries(new FormData(f)),f);if(f.dataset.completed==='true')try{localStorage.removeItem(draftKey)}catch{}}catch(err){f.querySelector('.cp-error').textContent=err.message;}finally{sending=false;fields.forEach((el,i)=>el.readOnly=locks.has(i));submit.textContent=id<0?'Submit Demo Validation':'Submit assessment';show();}};
    show();host.scrollIntoView({block:'nearest'});
  }catch(e){host.innerHTML=`<p>${esc(e.message)}</p><button class="btn secondary" onclick="sbLeaveAssessment(this.closest('.cp-plan'))">Back</button>`;}finally{btn.disabled=false;}
}
async function cpEvaluate(id,d,f){
  if(cpCriteria.some(k=>!String(d[k]||'').trim()))throw Error('Complete all five validation stages.');
  const owner=state.user;
  const {job}=await cpPost('jobs/'+id,d);
  const button=f.querySelector('button[type=submit],button:not([type])');
  const until=Date.now()+210000;
  for(let delay=800;Date.now()<until;delay=Math.min(4000,delay*1.5)){
    button.textContent='Evaluating… Your data is retained in this form.';
    await new Promise(resolve=>setTimeout(resolve,delay));
    if(owner!==state.user||!f.isConnected)return;
    const result=await cpGet('jobs/'+job);
    if(owner!==state.user||!f.isConnected)return;
    if(result.status==='failed')throw Error(result.message);
    if(result.status==='complete'){f.dataset.completed='true';if(id<0&&d.mode==='demo')try{localStorage.removeItem('sb-validation-draft:'+owner.id+':'+id)}catch{}render();toast(d.mode==='demo'?'Demo saved in Assessment history.':'Readiness report saved.');return}
  }
  throw Error('Check your report history before resubmitting.')
}
function campusPublished(id){return evMount(async h=>{
  if(state.startups.find(s=>s.id==id)?.masked){h.innerHTML='<p>Private report hidden until the founder accepts your request.</p>';return}
  const r=await cpGet('published/'+id),latest=r.reports[0];
  h.innerHTML=latest?`<section class="panel"><h2>Startup readiness · ${latest.total}/100</h2><p>Score history, latest first · ${r.reports.map(x=>x.total).join(' / ')}</p>
    <p>${esc(r.team.map(x=>x.name+" · "+x.job).join(' · '))}</p>${cpParts(latest.outcome,90)}${cpDownload(latest.id)}</section>`:'';
})}
function cpDecision(id,action){
  openModal(action==='APPEAL'?'Appeal evaluation':action==='CLEARED'?'Clear for originality review':'Request changes',cpForm(`<input type="hidden" name="action" value="${action}">`+cpFields([['reason','Reason','area',1200]])+(action==='APPEAL'?'':assistBox('validation',id,action)),`d=>cpUpdate('decision/${id}',d)`,'Submit'))
}
async function cpUpdate(path,d){try{await cpPost(path,d);closeModal();render()}catch(e){evError(e)}}
function sbRequestExtension(){
 openModal('Request additional attempts',`<p>Explain why you need additional Official attempts and what you improved. An administrator can grant up to three per request.</p>${cpForm(cpFields([['reason','Request reason','area',1500]]),'d=>sbSendExtension(d)','Submit request')}`);
}
async function sbSendExtension(d){await cpPost('attempt-extension',d);closeModal();toast('Extension request submitted');render();}
function sbExtensionReview(id){
 openModal('Review attempt extension',cpForm(`<label>Decision<select class="input" name="action"><option value="APPROVE">Approve</option><option value="REJECT">Reject</option></select></label><label>Additional attempts (1–3)<select class="input" name="granted"><option>1</option><option>2</option><option>3</option></select></label><label>Decision reason<textarea class="input" name="reason" maxlength="1200" required></textarea></label>`,'d=>sbDecideExtension('+id+',d)','Save decision'));
}
async function sbDecideExtension(id,d){await cpPost('admin/attempt-extensions/'+id,d);closeModal();toast('Decision saved');render();}
function sbExtensionList(rows){
 return `<details class="panel" ${rows.some(r=>r.status==='PENDING')?'open':''}><summary>Official attempt extensions · ${rows.filter(r=>r.status==='PENDING').length} pending</summary>${rows.map(r=>`<div class="cp-part"><b>${esc(r.name)} · ${cpStatus(r.status)}</b><p>Best Official: ${esc(r.best??'—')}/100</p><p>${esc(r.reason)}</p>${r.decision?`<p>Decision: ${esc(r.decision)} · ${Number(r.granted)} attempts</p>`:''}${r.status==='PENDING'?cpButton('Review request','sbExtensionReview('+Number(r.id)+')'):''}</div>`).join('')||'<p>No extension requests.</p>'}</details>`;
}
function campusAdmin(view){return evMount(async h=>{
  const {tests,mail}=await cpGet('admin');
  const upgrades=await cpGet('admin/upgrades').catch(()=>[]);const extensions=await cpGet('admin/attempt-extensions').catch(()=>[]);
  window.sbAdminUpgradeRecords=upgrades;
  const seen=new Set();
  h.innerHTML=`<div class="page-header"><h1>Validation review</h1>${cpButton('Validation Settings','sbEditAssessmentSettings()')}${cpButton('Refresh','render()')}</div>
  <section class="panel sb-upgrade-requests"><h2>Entrepreneur access requests</h2>${upgrades.filter(r=>r.status==='PENDING').map(r=>`<div class="sb-upgrade-row"><div class="sb-upgrade-identity"><strong>${esc(r.name)}</strong><small>Request #${Number(r.id)}</small></div><div class="sb-upgrade-actions"><button class="btn secondary" onclick="sbReviewUpgrade(${Number(r.id)})">Review application</button><button class="btn secondary" onclick="adminUpgradeDecision(${Number(r.id)},'MODIFY')">Request changes</button><button class="btn danger" onclick="adminUpgradeDecision(${Number(r.id)},'REJECT')">Reject</button><button class="btn primary" onclick="adminUpgradeDecision(${Number(r.id)},'APPROVE')">Approve</button></div></div>`).join('')||'<p>No pending requests.</p>'}</section>
  ${sbExtensionList(extensions)}<details class="panel"><summary>Email delivery · last ${mail.length}</summary>${mail.map(m=>`<div class="ev-row">#${m.id} · ${evDate(m.created)} ${cpStatus(m.delivery)}${['FAILED','DISABLED'].includes(m.delivery)?cpButton('Retry',`cpUpdate('retry/${m.id}',{})`):''}</div>`).join('')}</details>
  <p>Clearing evidence leaves the score unchanged. Students must meet the configured overall and stage minimums, relevance and evidence requirements before requesting access. Authorship alone never affects marks. Founders need 90/100 and originality approval.</p>
  ${sbGroupReviews(tests,t=>String(t.author)+':'+String(t.project),t=>{
    const old=seen.has(t.project);seen.add(t.project);
    const outcome=JSON.parse(t.outcome),brief=JSON.parse(t.brief),evidence=JSON.parse(t.evidence);
    return `<details class="panel cp-project"><summary>${esc(brief.Name||brief[0])} · ${esc(t.name)} · ${t.total}/100 · ${cpStatus(t.decision)} ${old?'Earlier version':''}</summary>
    <small>Report #${t.id} · ${evDate(t.created)}</small><p>${esc(t.challenge)}</p>
    <details><summary>Submitted evidence</summary>${evidence.map((x,i)=>`<b>${cpCriteria[i]||'PDF extract'}</b><p>${esc(x)}</p>`).join('')}</details>
    ${outcome.duplicate?'<p>Matching evidence found on another project.</p>':''}${cpParts(outcome.parts,t.project<0?80:90,outcome.priorScores)}${sbAuthenticity(outcome)}${cpNotes(t.notes)}
    <div class="ev-actions">${cpDownload(t.id)}${t.hasPdf?`<a class="btn secondary sm" href="${API}/campus/evidence/${Number(t.id)}">Evidence PDF</a>`:''}${old?'':cpButton('Clear',`cpDecision(${t.id},'CLEARED')`)+cpButton('Request changes',`cpDecision(${t.id},'MODIFY')`)}</div></details>`
  },t=>`${esc(t.name)} · ${esc(JSON.parse(t.brief).Name||JSON.parse(t.brief)[0])} · ${t.total}/100 · ${cpStatus(t.decision)}`)||'<p>No results submitted yet.</p>'}`
})}


function portraitIcon(v){
  return /^data:image\/jpeg;base64,/i.test(v||'')?'<img class="sb-face" src="'+esc(v)+'" alt="">':'';
}
document.addEventListener?.('input',event=>{
  const input=event.target;
  if(!input.matches?.('[data-check-title]'))return;
  clearTimeout(input.nameTimer);
  input.setCustomValidity('');
  input.nameFeedback?.remove();input.removeAttribute('aria-invalid');
  const box=document.createElement('div'),name=input.value.trim();
  input.nameFeedback=box;
  if(name.length<2)return;
  box.className='name-feedback';
  box.setAttribute('role','status');
  input.after(box);
  async function lookup(suggest){
    box.dataset.availability='checking';box.textContent=suggest?'Finding alternatives…':'Checking availability…';
    const f=input.form?.elements||{};
    try{
      const {status,options}=await cpPost('title',{name,project:String(Number(input.dataset.checkTitle)||0),suggest:suggest?'yes':'no',context:[f.industry,f.sector,f.details,f.solution].map(e=>e?.value||'').join(' ').slice(0,900)});
      if(!box.isConnected)return;
      input.setCustomValidity(status==='taken'?'Choose a different name.':'');
      input.setAttribute('aria-invalid',String(status==='taken'));box.dataset.availability=status;box.dataset.band=status==='taken'?'early':status==='similar'?'fair':'good';
      box.textContent=status==='taken'?'Name already taken.':status==='similar'?'Similar name found. Check your spelling.':'Name available';
      const button=(label,click)=>{
        const b=document.createElement('button');
        b.type='button';b.className='btn secondary sm';b.textContent=label;
        b.onclick=e=>{e.preventDefault();click()};box.append(b);
      };
      if(!suggest&&status!=='available')button('Suggest names',()=>lookup(true));
      for(const option of options||[])button(option,()=>{input.value=option;input.dispatchEvent(new Event('input',{bubbles:true}));input.focus()});
    }catch{box.dataset.availability='error';box.textContent='Check unavailable. Names are checked again when saved.'}
  }
  input.nameTimer=setTimeout(()=>lookup(false),450);
});

function assistBox(kind,ref,intent){
  return `<div class="ai-assist" ${intent==='SELECT'?'hidden':''} data-case="${kind}" data-ref="${esc(String(ref))}" data-intent="${esc(intent)}">
    <button type="button" onclick="draftReason(this.parentElement)">💡 Generate explanation</button>
    <button type="button" hidden onclick="restoreNote(this.parentElement)">Restore my words</button>
    <small role="status" aria-live="polite"></small></div>`
}
function assistField(box){
  return box.parentElement.querySelector('textarea[name=reason],#adminReplyText,#upgrade-decision-reason,#accountReason,textarea[data-id-note]')
}
function restoreNote(box){
  const input=assistField(box);input.value=box.original||'';input.focus()
}
async function draftReason(box){
  const field=assistField(box),note=box.querySelector('small'),button=box.querySelector('button');
  if(!field||button.disabled)return;
  if(box.retryAt>Date.now()){note.textContent='Please wait a few seconds before retrying.';return}
  const {case:kind,ref,intent}=box.dataset;
  const original=field.value,seq=box.sequence=(box.sequence||0)+1;
  if(original!==box.generated)box.original=original;
  note.classList?.remove('error');button.disabled=true;note.textContent='Reviewing the available evidence…';
  try{
    const result=await cpPost('assistant',{kind,ref,intent,note:box.original||''});
    if(!box.isConnected||box.sequence!==seq)return;
    note.textContent=result.recommendation+' · '+result.basis;
    if(field.value===original){
      field.value=box.generated=result.draft;
      button.textContent='💡 Regenerate';button.nextElementSibling.hidden=false;
      note.textContent+=' Review and edit the draft before confirming.';
    }else note.textContent+=' Your edits were kept. Use the bulb to expand them.';
    box.failures=0;
  }catch(e){
    if(box.sequence===seq){
      const seconds=Math.min(60,5*2**(box.failures||0));box.failures=(box.failures||0)+1;
      box.retryAt=Date.now()+seconds*1000;
      note.classList?.add('error');
      note.textContent=(e.message||'AI unavailable.')+' Your entry was kept. Retry in '+seconds+' seconds or write your own response.';
      button.textContent='Retry AI';
      setTimeout(()=>{if(box.isConnected&&box.sequence===seq){button.disabled=false;note.textContent='Your entry was kept. Retry when ready.'}},seconds*1000)
    }
  }
  finally{if(box.sequence===seq&&!(box.retryAt>Date.now()))button.disabled=false}
}

function sbSimpleValidation(x){
 const p={...window.sbAssessmentPolicy,official:x.officialLimit??window.sbAssessmentPolicy.official},d=x.practice?.[0],o=x.history?.[0],owner=x.owner!==false,id=Number(x.project),status=x.demoStatus||{},used=Number(x.officialAttempts||0),qualifying=owner&&d?.eligible?d:null,eligible=!!(qualifying&&used<p.official&&p.officialEnabled&&!x.upgradeFrozen);
 const score=Number(d?.outcome?.total||0),official=Number(o?.total||0);
 let draft=false;try{draft=JSON.parse(localStorage.getItem('sb-validation-draft:'+state.user.id+':'+id)||'null')?.answers?.some(a=>String(a).trim())||false}catch{}
 const reasons=sbEligibilityReasons(d,p,used,qualifying);
 if(x.upgradeFrozen)reasons.push('An entrepreneur access request is active.');
 const ext=x.extension||{};
 const extension=owner&&used>=p.official&&!x.upgradeFrozen?(ext.status==='PENDING'?'<p class="sb-tone-warning">Extension request pending</p>':`<button class="btn secondary sm" onclick="sbRequestExtension()">Request additional attempts</button>${ext.status==='REJECTED'?'<p class="sb-tone-danger">'+esc(ext.decision||'Previous request rejected')+'</p>':''}`):'';
 const pdf=(r,mode)=>r&&Number.isFinite(Number(r.id))?`<a class="btn secondary sm" href="${API}/campus/${mode}/${Number(r.id)}">Download PDF</a>`:'';
 const tone=(r,n)=>!r?'neutral':(!r.flagged&&r.relevancePassed&&n>=p.overall&&r.parts?.length===5&&r.parts?.every((a,i)=>Number(a.score)>=p[['originality','problem','technical','customer','business'][i]]&&!['synthetic','invented','missing'].includes(a.evidenceType)))?'good':n>=p.overall-10?'warning':'danger';

 return `<section class="panel cp-project sb-simple-validation"><h2>${esc(x.title)} <small class="cp-status">${owner?'My idea':'Team project'}</small></h2><div class="sb-validation-overview"><div class="sb-vcards"><article class="sb-vcard"><h3>${owner?'My Demo Validation':'Team Demo Results'}</h3><div class="sb-vscore sb-tone-${tone(d?.outcome,score)}">${d?score+'/100':'Not tested'}</div><progress class="sb-tone-${tone(d?.outcome,score)}" max="100" value="${score}"></progress><div class="sb-vline"><span>Target</span><b>${p.overall}/100</b></div>${owner?`<div class="sb-vline"><span>Remaining attempts</span><b data-demo-left>${status.remaining??'—'}/${p.daily}</b></div><div class="sb-vline"><span>Next attempt</span><b data-demo-time>Checking…</b></div><button class="btn primary" data-demo-start disabled onclick="cpChallenge(${id},this)">Start Demo</button>${draft?`<button class="btn secondary sm" data-demo-resume disabled onclick="cpChallenge(${id},this,true)">Continue saved draft</button>`:''}`:`<p class="sb-tone-info">View only · Owner assessment</p>${pdf(d,'practice')}`}</article><article class="sb-vcard"><h3>${owner?'Official Assessment':'Team Official Results'}</h3><div class="sb-vscore sb-tone-${tone(o?.outcome,official)}">${o?official+'/100':'Not tested'}</div><progress class="sb-tone-${tone(o?.outcome,official)}" max="100" value="${official}"></progress><div class="sb-vline"><span>Latest official score</span><b>${o?official+'/100':'—'}</b></div>${owner?'<div class="sb-vline"><span>Remaining attempts</span><b>'+Math.max(0,p.official-used)+'/'+p.official+'</b></div>':''}<div class="sb-vline"><span>Eligibility</span><b class="sb-tone-${!owner?'info':eligible?'good':'neutral'}">${!owner?'View only':eligible?'Ready':'Locked'}</b></div>${owner?`<button class="btn primary" ${eligible?'':'disabled'} onclick="sbTransferDemo(${Number(qualifying?.id||0)},this)">Start Official</button>${eligible?'':`<details class="sb-v-eligibility"><summary>Why is it locked?</summary><ul>${reasons.map(r=>'<li>'+esc(r)+'</li>').join('')}</ul>${extension}</details>`}`:`<p class="sb-tone-info">Only the idea owner can submit assessments.</p>${pdf(o,'report')}`}</article></div></div><div class="cp-plan" data-project="${id}" hidden></div></section>`;
}
function sbEligibilityReasons(d,p,used,qualifying){
 const reasons=[];if(!p.officialEnabled)reasons.push('Official assessments are paused.');
 if(used>=p.official)reasons.push('No official attempts remaining.');
 if(qualifying)return reasons;
 if(!d)return [...reasons,'Complete a qualifying Demo first.'];
 const o=d.outcome||{},mins=['originality','problem','technical','customer','business'];
 if(Number(o.total)<p.overall)reasons.push('Overall score '+o.total+'/'+p.overall+' required.');
 if(o.flagged)reasons.push('Resolve evidence review flags.');if(o.relevanceVersion!=='context-1')reasons.push('Complete a fresh Demo under the current startup relevance rules.');else if(!o.relevancePassed)reasons.push('All five stages must be directly relevant to this startup.');
 (o.parts||[]).forEach((r,i)=>{if(Number(r.score)<p[mins[i]])reasons.push(r.name+': '+r.score+'/20; minimum '+p[mins[i]]+'/20.');if(['synthetic','invented','missing'].includes(r.evidenceType))reasons.push(r.name+': actual supported evidence required.');});
 if(!d.transferable)reasons.push('This Demo has already been submitted, is outdated, or has no transferable snapshot.');
 if(!reasons.length)reasons.push('Complete a fresh qualifying Demo under the current assessment rules.');
 return reasons;
}
function sbEnterAssessment(host){
 const panel=host.closest('.cp-project'),page=host.closest('.ev');
 if(!panel?.classList.contains('sb-simple-validation'))return;
 page.classList.add('sb-assessment-open');panel.classList.add('sb-assessment-active');host.hidden=false;host.scrollIntoView({block:'start'});
}
function sbLeaveAssessment(host){
 const page=host.closest('.ev');page?.classList.remove('sb-assessment-open');host.closest('.cp-project')?.classList.remove('sb-assessment-active');host.hidden=true;host.innerHTML='';render();
}
function sbStageQuestion(plan,i){return String(plan||'').split(/\n/).filter(x=>/^\s*[1-5][.)]/.test(x))[i]?.replace(/^\s*[1-5][.)]\s*/,'')||String(plan||'Original objective unavailable.');}
function sbDemoClock(h){
 if(!h.querySelector('[data-demo-start]'))return;
 let status=null,deadline=0,reset=0,busy=false,last=0;
 async function refresh(){if(busy)return;busy=true;try{status=await cpGet('demo-status');deadline=Date.now()+1000*Number(status.cooldownSeconds);reset=Date.now()+1000*Number(status.resetSeconds);last=Date.now()}catch{status=null;last=Date.now()}finally{busy=false;paint()}}
 function paint(){const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000)),wait=Math.max(0,Math.ceil((reset-Date.now())/1000)),fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'),ready=status?.enabled&&status.remaining>0&&!seconds;h.querySelectorAll('[data-demo-left]').forEach(e=>e.textContent=status?status.remaining+'/'+status.limit:'—');h.querySelectorAll('[data-demo-time]').forEach(e=>{e.classList.remove('sb-tone-good','sb-tone-warning','sb-tone-danger');e.classList.add(ready?'sb-tone-good':status?.remaining===0?'sb-tone-danger':'sb-tone-warning');e.textContent=!status?'Checking availability':!status.enabled?'Paused':status.remaining<=0?'Reset in '+fmt(wait):seconds?fmt(seconds):'Available now';});h.querySelectorAll('[data-demo-start],[data-demo-resume]').forEach(e=>{e.disabled=!ready||e.closest('.cp-project').querySelector('.cp-plan form')!==null;if(e.hasAttribute('data-demo-start'))e.textContent=ready?'Start Demo':seconds?'Please wait · '+fmt(seconds):'Demo unavailable'});}
 refresh();const timer=setInterval(()=>{if(!h.isConnected){clearInterval(timer);return}paint();if(Date.now()-last>15000||status&&((deadline>Date.now()-1000&&deadline<=Date.now())||(status.remaining<=0&&reset<=Date.now())))refresh()},1000);
}
function sbAssessmentModes(x){const p=window.sbAssessmentPolicy||{daily:5,cooldown:180,window:24,official:3,overall:80,originality:15,problem:15,technical:15,customer:15,business:15,officialEnabled:1},d=x.practice?.[0],used=Number(x.officialAttempts||0),mins=['originality','problem','technical','customer','business'].map(k=>p[k]),eligible=d&&d.transferable&&[4,5].includes(Number(d.outcome?.scoringVersion))&&Number(d.outcome?.total)>=p.overall&&!d.outcome?.flagged&&d.outcome?.parts?.length===5&&d.outcome.parts.every((r,i)=>Number(r.score)>=mins[i])&&used<p.official&&p.officialEnabled;return `<div class="sb-assessment-modes"><div><h3>Demo Validation</h3><p>${p.daily} attempts per ${p.window} hours · ${p.cooldown/60} minute cooldown</p><strong>${d?Number(d.outcome.total)+'/100':'Not tested'}</strong><small>Practice only — not an official assessment</small></div><div><h3>Official Assessment</h3><strong>${Math.max(0,p.official-used)}/${p.official}</strong><p>Overall minimum ${p.overall}/100; all five stage minimums and evidence requirements apply.</p><button class="btn primary" ${eligible?'':'disabled'} onclick="sbTransferDemo(${Number(d?.id||0)},this)">Proceed to Official Assessment</button></div></div>`}

async function sbTransferDemo(id,btn){
 const host=btn.closest('.cp-project').querySelector('.cp-plan');btn.disabled=true;sbEnterAssessment(host);
 host.textContent='Preparing Official Assessment…';
 try{
  const t=await cpGet('practice/'+id+'/transfer');if(!host.isConnected)return;
  const body=t.body;
  host.innerHTML=`<section class="sb-writing-workspace"><div class="sb-writing-header"><h3>Review Official Assessment</h3><button class="btn secondary sm" data-official-back>Back to Validation Center</button></div><p>Review the original answers from your qualifying Demo. They cannot be edited here. An official attempt is used only after a successful assessment.</p><div class="sb-official-review">${cpCriteria.map((k,i)=>`<article><h3>${i+1}. ${esc(k)}</h3><p>${esc(sbStageQuestion(body.plan,i))}</p><div class="sb-original-answer">${esc(body[k]||'')}</div></article>`).join('')}</div><form><div class="cp-error" role="alert"></div><button class="btn primary" type="submit">Submit Official Assessment</button></form></section>`;
  const form=host.querySelector('form'),back=host.querySelector('[data-official-back]');
  back.onclick=()=>sbLeaveAssessment(host);
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');if(b.disabled)return;b.disabled=true;back.disabled=true;try{await cpEvaluate(Number(t.project),body,form);}catch(err){form.querySelector('.cp-error').textContent=err.message;}finally{b.disabled=false;back.disabled=false;b.textContent='Submit Official Assessment';}};
 }catch(e){host.innerHTML=`<p class="cp-error">${esc(e.message)}</p><button class="btn secondary" onclick="sbLeaveAssessment(this.closest('.cp-plan'))">Back</button>`;}finally{btn.disabled=false;}
}
function sbCleanPlan(plan){return String(plan||'').replace(/^Student-friendly validation \(v\d+\)\s*\n?/i,'').replace(/^Validation objectives\s*\n?/i,'');}

// Readiness v5: advisory authenticity.
function sbAuthenticity(outcome){
 const a=outcome?.authenticity;if(!a)return '';
 const concerns=Boolean(outcome.flagged)||(a.categories||[]).some(c=>c.concern);
 const serious=(outcome.parts||[]).some(p=>p.evidenceType==='invented'||(p.marks||[]).some(m=>m.basis==='invented'));
 return `<details class="coach"><summary>Content authenticity analysis · ${esc(a.overall||'inconclusive')}</summary><p class="cp-status" data-status="${serious?'MODIFY':concerns?'REVIEW':'CLEARED'}">${serious?'Serious evidence concerns require review':concerns?'Evidence concerns require review':'No significant evidence concerns identified'}</p><p>${esc(a.limitation||'Authorship indicators alone do not change readiness marks.')}</p>${(a.categories||[]).map(c=>`<div class="cp-part"><b>${esc(c.name)} · ${esc(c.authorship)}</b><p>${esc(c.indicators)}</p><p>Evidence consistency: ${esc(c.consistency)}</p>${c.concern?'<small>Evidence clarification required</small>':''}</div>`).join('')}</details>`;
}
// Approval remains pending until the student explicitly accepts.
async function sbShowUpgradeApproval(){
 if(state.user?.role!=='STUDENT')return;
 try{
  const d=await cpGet('upgrade'),r=d.request;
  if(r?.status!=='AWAITING_ACCEPTANCE'||Number(r.remaining_seconds)<=0||state.user?.role!=='STUDENT')return;
  sbUpgradePopup(r);
 }catch(e){ /* Login remains usable if the approval service is unavailable. */ }
}
function sbUpgradePopup(r){
 const deadline=Date.now()+Number(r.remaining_seconds)*1000;
 openModal('Entrepreneur access approved',`
 <div class="sb-upgrade-content">
  <div class="sb-upgrade-hero">
   <button type="button" class="btn icon-only ghost sb-upgrade-close" aria-label="Close approval" onclick="closeModal()">✕</button>
   <span class="sb-upgrade-badge">● Admin approved</span>
   <h2 id="sbUpgradeTitle">Congratulations! 🎉✨</h2>
   <p>Your Entrepreneur Access application has been approved.</p>
  </div>
  <div class="sb-upgrade-body">
   <div class="sb-upgrade-time"><b>Acceptance time remaining</b><span id="sbUpgradeCountdown" role="timer"></span></div>
   <h3>Before you accept</h3>
   <div class="sb-upgrade-grid">
    <div><b>Account role change</b>Your role will permanently change from Student to Entrepreneur.</div>
    <div><b>Student access</b>Student-only features and Student portal login will be unavailable.</div>
    <div><b>Entrepreneur login</b>Sign in through the Entrepreneur portal using your existing credentials.</div>
    <div><b>Project data preserved</b>Your account data is retained and your idea becomes a private startup draft.</div>
   </div>
   <label class="sb-upgrade-consent"><input type="checkbox" id="sbUpgradeConsent"> I have read the conditions and accept the role change.</label>
   <p id="sbUpgradeError" role="alert"></p>
  </div>
  <div class="sb-upgrade-footer"><small>Closing keeps your Student account active until you accept before the deadline.</small>
   <button type="button" class="btn primary" id="sbUpgradeAccept" disabled>Accept Entrepreneur Access</button>
  </div>
 </div>`);
 const overlay=document.getElementById('activeModal');
 overlay.classList.add('sb-upgrade-overlay');
 const box=overlay.querySelector('.modal-box');
 box.setAttribute('aria-labelledby','sbUpgradeTitle');
 const layer=document.createElement('div');
 layer.className='sb-upgrade-particles';layer.setAttribute('aria-hidden','true');overlay.appendChild(layer);
 const celebrate=()=>{
  if(!overlay.isConnected||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const rect=box.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
  const colors=['#ff477e','#ffb703','#00c2ff','#8b5cf6','#22c55e','#ff6b35','#e879f9','#60a5fa','#facc15'];
  const rand=(a,b)=>a+Math.random()*(b-a);
  const fragment=document.createDocumentFragment();
  for(let i=0;i<650;i++){
   const paper=document.createElement('i'),left=i%2===0;
   if(typeof paper.animate!=='function')break;
   paper.className='sb-upgrade-paper';
   paper.style.width=rand(5,11)+'px';paper.style.height=rand(8,19)+'px';
   paper.style.borderRadius=i%5===0?'50%':'1px';paper.style.background=colors[i%colors.length];
   const sx=left?rand(0,22):w-rand(0,22),sy=h+rand(5,35);
   const tx=rand(rect.left+12,rect.right-12),ty=rand(rect.top+10,rect.bottom-10);
   const mx=sx+(tx-sx)*.56,my=sy+(ty-sy)*.72-rand(30,110),rotation=rand(-1100,1100);
   const animation=paper.animate([
    {transform:'translate('+sx+'px,'+sy+'px) rotate(0deg)',opacity:0},
    {transform:'translate('+mx+'px,'+my+'px) rotate('+rotation*.45+'deg)',opacity:1,offset:.42},
    {transform:'translate('+tx+'px,'+ty+'px) rotate('+rotation+'deg)',opacity:1,offset:.73},
    {transform:'translate('+(tx+rand(-55,55))+'px,'+(ty+rand(35,100))+'px) rotate('+(rotation+360)+'deg)',opacity:0}
   ],{duration:rand(2200,3600),delay:rand(0,850),easing:'cubic-bezier(.16,.65,.38,1)',fill:'both'});
   animation.onfinish=()=>paper.remove();fragment.appendChild(paper);
  }
  layer.appendChild(fragment);
 };
 requestAnimationFrame(()=>requestAnimationFrame(celebrate));
 const timer=document.getElementById('sbUpgradeCountdown'),consent=document.getElementById('sbUpgradeConsent'),
 accept=document.getElementById('sbUpgradeAccept'),error=document.getElementById('sbUpgradeError');
 let busy=false;
 const tick=()=>{
  if(!timer.isConnected){clearInterval(interval);return}
  const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  timer.textContent=String(Math.floor(left/3600)).padStart(2,'0')+':'+String(Math.floor(left%3600/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
  accept.disabled=busy||!consent.checked||!left;
  if(!left){error.textContent='Approval expired. Complete the validation tasks again to reapply.';clearInterval(interval)}
 };
 const interval=setInterval(tick,1000);tick();consent.onchange=tick;
 async function respond(action){
  if(busy)return;busy=true;tick();
  try{
   await cpPost('upgrade/'+Number(r.id)+'/respond',{action});
   clearInterval(interval);closeModal();
   if(action==='ACCEPT'){await sbLogout({selectRole:true});toast('Role updated. Sign in as Entrepreneur.')}
   else{toast('Student account retained.');render()}
  }catch(e){error.textContent=e.message;busy=false;tick()}
 }
 accept.onclick=()=>{if(consent.checked&&Date.now()<deadline)respond('ACCEPT')};
}

function sbReviewUpgrade(id){
 const r=(window.sbAdminUpgradeRecords||[]).find(x=>Number(x.id)===Number(id));if(!r)return;
 let m={};try{m=JSON.parse(r.performance||'{}')}catch{}
 const a=m.assessment||{};
 openModal('Entrepreneur access application',`<h3>${esc(r.name)} · #${Number(r.id)}</h3><p>Status: ${esc(r.status)}</p>
 <p>Official score: ${esc(a.total??'—')}/100</p>
 ${(a.parts||[]).map(p=>`<p><b>${esc(p.name)} · ${Number(p.score)}/20</b><br>${esc(p.reason||'')}</p>`).join('')}
 <h3>AI advisory summary</h3><p style="white-space:pre-wrap">${esc(r.ai_analysis||'No summary')}</p>
 <a class="btn secondary" href="${API}/campus/upgrade-report/${Number(id)}">Download application</a>
 <div class="ev-actions"><button class="btn primary" onclick="adminUpgradeDecision(${Number(id)},'APPROVE')">Approve</button>
 <button class="btn secondary" onclick="adminUpgradeDecision(${Number(id)},'MODIFY')">Request changes</button>
 <button class="btn danger" onclick="adminUpgradeDecision(${Number(id)},'REJECT')">Reject</button></div>`);
}

function sbEditAssessmentSettings(){navigate('validation-settings')}
const sbValidationGroups=[
 ['Assessment limits','history', [['daily','Demo attempts per window',1,100,'Maximum Demo submissions within the reset window.'],['cooldown','Cooldown (seconds)',0,86400,'Wait between Demo submissions.'],['window','Reset window (hours)',1,168,'Rolling window for Demo attempts.'],['official','Official attempt limit',1,100,'Maximum Official submissions in the current upgrade cycle.']]],
 ['Qualification rules','clipboard-check',[['overall','Overall minimum /100',1,100,'Minimum total score.'],['originality','Originality /20',1,20,'Minimum stage score.'],['problem','Problem validation /20',1,20,'Minimum stage score.'],['technical','Technical feasibility /20',1,20,'Minimum stage score.'],['customer','Customer validation /20',1,20,'Minimum stage score.'],['business','Business feasibility /20',1,20,'Minimum stage score.']]],
 ['AI capacity','ai',[['parallel','Parallel evaluations',1,5,'Maximum concurrent evaluations.'],['rpm','Requests per minute',1,12,'Configured request rate, not a guarantee of Gemini quota.'],['rpd','Requests per day',1,450,'Configured daily request limit.'],['queue','Queue capacity',1,100,'Maximum waiting evaluations.']]],
 ['Advanced settings','sliders',[['retries','Maximum retries',0,3,'Retry attempts after a recoverable failure.'],['retryDelay','Retry delay (seconds)',1,300,'Delay before retry.'],['timeout','Timeout (seconds)',1,180,'Maximum configured provider wait.'],['demoEnabled','Enable demo assessments',0,1,'Allow new Demo assessments.','toggle'],['officialEnabled','Enable official assessments',0,1,'Allow new Official assessments.','toggle']]],
 ['Change history','history',[]]
];
const sbValidationFields=sbValidationGroups.flatMap(g=>g[2]);
function sbSettingsTabs(groups){return `<nav class="sb-settings-nav" aria-label="Settings categories">${groups.map(([label,icon],i)=>`<button type="button" class="${i===0?'active':''}" aria-current="${i===0?'true':'false'}" data-settings-tab="${i}">${iconSvg(icon)}<span>${esc(label)}</span></button>`).join('')}</nav>`;}
function sbSettingsSelect(form,index){
 form.querySelectorAll('[data-settings-tab]').forEach(b=>{const selected=Number(b.dataset.settingsTab)===index;b.classList.toggle('active',selected);b.setAttribute('aria-current',String(selected))});
 form.querySelectorAll('[data-settings-section]').forEach(p=>p.hidden=Number(p.dataset.settingsSection)!==index);
}
function sbSettingsDiff(before,after,fields){return fields.filter(([key])=>before[key]!==after[key]).map(([key,label])=>({key,label,before:before[key],after:after[key]}));}
function sbSettingsReviewMarkup(changes,format=String){return `<div class="sb-settings-changes">${changes.map(c=>`<div><b>${esc(c.label)}</b><span>${esc(format(c.before,c.key))} → <strong>${esc(format(c.after,c.key))}</strong></span></div>`).join('')}</div>`;}
async function sbSettingsHistory(host,load,format,page=0){
 host.innerHTML='<p role="status">Loading change history…</p>';const seq=(host.sbSequence||0)+1;host.sbSequence=seq;
 try{const records=await load(page);if(!host.isConnected||host.sbSequence!==seq)return;host.innerHTML=(records.length?(page===0?'<p class="sb-settings-last">Last recorded change: '+esc(evDate(records[0].created))+' · '+esc(records[0].administrator||('Admin #'+(records[0].admin_id??'')))+'</p>':'')+format(records):'<p>No recorded changes on this page.</p>')+`<div class="sb-settings-pagination"><button type="button" class="btn secondary sm" data-back ${page===0?'disabled':''}>Previous</button><span>Page ${page+1}</span><button type="button" class="btn secondary sm" data-next ${records.length<20?'disabled':''}>Next</button></div>`;host.querySelector('[data-back]').onclick=()=>sbSettingsHistory(host,load,format,page-1);host.querySelector('[data-next]').onclick=()=>sbSettingsHistory(host,load,format,page+1);}
 catch(e){if(host.isConnected&&host.sbSequence===seq){host.innerHTML=`<p role="alert">${esc(e.message)}</p><button type="button" class="btn secondary sm">Retry</button>`;host.querySelector('button').onclick=()=>sbSettingsHistory(host,load,format,page);}}
}
function sbValidationHistory(rows){return `<div class="sb-settings-table"><table><thead><tr><th>Setting</th><th>Previous</th><th>New</th><th>Administrator / date</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(sbValidationFields.find(f=>f[0]===r.setting_key)?.[1]||r.setting_key)}</td><td>${esc(r.old_value)}</td><td>${esc(r.new_value)}</td><td>${esc(r.administrator||'Admin #'+r.admin_id)}<small>${evDate(r.created)}</small></td></tr>`).join('')}</tbody></table></div>`;}
function sbValidationSettingsScreen(){return evMount(async h=>{
 const policy=await cpGet('assessment-settings');if(h.isConnected===false)return;sbRenderValidationSettings(h,policy);
})}
function sbRenderValidationSettings(h,policy){
 let base={...policy},editing=false,busy=false,index=0;
 const toggle=(f)=>f[5]==='toggle';
 const show=(v,key)=>['demoEnabled','officialEnabled'].includes(key)?(v===1?'Enabled':'Paused'):String(v);
 h.innerHTML=`<div class="page-header"><div><h1>Validation Settings</h1><p>Assessment limits, qualification and AI processing.</p></div><button class="btn secondary" onclick="sbAiRouting()">AI Configuration</button></div><form id="sbPolicyForm" class="sb-settings-layout" novalidate>${sbSettingsTabs(sbValidationGroups)}<div class="panel sb-settings-content">${sbValidationGroups.map(([title,icon,fields],i)=>`<section data-settings-section="${i}" ${i?'hidden':''}><div class="sb-settings-head"><h2>${esc(title)}</h2>${i<4?'<button type="button" class="btn secondary sm" data-edit>Edit</button>':''}</div>${i===4?'<p>Recorded changes to assessment configuration.</p><div data-settings-history></div>':fields.map(f=>{const [key,label,min,max,help]=f;return `<div class="sb-settings-row"><label for="sb-setting-${key}"><b>${esc(label)}</b><small>${esc(help)}</small></label><output data-value="${key}">${esc(show(base[key],key))}</output><span data-control hidden>${toggle(f)?`<input id="sb-setting-${key}" name="${key}" type="checkbox" ${base[key]===1?'checked':''} disabled>`:`<input id="sb-setting-${key}" name="${key}" class="input" type="number" step="1" min="${min}" max="${max}" value="${Number(base[key])}" required disabled>`}</span></div>`}).join('')}${i===1?'<div class="sb-settings-threshold"><div><b>Overall threshold</b><strong data-threshold-value></strong></div><progress data-threshold-bar max="100" value="0"></progress><small data-stage-total></small></div><div class="sb-settings-note">Both total and individual stage thresholds, plus existing evidence checks, must be satisfied. Changes can affect future eligibility, not stored scores.</div>':i===2?'<div class="sb-settings-note">These are configured processing limits. Gemini provider quotas may be lower.</div>':''}</section>`).join('')}<div data-review hidden></div><div class="cp-error" role="alert"></div><div class="sb-settings-footer" data-footer><button class="btn secondary sm" type="button" data-defaults>Restore defaults</button><span data-dirty role="status"></span><button class="btn secondary sm" type="button" data-cancel hidden>Cancel</button><button class="btn primary sm" type="submit" hidden>Review changes</button></div></div></form>`;
 const f=h.querySelector('form'),review=f.querySelector('[data-review]'),err=f.querySelector('.cp-error'),footer=f.querySelector('[data-footer]'),submit=f.querySelector('[type=submit]');
 const read=()=>Object.fromEntries(sbValidationFields.map(field=>[field[0],toggle(field)?+f.elements[field[0]].checked:Number(f.elements[field[0]].value)]));
 const write=values=>sbValidationFields.forEach(field=>{const el=f.elements[field[0]];if(toggle(field))el.checked=values[field[0]]===1;else el.value=values[field[0]];});
 const clearReview=()=>{review.hidden=true;review.innerHTML='';};
 const dirty=()=>{const values=read(),n=sbSettingsDiff(base,values,sbValidationFields).length;f.querySelector('[data-threshold-value]').textContent=values.overall+'/100';f.querySelector('[data-threshold-bar]').value=Math.max(0,Math.min(100,values.overall));f.querySelector('[data-stage-total]').textContent='Sum of stage minimums: '+['originality','problem','technical','customer','business'].reduce((n,k)=>n+values[k],0)+'/100';f.querySelector('[data-dirty]').textContent=editing?n+' unsaved change'+(n===1?'':'s'):'';submit.disabled=!n;};
 const edit=on=>{editing=on;f.querySelectorAll('[data-control]').forEach(x=>x.hidden=!on);f.querySelectorAll('[data-value]').forEach(x=>{x.hidden=on;x.textContent=show(base[x.dataset.value],x.dataset.value)});sbValidationFields.forEach(x=>f.elements[x[0]].disabled=!on);f.querySelectorAll('[data-edit]').forEach(b=>b.hidden=on);f.querySelector('[data-cancel]').hidden=!on;submit.hidden=!on;dirty();};
 const select=i=>{index=i;sbSettingsSelect(f,i);footer.hidden=i===4;clearReview();err.textContent='';if(i===4)sbSettingsHistory(f.querySelector('[data-settings-history]'),p=>cpGet('admin/assessment-settings/history?page='+p),sbValidationHistory);};
 f.querySelectorAll('[data-settings-tab]').forEach(b=>b.onclick=()=>{if(!busy)select(Number(b.dataset.settingsTab))});
 f.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(true));
 f.querySelector('[data-cancel]').onclick=()=>{if(busy)return;write(base);clearReview();err.textContent='';edit(false)};
 f.querySelector('[data-defaults]').onclick=async()=>{if(busy||!confirm('Load default values for all validation settings? Nothing is saved until you review and confirm.'))return;busy=true;try{const d=await cpGet('admin/assessment-settings/defaults');if(!f.isConnected)return;write(d);edit(true);clearReview();select(0);}catch(e){err.textContent=e.message}finally{busy=false}};
 f.addEventListener('input',()=>{clearReview();dirty();});
 f.onsubmit=e=>{e.preventDefault();if(!editing||busy)return;clearReview();err.textContent='';
  for(const field of sbValidationFields){const el=f.elements[field[0]];if(!el.checkValidity()){select(sbValidationGroups.findIndex(g=>g[2].includes(field)));el.reportValidity();return;}}
  const changes=sbSettingsDiff(base,read(),sbValidationFields);if(!changes.length)return;
  review.hidden=false;review.innerHTML=`<h3>Review changes</h3>${changes.some(c=>sbValidationGroups[1][2].some(f=>f[0]===c.key))?'<p>Qualification changes may change eligibility for future transfers and access requests. Existing scores are not rewritten.</p>':''}${sbSettingsReviewMarkup(changes,show)}<div class="ev-actions"><button type="button" class="btn secondary sm" data-back-review>Back to editing</button><button type="button" class="btn primary sm" data-confirm>Confirm and save</button></div>`;
  review.scrollIntoView({block:'nearest'});review.querySelector('[data-back-review]').onclick=clearReview;review.querySelector('[data-confirm]').onclick=async()=>{if(busy)return;busy=true;const b=review.querySelector('[data-confirm]');b.disabled=true;for(const field of sbValidationFields)f.elements[field[0]].disabled=true;try{const result=await cpPost('admin/assessment-settings',Object.fromEntries(changes.map(c=>[c.key,c.after])));if(!f.isConnected)return;base={...result};write(base);clearReview();edit(false);toast('Validation settings saved');}catch(e){err.textContent=e.message||'Unable to save settings';for(const field of sbValidationFields)f.elements[field[0]].disabled=false;b.disabled=false;}finally{busy=false}};
 };
 select(0);edit(false);
}

async function sbAiRouting(){
 openModal('AI Configuration','<p>Loading provider settings…</p>');
 const modal=document.querySelector('#activeModal');try{const data=await cpGet('admin/ai-routing');if(!modal?.isConnected)return;
 const body=modal.querySelector('.dialog-body');body.innerHTML=['general','validation'].map(scope=>`<section class="panel sb-ai-config" data-ai-scope="${scope}"><h3>${scope==='general'?'General Platform AI':'Validation AI'}</h3><p>${scope==='general'?'Chatbot, college ID and general AI services.':'Validation scoring and similarity checks only.'}</p><label>Primary provider<select class="input" data-primary>${data[scope].providers.map(r=>`<option value="${esc(r.provider)}" ${r.provider===data[scope].primary?'selected':''} ${r.configured?'':'disabled'}>${esc(r.provider)}${r.configured?'':' (not configured)'}</option>`).join('')}</select></label><label>Fallback provider<select class="input" data-fallback><option value="Disabled">Disabled</option>${data[scope].providers.map(r=>`<option value="${esc(r.provider)}" ${r.provider===data[scope].fallback?'selected':''} ${r.configured?'':'disabled'}>${esc(r.provider)}${r.configured?'':' (not configured)'}</option>`).join('')}</select></label><details><summary>Provider usage</summary>${data[scope].providers.map(r=>`<p>${esc(r.provider)} · ${Number(r.success)} successful · ${Number(r.failed)} failed · ${Number(r.lastMillis)} ms</p>`).join('')}</details><div data-ai-result aria-live="polite"></div><div class="ev-actions"><button class="btn secondary" data-ai-test>Test connection</button><button class="btn primary" data-ai-save disabled>Save settings</button></div></section>`).join('');
 body.querySelectorAll('[data-ai-scope]').forEach(section=>{const scope=section.dataset.aiScope,primary=section.querySelector('[data-primary]'),fallback=section.querySelector('[data-fallback]'),result=section.querySelector('[data-ai-result]'),test=section.querySelector('[data-ai-test]'),save=section.querySelector('[data-ai-save]');let passed=false;const values=()=>({primary:primary.value,fallback:fallback.value});const reset=()=>{passed=false;save.disabled=true;result.textContent='Test connection before saving.'};primary.onchange=fallback.onchange=reset;reset();
 test.onclick=async()=>{reset();if(primary.value===fallback.value){result.textContent='Choose distinct providers.';return;}test.disabled=primary.disabled=fallback.disabled=true;result.textContent='Testing selected providers…';try{const r=await api('/campus/admin/ai-routing/'+scope+'/test',{method:'POST',body:values(),signal:AbortSignal.timeout(360000)});passed=Array.isArray(r)&&r.length>0&&r.every(x=>x.ok);result.innerHTML=r.map(x=>`<p class="sb-tone-${x.ok?'good':'danger'}">${esc(x.provider)} · ${esc(x.message)} · ${Number(x.millis)} ms</p>`).join('');}catch(e){result.textContent=e.message;}finally{test.disabled=primary.disabled=fallback.disabled=false;save.disabled=!passed;}};
 save.onclick=async()=>{if(!passed||!confirm('Apply tested '+scope+' AI settings to future requests?'))return;save.disabled=test.disabled=primary.disabled=fallback.disabled=true;try{await cpPost('admin/ai-routing/'+scope+'/save',values());result.textContent='Configuration saved.';passed=false;}catch(e){result.textContent=e.message;passed=false;}finally{test.disabled=primary.disabled=fallback.disabled=false;}};
 });
 }catch(e){if(modal?.isConnected)modal.querySelector('.dialog-body').textContent=e.message;}
}
// Student-only history. Composite keys distinguish Demo and Official IDs.
function sbReportKey(r){return r.type+'/'+Number(r.id);}
function sbReportLabel(r){return (r.type==='demo'?'Demo':'Official')+' #'+Number(r.id);}
function sbReportPDF(r){return `<a class="btn secondary sm" title="Download PDF" href="${API}/campus/${r.type==='demo'?'practice':'report'}/${Number(r.id)}">${iconSvg('download')} PDF</a>`;}
function sbHistorySlice(records,filter,query,page){
 const sorted=records.filter(r=>(filter==='all'||filter===r.type)&&[sbReportLabel(r),r.title,r.authorName,r.score,evDate(r.created)].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>new Date(b.created)-new Date(a.created)||Number(b.id)-Number(a.id));
 const pages=Math.max(1,Math.ceil(sorted.length/5)),current=Math.min(Math.max(1,page),pages);
 return {rows:sorted.slice((current-1)*5,current*5),total:sorted.length,pages,current};
}
function sbAssessmentHistory(){return evMount(async h=>{
 const records=(await cpGet('assessment-history')).filter(r=>r.mine!==false);
 if(!h.isConnected)return;
 let filter='all',scope='all',projectFilter='all',query='',page=1,selected=new Set(),fetching=false;
 const byKey=new Map(records.map(r=>[sbReportKey(r),r]));
 h.innerHTML=`<div class="page-header"><h1>${iconSvg('history')} Assessment history</h1>${cpButton('Refresh','render()')}</div><section class="panel sb-history-panel"><div class="sb-history-tools"><div class="sb-history-tabs" role="group" aria-label="Filter history">${['all','demo','official'].map(v=>`<button class="btn sm secondary" data-history-filter="${v}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}</div><select class="input" data-history-project aria-label="Project"><option value="all">All projects</option>${[...new Map(records.map(r=>[r.project,r.title])).entries()].map(([id,title])=>`<option value="${Number(id)}">${esc(title)}</option>`).join('')}</select><input class="input" data-history-search placeholder="Search reports" aria-label="Search reports"><button class="btn primary sm" data-history-compare disabled>Compare (0/2)</button></div><div class="sb-history-tablewrap"><table class="sb-history-table"><thead><tr><th scope="col">Select</th><th scope="col">Assessment</th><th scope="col">Score</th><th scope="col">Submitted</th><th scope="col">Actions</th></tr></thead><tbody></tbody></table></div><div class="sb-history-pagination"><span data-history-count></span><div><button class="btn secondary sm" data-history-prev>Previous</button> <span data-history-page></span> <button class="btn secondary sm" data-history-next>Next</button></div></div><p class="cp-error" data-history-error role="alert"></p></section><section data-history-comparison hidden></section><div data-history-drawer></div>`;
 const panel=h.querySelector('.sb-history-panel'),compare=h.querySelector('[data-history-compare]'),err=h.querySelector('[data-history-error]');
 function paint(){
  const matching=records.filter(r=>(scope==='all'||(scope==='mine'?r.mine!==false:r.mine===false))&&(projectFilter==='all'||Number(r.project)===Number(projectFilter)));const slice=sbHistorySlice(matching,filter,query,page);page=slice.current;
  h.querySelectorAll('[data-history-filter]').forEach(b=>{b.classList.toggle('primary',b.dataset.historyFilter===filter);b.classList.toggle('secondary',b.dataset.historyFilter!==filter);b.setAttribute('aria-pressed',String(b.dataset.historyFilter===filter));});
  h.querySelector('tbody').innerHTML=slice.rows.map(r=>{const key=sbReportKey(r);return `<tr><td><input type="checkbox" aria-label="Select ${esc(sbReportLabel(r))}" data-history-select="${key}" ${selected.has(key)?'checked':''}></td><td><b>${esc(sbReportLabel(r))}</b><small>${esc(r.title||'')}</small><small>${esc(r.authorName||'Student')}${r.mine?' · You':''}</small></td><td><b class="${r.qualified?'sb-tone-good':Number(r.score)>=70?'sb-tone-warning':'sb-tone-danger'}">${Number(r.score)}/100</b></td><td>${esc(evDate(r.created))}</td><td><div class="sb-history-actions"><button class="btn secondary sm" data-history-view="${key}">View</button>${sbReportPDF(r)}</div></td></tr>`;}).join('')||'<tr><td colspan="5">No matching assessments.</td></tr>';
  h.querySelector('[data-history-count]').textContent=slice.total?'Showing '+((page-1)*5+1)+'–'+Math.min(page*5,slice.total)+' of '+slice.total:'0 reports';
  h.querySelector('[data-history-page]').textContent=page+' / '+slice.pages;
  h.querySelector('[data-history-prev]').disabled=page<=1;h.querySelector('[data-history-next]').disabled=page>=slice.pages;
  compare.disabled=selected.size!==2||fetching;compare.textContent='Compare ('+selected.size+'/2)';
 }
 h.querySelectorAll('[data-history-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.historyFilter;page=1;paint();});
 h.querySelector('[data-history-project]').onchange=e=>{projectFilter=e.target.value;page=1;selected.clear();paint()};
 h.querySelector('[data-history-search]').oninput=e=>{query=e.target.value;page=1;paint();};
 h.querySelector('[data-history-prev]').onclick=()=>{page--;paint();};
 h.querySelector('[data-history-next]').onclick=()=>{page++;paint();};
 h.querySelector('tbody').onchange=e=>{const key=e.target.dataset.historySelect;if(!key)return;if(e.target.checked){if(selected.size===2){e.target.checked=false;toast('Select only two reports to compare.');return;}selected.add(key);}else selected.delete(key);paint();};
 h.querySelector('tbody').onclick=async e=>{const b=e.target.closest('[data-history-view]');if(!b)return;b.disabled=true;err.textContent='';try{const r=await cpGet('assessment-history/'+b.dataset.historyView);if(h.isConnected)sbOpenReport(h,r,b);}catch(ex){err.textContent=ex.message;}finally{b.disabled=false;}};
 compare.onclick=async()=>{
  const keys=[...selected];if(keys.length!==2||fetching)return;
  if(Number(byKey.get(keys[0]).project)!==Number(byKey.get(keys[1]).project)){err.textContent='Select two assessments for the same idea.';return;}
  fetching=true;paint();err.textContent='';
  try{const results=await Promise.all(keys.map(k=>cpGet('assessment-history/'+k)));if(!h.isConnected)return;results.sort((a,b)=>new Date(a.created)-new Date(b.created)||Number(a.id)-Number(b.id));sbCompareReports(h,results,panel);}
  catch(ex){err.textContent=ex.message;}finally{fetching=false;paint();}
 };
 paint();
});}
function sbOpenReport(h,r,anchor){
 const mount=h.querySelector('[data-history-drawer]');let stage=0,tab='evaluation';
 mount.innerHTML=`<div class="sb-report-shade" data-report-close></div><aside class="sb-report-drawer" role="dialog" aria-modal="true" aria-label="Assessment report" tabindex="-1"><header><div><h2>${esc(sbReportLabel(r))}</h2><small>${esc(r.authorName||'Student')} · ${esc(evDate(r.created))}</small></div><button class="btn secondary sm" data-report-close aria-label="Close report">✕</button></header><div class="sb-report-summary"><strong>${Number(r.total)}/100</strong>${sbReportPDF(r)}</div><label>Validation stage<select class="input" data-report-stage>${cpCriteria.map((n,i)=>`<option value="${i}">${esc(n)} · ${r.outcome?.parts?.[i]?.score??'—'}/20</option>`).join('')}</select></label><div class="sb-history-tabs"><button class="btn sm primary" data-report-tab="evaluation">AI evaluation</button><button class="btn sm secondary" data-report-tab="original">Original submission</button></div>${r.outcome?.reusedEquivalent?'<p class="sb-settings-note">Score reused for equivalent evidence. Your original answer is saved unchanged.</p>':r.outcome?.reusedDemo?'<p class="sb-settings-note">Official score preserved from the qualifying Demo.</p>':''}<div data-report-body></div><div class="sb-report-extra">${sbAuthenticity(r.outcome||{})}${r.type==='official'&&r.mine!==false?cpNotes(r.notes)+(r.latest&&r.decision!=='APPEAL'?cpButton('Appeal',`cpDecision(${Number(r.id)},'APPEAL')`):''):''}</div></aside>`;
 const drawer=mount.querySelector('aside');
 function close(){mount.innerHTML='';anchor?.focus();}
 mount.querySelectorAll('[data-report-close]').forEach(b=>b.onclick=close);
 drawer.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const all=[...drawer.querySelectorAll('button:not(:disabled),a[href],select,summary')].filter(x=>x.getClientRects().length);if(!all.length)return;if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===all.at(-1)){e.preventDefault();all[0].focus()}}};
 function paint(){const part=r.outcome?.parts?.[stage],answer=r.answers?.[stage];mount.querySelectorAll('[data-report-tab]').forEach(b=>{b.classList.toggle('primary',b.dataset.reportTab===tab);b.classList.toggle('secondary',b.dataset.reportTab!==tab);});mount.querySelector('[data-report-body]').innerHTML=tab==='original'?`<h3>Assigned objective</h3><p class="sb-original-answer">${esc(sbStageQuestion(r.challenge,stage))}</p><div class="sb-vline"><h3>Submitted answer</h3>${typeof answer==='string'?'<button class="btn secondary sm" data-copy-answer>Copy</button>':''}</div><div class="sb-original-answer">${esc(typeof answer==='string'?answer:'Original answer snapshot unavailable for this report.')}</div>`:part?`<h3>${esc(part.name)} · ${part.score}/20 ${part.retained?'<span class="sb-tone-good">Retained</span>':''}</h3>${(r.outcome?.similarityDecisions||[]).filter(x=>x.stage===part.name).map(x=>`<p>Similarity: ${Number(x.similarity)}% text overlap · ${esc(x.reason)}</p>`).join('')}<p>${esc(part.reason||'')}</p><p>Evidence: ${esc(part.evidenceType||'Not classified')}</p>${part.relevance?`<p><b>Startup relevance: ${esc(part.relevance)}</b> · ${esc(part.relevanceReason)}</p>`:''}${(part.marks||[]).map(m=>`<div class="sb-mark"><b>${esc(m.criterion)} <span>${m.points}/5 (−${5-Number(m.points)})</span></b><p>${esc(m.why||'')}</p>${m.action?`<p>${esc(m.action)}</p>`:''}</div>`).join('')}<h3>Next improvement</h3><p>${esc(part.next||'No recommendation saved.')}</p>`:'<p>Evaluation details unavailable.</p>';
 const copy=mount.querySelector('[data-copy-answer]');if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(answer);toast('Answer copied.')}catch{toast('Select the answer text to copy.');}};
 }
 mount.querySelector('[data-report-stage]').onchange=e=>{stage=Number(e.target.value);paint();};mount.querySelectorAll('[data-report-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.reportTab;paint();});
 // Close drawer before appeal modal opens; keep original actions intact.
 mount.querySelector('.sb-report-extra').addEventListener('click',e=>{if(e.target.closest('button[onclick]'))close();});
 paint();drawer.focus();
}
function sbCompareReports(h,records,panel){
 const [a,b]=records,host=h.querySelector('[data-history-comparison]');
 panel.hidden=true;host.hidden=false;
 host.innerHTML=`<div class="panel sb-compare-panel"><div class="sb-vline"><h2>Compare reports</h2><button class="btn secondary sm" data-compare-back>Back to history</button></div><div class="sb-vcards">${records.map(r=>`<article><b>${esc(sbReportLabel(r))}</b><p class="sb-vscore">${Number(r.total)}/100</p><small>${esc(r.authorName||'Student')} · ${esc(evDate(r.created))}</small></article>`).join('')}</div><p>Total change: ${Number(b.total)-Number(a.total)>0?'+':''}${Number(b.total)-Number(a.total)} points</p><div class="sb-history-tablewrap"><table class="sb-history-table"><thead><tr><th>Stage</th><th>Earlier</th><th>Later</th><th>Change</th></tr></thead><tbody>${cpCriteria.map((n,i)=>{const x=a.outcome?.parts?.[i]?.score,y=b.outcome?.parts?.[i]?.score;return `<tr><td>${esc(n)}</td><td>${x??'—'}</td><td>${y??'—'}</td><td>${x==null||y==null?'—':(y-x>0?'+':'')+(y-x)}</td></tr>`;}).join('')}</tbody></table></div><h3>Original answer comparison</h3><select class="input" data-compare-stage aria-label="Select validation stage">${cpCriteria.map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('')}</select><div class="sb-vcards" data-answer-compare></div></div>`;
 function paint(i){host.querySelector('[data-answer-compare]').innerHTML=records.map(r=>`<article><h3>${esc(sbReportLabel(r))}</h3><p class="sb-original-answer">${esc(sbStageQuestion(r.challenge,i))}</p><div class="sb-original-answer">${esc(r.answers?.[i]??'Original answer snapshot unavailable.')}</div></article>`).join('');}
 host.querySelector('[data-compare-stage]').onchange=e=>paint(Number(e.target.value));host.querySelector('[data-compare-back]').onclick=()=>{host.hidden=true;host.innerHTML='';panel.hidden=false;};paint(0);
}
