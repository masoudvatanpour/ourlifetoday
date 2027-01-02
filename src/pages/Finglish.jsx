import { romanize } from '../lib/guestFinglish';
import InfoPopup from '../components/InfoPopup';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, Copy, Mic, Square, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import AppHeader from '../components/AppHeader';
import { MAX_SECONDS, recordingToWav } from '../lib/finglishAudio';
import { cleanPair, MAX_PAIRS, readDictionary, writeDictionary } from '../lib/finglishDictionary';
import './Finglish.css';

function Composer({owner}) {
  const [input,setInput] = useState('');
  const [output,setOutput] = useState('');
  const [phase,setPhase] = useState('idle');
  const [clip,setClip] = useState(null);
  const [elapsed,setElapsed] = useState(0);
  const [error,setError] = useState('');
  const [copied,setCopied] = useState(false);
  const [dictionary,setDictionary] = useState(()=>readDictionary(owner));
  const [from,setFrom] = useState('');
  const [to,setTo] = useState('');
  const [dictionaryStatus,setDictionaryStatus] = useState('');
  const capture = useRef(null);
  const generation = useRef(0);
  const request = useRef(null);
  const alive = useRef(true);
  const busy = phase !== 'idle';
  const micAvailable = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

  function release(item, discard=true) {
    if (!item) return;
    clearTimeout(item.timeout); clearInterval(item.clock);
    if (discard) item.discard = true;
    if (item.recorder?.state === 'recording') item.recorder.stop();
    item.stream?.getTracks().forEach(track=>track.stop());
    if (discard && capture.current===item) capture.current=null;
  }
  function cancelCapture() {
    generation.current++;
    release(capture.current);
    setPhase('idle'); setElapsed(0);
    setError('');
  }
  useEffect(()=>{
    alive.current=true;
    function hide() {
      if (document.hidden && capture.current) cancelCapture();
    }
    function pageHide() {
      generation.current++;
      release(capture.current);
      request.current?.abort();
      setPhase('idle'); setElapsed(0); setClip(null); setInput(''); setOutput('');
    }
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',pageHide);
    return ()=>{
      alive.current=false; generation.current++;
      release(capture.current); request.current?.abort();
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',pageHide);
    };
  },[]);

  async function convert(payload, id=generation.current) {
    if (!alive.current || id!==generation.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPhase('converting'); setError(''); setOutput(''); setCopied(false);
    try {
      const {data,error:invokeError}=await supabase.functions.invoke('olt-finglish',{
        body:{...payload,dictionary},signal:controller.signal,timeout:60000
      });
      if (!alive.current || id!==generation.current || controller.signal.aborted) return;
      if (invokeError) {
        const details = await invokeError.context?.json?.().catch(()=>null);
        throw Error(details?.error || 'Conversion failed. Check the connection and try again.');
      }
      if (typeof data?.text !== 'string' || !data.text.trim()) throw Error('No Finglish text returned.');
      setOutput(data.text);
      if (typeof data.transcript==='string') { setInput(data.transcript); setClip(null); }
    } catch (e) {
      if (alive.current && id===generation.current && !controller.signal.aborted)
        setError(e.message || 'Conversion failed. Try again.');
    } finally {
      if (request.current===controller) request.current=null;
      if (alive.current && id===generation.current) setPhase('idle');
    }
  }

  async function startRecording() {
    if (busy || capture.current || !micAvailable) return;
    const id = ++generation.current;
    const item = {id,chunks:[],bytes:0,discard:false,send:false};
    capture.current=item;
    setError(''); setElapsed(0); setPhase('permission'); setClip(null); setOutput(''); setCopied(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      item.stream=stream;
      if (!alive.current || item.discard || capture.current!==item || document.hidden) {
        release(item); if (alive.current && id===generation.current) setPhase('idle'); return;
      }
      const types=['audio/mp4','audio/webm;codecs=opus','audio/webm'];
      const mimeType = types.find(type=>MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream,mimeType?{mimeType}:{});
      item.recorder=recorder;
      recorder.ondataavailable = e=>{
        if (item.discard || !e.data.size) return;
        item.bytes += e.data.size;
        if (item.bytes > 4_000_000) {
          release(item); setPhase('idle'); setError('Recording was too large. Try a shorter message.'); return;
        }
        item.chunks.push(e.data);
      };
      recorder.onerror = ()=>{
        if (item.discard || id!==generation.current) return;
        release(item); setPhase('idle'); setError('Microphone recording failed. Please try again.');
      };
      recorder.onstop = async()=>{
        clearTimeout(item.timeout); clearInterval(item.clock);
        stream.getTracks().forEach(track=>track.stop());
        if (item.discard || !alive.current || id!==generation.current) return;
        setPhase('preparing');
        try {
          const recording = new Blob(item.chunks,{type:recorder.mimeType || mimeType || ''});
          const audio = await recordingToWav(recording);
          if (item.discard || !alive.current || id!==generation.current) return;
          setClip(audio); setInput('');
          capture.current=null;
          if (item.send) await convert({mode:'audio',audio},id);
          else setPhase('idle');
        } catch {
          if (alive.current && !item.discard && id===generation.current) {
            capture.current=null; setPhase('idle'); setError('Couldn’t read the recording. Try again in Safari, or type your message.');
          }
        } finally { item.chunks=[]; }
      };
      recorder.start(1000);
      item.started=Date.now();
      item.clock=setInterval(()=>setElapsed(Math.min(MAX_SECONDS,Math.floor((Date.now()-item.started)/1000))),250);
      item.timeout=setTimeout(()=>{
        if (capture.current===item && !item.discard) { setElapsed(MAX_SECONDS); setPhase('preparing'); release(item,false); }
      },MAX_SECONDS*1000);
      setPhase('recording');
    } catch (e) {
      release(item);
      if (alive.current && id===generation.current) {
        setPhase('idle');
        setError(e.name==='NotAllowedError'?'Microphone permission was denied. Allow it in browser settings or type your message.':'Microphone unavailable. You can still type your message.');
      }
    }
  }
  function stopAndConvert() {
    const item=capture.current;
    if (!item || item.recorder?.state!=='recording') return;
    item.send=true; setPhase('preparing'); release(item,false);
  }
  function clear() {
    setInput(''); setOutput(''); setClip(null); setError(''); setCopied(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
    } catch {
      const field=document.getElementById('finglish-output');
      field?.focus(); field?.select();
      setError('Automatic copy was blocked. Use the selected text and your phone’s Copy command.');
    }
  }
  function persist(pairs) {
    try { writeDictionary(owner,pairs); setDictionary(pairs); return true; }
    catch { setDictionaryStatus('Couldn’t save on this device. Check browser storage permissions.'); return false; }
  }
  function addPair(event) {
    event.preventDefault();
    const pair=cleanPair(from,to);
    if (!pair) { setDictionaryStatus('Enter a word or short phrase and its Latin-letter spelling.'); return; }
    const next=[pair,...dictionary.filter(p=>p.from!==pair.from)];
    if (next.length>MAX_PAIRS) { setDictionaryStatus('Remove a saved spelling before adding another.'); return; }
    if (persist(next)) { setFrom(''); setTo(''); setDictionaryStatus('Spelling saved on this device.'); }
  }

  return <main className="content finglish">
    <header className="page-head fg-heading"><div><h1>Finglish</h1><p>Speak Farsi. Write in English letters.<InfoPopup title="How Finglish uses your data">When you convert, the recording or text and saved spellings go to OpenAI. Recordings and messages are not saved by this app. Use only audio you have permission to share.</InfoPopup></p></div>
      <button className="olt-quiet" onClick={clear} disabled={busy || (!input && !output && !clip)}><Trash2 size={17} aria-hidden/>Clear</button>
    </header>
    <section className="panel fg-panel">
      <div className="fg-voice">
        {phase==='recording' ? <button className="fg-record recording" onClick={stopAndConvert}><Square size={30} aria-hidden/><span>Stop &amp; convert</span></button> :
          <button className="fg-record" onClick={startRecording} disabled={busy || !micAvailable}><Mic size={34} aria-hidden/><span>{phase==='permission'?'Waiting for permission…':'Tap to speak'}</span></button>}
        {phase==='recording' && <p className="fg-time" aria-live="off">{elapsed}s / {MAX_SECONDS}s</p>}
        {(phase==='recording' || phase==='permission') && <button className="olt-quiet" onClick={cancelCapture}><X size={16} aria-hidden/>Discard recording</button>}
        {!micAvailable && <p>Microphone is not available in this browser. Type below instead.</p>}
        {clip && phase==='idle' && <div className="fg-row">
          <button className="primary" onClick={()=>convert({mode:'audio',audio:clip})}>Convert recording</button>
          <button className="olt-quiet" onClick={()=>setClip(null)}>Discard</button>
        </div>}
      </div>
      <div className="fg-divider"><span>or type</span></div>
      <label htmlFor="finglish-input">Farsi or mixed text</label>
      <textarea id="finglish-input" dir="auto" rows={3} maxLength={1500} disabled={busy}
        placeholder="من نمی‌دونم، بریم اونجا؟" value={input} onChange={e=>{setInput(e.target.value);setClip(null);setOutput('');setCopied(false);}}/>
      <button className="primary fg-convert" disabled={busy || !input.trim()} onClick={()=>convert({mode:'text',text:input})}>Convert to Finglish</button>
      {phase==='preparing' && <p role="status">Preparing recording…</p>}
      {phase==='converting' && <p role="status">Converting…</p>}
      {error && <p role="alert" className="fg-error">{error}</p>}
    </section>
    <section className="panel fg-panel fg-result">
      <label htmlFor="finglish-output">Finglish message</label>
      <textarea id="finglish-output" rows={3} dir="ltr" maxLength={4000} disabled={busy} value={output}
        placeholder="Man nemidoonam, berim oonja?" onChange={e=>{setOutput(e.target.value);setCopied(false);}}/>
      <button className="primary fg-copy" disabled={busy || !output.trim()} onClick={copy}>
        {copied?<Check size={20} aria-hidden/>:<Copy size={20} aria-hidden/>}{copied?'Copied':'Copy message'}
      </button>
      <span role="status" className="fg-note">{copied?'Ready to paste into Messages or WhatsApp.':'Check the wording before you send.'}</span>
    </section>
    <details className="panel fg-dictionary">
      <summary><BookOpen size={20} aria-hidden/> My dictionary <span>{dictionary.length}/{MAX_PAIRS}</span></summary>
      <div>Preferred spellings<InfoPopup title="How your dictionary works">Save preferred words and spellings. They’re kept on this browser for your account until removed and used when converting. They don’t sync across devices yet.</InfoPopup></div>
      <form onSubmit={addPair} className="fg-dict-form">
        <label>Original word or phrase<input maxLength={80} dir="auto" value={from} disabled={busy} onChange={e=>setFrom(e.target.value)} placeholder="اونجا"/></label>
        <label>Preferred spelling<input maxLength={80} dir="ltr" value={to} disabled={busy} onChange={e=>setTo(e.target.value)} placeholder="oonja"/></label>
        <button className="olt-quiet" disabled={busy || !from.trim() || !to.trim()}>Save spelling</button>
      </form>
      {dictionaryStatus && <p role="status">{dictionaryStatus}</p>}
      {!!dictionary.length && <ul className="fg-pairs">{dictionary.map(pair=><li key={pair.from}><span dir="auto">{pair.from}</span><span dir="ltr">{pair.to}</span><button className="olt-quiet" disabled={busy} aria-label={'Remove '+pair.from} onClick={()=>persist(dictionary.filter(p=>p.from!==pair.from))}><X size={17} aria-hidden/></button></li>)}</ul>}
      {!!dictionary.length && <button className="olt-quiet" disabled={busy} onClick={()=>{if(confirm('Remove all saved spellings from this browser?'))persist([]);}}>Clear dictionary</button>}
    </details>
  </main>;
}

function GuestText() {
  const [input,setInput]=useState('');
  const [output,setOutput]=useState('');
  const [notice,setNotice]=useState('');
  async function copy() {
    try { await navigator.clipboard.writeText(output); setNotice('Copied'); }
    catch { setNotice('Select the result and use Copy on your device.'); }
  }
  return <main className="content finglish">
    <h1>Finglish</h1>
    <section className="panel fg-panel">
      <p>Text stays on this device. Short vowels may be missing. Edit the result before copying.</p>
      <label htmlFor="guest-source">Persian text</label>
      <textarea id="guest-source" dir="auto" lang="fa" rows={3} maxLength={1500} value={input}
        onChange={e=>{setInput(e.target.value);setOutput(romanize(e.target.value));setNotice('');}} />
      <label htmlFor="guest-result">English letters</label>
      <textarea id="guest-result" rows={3} value={output} onChange={e=>{setOutput(e.target.value);setNotice('');}} />
      <button className="olt-quiet" disabled={!output} onClick={copy}>Copy</button>
      <button className="olt-quiet" onClick={()=>{setInput('');setOutput('');setNotice('');}}>Clear</button>
      <span role="status">{notice}</span>
      <small>Voice and saved spellings require Studio access.</small>
    </section>
  </main>;
}

function AccountComposer({owner}) {
  const [allowed,setAllowed]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    supabase.from('studio_access').select('user_id').abortSignal(controller.signal).maybeSingle()
      .then(({data,error})=>{
        if (!controller.signal.aborted) setAllowed(!error && data?.user_id===owner);
      }).catch(()=>{if(!controller.signal.aborted)setAllowed(false);});
    return ()=>controller.abort();
  },[owner]);
  if (allowed===null) return <main role="status">Opening…</main>;
  return allowed ? <Composer owner={owner}/> : <GuestText/>;
}

export default function Finglish() {
  const {supabaseUser,loading}=useAuth();
  return <>
    <AppHeader title="Finglish" />
    {loading ? <main role="status">Opening…</main> : supabaseUser ?
      <AccountComposer key={supabaseUser.id} owner={supabaseUser.id}/> : <GuestText/>}
  </>;
}
