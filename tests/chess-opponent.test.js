import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { chooseMove } from '../public/games/chess/search.js';

test('three chess opponents return legal moves without changing the position', () => {
  const board = new Chess();
  for (const move of ['f3','e5','g4']) board.move(move);
  const position = board.fen();
  for (const level of ['easy','medium','hard']) {
    const move = chooseMove(board, level);
    assert.ok(board.moves().includes(move));
    if (level !== 'easy') assert.equal(move, 'Qh4#');
    assert.equal(board.fen(), position);
  }
});
