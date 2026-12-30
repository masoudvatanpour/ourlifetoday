// Standalone pages stay public. Load account services only on explicit menu use.
const panel = document.getElementById('olt-app-menu');
const fallback = panel.querySelector('a');
let controller;
let subscription;

function reset() {
  controller?.abort();
  subscription?.unsubscribe();
  panel.replaceChildren(fallback);
}

function link(label, href) {
  const item = document.createElement('a');
  item.textContent = label;
  item.href = href;
  return item;
}

async function showAccount(signal) {
  const { supabase } = await import('./lib/supabase');
  if (!supabase || signal.aborted) return;
  const { data, error } = await supabase.auth.getSession();
  if (error || signal.aborted) return;
  const user = data.session?.user;
  subscription = supabase.auth.onAuthStateChange((_, session) => {
    if (!signal.aborted && session?.user.id !== user?.id) panel.hidePopover();
  }).data.subscription;
  if (!user) {
    panel.replaceChildren(link('Sign in', '/login'));
    return;
  }
  const email = document.createElement('p');
  email.textContent = user.email || 'Signed in';
  const leave = document.createElement('button');
  leave.type = 'button';
  leave.textContent = 'Sign out';
  leave.onclick = async () => {
    leave.disabled = true;
    leave.textContent = 'Signing out…';
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      location.replace('/apps/');
    } catch {
      leave.textContent = 'Retry sign out';
      leave.disabled = false;
    }
  };
  panel.replaceChildren(email, leave);
  const { isStudioOwner } = await import('./lib/studioOwner');
  if (signal.aborted) return;
  const owner = await isStudioOwner(user.id, signal);
  if (owner && !signal.aborted) {
    panel.prepend(link('Daybook', '/apps/#daybook'));
  }
}

panel.addEventListener('toggle', event => {
  reset();
  if (event.newState !== 'open') return;
  controller = new AbortController();
  showAccount(controller.signal).catch(() => { /* Preserve the directory fallback. */ });
});
window.addEventListener('pagehide', reset);
