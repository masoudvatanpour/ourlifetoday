import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Check, ListPlus, ShoppingBasket, Sparkles, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';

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
  async function generate() {
    setBusy(true); setMessage('');
    try {
      const {data,error}=await supabase.functions.invoke('studio-list',{body:{text,photo}});
      if (error) {
        const result=await error.context?.json?.().catch(()=>null);
        setMessage(result?.error || 'AI is unavailable. You can still add items manually.');
      } else if (!data?.items?.length) setMessage('No items found. Try a closer photo or add text.');
      else setDraft(data.items.join('\n'));
    } catch { setMessage('Couldn’t reach the list service. Please try again.'); }
    finally { setBusy(false); refresh(n=>n+1); }
  }
  const lines=[...new Set((draft ?? '').split('\n').map(t=>t.trim()).filter(Boolean))];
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
  const pending=list.filter(item=>!item.checked);
  const completed=list.filter(item=>item.checked);
  function row(item) {
    return <li key={item.id}><label className="flex gap-3 p-4 items-center cursor-pointer">
      <input className="size-5 shrink-0 accent-emerald-800" type="checkbox" checked={item.checked} onChange={()=>check(item)} disabled={busy} />
      <span className={item.checked?'line-through text-gray-500':''}>{item.title}</span>
    </label></li>;
  }
  return <>
    <header className="entry-bar"><Brand /><div className="flex items-center gap-2">
      <a href="/apps/"><ArrowLeft />All apps</a><SignOut /></div></header>
    <main className="content" style={{maxWidth:840}}>
      {!access ? <p role="status">{access===null?'Opening…':'This app is unavailable for this account.'}</p> : <>
        <header className="page-head"><h1>Shopping list</h1><ShoppingBasket aria-hidden /></header>
        <section className="panel p-5 grid gap-4">
          {draft===null ? <>
            <label className="font-bold">What do you need?
              <textarea maxLength={1500} rows={3} disabled={busy} className="list-text" value={text}
                placeholder="Type, dictate with your keyboard, or attach a photo" onChange={e=>setText(e.target.value)} />
            </label>
            <input ref={upload} type="file" hidden accept="image/*" onChange={attach} />
            {photo && <div className="flex items-center gap-4"><img src={photo} alt="Photo for review" className="rounded-xl max-h-40 max-w-[60%]" />
              <button className="olt-quiet" disabled={busy} onClick={()=>setPhoto(null)}><X size={16}/>Remove</button></div>}
            <div className="flex flex-wrap gap-2">
              <button className="olt-quiet" disabled={busy} onClick={()=>upload.current.click()}><Camera size={18}/>Photo</button>
              <button className="primary" disabled={busy || (!photo && !text.trim())} onClick={generate}>
                <Sparkles size={17}/>Draft with AI</button>
              {!photo && text.trim() && <button className="olt-quiet" disabled={busy} onClick={()=>{setDraft(text);setMessage('');}}>
                <ListPlus size={18}/>Use my lines</button>}
            </div>
            <small>Draft with AI sends this text and photo to OpenAI. You review the items before saving. Use one item per line to skip AI.</small>
          </> : <>
            <label className="font-bold">Review items · one per line
              <textarea className="list-text" rows={Math.max(4,Math.min(10,lines.length+1))} disabled={busy}
                value={draft} onChange={e=>setDraft(e.target.value)} /></label>
            <div className="flex flex-wrap gap-2">
              <button className="primary" disabled={busy || !lines.length} onClick={save}><Check size={18}/>Save {lines.length} {lines.length===1?'item':'items'}</button>
              <button className="olt-quiet" disabled={busy} onClick={()=>{setDraft(null);setMessage('');}}>Back</button>
            </div>
          </>}
          {(busy || message) && <p role="status">{busy?'Working…':message}</p>}
        </section>
        <h2 className="mt-7 mb-3">To buy · {pending.length}</h2>
        {pending.length>0 && <ul className="panel divide-y">{pending.map(row)}</ul>}
        {completed.length>0 && <details className="mt-5"><summary className="cursor-pointer font-bold">Bought · {completed.length}</summary>
          <ul className="panel mt-2 divide-y">{completed.map(row)}</ul></details>}
        {usage && <footer className="mt-8"><small>Today (UTC) · {usage.count} AI list requests · estimated ${usage.estimate.toFixed(4)}<br/>
          Shared limit of 30 AI requests per day. Estimates use GPT-4.1 mini token rates.</small></footer>}
      </>}
    </main>
  </>;
}
