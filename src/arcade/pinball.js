import * as T from 'three'
import * as g from '../../public/games/pinball/physics.mjs'
const $=q=>document.querySelector(q),canvas=$('canvas'),scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,100),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
const blue='#33f6ff',pink='#ff3896',gold='#ffb52d',colors={blue,pink,gold},pi=Math.PI
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
cam.position.set(0,29,15.7);cam.lookAt(0,0,1.15)
function size(){
 let w=canvas.clientWidth,h=canvas.clientHeight
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=2*Math.atan(Math.max(8.7,6.55/cam.aspect)/32.45)*180/pi;cam.updateProjectionMatrix()
 let center=new T.Vector3(4.44,.45,5.75).project(cam);Object.assign($("#pull").style,{left:((center.x+1)*50-9)+"%",top:((1-center.y)*50-10)+"%",width:"18%",height:"28%"})
}
new ResizeObserver(size).observe(canvas);size()
scene.add(new T.HemisphereLight(0xfff5ff,0x625699,1.55))
for(let [x,z,c] of [[-6,-6,0xe8faff],[6,4,0xff9cda]]){
 let l=new T.DirectionalLight(c,2.15);l.position.set(x,8,z);scene.add(l)
}
function mesh(geo,c,x,h,z,flat=false){
 let m=new T.Mesh(geo,c.isMaterial?c:flat?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.29,metalness:.36}))
 scene.add(m);m.position.set(x,h,z);return m
}
function box(x,z,w,d,h,c,y=h/2,flat=false){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z,flat)}
function disc(x,z,r,h,c,y=h/2,flat=false){return mesh(new T.CylinderGeometry(r,r,h,48),c,x,y,z,flat)}
function ring(x,z,r,w,c,y){let m=mesh(new T.TorusGeometry(r,w,10,64),c,x,y,z,true);m.rotation.x=-pi/2;return m}
const art=document.createElement('canvas');art.width=1200;art.height=2160
const a=art.getContext('2d')
let sky=a.createLinearGradient(0,0,0,2160);['#0e0830','#511270','#f22c78','#270c50','#0a0728','#23104a','#0a0828'].forEach((c,i)=>sky.addColorStop(i/6,c));a.fillStyle=sky;a.fillRect(0,0,1200,2160)
for(let j=0;j<550;j++){a.fillStyle='rgba(255,255,255,'+Math.random()+')';a.fillRect(Math.random()*1200,Math.random()*2100,3,3)}
a.save();a.translate(535,475);a.beginPath();a.arc(0,0,323,0,pi*2);a.clip()
let sun=a.createLinearGradient(0,-320,0,300);sun.addColorStop(0,'#fff870');sun.addColorStop(.5,'#ff7829');sun.addColorStop(1,'#ff1677');a.fillStyle=sun
a.fillRect(-330,-330,660,300)
for(let i=0;i<10;i++)a.fillRect(-330,-24+i*34,660,31-i*2.4)
a.restore()
function line(x,y,u,v,c,w=3){a.strokeStyle=c;a.lineWidth=w;a.beginPath();a.moveTo(x,y);a.lineTo(u,v);a.stroke()}
for(let i=0;i<2;i++){
 a.beginPath();a.moveTo(0,900)
 for(let x=0;x<=1260;x+=60)a.lineTo(x,535+i*100+Math.random()*135+160*Math.sin(x/340))
 a.lineTo(1200,900);a.closePath();a.fillStyle=i?'#190c40':'#5f176d';a.fill();a.strokeStyle='#ff56ab';a.lineWidth=5;a.stroke()
}
for(let i=-20;i<=20;i++)line(535+i*27,900,535+i*240,2160,'#9946ff83')
for(let i=0;i<19;i++)line(0,900+i*i*4,1200,900+i*i*4,'#9946ff88')
a.textAlign='center';a.lineJoin='round'
function title(str,y,col){
 a.font='italic 1000 172px Arial,sans-serif'
 let grad=a.createLinearGradient(0,y-130,0,y);grad.addColorStop(0,'white');grad.addColorStop(.48,col);grad.addColorStop(.52,'#602280');grad.addColorStop(1,col)
 a.strokeStyle='#150934';a.lineWidth=30;a.strokeText(str,535,y+9);a.strokeText(str,535,y)
 a.lineWidth=6;a.strokeStyle='white';a.strokeText(str,535,y);a.fillStyle=grad;a.fillText(str,535,y)
}
title('SOLAR',1180,blue);title('RUSH',1325,pink)
a.font='900 41px Arial';a.fillStyle='white';a.fillText('P  I  N  B  A  L  L',535,1402)
a.fillStyle='#110f27';a.fillRect(1075,493,125,1667)
for(let i=0;i<6;i++){let y=630+i*126;line(1102,y,1133,y-36,gold,12);line(1133,y-36,1164,y,gold,12)}
a.fillStyle=gold;a.font='bold 34px Arial';a.fillText('PULL',1133,1590)
for(let s of [-1,1])for(let i=0;i<3;i++){
 let x=535+s*(90+64*i),y=1570-i*48
 line(x-23,y+20,x,y-14,gold,11);line(x,y-14,x+23,y+20,gold,11)
}
const tex=new T.CanvasTexture(art);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
box(0,0,10.7,18.7,.7,0x362856,-.39)
let floor=mesh(new T.PlaneGeometry(10,18),new T.MeshBasicMaterial({map:tex}),0,0,0);floor.rotation.x=-pi/2
for(let s of [-1,1]){
 box(5.19*s,0,.34,18.55,.56,0x474065);box(5.23*s,0,.06,18.55,.04,s<0?blue:pink,.58,true)
 box(0,s*9.16,10.65,.28,.48,0x4d4877)
 for(let y of [-8.9,0,8.9])disc(s*5.15,y,.085,.08,0xe1efff,.586)
}
let glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128
let ctx=glowCanvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64)
fade.addColorStop(0,'white');fade.addColorStop(.36,'#ffffff70');fade.addColorStop(1,'#ffffff00');ctx.fillStyle=fade;ctx.fillRect(0,0,128,128)
const map=new T.CanvasTexture(glowCanvas)
function glow(x,z,r,c,y=.06){
 let m=mesh(new T.PlaneGeometry(r,r),new T.MeshBasicMaterial({map,color:c,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),x,y,z);m.rotation.x=-pi/2;return m
}
for(let o of g.rails){
 let {x,y,u,v,r}=o,c=colors[o.color],d=Math.hypot(u-x,v-y)
 for(let [width,h,height,color,flat] of [[2*r,.48,.24,0x393854,false],[r,.04,.5,c,true]]){
 let bar=box((x+u)/2,(y+v)/2,d+.054,width,h,color,height,flat);bar.rotation.y=-Math.atan2(v-y,u-x)
 disc(x,y,width/2,h,color,height,flat)
 }
 if(o.bonus)glow(x,y,2,c)
}
for(let o of g.pads){
 let {x,y,r}=o,c=colors[o.color]
 glow(x,y,4*r,c);ring(x,y,r*1.18,.035,c,.03)
 disc(x,y,r,.42,0x272443);disc(x,y,r*.98,.13,c,.45,true);disc(x,y,r,.18,0x534b74,.6)
 ring(x,y,r*.86,.058,c,.71);disc(x,y,r*.71,.07,0x211636,.71)
 disc(x,y,r*.51,.09,c,.77,true);ring(x,y,r*.31,.033,'white',.83)
 o.lamp=glow(x,y,r*3,c,.86)
}
g.step(1/240)
for(let o of g.flips){
 let group=o.group=new T.Group();scene.add(group);group.position.set(o.x,0,o.y)
 for(let [r,h,c,flat] of [[.225,.23,0xf6f5ff,false],[.09,.44,colors[o.color],true]]){
 let height=flat?.045:.38
 group.add(box(.96,0,1.92,2*r,height,c,h,flat))
 for(let x of [0,1.92])group.add(disc(x,0,r,height,c,h,flat))
 }
 group.add(disc(0,0,.13,.06,0x252039,.47))
}
let knob=box(4.44,5.7,.82,.48,.6,0xff6600),grip=box(4.44,5.7,.7,.105,.05,gold,.62,true)
let spring=Array.from({length:12},()=>box(4.44,6,.42,.07,.18,0xc0cbe7))
box(4.44,7,.15,3.6,.13,0x747099)
const chrome=new T.MeshMatcapMaterial()
let metal=document.createElement('canvas');metal.width=metal.height=256
let mc=metal.getContext('2d'),gr=mc.createLinearGradient(35,0,120,256)
;['#314685','#fff','#90cfff','#ffffff','#101334','#464386','#ff89cf','#fff','#101131'].forEach((c,i)=>gr.addColorStop(i/8,c))
mc.fillStyle=gr;mc.fillRect(0,0,256,256);mc.fillStyle='white';mc.beginPath();mc.arc(86,66,31,0,7);mc.fill()
chrome.matcap=new T.CanvasTexture(metal);chrome.matcap.colorSpace=T.SRGBColorSpace
const orb=mesh(new T.SphereGeometry(.286,36,24),chrome,0,.29,0),shadow=mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map,color:0,transparent:true}),0,.02,0)
shadow.rotation.x=-pi/2
const trail=Array.from({length:9},(_,i)=>glow(0,0,.62-i*.052,blue,.13))
const sparks=Array.from({length:40},()=>box(0,0,.055,.14,.06,gold,0,true))
const S=g.state,reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
const laneLights=g.lanes.map((x,i)=>{
 ring(x,-6.55,.37,.043,blue,.04)
 return disc(x,-6.55,.26,.045,0x38295b,.045,true)
})
const drops=g.targets.map(o=>{
 let m=box(o.x,o.y,.39,.57,.53,colors[o.color],.28,true)
 m.rotation.y=Math.sign(o.x+.56)*-.36
 return m
})
const portal=ring(2.93,-3.07,.5,.09,'#b56aff',.17)
disc(2.93,-3.07,.48,.09,0x080021)
for(let i=0;i<6;i++){
 let m=disc(0,0,.07,.09,'white',0,true);portal.add(m);m.position.set(.5*Math.cos(i*pi/3),.5*Math.sin(i*pi/3),.075)
}
const spinner=box(-.56,-3.38,1.39,.11,.56,0x35dcca,.58)
for(let x of [-1.4,.28])disc(x,-3.38,.067,.78,0xe9dafa)
for(let i=-2;i<=2;i++){
 let stripe=box(0,0,.13,.13,.57,'white',0,true);spinner.add(stripe);stripe.position.x=i*.26;stripe.rotation.z=-.28
}
const shield=box(-.56,7.51,2.2,.11,.22,blue,.21,true)
const railDots=[]
for(let side of [-1,1]){
 let pts=[]
 for(let i=0;i<=60;i++){
 let {x,y,z}=g.path(i/60),p=g.path((i+.1)/60),d=Math.hypot(p.x-x,p.y-y)
 let v=new T.Vector3(x-side*.38*(p.y-y)/d,z+.15,y+side*.38*(p.x-x)/d)
 pts.push(v)
 if(i%5===0)railDots.push(disc(v.x,v.z,.082,.12,gold,v.y+.04,true))
 }
 let curve=new T.CatmullRomCurve3(pts)
 mesh(new T.TubeGeometry(curve,72,.066,8,false),0xc3c8ff,0,0,0)
 mesh(new T.TubeGeometry(curve,72,.024,6,false),blue,0,.063,0,true)
}
for(let i=1;i<19;i++){
 let {x,y,z}=g.path(i/20),p=g.path(i/20+.001)
 let rung=box(x,y,.8,.055,.055,0x7672ae,z+.055);rung.rotation.y=-Math.atan2(p.y-y,p.x-x)
}
for(let s of [-1,1]){
 let x=-.56+s*3.22
 for(let i=0;i<5;i++){let m=box(x-s*i*.33,5.7+i*.28,.22,.1,.08,colors[s<0?'blue':'pink'],.06,true);m.rotation.y=s*.65}
}
function decal(label,x,y,w,c){
 let t=document.createElement('canvas');t.width=384;t.height=96
 let q=t.getContext('2d');q.fillStyle='#110c33';q.fillRect(0,0,384,96);q.fillStyle=c;q.font='italic 900 66px Arial';q.textAlign='center';q.fillText(label,192,73,362)
 let map=new T.CanvasTexture(t);map.colorSpace=T.SRGBColorSpace
 mesh(new T.PlaneGeometry(w,w/4),new T.MeshBasicMaterial({map}),x,.066,y).rotation.x=-pi/2
}
decal('WARP',2.92,-2.24,1.18,'#e6afff')
decal('RAMP',-3.94,-.62,1.19,blue)
decal('SPIN',-.56,-4.04,1.22,blue)
decal('SKILL',-.56,-5.87,1.36,gold)
decal('JACKPOT',-.56,-.93,1.84,gold)
decal('SOLAR RUSH',-.56,8.27,3.15,pink)
const extras=[orb.clone(),orb.clone()]
scene.add(...extras)
function gadgets(t,dt){
 extras.forEach((m,i)=>{let b=g.balls[i+1];m.visible=!!b&&b.y<9;if(b)m.position.set(b.x,.29+(b.z||0),b.y)})
 drops.forEach((m,i)=>m.visible=!g.targets[i].down)
 laneLights.forEach((m,i)=>m.material.color.set(S.lanes&(1<<i)?gold:0x352058))
 shield.visible=S.shield
 if(!reduce){
 portal.rotation.z=t*.002
 spinner.rotation.x+=S.spin*dt*29
 railDots.forEach((m,i)=>m.material.color.set((i-Math.floor(t/85))%4===0?'white':gold))
 }
 let [name,,max]=g.missions[S.mission]
 let mode=S.notice?S.label:g.balls.length>1?'MULTIBALL • '+S.jackpot.toLocaleString():g.ready?'PULL TO LAUNCH':S.save?'SAVE '+Math.ceil(S.save)+'s':S.boost?'POWER '+Math.ceil(S.boost)+'s':S.shield?'SHIELD ON':(S.next-S.hits)+' TO MULTIBALL'
 const set=(id,str)=>{let el=$(id);if(el.textContent!==str)el.textContent=str}
 set('#task','R'+S.rank+' • '+name+' '+S.count+'/'+max)
 set('#mode',mode)
 set('#factor',S.mult*(S.boost?2:1)+'×')
 $('#nudge').disabled=!!S.tilt||g.ready||paused||g.ended
}

