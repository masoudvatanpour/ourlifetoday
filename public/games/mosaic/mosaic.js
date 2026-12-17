'use strict';
const $=id=>document.getElementById(id);
const levels=[{n:3,press:[1,6]},{n:4,press:[1,5,8,14]},{n:5,press:[0,2,7,12,17,19,24]}];
let tier=0,n,lamps,neighbors,buttons,moves=0;
function flip(state,i){neighbors[i].forEach(j=>state[j]^=1);}
function solve(){
  const count=lamps.length, a=Array.from({length:count},(_,r)=>[
    ...neighbors.map(group=>Number(group.includes(r))),lamps[r],
  ]);
  const pivots=[];let row=0;
  for(let c=0;c<count;c++){
    const p=a.findIndex((line,r)=>r>=row&&line[c]);if(p<0)continue;
    [a[row],a[p]]=[a[p],a[row]];
    for(let r=0;r<count;r++)if(r!==row&&a[r][c])for(let k=c;k<=count;k++)a[r][k]^=a[row][k];
    pivots.push(c);row++;
  }
  return pivots.filter((_,r)=>a[r][count]);
}
function draw(hint=-1){
  const lit=lamps.reduce((a,b)=>a+b,0);
  $('level').textContent=`Pattern ${tier+1}/${levels.length} · ${moves} flips`;
  buttons.forEach((b,i)=>{
    b.setAttribute('aria-pressed',Boolean(lamps[i]));b.toggleAttribute('data-hint',i===hint);
    b.textContent=lamps[i]?'✦':'◇'; b.disabled=lit===0;
    b.setAttribute('aria-label',`Lantern row ${Math.floor(i/n)+1}, column ${i%n+1}`);
  });
  $('hint').disabled=lit===0; $('next').hidden=lit>0;
  $('next').textContent=tier===levels.length-1?'Play again':'Next pattern';
  return lit;
}
function tap(i){
  flip(lamps,i);moves++;
  const lit=draw();
  $('status').textContent=lit?`${lit} lantern${lit===1?'':'s'} still glowing.`:`Mosaic solved in ${moves} flips!`;
  if(!lit)$('next').focus();
}
function start(){
  const level=levels[tier];n=level.n;moves=0;
  neighbors=Array.from({length:n*n},(_,i)=>[i,i>=n?i-n:-1,i<(n-1)*n?i+n:-1,i%n?i-1:-1,i%n<n-1?i+1:-1].filter(i=>i>=0));
  lamps=Array(n*n).fill(0);level.press.forEach(i=>flip(lamps,i));
  $('board').style.setProperty('--size',n);
  buttons=lamps.map((_,i)=>{
    const b=document.createElement('button');b.type='button';b.className='mosaic-tile';b.onclick=()=>tap(i);return b;
  });$('board').replaceChildren(...buttons);draw();
  $('status').textContent='Tap any lantern to change the pattern.';
}
$('hint').onclick=()=>{
  const i=solve()[0];if(i===undefined)return;
  draw(i);$('status').textContent=`Try row ${Math.floor(i/n)+1}, column ${i%n+1}.`;buttons[i].focus();
};
$('reset').onclick=start;
$('next').onclick=()=>{tier=(tier+1)%levels.length;start();buttons[0].focus();};
start();
