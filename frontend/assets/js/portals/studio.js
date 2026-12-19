function studioIcon(name){
  return `<span aria-hidden="true" class="studio-icon">${iconSvg(name)}</span>`;
}
function studentHome(mine,teams,pending){
  const other=teams.filter(t=>t.kind==='MEMBER').length;
  const metrics=[
    ['My ideas',mine.length,'mine','startup',mine.length?'View your idea':'Create your first idea'],
    ['Active teams',teams.length,'teams','users','Including teams you lead'],
    ['Invitations',pending.length,'teams','messages',pending.length?'Awaiting your response':'No pending invitations'],
    ['Unread notifications',(state.notifications||[]).filter(n=>!n.read).length,null,'bell','View notifications']
  ];
  const bars=teams.map(t=>{
    const people=(t.team||[]).filter(cpMember).length,invites=(t.team||[]).filter(m=>m.kind==='INVITED').length;
    return `<div class="team-column"><div class="columns" aria-label="${people} members, ${invites} invited"><i style="height:${people*20}%"><b>${people}</b></i><i style="height:${invites*20}%"><b>${invites}</b></i></div><span>${esc(t.title||'Team')}</span></div>`;
  }).join('');
  return `<section class="page-header student-overview"><div><h1>Student dashboard</h1>
    <p>Welcome back, ${esc(state.user.name)}. Review your ideas, teams and invitations.</p></div>
    <div class="ev-actions">${cpLink('Explore ideas','ideas')}${mine.length?cpButton('My idea',"navigate('mine')",'primary'):cpButton('+ New idea','cpIdea()','primary')}</div></section>
    <div class="enterprise-metrics">${metrics.map(([label,count,view,icon,note])=>`<button class="kpi-card" type="button" ${view?(label==='Invitations'?`onclick="sbTeamTab='invites';sbInviteDir='received';navigate('teams')"`:`data-goto="${view}"`):'onclick="openWorkspaceAlerts()"'}><span class="kpi-card-head">${label}<i>${iconSvg(icon)}</i></span><strong class="kpi-value">${count}</strong><span class="kpi-trend">${note}</span></button>`).join('')}</div>
    <section class="overview-panels">
      <article class="panel overview-box"><header><h2>Team composition</h2><div class="plot-legend"><span>Members</span><span>Invited</span></div></header>
      ${bars?`<div class="bar-plot"><div class="ticks">${[5,4,3,2,1,0].map(n=>`<span>${n}</span>`).join('')}</div>${bars}</div>`:`<div class="overview-blank">${iconSvg('users')}<strong>No active teams</strong><span>Team sizes will appear here when you create an idea or accept an invitation.</span></div>`}</article>
      <article class="panel overview-box"><header><h2>Workspace capacity</h2></header>
      <div class="quota-list">${[['Ideas owned',mine.length,1],['Other teams joined',other,2],['Total teams',teams.length,3]].map(([label,n,max])=>`<div><div><span>${label}</span><b>${n} / ${max}</b></div><progress aria-label="${label}" value="${n}" max="${max}"></progress></div>`).join('')}</div></article>
    </section>`;
}
function studentEmpty(view){
  const [icon,title,copy,label,action]=({
    dashboard:['bell','You’re all caught up','New invitations will appear here.','View my teams',"navigate('teams')"],
    mine:['startup','Start with a problem','Describe what you want to solve and the skills you need.','Create your first idea','cpIdea()'],
    teams:['users','Find your teammates','Accept an invitation or invite classmates to your own idea.','Explore ideas',"navigate('ideas')"],
    ideas:['search','No shared ideas yet','Check back later or open your own workspace.','My ideas',"navigate('mine')"],
    teamchat:['messages','Start a conversation','Create or join a team to send private messages and share files.','Explore ideas',"navigate('ideas')"]
  })[view];
  if(view==='mine'&&state.user.role!=='STUDENT')return '<section class="panel studio-empty">No student idea.</section>';
  return `<section class="panel studio-empty">${studioIcon(icon)}<div><h2>${title}</h2><p>${copy}</p></div>${cpButton(label,action)}</section>`;
}
function ideaComposer(id,r){
 const field=(name,label,value,max=500,required=true,area=false)=>`<label>${label}${area?`<textarea class="input" name="${name}" rows="3" maxlength="${max}" ${required?'required':''}>${esc(value||'')}</textarea>`:`<input class="input" name="${name}" maxlength="${max}" value="${esc(value||'')}" ${required?'required':''}>`}</label>`;
 return `<div class="idea-composer sb-wide-idea"><form class="cp-form" onsubmit="cpSubmit(event,cpSaveIdea)"><input type="hidden" name="id" value="${id}"><div class="idea-pair">${field('title','Idea title',r.title,160)}<label>Industry<input class="input" list="idea-sectors" required maxlength="100" name="sector" value="${esc(r.sector||'')}"></label></div><datalist id="idea-sectors">${SB_INDUSTRIES.map(x=>`<option value="${esc(x)}"></option>`).join('')}</datalist><div class="idea-pair">${field('problem','Problem statement',r.problem_statement||r.details,2200,true,true)}${field('solution','Proposed solution',r.proposed_solution,2200,true,true)}</div><div class="idea-pair">${field('audience','Target audience',r.target_audience)}<label>Expected team size<select class="input" name="teamSize">${[2,3,4,5].map(n=>`<option ${n===(Number(r.expected_team_size)||5)?'selected':''}>${n}</option>`).join('')}</select></label></div><div class="idea-pair">${field('technology','Technology stack (optional)',r.skills,500,false)}${field('expectedOutcome','Expected outcome (optional)',r.expected_outcome,500,false)}</div><label>Reference document (optional PDF, max 5 MB)<input class="input" type="file" name="reference" accept="application/pdf"></label>${r.hasReference?'<small>Existing PDF is retained unless replaced.</small>':''}${id?'<small>Existing team access is retained. Editing cancels pending invitations.</small>':'<small>New ideas and reference PDFs are visible to verified student workspace members. Do not upload confidential documents.</small>'}<div class="cp-error" role="alert"></div><footer>${cpButton('Cancel','closeModal()')}<button type="submit" class="btn primary">${id?'Save changes':'Create idea'}</button></footer></form></div>`;
}
function ivPhotoLink(input){
  const url=input.value.trim();
  if(!url)return;
  if(!/^https?:\/\//i.test(url)||!input.checkValidity()){toast('Enter a valid photo URL.');input.value='';return;}
  document.getElementById('invFormPhotoUrl').value=url;
  const img=document.createElement('img');img.alt='';img.src=url;
  document.getElementById('invPhotoPreviewBox').replaceChildren(img);
  onboardingLiveProgress();
}

function openWorkspaceAlerts(){openSidebarNotifications()}
