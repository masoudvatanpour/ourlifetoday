/** Room-code Splendor relay. Loads only after Create or Join. No account client. */
import { RealtimeClient } from '@supabase/realtime-js';
import { normalizeCode } from './room.js';

export { makeRoomCode, normalizeCode } from './room.js';

const hex = (bytes) => Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
const bytes = (s) => Uint8Array.from(s.match(/../g) || [], (x) => parseInt(x, 16));
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const encode = (s) => new TextEncoder().encode(s);

async function digest(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encode(text))));
}

export async function connect(code, callbacks) {
  const url = import.meta.env.VITE_SUPABASE_URL,
    apikey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !apikey || !crypto.subtle) throw Error('Online matches unavailable');
  const room = normalizeCode(code);
  if (room.length !== 6) throw Error('Enter a 6-character room code');
  const id = hex(random(12));
  const name = (await digest('splendor' + room)).slice(0, 32);
  const rawKey = bytes((await digest('splendor-key' + room)).slice(0, 64));
  const cipher = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
  let client;
  const openClient = () =>
    new RealtimeClient(url.replace(/^http/, 'ws') + '/realtime/v1', {
      params: { apikey },
      vsn: '1.0.0',
    });
  const expiry = Date.now() + 90 * 60000;
  let channel,
    timer,
    online = false,
    closed = false,
    started = 0,
    budget = 0,
    status = '';
  function update(value) {
    if (value !== status) {
      status = value;
      callbacks.update(value);
    }
  }
  async function send(payload) {
    if (!online || closed || !channel || budget >= 8192) return;
    budget++;
    const iv = random(12);
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cipher, encode(JSON.stringify({ id, ...payload })));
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
      p.data.length > 48000 ||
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
    if (closed || !online || !m || m.id === id || !/^[a-f0-9]{24}$/.test(m.id)) return;
    callbacks.receive(m);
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
    if (now >= expiry || budget >= 8192) return stop('Match expired');
    if (now - started > 45000 && !online) return stop('Connection failed');
    if (!online) return;
    callbacks.heartbeat?.();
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
    client = openClient();
    const roomChan = (channel = client.channel('splendor-' + name, {
      config: { broadcast: { self: false, ack: true } },
    }));
    roomChan.on('broadcast', { event: 'play' }, read).subscribe((s) => {
      if (channel !== roomChan || closed) return;
      if (s === 'SUBSCRIBED') {
        online = true;
        update('Connected');
        callbacks.heartbeat?.();
      } else {
        if (online) started = Date.now();
        online = false;
        update('Reconnecting…');
      }
    });
  }
  return {
    id,
    code: room,
    send,
    start() {
      document.addEventListener('visibilitychange', resume);
      addEventListener('online', resume);
      addEventListener('offline', resume);
      addEventListener('pagehide', hide);
      resume();
    },
    close() {
      send({ kind: 'leave' }).finally(() => stop());
      setTimeout(() => stop(), 800);
    },
  };
}
