/** Splendor table controller: local, AI, and optional room-code matches. */
import { GEMS, GOLD, TOKENS, cardById, tokenTotal } from './cards.js';
import {
  HAND_LIMIT,
  applyAction,
  canAfford,
  createGame,
  paymentFor,
  prestigeOf,
  packBroadcast,
  unpackBroadcast,
  viewFor,
} from './engine.js';
import { chooseAction, playTurn } from './ai.js';
import { makeRoomCode, normalizeCode } from './room.js';

const $ = (id) => document.getElementById(id);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const GEM_LABEL = {
  diamond: 'Diamond',
  sapphire: 'Sapphire',
  emerald: 'Emerald',
  ruby: 'Ruby',
  onyx: 'Onyx',
  gold: 'Gold',
};

let state = null;
let view = null;
let room = null;
let mode = 'setup';
let localSeat = 0;
let selected = [];
let inspect = null;
let muted = false;
let audio;
let raf = 0;
let previous = 0;
let passLock = false;
let online = null;
let aiTimer = 0;
const hashRoom = normalizeCode((location.hash.match(/room=([A-Za-z0-9]{6})/) || [])[1] || '');
if (hashRoom) history.replaceState(null, '', location.pathname);

function reducedMotion() {
  return reducedQuery.matches;
}

function unlock() {
  if (!window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
  } catch {}
}

function tone(freq, seconds, volume, type = 'sine') {
  if (muted || !audio || audio.state !== 'running') return;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  const t = audio.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.55), t + seconds);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(g).connect(audio.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

function foley(kind) {
  if (kind === 'chip') {
    tone(920, 0.08, 0.05, 'triangle');
    tone(1480, 0.05, 0.03, 'square');
  } else if (kind === 'card') tone(240, 0.12, 0.04, 'sawtooth');
  else if (kind === 'noble') {
    tone(660, 0.18, 0.05);
    tone(990, 0.22, 0.04);
  } else if (kind === 'win') {
    tone(523, 0.2, 0.05);
    tone(784, 0.28, 0.05);
  } else tone(420, 0.08, 0.03);
}

function dialog(title, info, actions) {
  $('heading').textContent = title;
  $('info').textContent = info;
  $('actions').replaceChildren();
  for (const [text, fn, cls = ''] of actions) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.className = cls;
    b.onclick = fn;
    $('actions').append(b);
  }
  if (!$('sheet').open) $('sheet').showModal();
  $('actions').querySelector('button')?.focus();
}

function closeSheet() {
  if ($('sheet').open) $('sheet').close();
}

function currentHumanSeat() {
  if (!state) return 0;
  if (online) return online.seat;
  if (mode === 'pass') return state.turn;
  return localSeat;
}

function canAct() {
  if (!state || state.phase === 'over' || passLock) return false;
  const seat = state.players[state.turn];
  if (!seat || seat.seat === 'ai') return false;
  if (online) return online.seat === state.turn && online.ready;
  return true;
}

function visibleState() {
  if (!state) return null;
  return viewFor(state, currentHumanSeat());
}

function setStatus(text) {
  $('status').textContent = text;
}

