import test from 'node:test';
import assert from 'node:assert/strict';
import { start, step, drop, advanceAim, chute, total,cameraInput } from '../src/arcade/claw-physics.js';
import { fingerSamples, fingerRadius, toyParts } from '../src/arcade/claw-shapes.js';
import {readCollection,addPrize,saveCollection,collectionEntries} from '../public/games/claw/collection.js';

const h=1/120;
function run(s,until,observe=()=>{}){
  for(let i=0;i<1900;i++){
    step(s,h);observe(s);
    if(until(s))return;
  }
  assert.fail('Drop did not finish: '+s.phase);
}
function finish(s,observe){run(s,a=>a.phase==='aim'||a.phase==='complete',observe);}
function moveTo(s,x,z){
  for(let i=0;i<520;i++){
    const dx=x-s.x,dz=z-s.z;
    if(Math.hypot(dx,dz)<.006)break;
    step(s,h,dx*4,dz*4);
  }
  for(let i=0;i<45;i++)step(s,h);
}
function single(offset=0){
  const s=start(42,1),t=s.toys[0],b=t.body;
  b.position.set(0,.8,0);b.quaternion.set(0,0,0,1);
  b.velocity.setZero();b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
  for(let i=0;i<360;i++)step(s,h);
  moveTo(s,t.x+offset,t.z);
  return s;
}
function penetration(s,t){
  let deepest=0;
  for(const f of s.fingers)for(let j=0;j<f.body.shapes.length;j++){
    const a=f.body.pointToWorldFrame(f.body.shapeOffsets[j]);
    if(a.distanceTo(t.body.position)>1.5)continue;
    for(let k=0;k<t.body.shapes.length;k++){
      const b=t.body.pointToWorldFrame(t.body.shapeOffsets[k]);
      deepest=Math.max(deepest,f.body.shapes[j].radius+t.body.shapes[k].radius-a.distanceTo(b));
    }
  }
  return deepest;
}
test('seeded compound bodies settle into a real stack and rotate independently',()=>{
  for(const seed of [43,44,987]){
    const s=start(seed);
    assert.equal(s.toys.length,total);
    assert.ok(s.toys.filter(t=>t.y>1).length>=2);
    assert.ok(s.toys.every(t=>t.body.shapes.length===toyParts(t.kind).length&&t.y>=0&&t.y<3.5));
    assert.equal(s.world.constraints.length,3);
  }
});
test('a supported elevated toy falls when the supporting bodies are removed',()=>{
  const s=start(43),t=[...s.toys].sort((a,b)=>b.y-a.y)[0];
  const before=t.y;
  for(const other of s.toys)if(other!==t)s.world.removeBody(other.body);
  s.toys=[t];t.body.wakeUp();
  for(let i=0;i<240;i++)step(s,h);
  assert.ok(before>1&&t.y<before-.4);
});
test('finger sweep is covered by overlapping collision spheres',()=>{
  const samples=fingerSamples();
  for(let i=1;i<samples.length;i++){
    assert.ok(Math.hypot(...samples[i].map((v,j)=>v-samples[i-1][j]))<fingerRadius);
  }
});
test('a centered grab lifts with real contacts and scores only inside the physical chute',()=>{
  const s=single(),t=s.toys[0];
  let deepest=0,high=0,contact=0;
  drop(s);
  finish(s,a=>{
    high=Math.max(high,t.y);contact=Math.max(contact,a.contactCount);
    if(a.toys.includes(t))deepest=Math.max(deepest,penetration(a,t));
    assert.equal(a.world.constraints.length,3,'no toy-to-claw attachment');
    if(a.won)assert.ok(t.body.position.y<-1.17);
  });
  assert.equal(s.won,1);
  assert.equal(s.phase,'complete');
  assert.ok(high>3&&contact>=2);
  assert.ok(deepest<.045,'contact penetration exceeded compliance tolerance: '+deepest);
});
test('a marginal grab can lift and slip, while a clear miss does not score',()=>{
  const s=single(.4),t=s.toys[0];let high=t.y,deepest=0;
  drop(s);finish(s,a=>{high=Math.max(high,t.y);deepest=Math.max(deepest,penetration(a,t));});
  assert.ok(high>1);assert.equal(s.won,0);assert.ok(t.y<1);assert.ok(deepest<.05);
  const miss=single(1.3);drop(miss);finish(miss);
  assert.equal(miss.won,0);assert.equal(miss.toys.length,1);
});
test('crowded pile uses compliant physical contacts and an achievable grab',()=>{
  const s=start(43);
  let deepest=0;
  for(let i=0;i<4&&s.won===0;i++){
    const t=[...s.toys].sort((a,b)=>b.y-a.y)[i%3];
    moveTo(s,t.x,t.z);drop(s);
    finish(s,a=>{for(const toy of a.toys)deepest=Math.max(deepest,penetration(a,toy));});
  }
  assert.ok(deepest<.07,'crowded collision penetration '+deepest);
  assert.ok(s.won>=1);
});
test('camera-relative joystick preserves travel direction at any orbit angle',()=>{
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
  let [x,z]=cameraInput(1,0,Math.PI/2);near(x,0);near(z,-1);
  [x,z]=cameraInput(0,1,Math.PI);near(x,0);near(z,-1);
  [x,z]=cameraInput(.3,.7,2*Math.PI);near(x,.3);near(z,.7);
  const s=start(1,0);for(let i=0;i<360;i++)step(s,h,-1,1);
  near(s.x,-2.8);near(s.z,2.02);
});

test('30-second aim timer drops once and resets for the next attempt',()=>{
  const s=start(42,1);
  assert.equal(s.aimRemaining,30);
  assert.equal(advanceAim(s,29.9),false);
  assert.equal(s.phase,'aim');
  assert.equal(advanceAim(s,.11),true);
  assert.equal(s.phase,'lower');
  assert.equal(s.tries,1);
  assert.equal(advanceAim(s,60),false);
  assert.equal(s.tries,1);
  finish(s);
  if(s.phase==='aim')assert.equal(s.aimRemaining,30);
});
test('physical chute glass blocks a plush on the tray while keeping the prize hole open',()=>{
  const s=start(42,1),t=s.toys[0],b=t.body;
  b.position.set(chute.x+chute.width/2+.8,.55,chute.z);
  b.quaternion.set(0,0,0,1);b.velocity.set(-2,0,0);b.angularVelocity.setZero();b.aabbNeedsUpdate=true;b.wakeUp();
  for(let i=0;i<240;i++)step(s,h);
  assert.ok(t.y>0&&t.x>chute.x+chute.width/2);
  assert.equal(s.won,0);
});
test('collection stores only known won variants, merges duplicates, and tolerates denied storage',()=>{
  const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  const s=single();drop(s);finish(s);
  assert.equal(s.prizes.length,1);
  const c=readCollection(storage);addPrize(c,s.prizes[0]);addPrize(c,s.prizes[0]);
  addPrize(c,{kind:'unknown',color:'#000000'});
  assert.equal(saveCollection(storage,c),true);
  assert.equal(collectionEntries(readCollection(storage))[0].count,2);
  assert.deepEqual(readCollection(null),{});
  assert.equal(saveCollection(null,c),false);
  saveCollection(storage,{});assert.deepEqual(readCollection(storage),{});
});
