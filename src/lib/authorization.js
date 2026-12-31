// Preserve only the validated public request through the existing Google redirect.
// Never store the returned code or provider credentials here.
import { authorization, issuer } from '../../supabase/functions/olt-mcp/oauth.js';
const key='olt_consent_v1';
export function beginConsent(){
  if(location.pathname!=='/oauth/authorize') return;
  let ok=false;
  try {
    sessionStorage.removeItem(key);
    if(location.origin===issuer && window.top===window && authorization(location.search)){
      sessionStorage.setItem(key,JSON.stringify({search:location.search,until:Date.now()+600000}));
      ok=true;
    }
  } catch { /* Fail closed on restricted storage. */ }
  history.replaceState(null,'','/admin/connections'+(ok?'':'#invalid-request'));
}
export function pendingConsent(){
  if(location.hash==='#invalid-request') return {invalid:true};
  try {
    const stored=JSON.parse(sessionStorage.getItem(key));
    if(!stored) return null;
    if(location.origin===issuer && window.top===window && stored.until>Date.now()){
      const request=authorization(stored.search);
      if(request) return {...request,until:stored.until};
    }
    return {invalid:true};
  } catch { return null; }
}
export function clearConsent(){
  try {sessionStorage.removeItem(key);} catch { /* No persistent state. */ }
}
