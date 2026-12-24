// All budgets count attempted reads, not only successful responses. No records,
// user IDs, credentials or response bodies are written to Web Storage.
export const pollPolicies = Object.freeze({
  directoryCount: { interval: 60_000, cap: 240 },
  directoryCatalog: { interval: 300_000, cap: 48 },
  library: { interval: 60_000, cap: 240 },
  reminders: { interval: 60_000, cap: 240 },
  inbox: { interval: 15_000, cap: 120 },
});
const DAY = 86_400_000;
export function isAuthFailure(error) {
  return [401,403,'401','403','42501','PGRST301','PGRST302','PGRST303'].includes(error?.status)
    || ['42501','PGRST301','PGRST302','PGRST303'].includes(error?.code);
}
export function isForbiddenFailure(error) {
  return [403,'403','42501'].includes(error?.status) || ['42501'].includes(error?.code);
}
export function retryAfterMs(value, now=Date.now()) {
  if (value == null || value === '') return 0;
  const seconds = Number(value);
  return Number.isFinite(seconds) ? Math.max(0,seconds*1000) : Math.max(0,Date.parse(value)-now || 0);
}
const memory = new Map();
const authFailures = new Map();
const authResumers = new Set();
function haltKind(error) {
  return isForbiddenFailure(error) ? 'forbidden' : 'session';
}
// After a real sign-in or account change, drop every tab-wide auth halt
// and let still-mounted pollers try again. Callers must not invoke this while
// signed out, or unauthenticated reads would resume.
export function resumePollingAfterAuth() {
  authFailures.clear();
  for (const resume of [...authResumers]) resume('all');
}
// Token refresh or same-user restore may recover an expired session (401).
// Persistent 403/42501 halts stay until sign-out and a later sign-in.
export function resumePollingAfterSessionRefresh() {
  for (const [key, kind] of [...authFailures]) {
    if (kind === 'session') authFailures.delete(key);
  }
  for (const resume of [...authResumers]) resume('session');
}
export function makeBudget(key, storage, now) {
  const name = 'olt.poll.v1.'+key;
  function get() {
    let value=memory.get(name);
    try {
      const saved=JSON.parse(storage?.getItem(name) || 'null');
      if(saved && (!value || saved.last >= value.last))value=saved;
    } catch {}
    const day=Math.floor(now()/DAY);
    return value?.day===day?value:{day,count:0,last:0,blockedUntil:0};
  }
  function put(value) {
    memory.set(name,value);
    try { storage?.setItem(name,JSON.stringify(value)); } catch {}
  }
  return { get, put };
}

// A single sequential request per controller. The shared budget survives
// component teardown/remount; sessionStorage also survives a tab reload.
export function startBoundedPoll({
  key, authKey=key, policy, read, onError=()=>{}, onPause=()=>{}, automatic=true,
  now=Date.now, random=Math.random, schedule=setTimeout, cancel=clearTimeout,
  doc=globalThis.document, win=globalThis.window, storage=(() => {try{return globalThis.sessionStorage;}catch{return null;}})(),
}) {
  const budget=makeBudget(key,storage,now);
  let timer, controller, requested=false, stopped=false, authStopped=authFailures.has(authKey), authHalt=authFailures.get(authKey), failures=0, empty=0, retryAt=0, wanted=true;
  const usable=()=>!doc?.hidden&&win?.navigator?.onLine!==false;
  function clear(){if(timer!==undefined)cancel(timer);timer=undefined;}
  function plan(at){
    clear();
    if(stopped||authStopped||!usable())return;
    timer=schedule(()=>{timer=undefined;void run();},Math.max(0,at-now()));
  }
  function earliest() {
    const b=budget.get();
    return Math.max(b.count>=policy.cap?(b.day+1)*DAY:0,b.last?b.last+(requested?Math.min(5000,policy.interval):policy.interval):0,b.blockedUntil||0,requested?0:retryAt);
  }
  async function run() {
    clear();
    if(stopped||authStopped||controller||!wanted)return;
    if(!usable()){onPause();return;}
    if(earliest()>now()){if(budget.get().count>=policy.cap)onPause();plan(earliest());return;}
    requested=false;
    const b=budget.get();
    budget.put({...b,count:b.count+1,last:now()});
    const current=new AbortController();
    controller=current;
    const timeout=schedule(()=>current.abort(new Error('Refresh timed out')),12000);
    try {
      const result=await read(current.signal);
      if(stopped||current.signal.aborted)throw current.signal.reason;
      failures=0;
      empty=result?.empty?Math.min(empty+1,6):0;
      // Result may opt out of polling when no pending work remains.
      wanted=requested||(automatic&&result?.continue!==false);
      retryAt=now()+policy.interval*Math.pow(2,empty)*(1+random()*.2);
    }catch(error){
      if(stopped||!usable())return;
      if(isAuthFailure(error)){
        authStopped=true;authHalt=haltKind(error);authFailures.set(authKey,authHalt);onError(error,'auth');return;
      }
      failures++;
      const serverDelay=retryAfterMs(error?.retryAfter,now());
      retryAt=now()+Math.max(serverDelay,policy.interval*Math.pow(2,Math.min(failures,6))*(1+random()*.2));
      budget.put({...budget.get(),blockedUntil:retryAt});
      onError(error,failures>=2?'paused':'retry');
      if(failures>=2)wanted=false;
    }finally{
      cancel(timeout);
      if(controller===current)controller=undefined;
      if(!stopped&&!authStopped&&wanted&&usable())plan(earliest());
    }
  }
  let wasUnavailable=!usable();
  function wake(event){
    if(!usable()){
      wasUnavailable=true;clear();controller?.abort();if(win?.navigator?.onLine===false)onPause();return;
    }
    // Visibility/focus must never bypass rate, backoff, cap or auth stop.
    if(!authStopped && (failures<2 || wasUnavailable)){wanted=true;if(wasUnavailable)failures=0;if(!controller)plan(earliest());}
    wasUnavailable=false;
  }
  function refresh(){
    if(authStopped){onError({status:401},'auth');return;}
    wanted=true;requested=true;failures=0;return run();
  }
  function resumeAuth(scope='all'){
    if(stopped||!authStopped)return;
    if(scope==='session'&&authHalt!=='session')return;
    authStopped=false;authHalt=undefined;wanted=true;requested=true;failures=0;
    if(!usable()||controller)return;
    plan(earliest());
  }
  authResumers.add(resumeAuth);
  doc?.addEventListener('visibilitychange',wake);
  win?.addEventListener('online',wake);
  win?.addEventListener('offline',wake);
  win?.addEventListener('focus',wake);
  if(authStopped)onError({status:401},'auth');else {requested=true;plan(earliest());}
  return {refresh,stop(){stopped=true;authResumers.delete(resumeAuth);clear();controller?.abort();doc?.removeEventListener('visibilitychange',wake);
    for(const event of ['online','offline','focus'])win?.removeEventListener(event,wake);}};
}