function paintHud() {
  if (!state) {
    $('scoreline').textContent = 'Set up a table';
    $('players').replaceChildren();
    return;
  }
  const seat = currentHumanSeat();
  const me = state.players[seat];
  $('scoreline').textContent =
    (state.result ||
      (state.phase === 'discard'
        ? state.players[state.turn].name + ' must return tokens'
        : state.phase === 'noble'
          ? state.players[state.turn].name + ' chooses a noble'
          : state.players[state.turn].name + ' to play')) +
    (state.finalRound && state.phase !== 'over' ? ' · Final round' : '');
  const compactMine = matchMedia('(max-width: 720px)').matches;
  $('mine').textContent = compactMine
    ? me.name + ' · ' + prestigeOf(me) + ' pts · ' + tokenTotal(me.tokens) + '/10 · ' + me.reserved.length + ' reserved'
    : me.name +
      ' · ' +
      prestigeOf(me) +
      ' prestige · ' +
      tokenTotal(me.tokens) +
      '/10 tokens · ' +
      me.reserved.length +
      ' reserved';
  const row = $('players');
  row.replaceChildren();
  state.players.forEach((p, i) => {
    const chip = document.createElement('div');
    chip.className = 'seat' + (i === state.turn ? ' active' : '');
    chip.innerHTML =
      '<strong></strong><span></span><small></small>';
    chip.querySelector('strong').textContent = p.name;
    chip.querySelector('span').textContent = prestigeOf(p) + ' pts · ' + p.cards.length + ' cards';
    chip.querySelector('small').textContent =
      TOKENS.map((t) => GEM_LABEL[t][0] + p.tokens[t]).join(' ') +
      ' · ' +
      GEMS.map((g) => p.cards.filter((c) => c.bonus === g).length).join('-');
    row.append(chip);
  });
  $('confirm').disabled = !canAct() || state.phase !== 'act' || selected.length === 0;
  $('clear').disabled = selected.length === 0;
  paintGems();
  const takeNeed = Math.min(3, GEMS.filter((g) => state.bank[g] > 0).length);
  $('confirm').textContent = selected.length === 1 && state.bank[selected[0]] >= 4 ? 'Take 2 ' + GEM_LABEL[selected[0]] : 'Take selected';
  $('hint').textContent =
    state.phase === 'discard'
      ? 'Return tokens until you hold 10.'
      : 'Tap gems to collect ' + takeNeed + ' colors, or tap a card to inspect.';
  view?.layout(visibleState(), { seat, selected, canAct: canAct() });
}

function commit(action, remote = false) {
  if (!state) return false;
  if (online && !remote && online.host === false) {
    room?.send({ kind: 'action', action, seat: online.seat, seq: state.seq || 0 });
    return true;
  }
  const next = applyAction(state, action);
  if (!next.ok) {
    setStatus(next.error);
    return false;
  }
  const prev = state;
  state = next.state;
  selected = [];
  inspect = null;
  if (action.type === 'take3' || action.type === 'take2' || action.type === 'discard') foley('chip');
  else if (action.type === 'noble' || (state.players[prev.turn]?.nobles.length > prev.players[prev.turn].nobles.length))
    foley('noble');
  else foley('card');
  if (state.phase === 'over') foley('win');
  afterMove();
  if (online && online.host) broadcastState();
  return true;
}

function afterMove() {
  paintHud();
  if (!state) return;
  if (state.phase === 'over') {
    dialog(state.result, 'Prestige wins. Fewest development cards breaks a tie.', [
      ['New table', showSetup, 'hot'],
      ['View table', closeSheet],
    ]);
    return;
  }
  if (state.phase === 'discard' && canAct()) return showDiscard();
  if (state.phase === 'noble' && canAct()) return showNobles();
  if (mode === 'pass' && state.players[state.turn].seat === 'human' && state.players.filter((p) => p.seat === 'human').length > 1) {
    passLock = true;
    dialog('Pass the device', 'Hand the table to ' + state.players[state.turn].name + '.', [
      [
        'I am ' + state.players[state.turn].name,
        () => {
          passLock = false;
          closeSheet();
          paintHud();
          maybeAi();
        },
        'hot',
      ],
    ]);
    return;
  }
  maybeAi();
}

function maybeAi() {
  clearTimeout(aiTimer);
  if (!state || state.phase === 'over') return;
  const seat = state.players[state.turn];
  if (!seat || seat.seat !== 'ai') return;
  if (online && !online.host) return;
  aiTimer = setTimeout(() => {
    if (!state || state.players[state.turn]?.seat !== 'ai') return;
    if (state.phase === 'discard' || state.phase === 'noble') {
      const action = chooseAction(state);
      if (action) commit(action, true);
      return;
    }
    const turn = playTurn(state);
    if (turn.ok) {
      state = turn.state;
      foley(state.phase === 'over' ? 'win' : 'card');
      afterMove();
      if (online?.host) broadcastState();
      return;
    }
    const fallback = chooseAction(state);
    if (fallback) commit(fallback, true);
    else setStatus(turn.error || 'The AI could not move.');
  }, reducedMotion() ? 40 : 520);
}

