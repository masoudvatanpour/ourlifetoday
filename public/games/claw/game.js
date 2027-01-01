import { start, step, drop, total, chute, guardPanels, advanceAim, isSettled, cameraInput } from './physics.js';
import {readCollection,addPrize,saveCollection,collectionEntries} from './collection.js';

const el=id=>document.getElementById(id);
const stick=el('stick'),button=el('drop'),pause=el('pause'),prizes=el('prizes');
const storage=(()=>{try{return localStorage;}catch{return null;}})();
let collection=readCollection(storage),recorded=0,storageOK=!!storage;
function blocked(){return paused||prizes.open;}
function newRound(){state=start();recorded=0;}
function showCollection(){
  const entries=collectionEntries(collection),shelf=el('shelf');
  shelf.replaceChildren();
  for(const entry of entries){
    const card=document.createElement('li'),art=document.createElement('span'),name=document.createElement('strong'),count=document.createElement('span');
    art.className='prize-art';art.style.setProperty('--plush',entry.color);art.textContent=entry.icon;art.setAttribute('aria-hidden','true');
    name.textContent=entry.name;count.className='prize-count';count.textContent='×'+entry.count;
    card.append(art,name,count);shelf.append(card);
  }
  el('empty-collection').hidden=entries.length>0;
  el('clear-collection').disabled=!entries.length;
  el('collection-count').textContent=entries.reduce((n,e)=>n+e.count,0)+' prizes · '+entries.length+' varieties';
  el('collection-storage').textContent=storageOK?'Saved in this browser on this device.':'Collection can only be kept during this play session.';
}
el('collection').onclick=()=>{showCollection();prizes.showModal();sync();};
el('close-collection').onclick=()=>prizes.close();
prizes.onclose=()=>{el('collection').focus();sync();};
prizes.oncancel=e=>{e.preventDefault();prizes.close();};
el('clear-collection').onclick=()=>{
  if(!confirm('Clear all collected plushies from this browser?'))return;
  collection={};storageOK=saveCollection(storage,collection);showCollection();
};
// The embedding Arcade also uses Escape to exit, so close our dialog first.
window.addEventListener('keydown',e=>{
  if(prizes.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();prizes.close();}
},true);

