(() => {
  const levels = [
    [3, "Seedling", [0,1,4,7,8]],
    [4, "Greenhouse", [0,4,5,6,2,3,7,11,10,14,15]],
    [4, "Fern trail", [12,8,9,5,4,0,1,2,6,10,11,7,3]],
    [5, "Orchard", [0,5,10,11,6,1,2,7,12,17,16,21,22,23,18,13,14,19,24]],
    [5, "Night garden", [20,15,16,21,22,17,12,11,10,5,0,1,2,7,8,3,4,9,14,13,18,23,24]],
  ];
  const DIRS = [[0,-1],[1,0],[0,1],[-1,0]];
  const PIPE = [[32,0],[64,32],[32,64],[0,32]];
  const dirWords = ["north","east","south","west"];
  const $ = (id) => document.getElementById(id);
  const grid = $("grid"), levelSelect = $("level"), status = $("status");
  let size, first, last, path, tiles, moves, assists, level, won;
  const rotate = (mask) => ((mask << 1) & 15) | (mask >> 3);
  function neighbor(cell, d) {
    const x = cell % size + DIRS[d][0], y = Math.floor(cell / size) + DIRS[d][1];
    return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : -1;
  }
  function between(a,b) { return DIRS.findIndex((_, d) => neighbor(a,d) === b); }
  function flooded() {
    const seen = new Set([first]), pending = [first];
    for(let i=0;i<pending.length;i++){
      const index=pending[i];
      DIRS.forEach((_,d)=>{
        const next=neighbor(index,d);
        if(next<0 || seen.has(next) || !(tiles[index].mask & (1<<d)) || !(tiles[next].mask & (1<<((d+2)%4)))) return;
        seen.add(next); pending.push(next);
      });
    }
    return seen;
  }
  function render(focus) {
    const wet = flooded();
    grid.replaceChildren(...tiles.map(({mask},i)=>{
      const btn=document.createElement("button");
      const links = PIPE.map(([x,y],d)=>mask & (1<<d) ? `<path d="M32 32L${x} ${y}"/>` : "").join("");
      const spring=i===first, flower=i===last;
      btn.type="button";
      btn.className=`tile${wet.has(i)?" wet":""}${flower?" end":""}`;
      btn.setAttribute("aria-label", `Row ${Math.floor(i/size)+1}, column ${i%size+1}: ${spring?"spring, ":flower?"flower, ":""}${dirWords.filter((_,d)=>mask&(1<<d)).join(" and ")}${wet.has(i)?", watered":""}`);
      btn.innerHTML=`<svg viewBox="0 0 64 64" aria-hidden="true"><g class="rim">${links}</g><g class="pipe">${links}</g><circle class="joint" cx="32" cy="32" r="7"/>${spring?'<path class="marker" d="M32 19c5 7 10 11 10 17a10 10 0 1 1-20 0c0-6 5-10 10-17Z"/>':flower?'<path class="flower" d="M32 23c5-9 12-5 11 1 9 0 10 8 3 11 4 7-4 12-10 7-4 8-12 5-12-3-8 1-11-7-3-11-2-7 6-12 11-5Z"/><circle class="marker" cx="33" cy="33" r="5"/>':''}</svg>`;
      btn.addEventListener("click",()=>{
        if(won)return;
        tiles[i].mask=rotate(mask); moves++; render(i);
      });
      return btn;
    }));
    $("moves").textContent = `${moves} ${moves===1?"turn":"turns"}`;
    won=wet.has(last);
    $("next").hidden=!won || level===levels.length-1;
    $("hint").disabled=won;
    if(won)status.textContent=`It bloomed! ${moves} turns${assists?", "+assists+" helps":""}. ${level===levels.length-1?"You reached the final garden.":"Ready for the next garden?"}`;
    else status.textContent=assists?"A pipe turned to help the stream.":"Start at the spring. Tap a tile to turn it clockwise.";
    if(focus!==undefined)grid.children[focus]?.focus({preventScroll:true});
  }
  function load(index){
    level=index; levelSelect.value=String(index);
    [size,,path]=levels[index];
    first=path[0]; last=path.at(-1); moves=assists=0; won=false;
    grid.style.setProperty("--size",size);
    tiles=Array.from({length:size*size},(_,i)=>{
      const k=path.indexOf(i);
      if(k<0)return {mask:[3,5,9,10,12,6][(i*7+index)%6]};
      let goal=0;
      if(k>0)goal|=1<<between(i,path[k-1]);
      if(k<path.length-1)goal|=1<<between(i,path[k+1]);
      let mask=goal;
      for(let r=0;r<(k===0?1:((k*5+index*3)%4));r++)mask=rotate(mask);
      return {mask,goal};
    });
    render();
  }
  for (const [i,[,name]] of levels.entries()) {
    const opt=document.createElement("option"); opt.value=String(i); opt.textContent=`${i+1} · ${name}`; levelSelect.append(opt);
  }
  $("hint").addEventListener("click",()=>{
    if(won)return;
    const i=path.find((i)=>tiles[i].mask!==tiles[i].goal);
    if(i===undefined)return;
    assists++; tiles[i].mask=tiles[i].goal; render(i);
  });
  $("reset").addEventListener("click",()=>load(level));
  $("next").addEventListener("click",()=>{if(won&&level<levels.length-1)load(level+1);});
  levelSelect.addEventListener("change",()=>load(Number(levelSelect.value)));
  load(0);
})();
