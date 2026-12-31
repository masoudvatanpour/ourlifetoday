import * as C from 'cannon-es';
import { total, kinds, bin, chute, rest, fingerRadius, pivotRadius, openAngle, closedAngle,
  guardPanels, guardHeight, aimSeconds, fingerYaw, fingerSamples, toyParts, toySpec } from './claw-shapes.js';
export { total, kinds, chute, rest, guardPanels, guardHeight, aimSeconds };
export { cameraInput } from './claw-shapes.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const V=(x=0,y=0,z=0)=>new C.Vec3(x,y,z);
const X=V(1,0,0), Y=V(0,1,0);
const GROUP={cabinet:1,toy:2,claw:4};
const DT=1/120;
function random(seed){
  let n=seed>>>0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function box(world,mat,x,y,z,w,h,d){
  const body=new C.Body({mass:0,material:mat,position:V(x,y,z),
    collisionFilterGroup:GROUP.cabinet,collisionFilterMask:GROUP.toy|GROUP.claw});
  body.addShape(new C.Box(V(w/2,h/2,d/2)));
  world.addBody(body);return body;
}
function cabinet(world,mat){
  const l=-bin.x,r=bin.x,b=-bin.z,f=bin.z;
  const x0=chute.x-chute.width/2,x1=chute.x+chute.width/2;
  const z0=chute.z-chute.depth/2,z1=chute.z+chute.depth/2;
  // Actual open hole, not a scoring trigger on top of a solid floor.
  for(const [xa,xb,za,zb] of [[l,x0,b,f],[x1,r,b,f],[x0,x1,b,z0],[x0,x1,z1,f]]){
    box(world,mat,(xa+xb)/2,-.10,(za+zb)/2,xb-xa,.20,zb-za);
  }
  for(const x of [l-.10,r+.10])box(world,mat,x,bin.height/2,0,.20,bin.height+.2,5.5);
  for(const z of [b-.10,f+.10])box(world,mat,0,bin.height/2,z,7.1,bin.height+.2,.20);
  for(const g of guardPanels)box(world,mat,g.x,guardHeight/2,g.z,g.w,guardHeight,g.d);
  // A short rim opens into a wider receiving compartment. A long straight
  // shaft would wedge a sideways plush against high-friction walls.
  for(const x of [x0-.08,x1+.08])box(world,mat,x,-.19,chute.z,.16,.25,chute.depth+.16);
  for(const z of [z0-.08,z1+.08])box(world,mat,chute.x,-.19,z,chute.width,.25,.16);
  const bw=chute.width+.55,bd=chute.depth+.55;
  box(world,mat,chute.x,-2.15,chute.z,bw,.20,bd);
  for(const x of [chute.x-bw/2,chute.x+bw/2])box(world,mat,x,-1.25,chute.z,.12,1.70,bd);
  for(const z of [chute.z-bd/2,chute.z+bd/2])box(world,mat,chute.x,-1.25,z,bw,1.70,.12);
}
function toy(world,mat,spec,position,rand){
  const {id,kind,scale}=spec;
  const body=new C.Body({mass:(.72+scale*.32),material:mat,position,
    linearDamping:.25,angularDamping:.45,allowSleep:true,sleepSpeedLimit:.08,sleepTimeLimit:.65,
    collisionFilterGroup:GROUP.toy,collisionFilterMask:GROUP.cabinet|GROUP.toy|GROUP.claw});
  for(const p of toyParts(kind))body.addShape(new C.Sphere(p.r*scale),V(p.x*scale,p.y*scale,p.z*scale));
  body.quaternion.setFromEuler((rand()-.5)*1.2,rand()*Math.PI*2,(rand()-.5)*1.4,'XYZ');
  world.addBody(body);
  return {...spec,body,squeeze:0};
}
function pose(body,x,y,z,quat){
  body.position.set(x,y,z);
  body.previousPosition.copy(body.position);
  body.interpolatedPosition.copy(body.position);
  if(quat){body.quaternion.copy(quat);body.previousQuaternion.copy(quat);}
  body.velocity.setZero();body.angularVelocity.setZero();body.aabbNeedsUpdate=true;
}
function claw(world,mat){
  const palm=new C.Body({mass:0,type:C.Body.KINEMATIC,allowSleep:false,material:mat,
    position:V(0,rest,0),collisionFilterGroup:GROUP.claw,
    collisionFilterMask:GROUP.toy|GROUP.cabinet});
  palm.addShape(new C.Sphere(.29),V(0,.05,0));
  world.addBody(palm);
  const fingers=[];
  for(let i=0;i<3;i++){
    const yaw=fingerYaw(i);
    const pivot=V(Math.sin(yaw)*pivotRadius,0,Math.cos(yaw)*pivotRadius);
    const qYaw=new C.Quaternion().setFromAxisAngle(Y,yaw);
    const qOpen=qYaw.mult(new C.Quaternion().setFromAxisAngle(X,openAngle));
    const body=new C.Body({mass:.24,material:mat,linearDamping:.16,angularDamping:.30,
      collisionFilterGroup:GROUP.claw,collisionFilterMask:GROUP.toy|GROUP.cabinet,
      allowSleep:false});
    for(const p of fingerSamples())body.addShape(new C.Sphere(fingerRadius),V(...p));
    pose(body,pivot.x,rest,pivot.z,qOpen);
    world.addBody(body);
    const hinge=new C.HingeConstraint(palm,body,{pivotA:pivot,axisA:qYaw.vmult(X),
      pivotB:V(),axisB:X,collideConnected:false,maxForce:1800});
    hinge.enableMotor();hinge.setMotorMaxForce(11);
    world.addConstraint(hinge);
    fingers.push({body,hinge,yaw,pivot,qYaw,angle:openAngle});
  }
  return {palm,fingers};
}
function worldSetup(){
  const world=new C.World({gravity:V(0,-9.81,0),allowSleep:true});
  world.broadphase=new C.SAPBroadphase(world);
  world.solver.iterations=48;
  world.solver.tolerance=.0001;
  const fabric=new C.Material('fabric'),steel=new C.Material('rubberized steel'),tray=new C.Material('tray');
  for(const [a,b,friction,restitution] of [[fabric,fabric,.62,.06],[fabric,tray,.64,.045],
      [fabric,steel,1.35,.015],[steel,tray,.4,.02]]){
    world.addContactMaterial(new C.ContactMaterial(a,b,{friction,restitution,
      contactEquationStiffness:1e9,contactEquationRelaxation:1,
      frictionEquationStiffness:1e7,frictionEquationRelaxation:4}));
  }
  cabinet(world,tray);
  return {world,fabric,steel};
}
function phase(s,name){s.phase=name;s.time=0;if(name==='aim')s.aimRemaining=aimSeconds;}
function syncToys(s){
  for(const t of s.toys){
    const b=t.body;
    t.x=b.position.x;t.y=b.position.y;t.z=b.position.z;
    t.quaternion=[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w];
  }
}
export function start(seed=Math.floor(Math.random()*4294967296),count=total){
  const rand=random(seed),{world,fabric,steel}=worldSetup();
  const slots=[[-2.45,-1.65],[-.9,-1.7],[.55,-1.7],[2.1,-1.6],[-2.45,-.1],[-.9,-.1],
    [.65,-.1],[2.2,-.05],[-.85,1.55],[.65,1.60],[2.2,1.55],
    [-1.65,-1.05],[0,-1.02],[1.5,-.9],[-.05,.73],[1.45,.76],[-1.7,-.12],[2.1,1.1],[-2.1,-1.7],[-.4,-.7],[1.7,-1.7],[1.9,.1]];
  const toys=slots.slice(0,count).map(([x,z],id)=>toy(world,fabric,toySpec(id),
    V(x+(rand()-.5)*.28,id<11?1.0:id<18?2.8:4.2,z+(rand()-.5)*.28),rand));
  // Settle only prizes; no moving machine can interfere with loading.
  for(let i=0;i<300;i++)world.step(DT);
  for(let pass=0;pass<3;pass++){
    const fallen=toys.filter(t=>t.body.position.y<.12);
    if(!fallen.length)break;
    for(const t of fallen){
      pose(t.body, .35+(rand()-.5)*2.0, 3.1, -.8+(rand()-.5)*1.2,t.body.quaternion);
      t.body.wakeUp();
      for(let i=0;i<150;i++)world.step(DT);
    }
  }
  const machine=claw(world,steel);
  const s={world,fabric,...machine,toys,total:count,x:0,y:rest,z:0,vx:0,vz:0,
    grip:0,phase:'aim',time:0,aimRemaining:aimSeconds,prizes:[],tries:0,won:0,held:null,collected:false,contactCount:0};

  syncToys(s);return s;
}
// Real visible play time, independent of slow physics/render frames.
export function advanceAim(s,seconds){
  if(s.phase!=='aim')return false;
  s.aimRemaining=Math.max(0,s.aimRemaining-Math.max(0,seconds));
  if(s.aimRemaining>0)return false;
  drop(s);return true;
}
export function drop(s){
  if(s.phase!=='aim')return;
  s.tries++;s.blocked=0;s.collected=false;s.held=null;s.contactCount=0;s.vx=s.vz=0;
  for(const t of s.toys)t.body.wakeUp();
  phase(s,'lower');
}
function angleOf(f){
  // Extract the hinge's local X twist independently from its radial yaw.
  const local=f.qYaw.inverse().mult(f.body.quaternion);
  return Math.atan2(2*(local.w*local.x+local.y*local.z),1-2*(local.x*local.x+local.y*local.y));
}
function motors(s,target,force){
  for(const f of s.fingers){
    f.angle=angleOf(f);
    // Cannon motor equation is axisA·wA - axisB·wB, hence negative target velocity.
    f.hinge.setMotorSpeed(-clamp((target-f.angle)*10,-1.8,1.8));
    f.hinge.setMotorMaxForce(force);
  }
}
function contacts(s){
  const byToy=new Map();
  let palmContact=false,downBlocked=false;
  const lookup=new Map(s.toys.map(t=>[t.body,t]));
  for(const c of s.world.contacts){
    const a=lookup.get(c.bi),b=lookup.get(c.bj);
    const t=a||b,other=a?c.bj:b?c.bi:null;
    if(!t||!other||!c.enabled)continue;
    if(other===s.palm){palmContact=true;continue;}
    const i=s.fingers.findIndex(f=>f.body===other);
    if(i<0)continue;
    const rec=byToy.get(t)||{fingers:new Set(),force:0};
    rec.fingers.add(i);rec.force+=Math.max(0,c.multiplier||0);
    byToy.set(t,rec);
    // A finger contacting a toy is allowed to slide sideways, but the
    // lowering drive backs off when supported against an upward normal.
    const n=c.ni;
    if((a?n.y:-n.y)>.40)downBlocked=true;
  }
  return {byToy,palmContact,downBlocked};
}
function command(s,h,x,y,z){
  const p=s.palm.position;
  s.palm.velocity.set((x-p.x)/h,(y-p.y)/h,(z-p.z)/h);
}
function collect(s){
  for(const t of [...s.toys]){
    const p=t.body.position;
    if(p.y<-1.17 && Math.abs(p.x-chute.x)<chute.width/2+.29 && Math.abs(p.z-chute.z)<chute.depth/2+.29){
      if(!s.tries||s.phase==='aim'){
        pose(t.body,1.2,2.65,-.6,t.body.quaternion);t.body.wakeUp();continue;
      }
      s.world.removeBody(t.body);s.toys.splice(s.toys.indexOf(t),1);s.won++;s.collected=true;s.prizes.push({kind:t.kind,color:t.color});
      if(s.held===t)s.held=null;
    } else if(p.y<-3){ // Defensive recovery for a numerical escape, never an awarded prize.
      pose(t.body,1.2,2.0,-.5,t.body.quaternion);t.body.wakeUp();
    }
  }
}
export function step(s,h=DT,dx=0,dz=0){
  // All motion is via velocities and constraints. No toy is attached or
  // repositioned by a scripted grip; friction and motor torque carry it.
  s.time+=h;
  const p=s.palm.position;
  let tx=p.x,ty=p.y,tz=p.z,angle=openAngle,force=16;
  const prior=contacts(s);
  switch(s.phase){
    case 'aim':{
      const k=1-Math.exp(-15*h),speed=2.55/Math.max(1,Math.hypot(dx,dz));
      s.vx+=(dx*speed-s.vx)*k;s.vz+=(dz*speed-s.vz)*k;
      tx=clamp(p.x+s.vx*h,-2.8,2.8);tz=clamp(p.z+s.vz*h,-2.02,2.02);
      break;
    }
    case 'lower':
      // Pause descent at the first meaningful obstruction; motorized joints
      // can flex around the toy instead of punching through it.
      force=3.6;
      s.blocked=prior.downBlocked?(s.blocked||0)+h:0;
      ty=Math.max(1.27,p.y-(prior.downBlocked?.35:1.65)*h);
      if(prior.palmContact||p.y<=1.275||s.blocked>.50||s.time>3.9){phase(s,'close');ty=p.y;}
      break;
    case 'close':
      angle=closedAngle;force=4.5;
      if(s.time>1.05)phase(s,'lift');
      break;
    case 'lift':
      angle=closedAngle;force=5.4;ty=Math.min(rest,p.y+Math.min(1.65,.3+s.time*3,(rest-p.y)*4+.16)*h);
      if(p.y>=rest-.01)phase(s,'carry');
      break;
    case 'carry':{
      angle=closedAngle;force=5.4;
      const d=Math.hypot(chute.x-p.x,chute.z-p.z),speed=Math.min(1.8,.25+s.time*2.6,d*4+.14),k=d?Math.min(1,speed*h/d):1;
      tx=p.x+(chute.x-p.x)*k;tz=p.z+(chute.z-p.z)*k;
      if(d<.025)phase(s,'release');
      break;
    }
    case 'release':
      angle=openAngle;force=15;
      if(s.time>1.65)phase(s,'reset');
      break;
    case 'reset':
      if(s.time>.50)phase(s,s.toys.length?'aim':'complete');
      break;
  }
  command(s,h,tx,ty,tz);
  motors(s,angle,force);
  s.world.step(h);
  s.x=p.x;s.y=p.y;s.z=p.z;
  const hit=contacts(s);
  s.contactCount=0;s.held=null;
  for(const [t,rec] of hit.byToy){
    t.squeeze=Math.min(.10,rec.force*.001);
    if(rec.fingers.size>=2&&rec.fingers.size>s.contactCount){s.held=t;s.contactCount=rec.fingers.size;}
  }
  for(const t of s.toys)if(!hit.byToy.has(t))t.squeeze*=Math.exp(-10*h);
  collect(s);
  syncToys(s);
}
export function isSettled(s){
  return s.toys.every(t=>t.body.sleepState===C.Body.SLEEPING||t.body.velocity.lengthSquared()<.004&&t.body.angularVelocity.lengthSquared()<.004);
}
