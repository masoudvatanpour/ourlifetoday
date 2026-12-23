// No account client or database. The invitation stays in the URL fragment.
// Public Broadcast carries only the channel digest and encrypted messages.
import { RealtimeClient } from '@supabase/realtime-js';
const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
const bytes = (s) => Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const encode = (s) => new TextEncoder().encode(s);
export async function connect(type, secret, callbacks) {
  const url = import.meta.env.VITE_SUPABASE_URL,
    apikey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !apikey || !crypto.subtle) throw Error('Online matches unavailable');
  const id = hex(random(12)),
    key = secret || hex(random(32)),
    side = secret ? 'b' : 'w';
  const name = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encode(type + key))));
  const cipher = await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['encrypt', 'decrypt']);
  let client;
  const openClient = () => new RealtimeClient(url.replace(/^http/, 'ws') + '/realtime/v1', {
    params: { apikey },
    vsn: '1.0.0',
  });
  const expiry = Date.now() + 90 * 60000;
  let peer = '',
    seen = 0,
    status = '',
    channel,
    timer,
    online = false,
    closed = false,
    joined = false,
    started = 0,
    budget = 0;
  function update(value) {
    if (value !== status) {
      status = value;
      callbacks.update(value);
    }
  }
  async function send(kind = 'sync', at = callbacks.moves().length - 1, to = peer) {
    if (!online || closed || !channel || budget >= 4096) return;
    budget++;
    const moves = callbacks.moves(),
      m = { id, side, to, kind, n: moves.length, at, move: moves[at] };
    const iv = random(12);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cipher, encode(JSON.stringify(m)));
    if (!online || closed || !channel) return;
    return channel.send({
      type: 'broadcast',
      event: 'play',
      payload: { iv: hex(iv), data: hex(new Uint8Array(data)) },
    });
  }
  async function read({ payload: p }) {
    if (
      closed ||
      !online ||
      typeof p?.data !== 'string' ||
      p.data.length > 768 ||
      !/^[a-f0-9]{24}$/.test(p.iv) ||
      !/^[a-f0-9]+$/.test(p.data)
    )
      return;
    let m;
    try {
      const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(p.iv) }, cipher, bytes(p.data));
      m = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return;
    }
    if (
      closed ||
      !online ||
      !m ||
      m.side !== (side === 'w' ? 'b' : 'w') ||
      !/^[a-f0-9]{24}$/.test(m.id) ||
      (m.to && m.to !== id) ||
      !Number.isSafeInteger(m.n) ||
      m.n < 0
    )
      return;
    if (m.kind === 'busy') {
      if (!joined) stop('Link in use');
      return;
    }
    if (peer && m.id !== peer) {
      if (side === 'w' && !m.to) send('busy', -1, m.id);
      return;
    }
    if (m.kind === 'leave') {
      if (peer === m.id) stop('Friend left');
      return;
    }
    if (m.kind !== 'sync') return;
    // The host offers the second seat to the first tab. The guest acknowledges it.
    if (side === 'b' && !m.to) {
      send();
      return;
    }
    peer = m.id;
    seen = Date.now();
    if (!m.to) {
      send();
      return;
    }
    const first = !joined;
    joined = true;
    update('Connected');
    const n = callbacks.moves().length;
    // Acknowledge one legal ply at a time, including successive jumps. A missing
    // message is requested again by exchanging move counts on the next heartbeat.
    if (m.n > n) {
      if (m.at === n && typeof m.move === 'string' && callbacks.receive(m.move)) send();
      else if (m.at !== n) send();
    } else if (m.n < n) send('sync', m.n);
    else if (first) send();
  }
  function disconnect() {
    clearInterval(timer);
    online = false;
    const old = channel;
    channel = null;
    if (old) client.removeChannel(old).catch(() => {});
    client?.disconnect();
    client = null;
  }
  function stop(reason) {
    if (closed) return;
    closed = true;
    disconnect();
    document.removeEventListener('visibilitychange', resume);
    removeEventListener('online', resume);
    removeEventListener('offline', resume);
    removeEventListener('pagehide', hide);
    if (reason) update(reason);
  }
  function tick() {
    const now = Date.now();
    if (now >= expiry || budget >= 4096) return stop('Match expired');
    if (now - started > 45000 && (!online || (!joined && side === 'b'))) return stop('Connection failed');
    if (!online) return;
    if (joined && now - seen > 21500) update('Waiting for friend…');
    send();
  }
  function hide() {
    disconnect();
    update('Reconnecting…');
  }
  function resume() {
    if (closed) return;
    if (document.hidden || !navigator.onLine) return hide();
    if (channel) return;
    started = Date.now();
    if (started >= expiry) return stop('Match expired');
    update('Connecting…');
    timer = setInterval(tick, 6500);
    // Disconnect and unsubscribe can finish after a quick app switch.
    // An old socket must never close the resumed session.
    client = openClient();
    const room = (channel = client.channel('table-' + name, {
      config: { broadcast: { self: false, ack: true } },
    }));
    room.on('broadcast', { event: 'play' }, read).subscribe((s) => {
      if (channel !== room || closed) return;
      if (s === 'SUBSCRIBED') {
        online = true;
        update(peer ? 'Reconnecting…' : 'Waiting for friend…');
        send();
      } else {
        if (online) started = Date.now();
        online = false;
        update('Reconnecting…');
      }
    });
  }
  return {
    key,
    send: () => send(),
    start() {
      document.addEventListener('visibilitychange', resume);
      addEventListener('online', resume);
      addEventListener('offline', resume);
      addEventListener('pagehide', hide);
      resume();
    },
    close() {
      if (!online || !joined) stop();
      else {
        send('leave').finally(() => stop());
        setTimeout(() => stop(), 1000);
      }
    },
  };
}
