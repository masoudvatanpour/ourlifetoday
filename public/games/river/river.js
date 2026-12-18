'use strict';
const $=id=>document.getElementById(id);
const levels=[
 {names:['Fox','Goose','Basket'], icons:['🦊','🪿','🧺'], cap:1, rule:'Don’t leave Fox alone with Goose. Your boat seats you and 1 passenger.', pairs:[[0,1]]},
 {names:['Fox','Goose','Grain'],icons:['🦊','🪿','🌾'],cap:1,rule:'Don’t leave Fox alone with Goose, or Goose alone with Grain. The boat seats you and 1 passenger.',pairs:[[0,1],[1,2]]},
 {names:['Fox','Goose','Basket','Rabbit','Grain','Puppy'],icons:['🦊','🪿','🧺','🐇','🌾','🐶'],cap:2,rule:'Keep these pairs apart unless you’re there: Fox + Goose, Goose + Grain, Puppy + Goose, Puppy + Rabbit, Puppy + Grain. The boat seats you and 2 passengers.',pairs:[[0,1],[1,4],[1,5],[3,5],[4,5]]},
];
let tier=0,mask=0,boat=0,selected=0,history=[],level,target;
const onFar=(m,i)=>(m>>i)&1;
const count=m=>m.toString(2).replaceAll('0','').length;
function legal(m,b,p){
  for(let i=0;i<level.names.length;i++)if(onFar(p,i)&&onFar(m,i)!==b)return null;
  if(count(p)>level.cap)return null;
  const result=m^p, abandoned=b;
  const danger=level.pairs.find(([i,j])=>onFar(result,i)===abandoned&&onFar(result,j)===abandoned);
  return danger?{danger}:{m:result,b:1-b};
}
function plan(){
  const queue=[{m:mask,b:boat,path:[]}], seen=new Set([mask*2+boat]);
  for(const node of queue){
    if(node.m===target)return node.path;
    for(let p=0;p<=target;p++){
      const next=legal(node.m,node.b,p);
      if(!next||next.danger||seen.has(next.m*2+next.b))continue;
      seen.add(next.m*2+next.b);queue.push({...next,path:[...node.path,p]});
    }
  }
  return null;
}
function draw(focusIndex){
  const won=mask===target;
  $('level').textContent=`Ferry ${tier+1}/${levels.length} · ${history.length} crossings`;
  const banks=[0,1].map(side=>{
    const bank=document.createElement('section');bank.className='bank';
    const h=document.createElement('h2');h.textContent=side?'Far bank':'Start bank';bank.append(h);
    level.names.forEach((name,i)=>{
      if(onFar(mask,i)!==side)return;
      const b=document.createElement('button');b.type='button';b.dataset.guest=i;b.disabled=side!==boat||won;
      b.textContent=level.icons[i]+' '+name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',Boolean(onFar(selected,i)));
      b.onclick=()=>{
        const p=selected^(1<<i);
        if(count(p)>level.cap){$('status').textContent=`The boat can take ${level.cap} passenger${level.cap===1?'':'s'}. Deselect one first.`;return;}
        selected=p;draw(i);$('status').textContent=`${count(p)} of ${level.cap} seats filled.`;
      };bank.append(b);
    });
    return bank;
  });
  const water=document.createElement('div');water.className='water';
  const vessel=document.createElement('span');vessel.textContent='⛵';vessel.toggleAttribute('data-far',boat===1);
  vessel.setAttribute('aria-label',boat?'Boat at far bank':'Boat at start bank');vessel.setAttribute('role','img');water.append(vessel);
  $('board').replaceChildren(banks[0],water,banks[1]);
  $('sail').disabled=won;$('hint').disabled=won;$('undo').disabled=!history.length;$('next').hidden=!won;
  $('next').textContent=tier===levels.length-1?'Play again':'Next level';
  if(focusIndex!==undefined)$('board').querySelector(`[data-guest="${focusIndex}"]`)?.focus();
}
function start(){
  level=levels[tier];target=(1<<level.names.length)-1;mask=0;boat=0;selected=0;history=[];
  $('rule').textContent=level.rule;$('status').textContent='All passengers start on the near bank.';draw();
}
$('sail').onclick=()=>{
  const next=legal(mask,boat,selected);if(!next)return;
  if(next.danger){$('status').textContent=`Try again: ${next.danger.map(i=>level.names[i]).join(' and ')} would be left together without you.`;return;}
  history.push({mask,boat});mask=next.m;boat=next.b;selected=0;draw();
  if(mask===target){$('status').textContent=`Everyone made it in ${history.length} crossings!`;$('next').focus();}
  else $('status').textContent=boat?'Docked at the far bank.':'Docked at the start bank.';
};
$('undo').onclick=()=>{if(!history.length)return;({mask,boat}=history.pop());selected=0;draw();$('status').textContent='Last crossing undone.';$('sail').focus();};
$('hint').onclick=()=>{
  const path=plan();if(!path?.length){$('status').textContent='Try undoing the last crossing.';return;}
  selected=path[0];draw();
  const names=level.names.filter((_,i)=>onFar(selected,i));
  $('status').textContent=names.length?`Hint: Take ${names.join(' and ')}. The seats are selected.`:'Hint: Sail across by yourself.';
};
$('reset').onclick=start;
$('next').onclick=()=>{tier=(tier+1)%levels.length;start();$('sail').focus();};
start();
