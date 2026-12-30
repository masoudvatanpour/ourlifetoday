import InfoPopup from '../components/InfoPopup';
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ListPlus, ShoppingBasket, Sparkles, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import AppHeader from '../components/AppHeader';

async function prepareImage(file) {
  if (!file.type.startsWith('image/') || file.size>20000000) throw Error('Choose an image under 20 MB.');
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');
  context.fillStyle='white';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const image=canvas.toDataURL('image/jpeg',0.82);
  if (image.length>2100000) throw Error('Try a closer crop of the list.');
  return image;
}

export default function Shopping() {
  const [access,setAccess]=useState(null);
  const [list,setList]=useState([]);
  const [text,setText]=useState('');
  const [photo,setPhoto]=useState(null);
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [revision,refresh]=useState(0);
  const [usage,setUsage]=useState(null);
  const upload=useRef(null);
  useEffect(()=>{
    let active=true;
    async function load() {
      const {data:owner,error}=await supabase.from('studio_access').select('user_id').maybeSingle();
      if (!active) return;
      setAccess(!error && !!owner);
      if (!owner) return;
      const start=new Date().toISOString().slice(0,10)+'T00:00:00Z';
      const [items,meter]=await Promise.all([
        supabase.from('studio_list').select('id,title,checked').order('created_at',{ascending:false}),
        supabase.from('studio_usage').select('input_tokens,output_tokens').gte('created_at',start),
      ]);
      if (!active) return;
      if (items.error) setMessage('Couldn’t load your list. Please refresh.');
      else setList(items.data);
      if (!meter.error) setUsage({count:meter.data.length,estimate:meter.data.reduce((sum,r)=>
        sum+(r.input_tokens*0.4+r.output_tokens*1.6)/1000000,0)});
    }
    load();
    return ()=>{active=false;};
  },[revision]);

  async function attach(event) {
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file)return;
    setBusy(true); setMessage(''); setPhoto(null);
    try { setPhoto(await prepareImage(file)); }
    catch { setMessage('Try a smaller JPEG or PNG image.'); }
    finally { setBusy(false); }
  }
  function review(items) {
    const seen = new Set();
    const rows = [];
    for (const raw of items) {
      const title = raw.trim();
      const key = title.toLowerCase();
      if (!title || seen.has(key)) continue;
      seen.add(key);
      rows.push({title, selected: !pending.some(item => item.title.toLowerCase() === key)});
    }
    setDraft(rows);
    setMessage('');
  }
  function editRow(index, changes) {
    setDraft(rows => rows.map((row,i) => i === index ? {...row,...changes} : row));
  }
  async function generate() {
    setBusy(true); setMessage('');
    try {
      const {data,error}=await supabase.functions.invoke('studio-list',{body:{text,photo}});
      if (error) {
        const result=await error.context?.json?.().catch(()=>null);
        setMessage(result?.error || 'AI is unavailable. You can still add items manually.');
      } else if (!data?.items?.length) setMessage('No items found. Try a closer photo or add text.');
      else review(data.items);
    } catch { setMessage('Couldn’t reach the list service. Please try again.'); }
    finally { setBusy(false); refresh(n=>n+1); }
  }
  const pending=list.filter(item=>!item.checked);
  const existing = new Set(pending.map(item => item.title.toLowerCase()));
  const chosen = new Map();
  for (const row of draft || []) {
    const title = row.title.trim();
    const key = title.toLowerCase();
    if (row.selected && title && !existing.has(key)) chosen.set(key,title);
  }
  const lines = [...chosen.values()];
  async function save() {
    if (!lines.length || lines.length>40 || lines.some(line=>line.length>160)) {
      setMessage('Use 1–40 items with up to 160 characters per line.'); return;
    }
    setBusy(true);
    const {error}=await supabase.from('studio_list').insert(lines.map(title=>({title})));
    if (error) setMessage('Couldn’t save. Your draft is still here.');
    else {
      setMessage('Saved to your shopping list.'); setText(''); setPhoto(null); setDraft(null); refresh(n=>n+1);
    }
    setBusy(false);
  }
  async function check(item) {
    setBusy(true);
    const {error}=await supabase.from('studio_list').update({checked:!item.checked}).eq('id',item.id).select('id').single();
    if(error) setMessage('Couldn’t update the item.');
    else setList(current=>current.map(r=>r.id===item.id ? {...r,checked:!r.checked}:r));
    setBusy(false);
  }
  const completed=list.filter(item=>item.checked);
  function row(item) {
    return <li key={item.id}><label className="flex gap-3 p-4 items-center cursor-pointer">
      <input className="size-5 shrink-0 accent-emerald-800" type="checkbox" checked={item.checked} onChange={()=>check(item)} disabled={busy} />
      <span className={item.checked?'line-through text-gray-500':''}>{item.title}</span>
    </label></li>;
  }
  return <>
    <AppHeader title="Shopping list" />
    <main className="content" style={{maxWidth:840}}>
      {!access ? <p role="status">{access===null?'Opening…':'This app is unavailable for this account.'}</p> : <>
        <header className="page-head"><h1>Shopping list<InfoPopup title="How shopping drafts work">Draft with AI sends this text and photo to OpenAI. You review the items before saving. Use one item per line to skip AI.</InfoPopup></h1><ShoppingBasket aria-hidden /></header>
        <section className="panel p-5 grid gap-4">
          {draft===null ? <>
            <label className="font-bold">What do you need?
              <textarea maxLength={1500} rows={3} disabled={busy} className="list-text" value={text}
                placeholder="Add a list, recipe or meal photo. Try “For two, skip onions.”" onChange={e=>setText(e.target.value)} />
            </label>
            <input ref={upload} type="file" hidden accept="image/*" onChange={attach} />
            {photo && <div className="flex items-center gap-4"><img src={photo} alt="Photo for review" className="rounded-xl max-h-40 max-w-[60%]" />
              <button className="olt-quiet" disabled={busy} onClick={()=>setPhoto(null)}><X size={16}/>Remove</button></div>}
            <div className="flex flex-wrap gap-2">
              <button className="olt-quiet" disabled={busy} onClick={()=>upload.current.click()}><Camera size={18}/>Photo</button>
              <button className="primary" disabled={busy || (!photo && !text.trim())} onClick={generate}>
                <Sparkles size={17}/>Draft with AI</button>
              {!photo && text.trim() && <button className="olt-quiet" disabled={busy} onClick={()=>{review(text.split('\n'));}}>
                <ListPlus size={18}/>Use my lines</button>}
            </div>
            
          </> : <>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2>Choose groceries<InfoPopup title="Reviewing your list">Edit names and quantities before saving. Matching items already on your list are skipped.</InfoPopup></h2>
              <button className="olt-quiet" disabled={busy} onClick={()=>{
                const select = draft.some(row=>!row.selected && !existing.has(row.title.trim().toLowerCase()));
                setDraft(draft.map(row=>({...row,selected:select && !existing.has(row.title.trim().toLowerCase())})));
              }}>{draft.some(row=>!row.selected && !existing.has(row.title.trim().toLowerCase()))?'Select all':'Deselect all'}</button>
            </div>
            
            <ul className="grid gap-2">
              {draft.map(({title,selected},i)=>{
                const onList=existing.has(title.trim().toLowerCase());
                return <li key={i}>
                  <div className="flex gap-2 items-center">
                    <label className="p-2 flex cursor-pointer">
                      <input className="size-5 accent-emerald-800" type="checkbox" disabled={busy || onList}
                        aria-label={'Include '+(title || 'item '+(i+1))} checked={!onList && selected}
                        onChange={e=>editRow(i,{selected:e.target.checked})} />
                    </label>
                    <input className="min-w-0 flex-1 rounded-xl border p-3 text-base" value={title}
                      aria-label={'Grocery item '+(i+1)} disabled={busy} maxLength={160}
                      onChange={e=>editRow(i,{title:e.target.value})} />
                  </div>
                  {onList && <small className="ml-12">Already on your list</small>}
                </li>;
              })}
            </ul>
            <button className="olt-quiet justify-self-start" disabled={busy || draft.length>=40}
              onClick={()=>setDraft([...draft,{title:'',selected:true}])}><ListPlus size={18}/>Add another item</button>
            {lines.length>40 && <p role="alert">Select up to 40 items at a time.</p>}
            <div className="flex flex-wrap gap-2">
              <button className="primary" disabled={busy || !lines.length || lines.length>40} onClick={save}><Check size={18}/>Save {lines.length} {lines.length===1?'item':'items'}</button>
              <button className="olt-quiet" disabled={busy} onClick={()=>{setDraft(null);setMessage('');}}>Back</button>
            </div>
          </>}
          {(busy || message) && <p role="status">{busy?'Working…':message}</p>}
        </section>
        <h2 className="mt-7 mb-3">To buy · {pending.length}</h2>
        {pending.length>0 ? <ul className="panel divide-y">{pending.map(row)}</ul>
          : <p className="ui-empty panel">Nothing to buy yet. Add items above.</p>}
        {completed.length>0 && <details className="mt-5"><summary className="cursor-pointer font-bold">Bought · {completed.length}</summary>
          <ul className="panel mt-2 divide-y">{completed.map(row)}</ul></details>}
        {usage && <footer className="mt-8"><small>Today (UTC) · {usage.count} AI list requests · estimated ${usage.estimate.toFixed(4)}<br/>
          Shared limit of 30 AI requests per day. Estimates use GPT-4.1 mini token rates.</small></footer>}
      </>}
    </main>
  </>;
}