function showDiscard() {
  const player = state.players[state.turn];
  const extra = tokenTotal(player.tokens) - HAND_LIMIT;
  const give = { diamond: 0, sapphire: 0, emerald: 0, ruby: 0, onyx: 0, gold: 0 };
  dialog('Return tokens', 'Hold at most 10 tokens. Return ' + extra + '.', [
    [
      'Confirm discard',
      () => {
        const n = TOKENS.reduce((s, t) => s + give[t], 0);
        if (n !== extra) return;
        closeSheet();
        commit({ type: 'discard', tokens: give });
      },
      'hot',
    ],
  ]);
  const box = document.createElement('div');
  box.className = 'discard-grid';
  for (const token of TOKENS) {
    const row = document.createElement('label');
    row.innerHTML = '<span></span><button type="button">−</button><b>0</b><button type="button">+</button>';
    row.querySelector('span').textContent = GEM_LABEL[token] + ' · ' + player.tokens[token];
    const value = row.querySelector('b');
    row.querySelectorAll('button')[0].onclick = () => {
      give[token] = Math.max(0, give[token] - 1);
      value.textContent = give[token];
    };
    row.querySelectorAll('button')[1].onclick = () => {
      give[token] = Math.min(player.tokens[token], give[token] + 1);
      value.textContent = give[token];
    };
    box.append(row);
  }
  $('actions').prepend(box);
}

function showNobles() {
  dialog(
    'A noble visits',
    'Choose one noble. Only one may visit each turn.',
    state.pendingNobles.map((id) => [
      'Invite ' + id.toUpperCase(),
      () => {
        closeSheet();
        commit({ type: 'noble', id });
      },
      'hot',
    ]),
  );
}

function showInspect(pick) {
  if (!state) return;
  const seat = currentHumanSeat();
  const shown = visibleState();
  const player = shown.players[seat];
  let card = null;
  if (pick.source === 'reserved') card = player.reserved.find((c) => c.id === pick.cardId);
  else card = cardById(pick.cardId) || shown.market[pick.tier]?.[pick.index];
  if (!card || card.hidden) {
    dialog('Reserved card', 'This reserved development is hidden from other merchants.', [['Close', closeSheet, 'hot']]);
    return;
  }
  inspect = pick;
  const pay = paymentFor(player, card);
  const cost = GEMS.filter((g) => card.cost[g]).map((g) => card.cost[g] + ' ' + GEM_LABEL[g]).join(', ');
  dialog(
    (card.points ? card.points + ' prestige · ' : '') + GEM_LABEL[card.bonus] + ' bonus',
    'Cost: ' + (cost || 'none') + (pay ? '. You can buy this card.' : '. Not affordable yet.'),
    [
      canAct() && canAfford(player, card)
        ? [
            'Buy card',
            () => {
              closeSheet();
              commit({ type: 'buy', source: pick.source, cardId: card.id, tier: pick.tier, index: pick.index });
            },
            'hot',
          ]
        : null,
      canAct() && pick.source === 'market' && player.reserved.length < 3
        ? [
            'Reserve card',
            () => {
              closeSheet();
              commit({ type: 'reserve', source: 'market', cardId: card.id, tier: pick.tier, index: pick.index });
            },
          ]
        : null,
      ['Close', closeSheet],
    ].filter(Boolean),
  );
}

