import { start, step, drop, total, chute, isSettled, cameraInput } from './physics.js';

const el=id=>document.getElementById(id);
const stick=el('stick'),button=el('drop'),pause=el('pause');
const defaultView={yaw:.32,pitch:.40,zoom:1};
const view={...defaultView};
let canvas=document.querySelector('canvas'),state=start(),paused=false,sleeping=false;
let pointer=null,x=0,z=0,frame,last=0,accumulator=0;
const keys=new Set();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function wake(){
  if(paused||document.hidden){if(render)render(state,view);return;}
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
  if(pointer!==null||paused||state.phase!=='aim')return;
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
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key.startsWith('Arrow')){
    e.preventDefault();keys.add(e.key);wake();
  }else if(e.code==='KeyQ'||e.code==='KeyE'){
    e.preventDefault();rotate(e.code==='KeyQ'?-.11:.11);
  }else if(e.code==='KeyR'&&!e.repeat){home();}
  else if(e.code==='Space'&&![pause,el('restart'),el('orbit-left'),el('orbit-right'),el('orbit-home')].includes(e.target)){
    e.preventDefault();if(!e.repeat)button.click();
  }else if(e.code==='KeyP'&&!e.repeat)pause.click();
};
window.onkeyup=e=>keys.delete(e.key);
button.onclick=()=>{
  if(paused)return;
  resetInput();
  if(state.phase==='complete')state=start();else drop(state);
  wake();
};
el('restart').onclick=()=>{state=start();paused=false;sync();};
pause.onclick=()=>{paused=!paused;sync();};
document.onvisibilitychange=sync;
function sync(){
  sleeping=false;cancelAnimationFrame(frame);resetInput();last=0;accumulator=0;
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
    // Project actual finger joint positions, not a proximity ring.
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
  const dt=last?Math.min(.25,(now-last)/1000):0;last=now;
  // Fixed timestep: regular collision sweeps and consistent motor forces at
  // every device refresh rate, with bounded work on slow frames.
  if(!paused){
    accumulator=Math.min(.25,accumulator+dt);
    const u=x+key('Right')-key('Left'),v=z+key('Down')-key('Up');
    const [dx,dz]=cameraInput(u,v,view.yaw);
    for(let i=0;i<30&&accumulator>=1/120;i++){
      step(s,1/120,dx,dz);accumulator-=1/120;
    }
  }
  const finished=s.phase==='complete';
  const messages={aim:'Position the claw',lower:'Lowering…',close:'Gripping…',
    lift:'Lifting…',carry:'Returning to chute…',release:'Releasing…',
    reset:s.collected?'Prize collected!':'Try again',complete:'All '+total+' collected!'};
  set(el('status'),paused?'Paused':messages[s.phase]);
  set(el('score'),s.won+' / '+s.total);
  set(button,finished?'PLAY':'DROP');
  button.disabled=paused||(!finished&&s.phase!=='aim');
  render(s,view);
  sleeping=finished||(s.phase==='aim'&&s.time>2&&!keys.size&&!x&&!z&&Math.hypot(s.vx,s.vz)<.001&&isSettled(s));
  if(!sleeping&&!paused&&!document.hidden)frame=requestAnimationFrame(tick);
}
if(matchMedia('(pointer:fine)').matches)set(el('help'),'Drag to orbit · Q / E rotate · Arrows aim · Space drops');
sync();