const defaultView={yaw:.32,pitch:.40,zoom:1};
const view={...defaultView};
let canvas=document.querySelector('canvas'),state=start(),paused=false,sleeping=false;
let pointer=null,x=0,z=0,frame,last=0,accumulator=0,dirty=true;
const keys=new Set();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function wake(){
  dirty=true;
  if(blocked()||document.hidden){if(render)render(state,view);return;}
  if(!sleeping)return;
  sleeping=false;last=performance.now();accumulator=0;frame=requestAnimationFrame(tick);
}
function resetInput(){
  pointer=null;x=z=0;keys.clear();stick.firstChild.style.transform='';
}
function move(e){
  if(pointer!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),u=e.clientX-r.left-r.width/2,v=e.clientY-r.top-r.height/2;
  const d=Math.max(r.width*.32,Math.hypot(u,v));
  x=u/d;z=v/d;stick.firstChild.style.transform='translate('+x*49+'%,'+z*49+'%)';
}
stick.onpointerdown=e=>{
  if(pointer!==null||blocked()||state.phase!=='aim')return;
  wake();pointer=e.pointerId;stick.setPointerCapture(pointer);move(e);
};
stick.onpointermove=move;
stick.onlostpointercapture=stick.onpointerup=stick.onpointercancel=e=>{
  if(pointer===e.pointerId)resetInput();
};
function rotate(amount,pitch=0){
  view.yaw=(view.yaw+amount)%(Math.PI*2);
  view.pitch=clamp(view.pitch+pitch,.13,.92);
  wake();
}
function home(){Object.assign(view,defaultView);wake();}
el('orbit-left').onclick=()=>rotate(-Math.PI/4);
el('orbit-right').onclick=()=>rotate(Math.PI/4);
el('orbit-home').onclick=home;
function orbitInput(c){
  const pointers=new Map();
  const pair=()=>[...pointers.values()];
  c.onpointerdown=e=>{
    if(e.button!==0&&e.pointerType==='mouse')return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    c.setPointerCapture(e.pointerId);
  };
  c.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const prev=pointers.get(e.pointerId);
    const before=pair();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const after=pair();
    if(after.length===1){
      rotate(-(e.clientX-prev.x)*.008,(e.clientY-prev.y)*.006);
    }else if(after.length===2){
      const distance=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
      const old=distance(before);
      if(old>5)view.zoom=clamp(view.zoom*distance(after)/old,.85,1.65);
      wake();
    }
  };
  const clear=e=>{pointers.delete(e.pointerId);};
  c.onpointerup=c.onpointercancel=c.onlostpointercapture=clear;
  c.addEventListener('wheel',e=>{e.preventDefault();view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*.0015),.85,1.65);wake();},{passive:false});
}
window.onresize=()=>{if(render)render(state,view);wake();};
window.onblur=resetInput;
window.onkeydown=e=>{
  if(prizes.open||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key.startsWith('Arrow')){
    e.preventDefault();keys.add(e.key);wake();
  }else if(e.code==='KeyQ'||e.code==='KeyE'){
    e.preventDefault();rotate(e.code==='KeyQ'?-.11:.11);
  }else if(e.code==='KeyR'&&!e.repeat){home();}
  else if(e.code==='Space'&&![pause,el('restart'),el('orbit-left'),el('orbit-right'),el('orbit-home'),el('collection')].includes(e.target)){
    e.preventDefault();if(!e.repeat)button.click();
  }else if(e.code==='KeyP'&&!e.repeat)pause.click();
};
window.onkeyup=e=>keys.delete(e.key);
button.onclick=()=>{
  if(blocked())return;
  resetInput();
  if(state.phase==='complete')newRound();else drop(state);
  wake();
};
el('restart').onclick=()=>{newRound();paused=false;sync();};
pause.onclick=()=>{paused=!paused;sync();};
document.onvisibilitychange=sync;
function sync(){
  dirty=true;sleeping=false;cancelAnimationFrame(frame);resetInput();last=0;accumulator=0;
  pause.textContent=paused?'▶':'Ⅱ';
  pause.title=paused?'Resume':'Pause';pause.setAttribute('aria-label',pause.title+' game');
  if(!document.hidden)frame=requestAnimationFrame(tick);
}
function plan(c){
  const ctx=c.getContext('2d');c.width=800;c.height=640;c.style.objectFit='contain';
  return (s,v)=>{
    ctx.clearRect(0,0,800,640);
    ctx.save();ctx.translate(400,320);ctx.rotate(v.yaw);ctx.scale(v.zoom,v.zoom);
    ctx.fillStyle='#507471';ctx.fillRect(-335,-255,670,510);
    ctx.fillStyle='#14242c';ctx.fillRect(chute.x*100-chute.width*50,chute.z*100-chute.depth*50,chute.width*100,chute.depth*100);
    ctx.strokeStyle='#c7dfe1';ctx.lineWidth=5;ctx.strokeRect(chute.x*100-chute.width*50,chute.z*100-chute.depth*50,chute.width*100,chute.depth*100);
    for(const a of [...s.toys].sort((a,b)=>a.y-b.y)){
      ctx.beginPath();ctx.arc(a.x*100,a.z*100,53*a.scale,0,2*Math.PI);ctx.fillStyle=a.color;ctx.fill();
      ctx.font='65px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.save();ctx.translate(a.x*100,a.z*100);ctx.rotate(-v.yaw);
      ctx.fillText({bear:'🐻',kitten:'🐱',bunny:'🐰',panda:'🐼'}[a.kind],0,0);ctx.restore();
    }
    ctx.fillStyle='#b4e8ea';
    for(const g of guardPanels)ctx.fillRect((g.x-g.w/2)*100,(g.z-g.d/2)*100,g.w*100,g.d*100);
    // Project actual finger positions, not a proximity ring.
    ctx.lineWidth=15;ctx.strokeStyle='#dce4e7';ctx.lineCap='round';
    for(const f of s.fingers){
      ctx.beginPath();ctx.moveTo(s.x*100,s.z*100);
      for(let i=0;i<f.body.shapeOffsets.length;i++){
        const world=f.body.pointToWorldFrame(f.body.shapeOffsets[i]);
        ctx.lineTo(world.x*100,world.z*100);
      }ctx.stroke();
    }
    ctx.restore();
  };
}
let render;
try{
  const {create}=await import('./view.js');
  render=create(canvas,state);render(state,view);
}catch{
  const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;render=plan(canvas);
}
orbitInput(canvas);
function set(node,value){if(node.textContent!==value)node.textContent=value;}
function tick(now){
  const s=state,key=k=>Number(keys.has('Arrow'+k));
  const elapsed=last?Math.max(0,(now-last)/1000):0,dt=Math.min(.25,elapsed);last=now;
  // Fixed timestep: regular collision sweeps and consistent motor forces at
  // every device refresh rate, with bounded work on slow frames.
  const idle=s.phase==='aim'&&s.time>2&&!keys.size&&!x&&!z&&Math.hypot(s.vx,s.vz)<.001&&isSettled(s);
  if(!blocked()){
    if(advanceAim(s,elapsed)){resetInput();dirty=true;}
    accumulator=idle&&s.phase==='aim'?0:Math.min(.25,accumulator+dt);
    const u=x+key('Right')-key('Left'),v=z+key('Down')-key('Up');
    const [dx,dz]=cameraInput(u,v,view.yaw);
    for(let i=0;i<30&&accumulator>=1/120;i++){
      step(s,1/120,dx,dz);accumulator-=1/120;
    }
  }
  while(recorded<s.prizes.length){
    window.celebrate("Prize collected!");
    addPrize(collection,s.prizes[recorded++]);storageOK=saveCollection(storage,collection);
  }
  const finished=s.phase==='complete';
  const timer=el('timer'),remaining=Math.ceil(s.aimRemaining);
  set(timer,s.phase==='aim'?remaining+'s':'—');
  timer.classList.toggle('urgent',s.phase==='aim'&&remaining<=5);

  const messages={aim:'Ready',lower:'Lowering…',close:'Gripping…',
    lift:'Lifting…',carry:'Returning to chute…',release:'Releasing…',
    reset:s.collected?'Prize collected!':'Try again',complete:'All '+total+' collected!'};
  set(el('status'),paused?'Paused':messages[s.phase]);
  set(el('score'),s.won+' / '+s.total);
  set(button,finished?'PLAY':'DROP');
  button.disabled=blocked()||(!finished&&s.phase!=='aim');
  if(dirty||!idle||s.phase!=='aim')render(s,view);dirty=false;
  sleeping=finished;
  if(!sleeping&&!blocked()&&!document.hidden)frame=requestAnimationFrame(tick);
}
if(matchMedia('(pointer:fine)').matches)set(el('help'),'Drag to orbit · Q / E rotate · Arrows aim · Space drops · Auto-drop at 0');
sync();
