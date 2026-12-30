// Only anonymous toy variants and counts; no account or network.
export const collectionKey='olt.plush-claw.collection.v1';
const colors={'#c78a4e':'Caramel','#e08fa9':'Rose','#ad9cdd':'Lavender','#64b8ad':'Mint','#e6b65f':'Honey','#d5a178':'Peach'};
const symbols={bear:'🐻',bunny:'🐰',panda:'🐼',kitten:'🐱'};
export function variant({kind,color}){
  if(!Object.hasOwn(symbols,kind)||!Object.hasOwn(colors,color))return null;
  return {key:kind==='panda'?'panda':kind+':'+color,kind,
    color:kind==='panda'?'#f9eedc':color,icon:symbols[kind],
    name:kind==='panda'?'Panda':colors[color]+' '+kind};
}
export function readCollection(storage){
  try{
    const raw=JSON.parse(storage.getItem(collectionKey)||'{}'),result={};
    for(const [key,count] of Object.entries(raw)){
      const [kind,color]=key.split(':');
      const v=variant({kind,color:kind==='panda'?'#c78a4e':color});
      if(v?.key===key&&Number.isSafeInteger(count)&&count>0)result[key]=count;
    }
    return result;
  }catch{return {};}
}
export function addPrize(collection,prize){
  const v=variant(prize);
  if(v)collection[v.key]=Math.min(Number.MAX_SAFE_INTEGER,(collection[v.key]||0)+1);
  return v;
}
export function saveCollection(storage,collection){
  try{storage.setItem(collectionKey,JSON.stringify(collection));return true;}catch{return false;}
}
export function collectionEntries(collection){
  return Object.entries(collection).map(([key,count])=>{
    const [kind,color]=key.split(':');
    return {...variant({kind,color:kind==='panda'?'#c78a4e':color}),count};
  }).sort((a,b)=>a.name.localeCompare(b.name));
}
