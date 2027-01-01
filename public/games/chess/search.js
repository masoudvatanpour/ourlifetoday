// Scores are relative to the side to move. Keep the last complete search
// when the time budget expires, including on slower phones.
const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function evaluate(game) {
  let score = 0;
  for (const row of game.board()) for (const piece of row) {
    if (!piece) continue;
    const { square, type, color } = piece;
    const rank = Number(square[1]);
    const center = 7 - Math.abs(rank - 4.5) - Math.abs(square.charCodeAt(0) - 100.5);
    const activity = type === 'p' ? (color === 'w' ? rank - 2 : 7 - rank) * 7 + center * 3
      : type === 'n' || type === 'b' ? center * 6 : type === 'k' ? -center * 3 : center;
    score += (color === game.turn() ? 1 : -1) * (values[type] + activity);
  }
  return score;
}

export function chooseMove(game, level) {
  const stop = performance.now() + (level === 'hard' ? 1600 : 650);
  const timeout = Symbol();
  const ordered = () => game.moves().sort((a,b) => priority(b) - priority(a));
  const priority = move => /#/.test(move) ? 100 : /[x=]/.test(move) ? 10 : /[+]/.test(move) ? 5 : 0;
  const moves = ordered();
  let choice = moves[Math.floor(Math.random() * moves.length)];
  if (level === 'easy' || !moves.length) return choice;

  function search(depth, alpha, beta, ply) {
    if (performance.now() > stop) throw timeout;
    if (game.isCheckmate()) return -100000 + ply;
    if (game.isDraw()) return 0;
    if (!depth) return evaluate(game);
    for (const move of ordered()) {
      game.move(move);
      try { alpha = Math.max(alpha, -search(depth - 1, -beta, -alpha, ply + 1)); }
      finally { game.undo(); }
      if (alpha >= beta) break;
    }
    return alpha;
  }

  for (let depth = 1; depth <= (level === 'hard' ? 3 : 2); depth++) {
    let best = -Infinity, next;
    try {
      for (const move of moves) {
        game.move(move);
        try {
          const score = -search(depth - 1, -Infinity, -best, 1);
          if (score > best) { best = score; next = move; }
        } finally { game.undo(); }
      }
    } catch (error) {
      if (error !== timeout) throw error;
      break;
    }
    choice = next;
    moves.unshift(...moves.splice(moves.indexOf(choice), 1));
    if (best >= 99999) break;
  }
  return choice;
}
