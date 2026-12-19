// Private profile view. Only the signed-in user's account is used here.
const studentKeys=['college','department','academic','skills','interests'];
const studentComplete=d=>studentKeys.every(k=>String(d?.[k]??'').trim().length>0);
async function loadStudentDetails(user){
  const {profile,items}=await cpGet('profile');
  user.studentTeams=(items||[]).filter(cpMember);
  user.studentDetails=profile[0]||{};
}
function promptStudentProfile(user){
  if(user!==state.user||user.role!=='STUDENT'||user.studentPrompted||!user.studentDetails||
    studentComplete(user.studentDetails)||document.getElementById('activeModal'))return;
  user.studentPrompted=true;
  studentEditor(true);
}
function studentReminder(){
  return `<section class="panel me-reminder"><div><h2>Complete your student profile</h2>
    <p>Add skills and interests to complete your profile.</p></div>
    <button class="btn primary" onclick="studentEditor(true)">Complete profile</button></section>`;
}
function studentEditor(first=false){
  const u=state.user;
  if(u.role!=='STUDENT')return;
  const d=u.studentDetails||{};
  const readonly=[['college','College'],['department','Department'],['academic','Graduation year'],['rollNumber','Roll number']].map(([key,label])=>`<div><dt>${label}</dt><dd>${esc(d[key]||'—')}</dd></div>`).join('');
  const fields=`<section class="student-profile-locked"><h3>${iconSvg('shield')} Verified education</h3><dl class="me-id-grid">${readonly}</dl></section><div class="me-edit-grid">${cpProfileFields(d)}</div>`;
  openModal(first?'Complete your student profile':'Edit student profile',
    `<div class="me-editor"><p>${first?'Check your verified details, then add your skills, interests and profile links.':'Your verified college details are shown here. Update your skills, interests, LinkedIn and GitHub links.'}</p>
    ${cpForm(fields,'saveStudentDetails',first?'Save and continue':'Save changes')}
    <button class="btn ghost" type="button" onclick="closeModal()">${first?'Finish later':'Cancel'}</button></div>`);
  const modal=document.getElementById('activeModal');
  modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-label',first?'Complete your student profile':'Edit student profile');
  modal.querySelector('.modal-head button').setAttribute('aria-label','Close');
  modal.querySelector('input[name=skills]')?.focus();
}
async function saveStudentDetails(data){
  const {skills,interests,linkedin,github}=data;
  data={...state.user.studentDetails,skills,interests,linkedin,github};
  const user=state.user;
  if(user.role!=='STUDENT'||!studentComplete(data))throw Error('Check your verified education, skills and interests.');
  const clean=Object.fromEntries(['skills','interests','linkedin','github'].map(k=>[k,String(data[k]??'').trim()]));
  await cpSaveProfile(clean);
  if(state.user!==user)return;
  user.studentDetails={...user.studentDetails,...clean};user.studentPrompted=true;
  closeModal();render();toast('Student profile saved.');
}
function myProfileView(){
  const u=state.user;
  if(u.role==='STUDENT')return evMount(async host=>{
    await loadStudentDetails(u);
    if(state.user===u&&host.isConnected)host.innerHTML=profileSummary(u);
  });
  return profileSummary(u);
}
function editMyProfile(){
  if(state.user.role==='STUDENT')studentEditor(!studentComplete(state.user.studentDetails));
  else openProfileForm('edit');
}
function profileGlyph(key){
  const paths={
    Education:'M2 8l10-5 10 5-10 5z M6 10v6q6 5 12 0v-6 M22 8v8',
    College:'M2 8l10-5 10 5H2 M5 11v7 M10 11v7 M14 11v7 M19 11v7 M2 21h20',
    Email:'M3 5h18v14H3z M3 6l9 7 9-7',
    Mobile:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M11 18h2',
    Department:'M9 3h6v5H9z M3 16h6v5H3z M15 16h6v5h-6z M12 8v4 M6 16v-4h12v4',
    'Roll number':'M10 3L6 21 M18 3l-4 18 M4 9h17 M3 15h17',
    GitHub:'M6 7l-5 5 5 5 M18 7l5 5-5 5 M14 4l-4 16',
    LinkedIn:'M4 9v11 M4 4v1 M10 20V9 M10 14c0-6 10-7 10 0v6'
  };
  const glyph=paths[key]?`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`:iconSvg(({'Team members':'users','Contact details':'profile','Graduation year':'calendar','Interests':'compass','Skills':'zap'})[key]||'briefcase');
  return `<span class="me-glyph" aria-hidden="true">${glyph}</span>`;
}
function studentRoster(teams=[],selected){
  const list=teams.filter(cpMember);
  const current=list.find(t=>String(t.id)===String(selected))||list.find(t=>t.kind==='OWNER')||list[0];
  const people=(current?.team||[]).filter(cpMember);
  const picker=list.length>1?`<select class="input" aria-label="Choose team" onchange="this.closest('.me-team').outerHTML=studentRoster(state.user.studentTeams,this.value)">${list.map(t=>`<option value="${Number(t.id)}" ${t===current?'selected':''}>${esc(t.title)}${t.kind==='OWNER'?' · My idea':''}</option>`).join('')}</select>`:`<strong>${esc(current?.title||'')}</strong>`;
  return `<section class="panel me-panel me-team"><div class="me-team-head"><h2>${profileGlyph('Team members')}Team members ${current?`<span class="me-count">${people.length} / 5</span>`:''}</h2>${picker}</div>
    ${current?`<table><thead><tr><th scope="col">Roll number</th><th scope="col">Name</th><th scope="col">College</th></tr></thead>
      <tbody>${people.map(t=>`<tr><td data-label="Roll number">${esc(t.rollNumber||'—')}</td><td data-label="Name">${portraitIcon(t.photoUrl)}${esc(t.name)}</td><td data-label="College">${esc(t.college||'—')}</td></tr>`).join('')}</tbody></table>`:
      `<div class="me-empty"><p>Your teammates will appear here when you create an idea or accept an invitation.</p>${cpLink('My teams','teams')}</div>`}
    </section>`;
}
function profileSummary(u){
  const student=u.role==='STUDENT',investor=u.role==='INVESTOR',d=u.studentDetails||{};
  const role=SB_ROLE_LABELS[u.role]||'Member';
  const initials=String(u.name||role).trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
  const photo=/^(data:image\/(png|jpeg|webp|gif);base64,|https?:\/\/|\/uploads\/)/i.test(u.photoUrl||'');
  const subtitle=(student?[d.department,d.college]:[u.designation||u.investorType,u.company,u.location]).filter(Boolean).join(' · ');
  const has=v=>v!=null&&String(v).trim()!=='';
  const facts=(title,items)=>{
    const rows=items.filter(([,v])=>student||has(v));
    if(!rows.length)return '';
    return `<section class="panel me-panel"><h2>${profileGlyph(title)}${title}</h2><dl>${rows.map(([k,v])=>`<div><dt>${student?profileGlyph(k):''}${k}</dt><dd>${['Website','LinkedIn','GitHub'].includes(k)&&/^https?:\/\//i.test(String(v))?`<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(String(v).replace(/^https?:\/\/(www\.)?/i,''))}</a>`:has(v)?esc(v):'—'}${k==='Email'&&u.id==state.user.id?sbProfileEmailStatus(u.emailVerified):''}</dd></div>`).join('')}</dl></section>`;
  };
  const tags=(title,v)=>{
    const values=String(v||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
    return values.length?`<section class="me-tags"><h3>${student?profileGlyph(title):''}${title}</h3><div>${values.map(x=>`<span>${esc(x)}</span>`).join('')}</div></section>`:'';
  };
  const amount=v=>has(v)?'₹'+Number(v).toLocaleString('en-IN'):'';
  const contact=facts('Contact details',[['Email',u.email],['Mobile',u.mobileNumber||u.phone],...(student?[['GitHub',d.github],['LinkedIn',d.linkedin]]:[['Website',u.website],['LinkedIn',u.linkedin]])]);
  const focus=student?tags('Skills',d.skills)+tags('Interests',d.interests):tags(investor?'Sectors':'Skills and sectors',u.industryPreferences)+tags('Stages',u.stagePreferences)+tags('Interests',u.investmentInterests)+tags('Business models',u.businessModels);
  let companies=u.portfolioSummary;
  if(investor&&companies)try{
    const records=JSON.parse(companies);
    if(Array.isArray(records))companies=records.map(row=>[row.name,row.category||row.sector,row.stage,row.year].filter(Boolean).join(' · ')).filter(Boolean).join(', ');
  }catch{}
  const details=student?facts('Education',[['College',d.college],['Department',d.department],["Graduation year",d.academic],["Roll number",d.rollNumber]]):
    facts(investor?'Investment profile':'Professional details',[
      ['Organization',u.company],['Designation',u.designation],['Location',u.location],
      ['Experience',has(u.yearsExperience)?u.yearsExperience+' years':''],['Investor type',u.investorType],
      ['Minimum investment',amount(u.investmentMin)],['Maximum investment',amount(u.investmentMax)],
      ['Preferred geography',u.preferredGeography],['Risk preference',u.riskPreference],['Strategy',u.investmentStrategy],
      ['Startups backed',u.startupsInvestedCount],['Successful exits',u.successfulExitsCount],['What I offer',u.whatIOffer],['Philosophy',u.investorQuote],[investor?'Companies':'Additional details',companies]]);
  return `<div class="me-page">
    <div class="me-top"><h1>My Profile</h1><button class="btn primary" type="button" onclick="editMyProfile()">${iconSvg("edit")} Edit Profile</button></div>
    <section class="panel me-hero"><div class="me-cover"></div><div class="me-ident">
      <div class="me-avatar">${esc(initials)}${photo?`<img src="${esc(u.photoUrl)}" alt="" onerror="this.remove()">`:''}</div>
      <div><span class="me-role">${esc(role)}</span><h2>${esc(u.name)}</h2>${subtitle?`<p>${esc(subtitle)}</p>`:''}</div></div>
      ${student&&focus?`<div class="me-focus me-hero-tags">${focus}</div>`:''}
      ${u.oneLiner||u.bio?`<p class="me-bio">${esc([u.oneLiner,u.bio].filter(Boolean).join('\n'))}</p>`:''}
    </section>
    ${student&&!photo?'<p class="me-hint">Missing verified photograph? <button class="btn secondary sm" onclick="recoverStudentPortrait(this)">Recover ID portrait</button></p>':''}
    ${student&&!studentComplete(d)?'<p class="me-hint">Select Edit Profile to add skills and interests.</p>':''}
    <div class="me-grid">${contact}${details}
    ${!student&&focus?`<section class="panel me-panel me-focus">${focus}</section>`:''}</div>
    ${student?studentRoster(u.studentTeams):''}

    </div>`;
}

async function recoverStudentPortrait(button){
  if(!confirm('Allow Gemini to reprocess your stored verified college ID to recover only the original portrait?'))return;
  button.disabled=true;
  try{const d=await cpPost('identity/recover-portrait',{consent:true});state.user.photoUrl=d.photoUrl;render();toast('Verified portrait recovered.');}
  catch(e){toast(e.message);button.disabled=false}
}
