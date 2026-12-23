export const square = (i) => 'abcdefgh'[i % 8] + (8 - (i >> 3));
const index = (s) => ('8' - s[1]) * 8 + s.charCodeAt(0) - 97;
export const dark = (i) => ((i >> 3) + i) % 2;
export const sides = { chess: { w: 'White', b: 'Black' }, checkers: { w: 'Red', b: 'Cream' } };
export const code = (m) => square(m.from) + square(m.to) + (m.promotion || '');
const opponent = (t) => (t === 'w' ? 'b' : 'w');
function options(cells, turn, locked = -1) {
  const moves = [],
    jumps = [];
  for (const [from, p] of cells.entries()) {
    if (!p || p[0] !== turn || (locked !== -1 && from !== locked)) continue;
    const row = from >> 3,
      col = from % 8;
    for (const dy of p[1] === 'k' ? [1, -1] : [turn === 'w' ? -1 : 1])
      for (const dx of [-1, 1]) {
        const x = col + dx,
          y = row + dy;
        if (x < 0 || x > 7 || y < 0 || y > 7) continue;
        const mid = y * 8 + x,
          to = mid + dy * 8 + dx;
        if (!cells[mid] && locked === -1) moves.push({ from, to: mid });
        else if (
          cells[mid]?.[0] === opponent(turn) &&
          x + dx >= 0 &&
          x + dx <= 7 &&
          to >= 0 &&
          to < 64 &&
          !cells[to]
        )
          jumps.push({ from, to, cap: mid });
      }
  }
  return jumps.length ? jumps : moves;
}
function checkers(initial) {
  const cells =
    initial?.slice() ||
    Array.from({ length: 64 }, (_, i) => (dark(i) ? (i < 24 ? 'bm' : i >= 40 ? 'wm' : null) : null));
  const state = { cells, turn: 'w', locked: -1, legal: options(cells, 'w') };
  const key = () => state.turn + '|' + cells.join();
  const seen = new Map([[key(), 1]]);
  let quiet = 0;
  function apply({ from, to, cap }) {
    const t = state.turn,
      p = cells[from],
      crown = p[1] === 'm' && (t === 'w' ? to < 8 : to >= 56);
    cells[to] = crown ? t + 'k' : p;
    cells[from] = null;
    if (cap !== undefined) cells[cap] = null;
    quiet = p[1] === 'm' || cap !== undefined ? 0 : quiet + 1;
    const more = !crown && cap !== undefined ? options(cells, t, to) : [];
    state.locked = more.length ? to : -1;
    if (more.length) {
      state.legal = more;
      return;
    }
    state.turn = opponent(t);
    state.legal = options(cells, state.turn);
    const id = key(),
      n = (seen.get(id) || 0) + 1;
    seen.set(id, n);
    if (!state.legal.length) state.result = sides.checkers[t] + ' wins!';
    else if (n >= 3 || quiet >= 80) state.result = 'Draw · ' + (n >= 3 ? 'Repetition' : 'No progress');
  }
  return { state, apply };
}
function chess(Chess) {
  const board = new Chess(),
    state = { locked: -1 };
  function refresh() {
    state.cells = board
      .board()
      .flat()
      .map((p) => (p ? p.color + p.type : null));
    state.turn = board.turn();
    state.check = board.isCheck() ? state.cells.indexOf(state.turn + 'k') : -1;
    state.legal = board
      .moves({ verbose: true })
      .map((m) => ({ from: index(m.from), to: index(m.to), promotion: m.promotion, notation: m.san }));
    if (board.isCheckmate()) state.result = sides.chess[opponent(state.turn)] + ' wins · Checkmate';
    else if (board.isDraw())
      state.result = board.isStalemate()
        ? 'Draw · Stalemate'
        : board.isThreefoldRepetition()
          ? 'Draw · Repetition'
          : 'Draw';
  }
  refresh();
  return {
    state,
    apply(m) {
      board.move({ from: square(m.from), to: square(m.to), promotion: m.promotion });
      refresh();
    },
  };
}
export function createGame(type, Chess, initial) {
  const { state, apply } = type === 'chess' ? chess(Chess) : checkers(initial);
  state.moves = [];
  state.play = (id) => {
    if (state.result) return false;
    const move = state.legal.find((m) => code(m) === id);
    if (!move) return false;
    apply(move);
    state.last = move;
    state.moves.push(id);
    if (state.result) state.legal = [];
    return true;
  };
  return state;
}
