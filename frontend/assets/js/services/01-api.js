/* ==========================================================================
   STARTUPBRIDGE APPLICATION LOGIC
   Single application script: shared API/data helpers, session, routing, all
   role portals, messaging, notifications, profiles, admin tools, and AI.
   Built from the former js/data and js/app files; order is significant.
   ========================================================================== */

/* --------------------------------------------------------------------------
   SECTION: 01-api.js
   -------------------------------------------------------------------------- */
// 01-api.js - split from data.js (source lines 1-54).
/**
 * STARTUPBRIDGE DATA LAYER
 * All real backend/database communication lives here.
 * No demo data, no fake fallbacks — API failures surface as errors / empty states.
 * Load before app.js. These functions run after app initialization and use its globals.
 */
window.sbDebug = window.sbDebug || function () {};

// ---------------------------------------------------------------------------
// API bridge — throws on failure, never fabricates records
// ---------------------------------------------------------------------------
const activeReads = new Map();
function api(path,opt={}){
  if(opt.method && opt.method.toUpperCase()!=="GET")activeReads.clear();
  if(Object.keys(opt).length || !/^\/(public\/stats|auth\/profile|notifications|campus\/(ideas|profile|projects))$/.test(path))return requestApi(path,opt);
  const key=JSON.stringify([state.user?.id,state.user?.role,path]);
  if(!activeReads.has(key)){
    const request=requestApi(path,opt).finally(()=>{if(activeReads.get(key)===request)activeReads.delete(key)});
    activeReads.set(key,request);
  }
  return activeReads.get(key);
}
async function requestApi(path, opt = {}) {
  let r;
  try {
    const isForm = opt.body instanceof FormData;
    const raw = opt.body;
    const body = (isForm || typeof raw === 'string') ? raw : JSON.stringify(raw);
    r = await fetch(API + path, {
      credentials: 'include',
      signal: opt.signal || AbortSignal.timeout(20000),
      headers: {
        ...(isForm || raw===undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(opt.headers || {})
      },
      ...opt,
      ...(raw !== undefined ? { body } : {})
    });
  } catch (e) {
    if(e.name==='TimeoutError')throw new Error('Server request timed out. Please retry.');
    throw new Error('Unable to reach the server. Please make sure the backend is running at ' + API);
  }
  const t = await r.text();
  let d = {};
  try { d = t ? JSON.parse(t) : {}; } catch { d = { error: t || ('HTTP ' + r.status) }; }
  if (!r.ok) throw new Error(d.message || d.error || 'Request failed (' + r.status + ')');
  return d;
}



