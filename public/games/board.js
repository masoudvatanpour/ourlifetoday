import { $, dialog, label, sheet, hit, unlock, reduced } from './play.js';
import { code, createGame, dark, sides, square } from './rules.js';
const type = document.documentElement.dataset.game,
  chess = type === 'chess',
  names = sides[type];
const surface = $('surface'),
  grid = $('board');
const letters = { p: 'pawn', r: 'rook', n: 'knight', b: 'bishop', k: 'king', q: 'queen', m: 'checker' };
const icons = { p: '♟', r: '♜', n: '♞', b: '♝', k: '♚', q: '♛' };
const token = location.hash.slice(7);
const join = location.hash.startsWith('#match=') && /^[a-f0-9]{64}$/.test(token) ? token : null;
if (location.hash.startsWith('#match=')) history.replaceState(null, '', location.pathname);
let Chess,
  board,
  view,
  selected = -1,
  focus = chess ? 52 : 40,
  flip = false,
  top = reduced.matches;
let match = null,
  connecting = false;
const close = () => sheet.close();
const buttons = Array.from({ length: 64 }, (_, i) => {
  const b = document.createElement('button');
  b.append(document.createElement('span'));
  b.onclick = () => {
    focus = i;
    choose(i);
  };
  b.onkeydown = (e) => {
    const dir = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const factor = flip ? -1 : 1,
      r = (i >> 3) + factor * dir[0],
      c = (i % 8) + factor * dir[1];
    if (r < 0 || r > 7 || c < 0 || c > 7) return;
    buttons[focus].tabIndex = -1;
    focus = 8 * r + c;
    buttons[focus].tabIndex = 0;
    buttons[focus].focus();
  };
  grid.append(b);
  return b;
});
const opponent = chess ? $('opponent') : null;
let level = '', worker;
function cancelReply() {
  worker?.terminate();
  worker = null;
}
function respond() {
  if (!level || match || board.result || board.turn !== 'b') return;
  const failed = () => {
    cancelReply();
    level = opponent.value = '';
    paint();
    dialog('Computer unavailable', '', [['Continue locally', close]], close);
  };
  try {
    const active = new Worker(new URL('./chess/opponent.js', import.meta.url), { type: 'module' });
    worker = active;
    active.onmessage = ({ data }) => {
      if (worker !== active) return;
      cancelReply();
      const move = board.legal.find(m => m.notation === data);
      if (move) play(code(move));
      else failed();
    };
    active.onerror = () => { if (worker === active) failed(); };
    active.postMessage({ moves: board.moves, level });
  } catch { failed(); }
}
if (opponent) opponent.onchange = () => {
  const next = opponent.value;
  const change = () => { level = opponent.value = next; reset(); };
  if (!board.moves.length || board.result) return change();
  opponent.value = level;
  dialog('Change opponent?', 'Start a new game?', [
    ['New game', change, 'hot'], ['Keep playing', close],
  ], close);
};
function canPlay() {
  return (!level || board.turn === "w") && !board.result && (!match || (match.ready && board.turn === match.side));
}
function paint(animate = false) {
  const { turn, legal, cells, last, check, locked, result } = board;
  const playable = canPlay(),
    targets = new Set(legal.filter((m) => playable && selected === m.from).map((m) => m.to));
  const moves = new Set(legal.map((m) => m.from));
  const extra = chess
    ? check >= 0
      ? ' · Check'
      : ''
    : locked !== -1
      ? ' · Keep jumping'
      : legal[0]?.cap !== undefined
        ? ' · Jump required'
        : '';
  label(
    'turn',
    result || (level && turn === 'b' && 'Computer thinking…') ||
      (match && !match.ready
        ? match.status
        : (match && turn === match.side ? 'Your turn' : names[turn] + ' to move') + extra),
  );
  const detail = last
    ? last.notation || square(last.from) + (last.cap !== undefined ? ' × ' : ' → ') + square(last.to)
    : '';
  const tally = chess
    ? ''
    : 'Red ' +
      cells.filter((p) => p?.[0] === 'w').length +
      ' · Cream ' +
      cells.filter((p) => p?.[0] === 'b').length;
  label(
    'log',
    [match ? 'You play ' + names[match.side] : level ? 'You play White' : tally || (!last ? 'Two players' : ''), detail]
      .filter(Boolean)
      .join('   ·   '),
  );
  if (opponent) opponent.disabled = !!match;
  $('undo').disabled = !board.moves.length || !!match;
  label('friend', match ? 'Match info' : 'Invite friend');
  $('view').disabled = !view;
  $('view').setAttribute('aria-pressed', String(top || !view));
  label('view', view && top ? '3D view' : 'Top view');
  const slope = top || !view ? 1 : 0.877;
  grid.style.setProperty('--half', ((100 * 4) / 9.2) * slope + '%');
  buttons.forEach((el, i) => {
    const p = cells[i],
      span = el.firstElementChild;
    el.style.order = flip ? 63 - i : i;
    el.tabIndex = i === focus ? 0 : -1;
    span.className = p && !chess ? 'disc' : '';
    span.textContent = !p ? '' : chess ? icons[p[1]] : p[1] === 'k' ? '★' : '';
    el.className = [
      dark(i) && 'dark',
      p?.[0] === 'w' && 'white',
      selected === i && 'chosen',
      targets.has(i) && 'target',
      i === check && 'danger',
      (last?.to === i || last?.from === i) && 'last',
    ]
      .filter(Boolean)
      .join(' ');
    el.setAttribute(
      'aria-label',
      square(i) +
        ', ' +
        (p ? names[p[0]] + ' ' + letters[p[1]] : 'empty') +
        (targets.has(i) ? ', legal destination' : playable && moves.has(i) ? ', can move' : ''),
    );
    el.setAttribute('aria-pressed', String(i === selected));
  });
  if (view)
    try {
      view.draw({ cells, flip, selected, targets, last, check, slope }, animate && !reduced.matches);
    } catch {
      fallback();
    }
}
function fallback() {
  view = null;
  surface.classList.remove('gl');
  surface.querySelector('canvas').hidden = true;
  top = true;
  paint();
}
function reset() {
  cancelReply();
  match?.room?.close();
  match = null;
  close();
  board = createGame(type, Chess);
  selected = -1;
  flip = false;
  paint();
}
function newGame() {
  if (!match && !board.moves.length) return reset();
  dialog(
    'New game?',
    match ? 'This leaves the online match and starts a local game.' : 'Start over on this device?',
    [
      ['New game', reset, 'hot'],
      ['Keep playing', close],
    ],
    close,
  );
}
function play(id, remote = false) {
  if (!board.play(id)) return false;
  selected = board.locked;
  if (!remote) match?.room?.send();
  hit(330, 0.09, 0.13);
  hit(880, 0.062, 0.13, true);
  paint(true);
  respond();
  if (board.result) {
    if (match) match.finished = true;
    if (board.result.includes('wins') && (!level || board.turn === 'b') &&
        (!match || board.turn !== match.side)) queueMicrotask(() => window.celebrate());
    dialog(
      board.result,
      '',
      [
        ['New local game', reset, 'hot'],
        ['View board', close],
      ],
      close,
    );
  }
  return true;
}
function choose(i) {
  unlock();
  if (!canPlay()) return;
  const choices = board.legal.filter((m) => m.from === selected && m.to === i);
  if (!choices.length) {
    if (board.locked === -1) selected = selected !== i && board.legal.some((m) => m.from === i) ? i : -1;
    paint();
    return;
  }
  if (choices.length > 1) {
    dialog(
      'Promote pawn',
      'Choose a piece',
      choices.map((m) => [
        letters[m.promotion],
        () => {
          close();
          if (canPlay()) play(code(m));
        },
      ]),
      close,
    );
  } else play(code(choices[0]));
}
$('flip').onclick = () => {
  flip = !flip;
  paint();
};
$('view').onclick = () => {
  top = !top;
  paint();
};
$('new').onclick = newGame;
$('undo').onclick = () => {
  if (match || !board.moves.length) return;
  cancelReply();
  const moves = board.moves.slice(0, level && board.turn === 'w' ? -2 : -1);
  board = createGame(type, Chess);
  for (const id of moves) board.play(id);
  selected = board.locked;
  paint();
};
$('options').onclick = () =>
  dialog(
    chess ? 'Chess' : 'Checkers',
    '',
    [
      ['Resume', close, 'hot'],
      [
        'Flip board',
        () => {
          close();
          $('flip').click();
        },
      ],
      ['New game', newGame],
    ],
    close,
  );