function onPick(pick) {
  unlock();
  if (!pick || !state) return;
  if (pick.type === 'token') {
    if (!canAct() || state.phase !== 'act') return;
    if (pick.gem === GOLD) {
      setStatus('Gold is only taken by reserving a card.');
      return;
    }
    if (selected.includes(pick.gem)) selected = selected.filter((g) => g !== pick.gem);
    else if (selected.length < 3) selected = selected.concat(pick.gem);
    paintHud();
    return;
  }
  if (pick.type === 'deck') {
    if (!canAct() || state.phase !== 'act') return;
    dialog('Reserve from the deck?', 'Take the top tier ' + pick.tier + ' card without revealing it.', [
      [
        'Reserve blind',
        () => {
          closeSheet();
          commit({ type: 'reserve', source: 'deck', tier: pick.tier });
        },
        'hot',
      ],
      ['Cancel', closeSheet],
    ]);
    return;
  }
  if (pick.type === 'card') showInspect(pick);
  if (pick.type === 'noble' && state.phase === 'noble' && canAct()) {
    commit({ type: 'noble', id: pick.id });
  }
}

function paintGems() {
  const row = $('gems');
  if (!row || !state) return;
  row.replaceChildren();
  for (const gem of GEMS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.gem = gem;
    b.setAttribute('aria-pressed', String(selected.includes(gem)));
    b.setAttribute('aria-label', GEM_LABEL[gem] + ', ' + state.bank[gem] + ' in bank');
    b.textContent = GEM_LABEL[gem] + ' ' + state.bank[gem];
    b.disabled = !canAct() || state.phase !== 'act' || state.bank[gem] < 1;
    b.onclick = () => onPick({ type: 'token', gem });
    row.append(b);
  }
}

function confirmTake() {
  if (!canAct() || !state || state.phase !== 'act') return;
  if (selected.length === 1 && state.bank[selected[0]] >= 4) {
    commit({ type: 'take2', color: selected[0] });
    return;
  }
  commit({ type: 'take3', colors: selected.slice() });
}

function startLocal(config, keepOnline = false) {
  if (!keepOnline) {
    online = null;
    room?.close();
    room = null;
    mode = config.seats.filter((s) => s === 'human').length > 1 ? 'pass' : 'solo';
    localSeat = config.seats.findIndex((s) => s === 'human');
    if (localSeat < 0) localSeat = 0;
  } else {
    mode = 'online';
    localSeat = online?.seat ?? 0;
  }
  state = createGame({
    playerCount: config.seats.length,
    seed: (Math.random() * 1e9) | 0,
    names: config.names,
    seats: config.seats,
  });
  closeSheet();
  $('setup').hidden = true;
  $('table').hidden = false;
  passLock = false;
  view?.resize();
  view?.setPreset('table');
  paintHud();
  kick();
  afterMove();
}

function showSetup() {
  closeSheet();
  room?.close();
  room = null;
  online = null;
  state = null;
  mode = 'setup';
  $('setup').hidden = false;
  $('table').hidden = true;
  setStatus('Choose seats, then start.');
}

function readSetup() {
  const count = +$('count').value;
  const seats = [];
  const names = [];
  for (let i = 0; i < count; i++) {
    seats.push($('seat' + i).value);
    names.push($('name' + i).value.trim() || (seats[i] === 'ai' ? 'Merchant AI ' + (i + 1) : 'Player ' + (i + 1)));
  }
  if (!seats.includes('human')) seats[0] = 'human';
  return { seats, names };
}

function refreshSeats() {
  const count = +$('count').value;
  for (let i = 0; i < 4; i++) $('seatrow' + i).hidden = i >= count;
}

async function hostOnline() {
  const code = makeRoomCode();
  await openOnline(code, true);
}

async function joinOnline() {
  const code = normalizeCode($('joincode').value);
  if (code.length !== 6) {
    setStatus('Enter the 6-character room code.');
    return;
  }
  await openOnline(code, false);
}

function inviteUrl(code) {
  return location.origin + '/games/splendor/#room=' + code;
}

