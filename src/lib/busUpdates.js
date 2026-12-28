// A tick is only an invalidation. Read content via the normal owner-scoped APIs.
export function busUpdates(client, owner, onChange) {
  let channel, timer, closed=false, last=0, count=0;
  function schedule() {
    if (closed || timer || document.hidden || !navigator.onLine || count>=120) return;
    timer=setTimeout(()=>{
      timer=null;
      if(closed || document.hidden || !navigator.onLine)return;
      count++;
      last=Date.now();
      onChange();
    },Math.max(500,last+5000-Date.now()));
  }
  function sync() {
    if (closed || document.hidden || !navigator.onLine) {
      clearTimeout(timer);
      timer=null;
      if(channel)void client.removeChannel(channel);
      channel=null;
    } else if (!channel) {
      channel=client.channel('bus-ui-'+crypto.randomUUID())
        .on('postgres_changes',{event:'*',schema:'public',table:'agent_bus_ticks',filter:'owner_id=eq.'+owner},schedule)
        .subscribe(status=>{if(status==='SUBSCRIBED')schedule();});
    }
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('online',sync);
  window.addEventListener('offline',sync);
  sync();
  return ()=>{
    closed=true;
    sync();
    document.removeEventListener('visibilitychange',sync);
    window.removeEventListener('online',sync);
    window.removeEventListener('offline',sync);
  };
}