function info() {
  if (!match) return;
  if (match.ready || match.joined || !match.room || match.side === 'b') {
    dialog(
      'Online match',
      match.status + ' · You play ' + names[match.side] + '. Keep this tab open.',
      [
        ['View board', close, 'hot'],
        ['Leave match', newGame],
      ],
      close,
    );
    return;
  }
  const url = location.origin + '/games/' + type + '/#match=' + match.room.key;
  dialog(
    'Invite a friend',
    'Share only with your opponent. Keep this tab open while they join.',
    [
      [
        'Copy link',
        async (e) => {
          const btn = e.currentTarget;
          try {
            await navigator.clipboard.writeText(url);
            btn.textContent = 'Copied!';
          } catch {
            field.focus();
            field.select();
            btn.textContent = 'Select and copy the link';
          }
        },
        'hot',
      ],
      ['View board', close],
      ['Cancel invite', reset],
    ],
    close,
  );
  const field = document.createElement('input');
  field.readOnly = true;
  field.value = url;
  field.setAttribute('aria-label', 'Invitation link');
  field.onclick = () => field.select();
  $('actions').prepend(field);
}
async function start(key) {
  if (connecting) return;
  cancelReply();
  if (opponent) {
    level = opponent.value = '';
    opponent.disabled = true;
  }
  connecting = true;
  const current = { side: key ? 'b' : 'w', status: 'Connecting…', ready: false };
  match = current;
  dialog('Connecting…', '', [['Cancel', reset]], reset);
  try {
    const { connect } = await import('./invite.js');
    if (match !== current) return;
    const room = await connect(type, key, {
      moves: () => board.moves,
      receive: (id) => match === current && board.turn !== current.side && play(id, true),
      update(status) {
        if (match !== current || current.finished) return;
        current.status = status;
        current.ready = status === 'Connected';
        if (current.ready && !current.joined) {
          current.joined = true;
          close();
        }
        if (['Link in use', 'Match expired', 'Friend left', 'Connection failed'].includes(status)) {
          current.room = null;
          info();
        }
        paint();
      },
    });
    if (current !== match) {
      room.close();
      return;
    }
    current.room = room;
    board = createGame(type, Chess);
    selected = -1;
    flip = !!key;
    paint();
    info();
    room.start();
  } catch {
    if (match !== current) return;
    match = null;
    paint();
    dialog(
      'Couldn’t connect',
      'Try again with a connection, or play on this device.',
      [
        ['Play locally', close, 'hot'],
        ['Retry', () => start(key)],
      ],
      close,
    );
  } finally {
    connecting = false;
  }
}
function offer(key) {
  dialog(
    key ? 'Join match?' : 'Play on two devices?',
    (board.moves.length ? 'A new match replaces this board. ' : '') +
      'Supabase relays encrypted moves. No sign-in or chat. Only share the link with your opponent. Keep both tabs open. Matches last up to 90 minutes.',
    [
      [key ? 'Join match' : 'Create link', () => start(key), 'hot'],
      ['Play here', close],
    ],
    close,
  );
}
$('friend').onclick = () => (match ? info() : offer(null));
async function boot() {
  if (chess) Chess = (await import('./chess/engine.js')).Chess;
  reset();
  if (join) offer(join);
  const canvas = surface.querySelector('canvas');
  try {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) return fallback();
    view = (await import('./table.js')).createTable(canvas, gl, chess);
    surface.classList.add('gl');
    canvas.addEventListener('webglcontextlost', fallback, { once: true });
    new ResizeObserver(() => {
      if (view) {
        view.size();
        paint();
      }
    }).observe(surface);
    paint();
  } catch {
    fallback();
  }
}
boot().catch(() =>
  dialog('Board unavailable', 'Check your connection and reload.', [['Reload', () => location.reload(), 'hot']]),
);
