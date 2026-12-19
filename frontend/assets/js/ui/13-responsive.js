// Apply shared presentation to dynamically rendered tables and status labels.
(function(){
  if(typeof MutationObserver==='undefined')return;
  const badges='.pill,.badge,.status-badge,.id-alert,.kpi-trend[data-status],.btn.success,.btn.warning,.btn.danger';
  function paint(el){
    const text=(el.dataset.status||el.textContent).trim().toLowerCase().replaceAll('_',' ');
    let tone='';
    if(/suspended|paused|changes requested|modify|revoke/.test(text))tone='pause';
    else if(/reject|denied|failed|delete|deletion|declined|invalid|expired|unavailable|not verified|blocked/.test(text))tone='error';
    else if(/pending|under review|waiting|unverified|in review|queued|processing|in progress|awaiting/.test(text))tone='pending';
    else if(/^(active|approved|accepted|verified|success|cleared|resolved|completed|available|access approved|approve|accept|restore|resume)\b/.test(text))tone='success';
    if(tone)el.dataset.tone=tone;else delete el.dataset.tone;
  }
  function adapt(table){
    const headers=Array.from(table.tHead?.rows[0]?.cells||[],cell=>cell.textContent.trim());
    if(!headers.length)return;
    table.setAttribute('data-mobile-cards','');
    for(const body of table.tBodies)for(const row of body.rows)Array.from(row.cells).forEach((cell,index)=>{
      if(!cell.hasAttribute('data-label')&&cell.colSpan===1)cell.dataset.label=headers[index]||'';
    });
  }
  function update(el){
    if(el.nodeType!==1)return;
    if(el.matches(badges))paint(el);
    el.querySelectorAll(badges).forEach(paint);
    el.querySelectorAll('#appContent table').forEach(adapt);
    const table=el.closest('#appContent table');if(table)adapt(table);
    for(const node of el.querySelectorAll('.mobile-feedback'))feedback(node);
    if(el.matches('.mobile-feedback'))feedback(el);
    if(el.matches('#appContent table'))adapt(el);
  }
  function feedback(node){
    const field=document.getElementById(({mobileFeedback:'suMobile',suConfirmFeedback:'suConfirmPassword'})[node.id]||'');
    if(!field)return;
    if(node.classList.contains('err')||node.classList.contains('ok'))field.setAttribute('aria-invalid',String(node.classList.contains('err')));
    else field.removeAttribute('aria-invalid');
  }
  new MutationObserver(records=>{
    const roots=new Set();
    for(const r of records){
      if(r.target.matches?.(badges+',.mobile-feedback'))roots.add(r.target);
      for(const el of r.addedNodes)if(el.nodeType===1)roots.add(el);
    }
    for(const el of roots)if(el.isConnected)update(el);
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('input',e=>{
    const form=e.target.closest?.('form');
    if(!form)return;
    const auth=form.querySelector('.auth-inline-error');
    if(auth)auth.textContent='';
  });
  update(document.body);
  function sizeDialog(){
    const overlay=document.querySelector('#activeModal');
    if(!overlay||!window.visualViewport)return;
    overlay.style.setProperty('--visible-height',window.visualViewport.height+'px');
    overlay.style.setProperty('--visible-top',window.visualViewport.offsetTop+'px');
  }
  window.visualViewport?.addEventListener('resize',sizeDialog);
  window.visualViewport?.addEventListener('scroll',sizeDialog);
  document.addEventListener('focusin',sizeDialog);
})();
