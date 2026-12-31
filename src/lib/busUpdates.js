// One signal-only subscription per client and account. A tick has no authority
// or content. Each consumer still reads through its own scoped API.
const clients = new WeakMap();

export function busUpdates(client, owner, onChange) {
  if (!client || !owner) return () => {};
  if (!clients.has(client)) clients.set(client, new Map());
  const accounts = clients.get(client);
  if (!accounts.has(owner)) accounts.set(owner, createFeed(client, owner));
  const feed = accounts.get(owner);
  // Both consumers load their own initial state. Joining must not wake siblings.
  const listener = () => onChange();
  feed.listeners.add(listener);
  if (feed.listeners.size===1) feed.sync();
  return () => {
    if (!feed.listeners.delete(listener) || feed.listeners.size) return;
    feed.close();
    accounts.delete(owner);
  };
}

function createFeed(client, owner) {
  const listeners = new Set();
  let channel, timer, last=0, count=0, busy=false, pending=false;
  const visible = () => listeners.size && !document.hidden && navigator.onLine;
  function schedule() {
    if (!visible() || timer || count>=120) return;
    if (busy) { pending=true; return; }
    timer=setTimeout(async()=>{
      timer=null;
      if (!visible()) return;
      count++;
      last=Date.now();
      busy=true;
      // A slow reader gets at most one trailing refresh. A failed reader
      // cannot prevent delivery to the others.
      await Promise.allSettled([...listeners].map(async read=>read()));
      busy=false;
      if (pending) { pending=false; schedule(); }
    },Math.max(500,last+5000-Date.now()));
  }
  function sync() {
    if (!visible()) {
      clearTimeout(timer);
      timer=null;
      pending=false;
      const old=channel;
      channel=null;
      if (old) void client.removeChannel(old);
    } else if (!channel) {
      const current=channel=client.channel('bus-ui-'+crypto.randomUUID());
      const wake=()=>{ if (channel===current) schedule(); };
      current.on('postgres_changes',{event:'*',schema:'public',table:'agent_bus_ticks',filter:'owner_id=eq.'+owner},wake)
        .subscribe(status=>{if(status==='SUBSCRIBED')wake();});
    }
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('online',sync);
  window.addEventListener('offline',sync);
  return {listeners,sync,close(){
    sync();
    document.removeEventListener('visibilitychange',sync);
    window.removeEventListener('online',sync);
    window.removeEventListener('offline',sync);
  }};
}
