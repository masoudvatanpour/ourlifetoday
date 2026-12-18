'use strict';
const $ = id => document.getElementById(id);
const labels = ['Up','Right','Down','Left'];
const sizes = [5,7,9];
let tier=0, size, links, at, steps, trace, optimal, tiles;
const moves = [...document.querySelectorAll('[data-dir]')];
function build(n) {
  const cells = Array.from({length:n*n},()=>Array(4).fill(-1));
  const seen = new Set([0]), stack=[0];
  while(stack.length){
    const p=stack.at(-1), r=Math.floor(p/n), c=p%n;
    const choices=[r>0?p-n:-1,c<n-1?p+1:-1,r<n-1?p+n:-1,c>0?p-1:-1]
      .map((q,d)=>[q,d]).filter(([q])=>q>=0&&!seen.has(q));
    if(!choices.length){stack.pop();continue;}
    const [q,d]=choices[Math.floor(Math.random()*choices.length)];
    cells[p][d]=q;cells[q][(d+2)%4]=p;seen.add(q);stack.push(q);
  }
  return cells;
}
function route(from){
  const target=links.length-1;
  const trail=new Map([[from,[]]]), queue=[from];
  for(const p of queue){
    if(p===target)return trail.get(p);
    for(const q of links[p]){
      if(q<0||trail.has(q))continue;
      trail.set(q,[...trail.get(p),q]);queue.push(q);
    }
  }
  return [];
}
function draw(hint=-1){
  $('level').textContent=`Map ${tier+1}/${sizes.length} · ${steps} steps`;
  tiles.forEach((b,i)=>{
    b.toggleAttribute('data-rover',i===at);b.toggleAttribute('data-visited',trace.has(i));b.toggleAttribute('data-hint',i===hint);
    b.textContent=i===at?'◆':i===links.length-1?'⚑':i===0?'◉':i===hint?'•':'';
    b.tabIndex=i===at?0:-1;
    b.setAttribute('aria-label',`${i===at?'Rover, ':i===links.length-1?'Gold flag, ':i===0?'Landing pad, ':''}row ${Math.floor(i/size)+1}, column ${i%size+1}`);
  });
  const won=at===links.length-1;
  $('next').hidden=!won; $('next').textContent=tier===sizes.length-1?'Play again':'Next level';
  $('hint').disabled=won;
  moves.forEach((b,i)=>{b.disabled=won; b.dataset.blocked=String(links[at][i]<0);});
}
function start(fresh){
  size=sizes[tier];
  if(fresh) {
    let bestPath = -1, best;
    for(let i=0;i<24;i++){
      links=build(size);
      const distance=route(0).length;
      if(distance>bestPath){bestPath=distance;best=links;}
      if(distance>=[10,23,37][tier])break;
    }
    links=best;
  }
  at=0;steps=0;trace=new Set([0]);optimal=route(0).length;
  const board=$('board');board.style.setProperty('--size',size);
  tiles=links.map((dirs,i)=>{
    const b=document.createElement('button');b.type='button';b.className='maze-cell';
    ['Top','Right','Bottom','Left'].forEach((edge,d)=>{if(dirs[d]>=0)b.style['border'+edge+'Color']='transparent';});
    b.onclick=()=>{ const d=links[at].indexOf(i);if(d>=0)go(d,true);else $('status').textContent='Move one connected square at a time.'; };
    return b;
  });board.replaceChildren(...tiles);
  $('status').textContent='Follow openings in the walls to the flag.';draw();
}
function go(dir,focus=false){
  if(at===links.length-1)return;
  const q=links[at][dir];
  if(q<0){$('status').textContent=`A wall blocks the rover to the ${labels[dir].toLowerCase()}.`;return;}
  at=q;steps++;trace.add(at);draw();
  if(at===links.length-1){$('status').textContent=`Flag found! ${steps} steps. Shortest path: ${optimal}.`;$('next').focus();}
  else { $('status').textContent=`Rover: row ${Math.floor(at/size)+1}, column ${at%size+1}.`;if(focus)tiles[at].focus(); }
}
moves.forEach(b=>b.onclick=()=>go(Number(b.dataset.dir)));
document.addEventListener('keydown',e=>{
  const d=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
  if(d<0||!e.target.closest('.p-card'))return;
  e.preventDefault();go(d,e.target.closest('#board')!==null);
});
$('hint').onclick=()=>{const next=route(at)[0];if(next!==undefined){draw(next);$('status').textContent=`Try moving ${labels[links[at].indexOf(next)].toLowerCase()}. The next square is marked gold.`;}};
$('reset').onclick=()=>start(false);
$('next').onclick=()=>{tier=(tier+1)%sizes.length;start(true);tiles[0].focus();};
start(true);
