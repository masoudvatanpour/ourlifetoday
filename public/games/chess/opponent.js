import { Chess } from './engine.js';
import { chooseMove } from './search.js';

self.onmessage = ({ data: { moves, level } }) => {
  const game = new Chess();
  for (const id of moves) game.move({ from: id.slice(0,2), to: id.slice(2,4), promotion: id[4] });
  self.postMessage(chooseMove(game, level));
};
