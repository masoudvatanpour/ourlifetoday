export const rails=[], pads=[], flips=[], balls=[], keys=[false,false]
export let ball={},pull=0,ready=true,points=0,round=1,scores=[],ended=false
let wait=0,time=0,emit=()=>{}
export function events(f){emit=f}
function rail(x,y,u,v,color='blue',r=.105,bonus=0){rails.push({x,y,u,v,color,r,bonus,last:-1})}
rail(-5,8.7,-5,-5)
rail(5,8.7,5,-5,'pink')
for(let i=0;i<32;i++){
 let a=i*Math.PI/32,b=(i+1)*Math.PI/32
 rail(5*Math.cos(a),-5-3.9*Math.sin(a),5*Math.cos(b),-5-3.9*Math.sin(b),i<16?'pink':'blue')
}
rail(3.88,-4.95,3.88,8.7,'gold')
for(let s of [-1,1]){
 let x=d=>-.56+s*d,c=s<0?'blue':'pink'
 rail(x(4.44),4.1,x(2.54),6.07,c,.17)
 rail(x(4.44),4.1,x(4.44),-3.8,c)
 rail(x(4.44),-2.8,x(3.73),-1.75,c,.16,150)
 rail(x(3.73),-1.75,x(4.44),-.7,c,.16,150)
 rail(x(3.14),1.65,x(1.98),4.77,c,.17,250)
 rail(x(1.98),4.77,x(3.35),3.75,c,.16)
 rail(x(3.35),3.75,x(3.14),1.65,c,.16)
 flips.push({x:x(2.54),y:6.07,s:-s,r:.225,color:c,a:.42})
 pads.push({x:x(1.76),y:-4.52,r:.79,color:c,bonus:500},{x:x(3.48),y:.35,r:.36,color:'gold',bonus:200})
}
pads.push({x:-.56,y:-2.08,r:.86,color:'gold',bonus:1000})
function serve(){balls.length=0;ball={lane:true,x:4.44,y:5.18,vx:0,vy:0};balls.push(ball);ready=true;pull=wait=0}
export function reset(){Object.assign(state,fresh());targets.forEach(t=>t.down=false);for(const o of [...rails,...pads,...targets])o.last=-10;scores=[];points=0;round=1;ended=false;serve()}
export function charge(v){if(ready&&!ended){pull=Math.min(1,Math.max(0,v));ball.y=5.18+pull*1.66}}
export function launch(){if(ready&&pull>.02&&!ended){state.save=state.rescue?0:6;state.skill=2;ready=false;ball.vy=-19-11.7*pull;pull=0;emit('launch')}}
function collision(o,omega=0){
 let b=ball,dx=(o.u??o.x)-o.x,dy=(o.v??o.y)-o.y
 let f=Math.min(1,Math.max(0,((b.x-o.x)*dx+(b.y-o.y)*dy)/(dx*dx+dy*dy||1)))
 let nx=b.x-o.x-f*dx,ny=b.y-o.y-f*dy,d=Math.hypot(nx,ny)||.0001,h=.286+o.r-d
 if(h<=0)return
 nx/=d;ny/=d;b.x+=nx*h;b.y+=ny*h
 let vn=(b.vx+omega*f*dy)*nx+(b.vy-omega*f*dx)*ny
 if(vn>=0)return
 let impulse=-(o.s?1.59:1.73)*vn
 if(o.bonus&&time-(o.last??-1)>.16){
 o.last=time;impulse=Math.max(impulse,(o.drop?9:12)-vn)
 if(o.drop){o.down=true;if(targets.every(t=>t.down)){state.bank=4;state.mult=Math.min(5,state.mult+1);state.shield=true;award(3000,'SHIELDS UP')}}
 award(o.bonus,'',o)
 if(pads.includes(o))progress('bumper')
 }else if(vn<-5&&!o.s)emit('wall')
 b.vx+=impulse*nx;b.vy+=impulse*ny
}
export function step(dt){
 if(ended)return
 time+=dt
 flips.forEach((o,i)=>{
 let da=Math.max(-13*dt,Math.min(10*dt,(keys[i]?-.56:.42)-o.a))
 o.a+=da;o.u=o.x+o.s*1.92*Math.cos(o.a);o.v=o.y+1.92*Math.sin(o.a)
 o.omega=o.s*da/dt
 })
 if(ready){state.notice=Math.max(0,state.notice-dt);return}
 if(wait>0){wait-=dt;if(wait<=0){if(round===3){ended=true;emit('end')}else{round++;state.mult=1;state.shield=false;state.boost=0;state.rescue=false;serve();emit('serve')}}return}
 for(let key of ['bank','save','boost','notice','cool','spin','tilt','skill'])state[key]=Math.max(0,state[key]-dt)
 if(!state.bank&&targets.every(t=>t.down))targets.forEach(t=>t.down=false)
 for(let b of [...balls]){
 ball=b;move(b,dt)
 if(b.y>9.3){
 if(balls.length>1){balls.splice(balls.indexOf(b),1);continue}
 if(state.save>0){serve();state.save=0;state.rescue=true;announce('BALL SAVED');emit('serve');return}
 scores.push(points-scores.reduce((a,b)=>a+b,0));wait=1;emit('drain')
 }
 }
 ball=balls[0]
 for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
 let a=balls[i],b=balls[j],x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y)
 if(!d||d>.572||a.ride||b.ride||a.lock||b.lock)continue
 x/=d;y/=d
 let f=Math.max(0,(a.vx-b.vx)*x+(a.vy-b.vy)*y)
 a.vx-=f*x;a.vy-=f*y;b.vx+=f*x;b.vy+=f*y
 a.x-=x*(.572-d)/2;a.y-=y*(.572-d)/2;b.x+=x*(.572-d)/2;b.y+=y*(.572-d)/2
 }
}
function move(b,dt){
 if(b.ride){
 b.ride+=dt;Object.assign(b,path(Math.min(1,b.ride)))
 if(b.ride>=1){b.ride=0;b.vx=-4;b.vy=12;award(2500,'ORBIT');progress('orbit')}
 return
 }
 if(b.lock){
 b.lock=Math.max(0,b.lock-dt)
 if(!b.lock){b.x=-3.82;b.y=-3.5;b.vx=6;b.vy=12;award(2000,'WARP');progress('orbit')}
 return
 }
 let prev=b.y
 b.vy+=12*dt
 let k=Math.min(1-.061*dt,33/(Math.hypot(b.vx,b.vy)||1))
 b.vx*=k;b.vy*=k;b.x+=b.vx*dt;b.y+=b.vy*dt
 for(let o of rails)collision(o)
 for(let o of pads)collision(o)
 for(let o of targets)if(!o.down)collision(o)
 for(let o of flips)collision(o,o.omega)
 if(b.lane&&b.y<-5.4)b.lane=false
 if(!b.lane&&b.x>3.5&&b.y>=-5.43&&b.y<-5&&b.vy>0){b.y=-5.44;b.vy*=-.7;b.vx=-6}
 if(b.lane&&b.y>=5.18&&b.vy>0){serve();emit('serve')}

 if(b.lane)return
 if(b.vy<-4&&b.x<-3.2&&prev>-1.15&&b.y<=-1.15){b.ride=.001;emit('ramp');return}
 if(Math.hypot(b.x-2.93,b.y+3.07)<.46){b.lock=.58;b.x=2.93;b.y=-3.07;emit('warp');return}
 if(b.y>7.25&&b.vy>0&&state.shield&&balls.length===1){state.shield=false;b.vy=-17;b.vx=3;announce('SHIELD SAVE')}
 if((prev+3.38)*(b.y+3.38)<=0&&Math.abs(b.x+.56)<.96&&!state.cool){
 state.spin=1;state.cool=.32;award(750,'SPIN');progress('spin')
 }
 for(let [i,x] of lanes.entries()){
 if(Math.hypot(b.x-x,b.y+6.55)<.46&&!(state.lanes&(1<<i))){
 state.lanes|=1<<i;award(state.skill&&i===1?3000:400,state.skill&&i===1?'SKILL SHOT':'')
 if(state.lanes===7){state.lanes=0;state.boost=15;award(3500,'2× POWER')}
 }
 }
}
export const lanes=[-2.36,-.56,1.24]
export const targets=[-1,1].flatMap(s=>[0,1,2].map(i=>({drop:true,x:-.56+s*(2.85-.32*i),y:1.8+.84*i,r:.18,color:s<0?'blue':'pink',bonus:450})))
export const missions=[['Hit bumpers','bumper',5],['Ramp or warp','orbit',1],['Spin the gate','spin',2],['Hit bumpers','bumper',8]]
function fresh(){return {mission:0,count:0,rank:1,bank:0,save:0,boost:0,notice:0,cool:0,spin:0,tilt:0,skill:0,lanes:0,mult:1,shield:false,rescue:false,hits:0,next:10,combo:0,last:-10,jackpot:5000}}
export const state=fresh()
function announce(label){state.label=label;state.notice=1.45;emit('message')}
function award(n,label,o={}){
 state.combo=time-state.last<1.2?Math.min(5,state.combo+1):1;state.last=time
 let bonus=n*state.mult*(state.boost?2:1)+100*(state.combo-1)
 if(balls.length>1&&o===pads[4]){bonus+=state.jackpot;state.jackpot+=1000;label='JACKPOT'}
 points+=bonus;emit('hit',{bonus,color:o.color||'gold',source:o})
 if(label)announce(label+' +'+bonus.toLocaleString())
 if(balls.length===1&&++state.hits>=state.next){
 multi()
 }
}
function multi(){
 if(balls.length>1)return
 state.next=state.hits+45
 for(let s of [-1,1])balls.push({x:-.56+s*1.25,y:-6.7,vx:5*s,vy:6})
 announce('MULTIBALL • HIT GOLD');emit('multi')
}
function progress(kind){
 let [,type,goal]=missions[state.mission]
 if(kind!==type||++state.count<goal)return
 state.count=0;state.mission=(state.mission+1)%missions.length
 state.rank++;state.shield=true;award(4000*state.rank,'RANK '+state.rank)
 if(state.mission===0)multi()
}
export function nudge(){
 if(ready||ended||wait||state.tilt)return
 state.tilt=2.5
 for(let b of balls)if(!b.lane&&!b.ride&&!b.lock){b.vx+=b.x<-.56?4:-4;b.vy-=4}
 emit('wall')
}
export function path(t){
 return {x:-3.88+6.7*(1-Math.cos(t*Math.PI))*.5,y:-1.15-4.26*t-3.85*Math.sin(t*Math.PI),z:1.36*Math.sin(t*Math.PI)}
}

reset()