async function openOnline(code, host) {
  dialog(host ? 'Opening table…' : 'Joining table…', 'Supabase relays encrypted table messages. No sign-in or chat.', [
    ['Cancel', () => { closeSheet(); room?.close(); room = null; }],
  ]);
  try {
    const { connect } = await import('./invite.js');
    online = {
      host,
      code,
      seat: host ? 0 : -1,
      ready: false,
      peers: {},
      lobby: host
        ? {
            seats: readSetup().seats,
            names: readSetup().names,
            started: false,
          }
        : null,
    };
    room = await connect(code, {
      update(status) {
        if (!online) return;
        online.ready = status === 'Connected';
        setStatus(status + (online.code ? ' · Room ' + online.code : ''));
        if (['Match expired', 'Connection failed'].includes(status)) {
          dialog(status, 'Play locally or try the room again.', [
            ['Play locally', showSetup, 'hot'],
            ['Retry', () => openOnline(code, host)],
          ]);
        }
      },
      heartbeat() {
        if (!online || !room) return;
        if (online.host) {
          room.send({ kind: 'lobby', lobby: online.lobby, peers: online.peers });
          if (state) broadcastState();
        } else room.send({ kind: 'hello', name: $('name0').value.trim() || 'Guest' });
      },
      receive(msg) {
        if (!online) return;
        if (msg.kind === 'leave') {
          if (online.host && Object.hasOwn(online.peers, msg.id)) {
            const seat = online.peers[msg.id];
            delete online.peers[msg.id];
            if (state?.players[seat]) {
              state.players[seat].seat = 'ai';
              setStatus(state.players[seat].name + ' left. AI is playing that seat.');
              maybeAi();
              broadcastState();
            } else if (online.lobby?.seats) {
              online.lobby.seats[seat] = 'ai';
              room.send({ kind: 'lobby', lobby: online.lobby, peers: online.peers });
            }
          } else setStatus('A merchant left the table.');
          return;
        }
        if (online.host) {
          if (msg.kind === 'hello') {
            if (Object.hasOwn(online.peers, msg.id)) {
              room.send({ kind: 'lobby', lobby: online.lobby, peers: online.peers });
              if (state) broadcastState();
              return;
            }
            if (online.lobby?.started) {
              if (state) broadcastState();
              return;
            }
            const taken = new Set(Object.values(online.peers));
            let seat = online.lobby.seats.findIndex((s, i) => s === 'human' && i !== 0 && !taken.has(i));
            if (seat < 0) seat = online.lobby.seats.findIndex((s, i) => i !== 0 && !taken.has(i));
            if (seat >= 0) {
              online.peers[msg.id] = seat;
              online.lobby.seats[seat] = 'human';
              online.lobby.names[seat] = msg.name || 'Guest ' + (seat + 1);
            }
            room.send({ kind: 'lobby', lobby: online.lobby, peers: online.peers });
          }
          if (msg.kind === 'action' && state && online.peers[msg.id] === state.turn) {
            if (msg.seq != null && msg.seq !== (state.seq || 0)) return;
            if (msg.seat != null && msg.seat !== state.turn) return;
            commit(msg.action, true);
          }
        } else {
          if (msg.kind === 'lobby') {
            online.lobby = msg.lobby;
            const mine = msg.peers?.[room.id];
            if (Number.isInteger(mine)) online.seat = mine;
            if (!msg.lobby?.started) {
              dialog(
                'Room ' + code,
                'Waiting for the host to start. Your seat: ' + (online.seat >= 0 ? online.seat + 1 : 'pending'),
                [['Leave', showSetup]],
              );
            }
          }
          if (msg.kind === 'state' && msg.pub) {
            const mine = unpackBroadcast(msg, online.seat >= 0 ? online.seat : 0);
            if (mine) {
              const first = $('table').hidden;
              state = mine;
              if (first) {
                $('setup').hidden = true;
                $('table').hidden = false;
                closeSheet();
                view?.resize();
                view?.setPreset('table');
                kick();
              }
              paintHud();
              if (state.phase === 'over') {
                closeSheet();
                afterMove();
              } else if (first || !$('sheet').open) {
                if (state.phase === 'discard' && canAct()) showDiscard();
                if (state.phase === 'noble' && canAct()) showNobles();
              }
            }
          }
        }
      },
    });
    room.start();
    closeSheet();
    if (host) {
      dialog(
        'Room ' + code,
        'Share the code or invite link. Fill empty seats with AI, then start.',
        [
          [
            'Copy invite link',
            async (e) => {
              try {
                await navigator.clipboard.writeText(inviteUrl(code));
                e.currentTarget.textContent = 'Copied!';
              } catch {
                $('invite').hidden = false;
                $('invite').value = inviteUrl(code);
                $('invite').select();
              }
            },
            'hot',
          ],
          [
            'Start match',
            () => {
              closeSheet();
              online.lobby.started = true;
              const seats = online.lobby.seats.map((s, i) => (i === 0 || Object.values(online.peers).includes(i) ? 'human' : s === 'human' ? 'ai' : s));
              online.host = true;
              online.seat = 0;
              startLocal({ seats, names: online.lobby.names }, true);
              broadcastState();
            },
          ],
          ['Cancel', showSetup],
        ],
      );
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = code;
      field.setAttribute('aria-label', 'Room code');
      field.onclick = () => field.select();
      $('actions').prepend(field);
      $('roomcode').textContent = code;
    }
  } catch (err) {
    online = null;
    dialog(
      'Online table unavailable',
      (err && err.message) || 'Play on this device, or try again with a connection.',
      [
        ['Play locally', showSetup, 'hot'],
        ['Retry', () => openOnline(code, host)],
      ],
    );
  }
}

