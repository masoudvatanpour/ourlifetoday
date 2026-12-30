import test from 'node:test'
import assert from 'node:assert/strict'
import * as game from '../public/games/pinball/physics.mjs'
const tick=(n=1)=>{for(let i=0;i<n;i++)game.step(1/240)}
function start(){game.reset();game.charge(.8);game.launch()}
test('Both flippers can fire and release independently',()=>{
 game.reset();game.keys.fill(true);tick(30)
 assert.ok(game.flips.every(f=>f.a<-.5))
 game.keys[0]=false;tick(30)
 assert.ok(game.flips[0].a>.4&&game.flips[1].a<-.5)
 game.keys.fill(false);tick(30)
})
test('Orbit ramp lifts the ball and awards a return shot',()=>{
 start()
 Object.assign(game.ball,{lane:false,x:-3.6,y:-1.13,vy:-12})
 tick(120);assert.ok(game.ball.z>1)
 tick(123);assert.ok(game.points>=2500&&game.ball.vy>0)
})
test('Warp triggers multiball at threshold, extra drains cost no turn',()=>{
 start();game.state.hits=9
 Object.assign(game.ball,{lane:false,x:2.93,y:-3.07})
 tick(143);assert.equal(game.balls.length,3)
 for(const b of game.balls.slice(1))b.y=10
 tick();assert.equal(game.balls.length,1);assert.equal(game.round,1)
})
test('Three launches, saves and drains reconcile with the score and reset',()=>{
 game.reset()
 for(let i=0;i<3;i++){
 game.charge(.1);game.launch();tick(1900)
 if(game.ready&&game.round===i+1){game.charge(.1);game.launch();tick(1900)}
 }
 assert.equal(game.ended,true);assert.equal(game.scores.length,3)
 assert.equal(game.scores.reduce((a,b)=>a+b),game.points)
 game.reset();assert.equal(game.points,0);assert.equal(game.round,1)
})
