export const size = 20;
export const directions = {Left:[-1,0], Right:[1,0], Up:[0,-1], Down:[0,1]};
export const cellId = (x,y) => y * size + x;
const row = (x,y,count) => Array.from({length:count}, (_,i) => cellId(x+i,y));
const column = (x,y,count) => Array.from({length:count}, (_,i) => cellId(x,y+i));

export const levels = [
  ['Open sky', 5, []],
  ['Twin rails', 7, [row(5,5,10), row(5,15,10)]],
  ['Gates', 9, [column(4,3,6), column(4,12,5), column(15,3,6), column(15,12,5)]],
  ['Corners', 11, [row(3,3,6), column(3,3,6), row(11,16,6), column(16,11,6),
    row(11,3,6), column(16,3,6), row(3,16,6), column(3,11,6)]],
  ['Switchback', 13, [row(1,4,13), row(6,8,13), row(1,12,13), row(6,16,13)]],
  ['Pinwheel', 15, [column(6,1,7), row(6,7,5), row(12,6,7), column(12,6,4),
    column(13,12,7), row(9,12,5), row(1,13,7), column(7,12,2)]],
  ['Slalom', 17, [column(3,2,12), column(7,1,7), column(7,12,7),
    column(12,1,8), column(12,12,7), column(16,6,12), row(9,5,3), row(8,15,3)]],
  ['Neon maze', 20, [row(2,2,7), row(11,2,7), column(2,2,6), column(17,2,6),
    row(2,17,7), row(11,17,7), column(2,12,6), column(17,12,6),
    row(6,6,8), column(6,6,3), column(13,6,3), row(6,13,8), column(6,12,2),
    column(13,12,2), column(3,9,3), column(16,9,3)]],
].map(([name, goal, segments]) => ({name, goal, walls:new Set(segments.flat())}));

export function advance(body, direction, food, walls) {
  const [dx,dy] = directions[direction];
  const x = (body[0][0] + dx + size) % size;
  const y = (body[0][1] + dy + size) % size;
  if (walls.has(cellId(x,y))) return {hit:'a wall'};
  const ate = x === food[0] && y === food[1];
  // The last cell is free on this tick unless the snake grows.
  if (body.some(([a,b],i) => (ate || i < body.length-1) && a === x && b === y)) {
    return {hit:'your trail'};
  }
  body.unshift([x,y]);
  if (!ate) body.pop();
  return {ate};
}

export function newFood(body, walls) {
  const occupied = new Set(body.map(([x,y]) => cellId(x,y)));
  const free = [];
  for (let i=0; i<size*size; i++) {
    if (!walls.has(i) && !occupied.has(i)) free.push(i);
  }
  const tile = free[Math.floor(Math.random()*free.length)];
  return [tile % size, Math.floor(tile / size)];
}
