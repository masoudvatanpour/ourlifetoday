import test from 'node:test';
import assert from 'node:assert/strict';
import {advance, levels, cellId, directions, size, newFood} from '../public/games/snake/circuit.js';

test('all borders wrap, including collisions across an edge', () => {
  const edges = [
    [[0,4],'Left',[19,4]], [[19,5],'Right',[0,5]],
    [[3,0],'Up',[3,19]], [[10,19],'Down',[10,0]],
  ];
  for(const [from,dir,to] of edges) {
    const snake = [from];
    assert.ok(advance(snake,dir,to,new Set()).ate);
    assert.deepEqual(snake,[to,from]);
    assert.equal(advance([from,to,[1,1]],dir,[2,2],new Set()).hit,'your trail');
  }
  assert.equal(advance([[3,5]],'Right',[1,1],new Set([cellId(4,5)])).hit,'a wall');
});

test('every board has a clear start and fully connected food positions', () => {
  assert.equal(levels.length,8);
  for(const {name,walls} of levels) {
    for(let x=5;x<=13;x++) assert.ok(!walls.has(cellId(x,10)),name);
    const reached = new Set([cellId(8,10)]);
    for(const id of reached) {
      for(const [dx,dy] of Object.values(directions)) {
        const next=cellId((id%size+dx+size)%size,(Math.floor(id/size)+dy+size)%size);
        if(!walls.has(next)) reached.add(next);
      }
    }
    assert.equal(reached.size+walls.size,size*size,name);
    const snake=[[8,10],[7,10],[6,10],[5,10]];
    for(let i=0;i<20;i++) {
      const fruit=newFood(snake,walls);
      assert.ok(reached.has(cellId(...fruit)));
      assert.ok(!snake.some(part=>cellId(...part)===cellId(...fruit)));
      snake.push(fruit);
    }
  }
});
