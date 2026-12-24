(() => {
  const $=(id)=>document.getElementById(id), cvs=$("stage"), ctx=cvs.getContext("2d");
  const W=640,H=500,R=8, py=451, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const colors=["#aa91ff","#62efee","#fbafcb","#ffd797","#97f3b8","#99acff"];
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let phase,wave,score,lives,px,dx,dy,x,y,bricks,sparks,trail,prev,left=false,right=false;
  const stars=Array.from({length:54},(_,i)=>[(i*137.5+26)%W,(i*95.1+14)%H,(i%4)/3+0.55]);
  const n=(id,val)=>{$(id).textContent=val;};
  const message=(s)=>n("status",s);
  const hard=()=>$("mode").value==="wild";
  const pad=()=>hard()?103:134;
  function state(p, text){
    phase=p; message(text);
    n("go", {ready:"Launch",running:"Pause",pause:"Resume",between:"Next wave",over:"Play again",win:"Play again"}[p]);
  }
  function layout() {
    const cols=8, rows=wave+1, arr=[];
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      if(wave===2 && (row+col)%5===0)continue;
      if(wave===3 && (row===0||row===3)&&(col===0||col===7))continue;
      const hp=wave===3&&row===0?2:1;
      arr.push({x:27+col*74,y:62+row*38,w:66,h:25,hp,color:colors[(row+wave-1)%colors.length]});
    }
    return arr;
  }
  function ready(text){
    x=px=W/2;y=py-R-2;dx=dy=0;trail=[];
    state("ready",text);
  }
  function scoreboard(){n("wave",wave);n("score",score);n("lives",lives);}
  function reset(){
    wave=1;score=0;lives=3;left=right=false;bricks=layout();sparks=[];scoreboard();
    ready("Drag the paddle or use the arrow keys. Launch when ready.");
  }
  function start(){
    if(phase==="running"){state("pause","Paused. Resume when ready.");return;}
    if(phase==="pause"){state("running","Bounce the light into the prisms.");kick();return;}
    if(phase==="over"||phase==="win"){reset();kick();return;}
    if(phase==="between"){wave++;scoreboard();bricks=layout();ready("New wave! Launch when ready.");kick();return;}
    const speed=(hard()?350:272)+(wave-1)*34;
    dx=speed*.36;dy=-Math.sqrt(speed*speed-dx*dx);
    state("running","Bounce the light into the prisms.");
    kick();
  }
  function burst(b){
    if(reduced)return;
    for(let i=0;i<9;i++){
      const a=i/9*Math.PI*2;
      sparks.push({x:b.x+b.w/2,y:b.y+b.h/2,dx:Math.cos(a)*(60+i*15),dy:Math.sin(a)*(60+i*15),t:.4+i*.018,c:b.color});
    }
  }
  function update(dt){
    const step=(Number(right)-Number(left))*500*dt;
    if(step)px=clamp(px+step,pad()/2,W-pad()/2);
    if(phase==="ready"){x=px;return;}
    if(phase!=="running")return;
    const ox=x,oy=y;
    x+=dx*dt;y+=dy*dt;
    if(x<R){x=R;dx=Math.abs(dx);}
    if(x>W-R){x=W-R;dx=-Math.abs(dx);}
    if(y<R){y=R;dy=Math.abs(dy);}
    if(dy>0 && oy+R<=py && y+R>=py && Math.abs(x-px)<=pad()/2+R*.4){
      const speed=Math.min(530,Math.hypot(dx,dy)+7);
      const a=clamp((x-px)/(pad()/2),-1,1)*1.12;
      dx=Math.sin(a)*speed;dy=-Math.cos(a)*speed;
      if(Math.abs(dx)<25){dx=(dx<0?-1:1)*25;}
      y=py-R-.1;
    }
    for(const b of bricks){
      if(!b.hp||x+R<b.x||x-R>b.x+b.w||y+R<b.y||y-R>b.y+b.h)continue;
      if(oy+R<=b.y || oy-R>=b.y+b.h){dy=-dy;y=oy;}
      else if(ox+R<=b.x || ox-R>=b.x+b.w){dx=-dx;x=ox;}
      else {dy=-dy;y=oy;}
      b.hp--;score+=b.hp?5:10;scoreboard();burst(b);
      if(!bricks.some((a)=>a.hp)){
        state(wave===3?"win":"between",wave===3?"You cleared every prism!":"Wave clear! Ready for a trickier pattern?");
      }
      break;
    }
    if(y>H+R){
      lives--;scoreboard();
      if(!lives)state("over","Out of light. Play again whenever you’re ready.");
      else ready("Light dropped. Launch again to keep going.");
    }
  }
  function rounded(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  const sky=ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,"#171c41");sky.addColorStop(.67,"#111833");sky.addColorStop(1,"#211838");
  function render(){
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.fillStyle="#9bc5ff72";
    for(const [sx,sy,sz] of stars)ctx.fillRect(sx,sy,sz,sz);
    ctx.strokeStyle="#99b8ff20";ctx.lineWidth=1;
    for(let i=-8;i<=8;i++){ctx.beginPath();ctx.moveTo(W/2+i*13,302);ctx.lineTo(W/2+i*105,H);ctx.stroke();}
    for(const y of [313,332,360,398,443,495]){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
    for(const b of bricks){
      if(!b.hp)continue;
      const g=ctx.createLinearGradient(b.x,b.y,b.x+b.w,b.y+b.h);
      g.addColorStop(0,b.color);g.addColorStop(1,b.color+"6c");
      rounded(b.x,b.y,b.w,b.h,7);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=b.color;ctx.stroke();
      ctx.fillStyle="#fff8";ctx.beginPath();ctx.moveTo(b.x+7,b.y+4);ctx.lineTo(b.x+b.w*.68,b.y+4);ctx.lineTo(b.x+b.w*.47,b.y+10);ctx.lineTo(b.x+7,b.y+10);ctx.closePath();ctx.fill();
      if(b.hp===2){ctx.fillStyle="#3e295a";ctx.fillRect(b.x+b.w/2-3,b.y+b.h-5,6,2);}
    }
    if(phase==="running"&&!reduced){trail.push([x,y]);if(trail.length>10)trail.shift();}
    trail.forEach(([tx,ty],i)=>{ctx.fillStyle=`rgba(169,255,237,${i*.031})`;ctx.beginPath();ctx.arc(tx,ty,R*(.35+i*.06),0,Math.PI*2);ctx.fill();});
    for(const s of sparks){ctx.globalAlpha=Math.min(1,s.t*2);ctx.fillStyle=s.c;ctx.fillRect(s.x,s.y,4,4);}
    ctx.globalAlpha=1;
    rounded(px-pad()/2,py,pad(),12,6);ctx.fillStyle="#a6fff1";ctx.shadowColor="#55ffed";ctx.shadowBlur=14;ctx.fill();ctx.shadowBlur=0;
    ctx.strokeStyle="#fff9";ctx.beginPath();ctx.moveTo(px-pad()*.36,py+3);ctx.lineTo(px+pad()*.36,py+3);ctx.stroke();
    ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fillStyle="#fff9ce";ctx.shadowBlur=16;ctx.shadowColor="#fdf9ad";ctx.fill();ctx.shadowBlur=0;
    if(phase==="pause"||phase==="win"||phase==="over"||phase==="between"){
      ctx.fillStyle="#101429cf";rounded(126,219,388,63,16);ctx.fill();
      ctx.textAlign="center";ctx.font="bold 28px system-ui";ctx.fillStyle="#e1edff";
      ctx.fillText({pause:"Paused",win:"Glassworks complete!",over:"Try again",between:"Wave clear!"}[phase],W/2,259);
    }
  }
  let raf=0;
  function kick(){if(!raf&&!document.hidden&&phase!=="pause"){prev=undefined;raf=requestAnimationFrame(frame);}}
  function frame(at){
    raf=0;
    if(document.hidden)return;
    const dt=Math.min((at-(prev??at))/1000,.032);
    prev=at;
    for(let i=0;i<4;i++)update(dt/4);
    sparks=sparks.filter((s)=>s.t>0);
    for(const s of sparks){s.t-=dt;s.x+=s.dx*dt;s.y+=s.dy*dt;}
    render();
    if(phase==="pause")return;
    raf=requestAnimationFrame(frame);
  }
  function aim(e){
    if(e.type==="pointermove"&&e.pointerType!=="mouse"&&!cvs.hasPointerCapture(e.pointerId))return;
    if(phase!=="running"&&phase!=="ready")return;
    const r=cvs.getBoundingClientRect();px=clamp((e.clientX-r.left)/r.width*W,pad()/2,W-pad()/2);
  }
  cvs.addEventListener("pointermove",aim);
  cvs.addEventListener("pointerdown",(e)=>{cvs.setPointerCapture(e.pointerId);aim(e);});
  for(const [id,set] of [["left",(v)=>left=v],["right",(v)=>right=v]]){
    const btn=$(id);
    btn.addEventListener("pointerdown",(e)=>{btn.setPointerCapture(e.pointerId);set(true);});
    for(const event of ["pointerup","pointercancel","lostpointercapture"])btn.addEventListener(event,()=>set(false));
    btn.addEventListener("click",(e)=>{if(e.detail===0)px=clamp(px+(id==="left"?-35:35),pad()/2,W-pad()/2);});
  }
  $("up").onclick=()=>{if(phase!=="running")start();};
  $("down").onclick=()=>{if(phase==="running")start();};
  window.addEventListener("keydown",(e)=>{
    if(e.target instanceof HTMLSelectElement)return;
    if(e.key==="ArrowUp"||e.key==="ArrowDown"){
      e.preventDefault();
      if(!e.repeat)$(e.key==="ArrowUp"?"up":"down").click();
    }
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();if(e.key==="ArrowLeft")left=true;else right=true;}
    if((e.key==="p"||e.key==="P")&&!e.repeat&&(phase==="running"||phase==="pause"))start();
  });
  window.addEventListener("keyup",(e)=>{if(e.key==="ArrowLeft")left=false;if(e.key==="ArrowRight")right=false;});
  window.addEventListener("blur",()=>{left=right=false;if(phase==="running")state("pause","Paused while you were away.");});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){if(phase==="running")state("pause","Paused while you were away.");}else kick();});
  $("go").addEventListener("click",()=>{start();kick();});$("reset").addEventListener("click",()=>{reset();kick();});$("mode").addEventListener("change",()=>{reset();kick();});
  reset();kick();
})();
