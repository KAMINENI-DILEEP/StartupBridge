const studentPath='/campus/identity/';
function studentCheck(){
  const user=state.user,host=document.getElementById('app');
  document.title='Student verification | StartupBridge';
  const {record:r,colleges=[],error}=user.checkID||{};
  const waiting=r?.outcome==='APPEALED',year=new Date().getFullYear();
  const selected=colleges.find(c=>c.code===r?.institution);
  const districts=[...new Set(colleges.map(c=>c.district).filter(x=>x&&!/^(not\s*verified|unverified)$/i.test(x.trim())))].sort();
  host.innerHTML=`<main class="id-page"><header><strong>StartupBridge &nbsp; / &nbsp; Student access</strong><button class="btn outline" onclick="sbLogout()">Sign out</button></header>
  <section class="id-banner"><b>ACCOUNT CREATED &nbsp; / &nbsp; ID CHECK &nbsp; / &nbsp; DASHBOARD</b>
  <h1>${waiting?'Your appeal is under review':'Verify your student ID'}</h1>
  <p>${esc(user.name)} · ${esc(user.email)}</p></section>
  ${error?`<p role="alert" class="field-error">${esc(error)}</p>`:''}
  ${r?.reason?`<div class="id-alert sb-status-panel" data-tone="${waiting?'pending':r.outcome==='RETRY'?'warning':'error'}" data-status="${waiting?'PENDING':esc(r.outcome)}"  role="status"><strong>${waiting?'Ticket '+esc(r.ticket):r.outcome==='RETRY'?'Check unavailable':'Verification unsuccessful'}</strong><p>${esc(r.reason)}</p></div>`:''}
  <div class="id-bar"><p>Dashboard access opens after approval.</p><button class="btn outline" onclick="location.reload()">Refresh status</button></div>
  ${r&&!waiting?`<form id="idCheck">
  <section><h2>01 &nbsp; College details</h2><div class="id-cols">
  <label>State<select class="input"><option>Andhra Pradesh</option></select></label>
  <label>District<select id="district" class="input"><option value="">All districts</option>${districts.map(x=>`<option>${esc(x)}</option>`).join('')}</select></label>
  <label>College<select class="input" name="code" required></select></label>
  <label>Roll number<input class="input" name="roll" required maxlength="48" value="${esc(r.roll_no||'')}" placeholder="As printed on your ID"></label>
  <label>Department<input class="input" name="department" required maxlength="200" value="${esc(r.department||'')}" placeholder="e.g. Computer Science"></label>
  <label>Graduation year<input class="input" type="number" name="year" min="${year}" max="${year+8}" required value="${r.grad_year||''}"></label></div>
  </section>
  <section><h2>02 &nbsp; Official ID card</h2><p>Keep all four corners visible. Use JPG, PNG or one-page PDF, up to 5 MB per file. The back is optional.</p><br>
  <div class="id-cols"><label>Front of card (required)<input type="file" required accept="image/jpeg,image/png,application/pdf" name="front"></label><label>Back of card (optional)<input type="file" accept="image/jpeg,image/png,application/pdf" name="back"></label></div>
  <label class="id-consent"><input type="checkbox" name="consent" value="true" required>I confirm these details are mine and agree to Gemini checking my ID images. A portrait cropped from my ID will serve as my locked profile image for teammates and admins. Approved cards are kept for administrator review. If I appeal, an administrator can review the images. A rejected appeal removes them.</label>
  <p role="alert"></p><button class="btn primary">Verify student ID</button></section></form>`:''}
  ${r?.reason&&!waiting&&!r.ticket?'<section><h2>Need another review?</h2><p>Ask an administrator to review your student ID. No explanation is required.</p><button class="btn outline" type="button" onclick="appealCard()">Request admin review</button></section>':''}
  <section><h2>Support tickets</h2><div id="idTickets">Loading…</div><div id="userTicketDetail"></div></section>
  <details><summary>Missing college or registration issue?</summary>${cpForm('<textarea class="input" name="message" required maxlength="1000" placeholder="Include college, town and district. Do not attach your ID."></textarea>','collegeHelp','Create ticket')}</details></main>`;
  const target=document.getElementById('idTickets');
  sbSupportMy().then(list=>{target.replaceChildren();if(!list.length)target.textContent='No tickets yet.';
    for(const t of list){const b=document.createElement('button');b.className='btn outline';b.textContent=t.ticketNumber+' · '+t.status;b.onclick=()=>openUserTicket(t.ticketNumber);target.append(b)}});
  const f=document.getElementById('idCheck');if(!f)return;
  const district=f.querySelector('#district'),options=f.elements.code;
  function filter(){
    const matches=colleges.filter(c=>!district.value||district.value===c.district);
    options.replaceChildren(new Option('Choose college',''),...matches.map(c=>new Option(c.name+' · '+c.place,c.code)));
    if(matches.length===1)options.value=matches[0].code;
  }
  district.onchange=filter;filter();if(selected)options.value=selected.code;
  const submit=f.querySelector("button");const validate=()=>{submit.disabled=!f.checkValidity()};f.addEventListener("input",validate);f.addEventListener("change",validate);validate();
  f.onsubmit=async e=>{
    e.preventDefault();const b=f.querySelector('button'),msg=f.querySelector('[role=alert]');
    if(b.disabled)return;
    b.disabled=true;b.textContent='Checking student ID…';msg.textContent='';
    try{
      const data=new FormData(f);
      if(['front','back'].some(k=>data.get(k).size>5242880))throw Error('Maximum size is 5 MB per file.');
      if(!data.get('back').size)data.delete('back');
      await api(studentPath+'submit',{method:'POST',body:data});location.reload();
    }catch(x){msg.textContent=x.message;b.disabled=false;b.textContent='Try again'}
  };
}
async function appealCard(body={}){try{await api(studentPath+'appeal',{method:'POST',body});location.reload()}catch(e){toast(e.message||'Could not request review.')}}
async function collegeHelp({message}){await sbSupportCreate('Student registration help','Other',message,'STUDENT_PORTAL');location.reload()}
async function reviewCard(number){
  const host=document.getElementById('cardReview');if(!host)return;
  const path=studentPath+'review/'+encodeURIComponent(number);
  try{
    const r=await api(path);
    host.innerHTML=`<p>${esc(r.college.name)} · ${esc(r.college.place)} · ${esc(r.roll_no)} · ${esc(r.department)} · ${r.grad_year}</p>
      <div class="id-cols"><a target="_blank" rel="noopener" href="${API+path}/front"><img alt="ID front" src="${API+path}/front"></a>${r.backImageAvailable?`<a target="_blank" rel="noopener" href="${API+path}/back"><img alt="ID back" src="${API+path}/back"></a>`:''}</div>
      <label>Confirmed department name<input class="input" data-id-department maxlength="200" value="${esc(r.department)}"></label>
      <textarea data-id-note class="input" maxlength="350" placeholder="Reason required for rejection"></textarea>
      ${assistBox("identity",number,"review ID appeal")}<button class="btn primary">Approve ID</button> <button class="btn outline">Reject ID</button>`;
    host.querySelectorAll(':scope > button').forEach((b,i)=>b.onclick=async()=>{
      const reason=host.querySelector('textarea').value.trim();if(i&&!reason)return toast('Enter a reason.');
      try{await api(path,{method:'POST',body:{decision:i?'REJECTED':'APPROVED',reason,department:host.querySelector('[data-id-department]').value.trim()}});openAdminTicket(number)}catch(e){toast(e.message)}
    });
  }catch(e){host.textContent=e.message}
}