function broadcastState() {
  if (!room || !online?.host || !state) return;
  room.send({ kind: 'state', ...packBroadcast(state), lobby: online.lobby });
}

function loop(now) {
  raf = 0;
  if (document.hidden) return;
  const dt = Math.min(0.08, (now - previous) / 1000 || 0.016);
  previous = now;
  if (view && !$('table').hidden) view.tick(dt);
  if (view && !$('table').hidden) raf = requestAnimationFrame(loop);
}

function kick() {
  if (!raf && !document.hidden && view && !$('table').hidden) raf = requestAnimationFrame(loop);
}

async function boot() {
  refreshSeats();
  $('count').onchange = refreshSeats;
  $('start').onclick = () => {
    unlock();
    startLocal(readSetup());
  };
  $('host').onclick = () => {
    unlock();
    hostOnline();
  };
  $('join').onclick = () => {
    unlock();
    joinOnline();
  };
  $('confirm').onclick = confirmTake;
  $('clear').onclick = () => {
    selected = [];
    paintHud();
  };
  $('mute').onclick = () => {
    muted = !muted;
    $('mute').setAttribute('aria-pressed', String(muted));
    $('mute').textContent = muted ? 'Sound off' : 'Sound on';
  };
  $('menu').onclick = () =>
    dialog('Table options', 'Local seats stay on this device. Online rooms last up to 90 minutes.', [
      ['Resume', closeSheet, 'hot'],
      ['New table', showSetup],
    ]);
  for (const name of ['table', 'market', 'hand']) {
    $('cam-' + name).onclick = () => {
      view?.setPreset(name);
      for (const other of ['table', 'market', 'hand']) $('cam-' + other).setAttribute('aria-pressed', String(other === name));
    };
  }
  const canvas = $('field');
  let down = null;
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (dist > 8) return;
    const pick = view?.hitAt(e.clientX, e.clientY);
    if (pick) onPick(pick);
  });
  canvas.addEventListener('pointermove', (e) => view?.setHover(e.clientX, e.clientY));
  canvas.addEventListener('pointerleave', () => view?.setHover());
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw Error('WebGL 2 required');
    const mod = await import('./view.js');
    view = mod.createSplendorView(canvas, gl);
    view.setReduced(reducedMotion());
    canvas.addEventListener('webglcontextlost', () => setStatus('The 3D table was lost. Reload to restore it.'), { once: true });
  } catch (err) {
    setStatus('This browser cannot open the 3D table.');
    console.warn(err);
  }
  new ResizeObserver(() => view?.resize()).observe($('table'));
  reducedQuery.addEventListener('change', () => view?.setReduced(reducedMotion()));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else kick();
  });
  showSetup();
  if (hashRoom) {
    $('joincode').value = hashRoom;
    joinOnline();
  }
}

boot();