let index=0,ac,muted=false,paused=false,record=0,charging=false,pointer=null,origin=0
try{record=+localStorage.solarBest||0}catch{}
function unlock(){if(!ac&&window.AudioContext)ac=new AudioContext();if(ac?.state==='suspended')ac.resume()}
function tone(f,end,d=.1,amp=.07,type='sine',delay=0){
 if(!ac||muted)return
 let t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain()
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+d)
 v.gain.setValueAtTime(amp,t);v.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d)
}
function hud(){
 if(g.points>record){record=g.points;try{localStorage.solarBest=record}catch{}}
 $('#score').textContent=String(g.points).padStart(6,0);$('#best').textContent=String(record).padStart(6,0);$('#num').textContent=g.round+'/3'
}
function popup(o){
 let v=new T.Vector3(g.ball.x,.9,g.ball.y).project(cam),i=document.createElement('i')
 i.style.left=Math.max(4,Math.min(80,47+v.x*50))+'%';i.style.top=(48-v.y*50)+'%';i.textContent='+'+o.bonus;$('aside').append(i);setTimeout(()=>i.remove(),760)
}
g.events((e,o)=>{
 hud()
 if(e==='hit'){
 if(!reduce)popup(o);tone(550+o.bonus,1050+o.bonus,.19);tone(1600,1900,.14,.035,'sine',.065)
 if(o.source.lamp)o.source.flash=.21
 for(let j=0;j<14;j++){
 let m=sparks[index++%40],a=j*2.4;m.position.set(g.ball.x,.85,g.ball.y);m.material.color.set(colors[o.color]);m.vx=Math.sin(a)*5;m.vy=Math.cos(a)*5;m.life=.32;m.rotation.y=a
 }
 }
 if(e==='ramp')tone(170,1700,.9,.11,'triangle')
 if(e==='warp')tone(980,80,.57,.12,'triangle')
 if(e==='multi')tone(130,1200,.55,.1,'sawtooth')
 if(e==='wall')tone(180,60,.06,.035)
 if(e==='launch')tone(100,690,.28,.12,'triangle')
 if(e==='drain')tone(410,80,.5)
 if(e==='end'){dialog();tone(530,105,.8,.12,'triangle')}
})
function dialog(){
 $('article').hidden=!(paused||g.ended)
 $('h1').textContent=g.ended?'GAME OVER':'PAUSED'
 $('p').innerHTML=g.ended?g.scores.map((s,i)=>'Ball '+(i+1)+' &nbsp; '+s.toLocaleString()).join('<br>')+'<br><b>Total '+g.points.toLocaleString()+'</b>':'Ramp or warp to advance missions.<br>Clear six targets for a shield and multiplier.<br>Light three top lanes for double points.<br>Space launches • ← → flip • N nudges'
 $('#again').textContent=g.ended?'Play again':'Resume'
}
let held=[new Set(),new Set()]
function flip(i,id,on){
 if(on&&!paused&&!g.ended)held[i].add(id);else held[i].delete(id)
 if(!g.keys[i]&&held[i].size)tone(210,48,.083,.11,'triangle')
 g.keys[i]=!!held[i].size;$(i?'#right':'#left').classList.toggle('on',g.keys[i])
}
function resumeLoop(){prev=performance.now();schedule()}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!g.ended)pause()})
$('#nudge').onclick=()=>g.nudge()
function pause(){
 if(g.ended)return
 paused=!paused;if(!paused)resumeLoop();charging=false;pointer=null;g.charge(0)
 held.forEach((s,i)=>{s.clear();flip(i,0,false)});dialog()
}
$('#pause').onclick=pause
$('#again').onclick=()=>{if(g.ended){g.reset();hud();dialog();resumeLoop()}else pause()}
$('#sound').onclick=()=>{muted=!muted;$('#sound').textContent=muted?'×':'♫';tone(800,950)}
window.addEventListener('pointerdown',unlock,true)
for(let [i,b] of [...document.querySelectorAll('footer button')].entries()){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);flip(i,e.pointerId,true)}
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=e=>flip(i,e.pointerId,false)
}
let lever=$('#pull')
lever.onpointerdown=e=>{if(!g.ready||paused||pointer!==null)return;pointer=e.pointerId;origin=e.clientY;lever.setPointerCapture(pointer);g.charge(.06)}
lever.onpointermove=e=>{if(pointer===e.pointerId)g.charge(.06+(e.clientY-origin)/(canvas.clientHeight*.09))}
lever.onpointerup=e=>{if(pointer===e.pointerId){pointer=null;g.launch()}}
lever.onpointercancel=()=>{pointer=null;g.charge(0)}
window.onkeydown=window.onkeyup=e=>{
 let down=e.type==='keydown',k=e.code
 if(!['ArrowLeft','ArrowRight','KeyA','KeyD','Space','ArrowDown','KeyP','KeyN'].includes(k))return
 e.preventDefault();if(e.repeat)return
 if(k==='Space'&&e.target.closest('button')&&e.target.matches(':focus-visible'))return
 if(down)unlock()
 if(k==='KeyN'){if(down&&!paused)g.nudge();return}
 if(k==='KeyP'){if(down)pause();return}
 if(k==='Space'||k==='ArrowDown'){charging=down&&g.ready&&!paused;if(!down&&!paused)g.launch()}
 else flip(+(k==='ArrowRight'||k==='KeyD'),k,down)
}
window.onblur=()=>{if(!paused&&!g.ended)pause()}
window.oncontextmenu=e=>e.preventDefault()
hud()
let prev=performance.now(),acc=0,raf=0
function schedule(){cancelAnimationFrame(raf);raf=requestAnimationFrame(frame)}
function frame(t){
 let dt=Math.min(.05,(t-prev)/1000);prev=t
 if(!paused&&!document.hidden){
 acc+=dt
 while(acc>=1/240){if(charging)g.charge(g.pull+.006);g.step(1/240);acc-=1/240}
 for(let o of g.flips)o.group.rotation.y=-Math.atan2(o.v-o.y,o.u-o.x)
 for(let o of g.pads){o.flash=Math.max(0,(o.flash||0)-dt);o.lamp.material.opacity=.22+.1*Math.sin(t*.005+o.x)+o.flash*5}
 let z=5.72+1.66*g.pull;knob.position.z=grip.position.z=z
 spring.forEach((m,i)=>m.position.z=z+.26+i*(8.62-z)/12)
 let b=g.ball
 for(let i=8;i>=0;i--){let m=trail[i];m.visible=!reduce&&!g.ready&&b.y<9&&Math.hypot(b.vx,b.vy)>5;m.position.copy(i?trail[i-1].position:orb.position);m.position.y=.14;m.material.opacity=.48-i*.05}
 gadgets(t,dt);orb.position.set(b.x,.29+(b.z||0),b.y);shadow.position.set(b.x+.06,.025,b.y+.13);orb.visible=shadow.visible=b.y<9
 for(let m of sparks){m.visible=!reduce&&m.life>0;if(m.visible){m.life-=dt;m.position.x+=m.vx*dt;m.position.z+=m.vy*dt;m.scale.setScalar(Math.max(0,m.life*3))}}
 renderer.render(scene,cam)
 }
 if(!paused&&!document.hidden&&!g.ended)schedule()
}
schedule()
