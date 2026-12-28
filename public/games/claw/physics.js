const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const chute = { x: -2.4, z: 1.65 };
export const rest = 3.84;
export const kinds = ['bear', 'bunny', 'panda', 'kitten'];
export const total = 20;
const gravity = 11;
const radius = 0.73, halfHeight = 0.67;
const floorY = 0;
function random(seed) {
  let n = seed >>> 0;
  return () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function start(seed = Math.floor(Math.random() * 4294967296)) {
  const rand = random(seed);
  // Fill the lower tray first, then drop a second layer into the gaps.
  const slots = [
    [-2.3,-1.7],[-0.85,-1.65],[0.65,-1.7],[2.15,-1.55],
    [-2.2,-0.25],[-0.75,-0.2],[0.75,-0.15],[2.25,-0.05],
    [-0.85,1.35],[0.65,1.45],[2.15,1.5],
    [-1.55,-0.95],[0,-1.0],[1.4,-0.85],[-0.05,0.75],[1.45,0.8],[-2.1,-0.5],[0.6,-1.3],[0.15,0.25],[2.1,1.3]
  ];
  const toys = slots.map(([x,z],id) => ({
    id, kind: kinds[(id+Math.floor(id/4))%kinds.length],
    x:x+(rand()-.5)*.35, z:z+(rand()-.5)*.35, y:id<11?0:1.6,
    vx:0, vy:0, vz:0, squeeze:0, tilt:(rand()-.5)*.24,
    pitch:(rand()-.5)*.18, yaw:rand()*Math.PI*2, mass:.85+rand()*.35,
    spin:0,
  }));
  const s = {toys, x:0,z:0,y:rest,vx:0,vz:0,grip:0,phase:'aim',time:0,tries:0,won:0, fingers:[0,0,0]};
  for(let i=0;i<300;i++) settle(s,1/120);
  return s;
}
function phase(s,name){s.phase=name;s.time=0;}
export function drop(s) {
  if(s.phase!=='aim')return;
  s.tries++;s.collected=false;s.quality=0;s.strain=0;s.vx=s.vz=0;s.grip=0;s.fingers=[0,0,0];
  phase(s,'lower');
}
function confine(a) {
  const x=clamp(a.x,-2.56,2.56),z=clamp(a.z,-1.82,1.82);
  if(x!==a.x)a.vx*=-.15;
  if(z!==a.z)a.vz*=-.15;
  a.x=x;a.z=z;
  const d=distance(a,chute);
  if(d<1.18 && a.y<.75) {
    const nx=d>1e-5?(a.x-chute.x)/d:1, nz=d>1e-5?(a.z-chute.z)/d:0;
    a.x=clamp(chute.x+nx*1.18,-2.56,2.56);
    a.z=clamp(chute.z+nz*1.18,-1.82,1.82);
  }
  if(a.y<floorY){
    if(a.vy<-.55)a.squeeze=Math.max(-.25,a.vy*.045);
    a.y=floorY;a.vy=a.vy<-.55?-a.vy*.18:0;
  }
}
function settle(s,h) {
  const free=s.toys.filter(t=>t!==s.held);
  for(const a of free){
    a.vy-=gravity*h;
    a.x+=a.vx*h;a.y+=a.vy*h;a.z+=a.vz*h;
    const drag=Math.exp(-(a.y<.025?6:2.5)*h);
    a.vx*=drag;a.vz*=drag;
    a.squeeze*=Math.exp(-7*h);
    a.tilt*=Math.exp(-.4*h);a.pitch*=Math.exp(-.4*h);
    a.yaw+=a.spin*h;a.spin*=Math.exp(-3*h);
    confine(a);
  }
  // Iterative 3-D ellipsoid contacts. Vertical separation supports upper toys;
  // inverse mass shares the correction, and the normal impulse stops sinking.
  for(let iter=0;iter<6;iter++) {
    for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++){
      const a=free[i],b=free[j],rx=radius*2,ry=halfHeight*2;
      const dx=(b.x-a.x)/rx,dy=(b.y-a.y)/ry,dz=(b.z-a.z)/rx;
      const d=Math.hypot(dx,dy,dz);
      if(d>=1)continue;
      const nx=d>1e-7?dx/d:1,ny=d>1e-7?dy/d:0,nz=d>1e-7?dz/d:0;
      const wa=b.mass/(a.mass+b.mass),wb=1-wa,p=(1-d)*.86;
      a.x-=nx*p*rx*wa;a.y-=ny*p*ry*wa;a.z-=nz*p*rx*wa;
      b.x+=nx*p*rx*wb;b.y+=ny*p*ry*wb;b.z+=nz*p*rx*wb;
      const v=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny+(b.vz-a.vz)*nz;
      if(v<0){
        const impulse=-v*1.03;
        a.vx-=nx*impulse*wa;a.vy-=ny*impulse*wa;a.vz-=nz*impulse*wa;
        b.vx+=nx*impulse*wb;b.vy+=ny*impulse*wb;b.vz+=nz*impulse*wb;
        if(impulse>.8){a.squeeze=-Math.min(.13,impulse*.035);b.squeeze=a.squeeze;}
      }
      if(iter===0 && Math.abs(ny)<.7 && Math.abs(v)>.4){
        a.tilt=clamp(a.tilt-nx*.06,-.4,.4);b.tilt=clamp(b.tilt+nx*.06,-.4,.4);
        a.pitch=clamp(a.pitch+nz*.06,-.4,.4);b.pitch=clamp(b.pitch-nz*.06,-.4,.4);
      }
    }
    for(const a of free)confine(a);
  }
}
// The sampled claw segments match the visible three hinged chrome fingers.
const points=[[.36,-.28],[.51,-.65],[.44,-.97],[.19,-1.18]];
function fingerPoints(s,i,grip){
  const angle=i*2*Math.PI/3+Math.PI+.24;
  const bend=-.49+grip*.74, c=Math.cos(bend), n=Math.sin(bend);
  return points.map(([z,y])=>{
    const r=.194+y*n+z*c;
    return {x:s.x+r*Math.sin(angle),y:s.y+y*c-z*n,z:s.z+r*Math.cos(angle)};
  });
}
function contact(p,t) {
  // Two soft volumes for head and torso; their sizes match the rendered plush.
  const head=Math.hypot((p.x-t.x)/.67,(p.y-t.y-.88)/.57,(p.z-t.z)/.60);
  const body=Math.hypot((p.x-t.x)/.54,(p.y-t.y-.42)/.50,(p.z-t.z)/.48);
  return Math.max(0,1-Math.min(head,body));
}
function touch(s,grip,h,push){
  const result=new Map();
  for(let i=0;i<3;i++){
    const probes=fingerPoints(s,i,grip);
    for(const t of s.toys){
      if(t===s.held)continue;
      const penetration=Math.max(...probes.map(p=>contact(p,t)));
      if(penetration<=0)continue;
      const m=result.get(t)||[0,0,0];m[i]=penetration;result.set(t,m);
      if(push){
        const a=i*2*Math.PI/3+Math.PI+.24;
        const dir=distance(s,t);
        // Open fingers nudge outward; closing fingers squeeze inward.
        const dx=dir>.05?(t.x-s.x)/dir:Math.sin(a), dz=dir>.05?(t.z-s.z)/dir:Math.cos(a);
        const force=penetration*(s.phase==='lower'?4:-1.6);
        t.vx+=dx*force*h;t.vz+=dz*force*h;
        t.squeeze=Math.max(t.squeeze,penetration*.18);
        t.spin+=Math.sin(a)*penetration*h*.8;
      }
    }
  }
  return result;
}
function choose(s){
  const contacts=touch(s,.90,0,false);
  let selected=null,best=0;
  for(const [t,c] of contacts){
    const sorted=[...c].sort((a,b)=>b-a);
    // Two separated fingers and sufficient wrap are needed. One finger can
    // displace a prize, but cannot magically pick it up.
    const quality=(sorted[1]*1.1+sorted[2]*.75+sorted[0]*.25)/t.mass;
    if(sorted[1]>.035 && quality>best){selected=t;best=quality;}
  }
  return {toy:selected,quality:best};
}
function release(s){
  const t=s.held;
  if(t){t.vy=.12;t.squeeze=-.07;t.spin+=.7;}
  s.held=null;phase(s,'slip');
}
export function step(s,h,dx=0,dz=0){
  settle(s,h);s.time+=h;
  const t=s.held;
  switch(s.phase){
    case 'aim':{
      const k=1-Math.exp(-16*h),speed=2.5/Math.max(1,Math.hypot(dx,dz));
      s.vx+=(dx*speed-s.vx)*k;s.vz+=(dz*speed-s.vz)*k;
      s.x=clamp(s.x+s.vx*h,-2.6,2.6);s.z=clamp(s.z+s.vz*h,-1.8,1.8);break;
    }
    case 'lower':{
      // The housing stops above whatever is under it, not at a fixed floor depth.
      const top=s.toys.reduce((v,a)=>distance(s,a)<.61?Math.max(v,a.y+1.34):v,1.46);
      s.y=Math.min(s.y,Math.max(Math.min(rest,top+.16),s.y-h*2.05));
      touch(s,0,h,true);
      if(s.y<=top+.17)phase(s,'close');
      break;
    }
    case 'close':{
      s.grip=Math.min(.90,s.time*1.35);
      const c=touch(s,s.grip,h,true);
      s.fingers=[0,1,2].map(i=>Math.max(0,...[...c.values()].map(v=>v[i])));
      if(s.time>.72){
        const {toy,quality}=choose(s);
        if(toy&&quality>.095){
          s.held=toy;s.quality=quality;s.holdHeight=s.y-toy.y;s.strain=0;
        }
        phase(s,'lift');
      }break;
    }
    case 'lift':
      s.y=Math.min(rest,s.y+h*1.8);
      if(t&&s.strain>1)release(s);
      else if(s.y===rest)phase(s,t?'carry':'reset');
      break;
    case 'slip':
      s.y=Math.min(rest,s.y+h*1.8);
      if(s.y===rest)phase(s,'reset');break;
    case 'carry':{
      const d=distance(s,chute),k=d>0?Math.min(1,h*2.25/d):1;
      s.x+=(chute.x-s.x)*k;s.z+=(chute.z-s.z)*k;
      if(s.strain>1)release(s);
      else if(k===1)phase(s,'release');
      break;
    }
    case 'release':
      s.grip=Math.max(0,s.grip-h*2.6);
      if(!s.grip){
        t.vy=0;
        if(distance(t,chute)<.67)phase(s,'fall');
        else release(s);
      }break;
    case 'fall':
      t.vy-=gravity*h;t.y+=t.vy*h;
      t.squeeze*=Math.exp(-7*h);
      if(t.y<-1.5){
        s.toys=s.toys.filter(a=>a!==t);s.held=null;s.won++;s.collected=true;
        phase(s,s.toys.length?'reset':'complete');
      }break;
    case 'reset':
      s.grip=Math.max(0,s.grip-h*3);
      if(s.time>.5)phase(s,'aim');break;
  }
  if(t&&t===s.held&&!['fall','complete'].includes(s.phase)){
    const pull=90,damping=13;
    t.vx+=((s.x-t.x)*pull-damping*t.vx)*h;
    t.vz+=((s.z-t.z)*pull-damping*t.vz)*h;
    t.vy+=((s.y-s.holdHeight-t.y)*pull-damping*t.vy)*h;
    t.x+=t.vx*h;t.z+=t.vz*h;t.y+=t.vy*h;
    t.squeeze=s.grip*.22;t.tilt=clamp((t.x-s.x)*.65,-.45,.45);t.pitch=clamp((s.z-t.z)*.65,-.45,.45);
    let snag=0;
    if(s.phase==='lift'||s.phase==='carry'){
      for(const a of s.toys){
        if(a===t)continue;
        const x=a.x-t.x,y=a.y-t.y,z=a.z-t.z;
        const d=Math.hypot(x/1.26,y/1.34,z/1.26);
        if(d>=1||d<.001)continue;
        const p=(1-d);
        a.vx+=x*p*8*h;a.vz+=z*p*8*h;
        a.vy+=Math.max(0,y)*p*4*h;
        a.squeeze=-Math.min(.14,p*.25);
        snag+=p*.19;
      }
    }
    const load=.26+distance(s,t)*.42+Math.abs(t.vy)*.035+snag;
    if(s.phase!=='release')s.strain=Math.max(0,s.strain+(load-s.quality)*h*2.8);
  }
}
