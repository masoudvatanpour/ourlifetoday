import { useEffect, useRef, useState } from 'react';
import { Copy, Mic, Square, X, Plus, ArrowLeft } from 'lucide-react';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { TEXT_LIMIT, MAX_RECORDING_MS, MAX_AUDIO_BYTES, DICTIONARY_LIMIT, dictionaryRows, readDictionary, saveDictionary, audioFormat, recordingOptions, audioAsBase64 } from '../lib/finglish';
import './Finglish.css';

export default function Finglish() {
  const { supabaseUser } = useAuth();
  const userId = supabaseUser.id;
  const [source,setSource] = useState('');
  const [output,setOutput] = useState('');
  const [clip,setClip] = useState(null);
  const [phase,setPhase] = useState('idle');
  const [status,setStatus] = useState('');
  const [dictionary,setDictionary] = useState(() => readDictionary(userId));
  const [word,setWord] = useState('');
  const [spelling,setSpelling] = useState('');
  const recording = useRef(null);
  const live = useRef(true);
  const pending = useRef(false);
  const request = useRef(null);
  const outputRef = useRef(null);
  const busy = phase !== 'idle';

  function cancelRecording() {
    const rec = recording.current;
    recording.current = null;
    if (!rec) return;
    clearTimeout(rec.timer);
    rec.recorder.ondataavailable = rec.recorder.onstop = rec.recorder.onerror = null;
    if (rec.recorder.state !== 'inactive') rec.recorder.stop();
    rec.stream.getTracks().forEach(track => track.stop());
  }
  useEffect(() => {
    live.current = true;
    function hidden() {
      if (document.hidden && recording.current) {
        cancelRecording(); setPhase('idle'); setStatus('Recording discarded when you left the page.');
      }
    }
    function pagehide() { cancelRecording(); request.current?.abort(); }
    function protectDraft(event) { event.preventDefault(); }
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide',pagehide);
    window.addEventListener('olt-pull-refresh',protectDraft);
    return () => {
      live.current = false; cancelRecording(); request.current?.abort();
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',pagehide);
      window.removeEventListener('olt-pull-refresh',protectDraft);
    };
  }, []);

  async function convert(audio = null) {
    if (pending.current || !supabase || (!audio && !source.trim())) return;
    pending.current = true;
    const controller = new AbortController();
    request.current = controller;
    setPhase('converting'); setStatus('');
    try {
      const body = { dictionary:dictionaryRows(dictionary) };
      if (audio) {
        const format = audioFormat(audio.type);
        if (!format || audio.size > MAX_AUDIO_BYTES || !audio.size) throw Error('Recording is unsupported or too large. Try a shorter recording.');
        body.audio = await audioAsBase64(audio);
        body.format = format;
      } else body.text = source.trim();
      if (!live.current || controller.signal.aborted) return;
      const {data,error} = await supabase.functions.invoke('olt-finglish',{body,signal:controller.signal});
      if (!live.current || controller.signal.aborted) return;
      if (error) {
        const detail = await error.context?.json?.().catch(()=>null);
        if (!live.current || controller.signal.aborted) return;
        if (typeof detail?.transcript === 'string') { setSource(detail.transcript.slice(0,TEXT_LIMIT)); setClip(null); }
        setStatus(detail?.error || 'Conversion is unavailable. Your draft is still here.');
      } else if (typeof data?.text === 'string' && data.text.trim()) {
        if (typeof data.transcript === 'string') setSource(data.transcript.slice(0,TEXT_LIMIT));
        setOutput(data.text); setClip(null); setStatus('Ready to copy.');
      } else setStatus('No Finglish returned. Try again or edit your text.');
    } catch (error) {
      if (live.current && !controller.signal.aborted) setStatus(error.message === 'Recording is unsupported or too large. Try a shorter recording.' ? error.message : 'Conversion failed. Your draft is still here.');
    } finally {
      if (request.current === controller) { request.current = null; pending.current = false; if (live.current) setPhase('idle'); }
    }
  }
  async function start() {
    if (busy || pending.current) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setStatus('Recording is unavailable here. Type or use your keyboard’s dictation instead.'); return;
    }
    setStatus(''); setPhase('permission');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (!live.current || document.hidden) { stream.getTracks().forEach(track => track.stop()); return; }
      const recorder = new MediaRecorder(stream,recordingOptions(MediaRecorder));
      const rec = {recorder,stream,chunks:[],size:0,send:false,timer:null};
      recording.current = rec;
      recorder.ondataavailable = event => {
        if (recording.current !== rec || !event.data.size) return;
        rec.size += event.data.size;
        if (rec.size > MAX_AUDIO_BYTES) { cancelRecording(); setPhase('idle'); setStatus('Recording too large. Try a shorter message.'); }
        else rec.chunks.push(event.data);
      };
      recorder.onerror = () => { cancelRecording(); setPhase('idle'); setStatus('Recording failed. Try typing instead.'); };
      recorder.onstop = () => {
        if (recording.current !== rec) return;
        recording.current = null; clearTimeout(rec.timer);
        stream.getTracks().forEach(track=>track.stop());
        const audio = new Blob(rec.chunks,{type:recorder.mimeType || rec.chunks[0]?.type});
        if (!audio.size || !audioFormat(audio.type)) { setPhase('idle'); setStatus('No supported audio recorded. Try keyboard dictation.'); return; }
        setClip(audio);
        if (rec.send) convert(audio);
        else { setPhase('idle'); setStatus('Recording ready. Convert or discard it.'); }
      };
      recorder.start(250);
      setClip(null); setPhase('recording');
      rec.timer = setTimeout(() => { if (recording.current === rec && recorder.state !== 'inactive') recorder.stop(); },MAX_RECORDING_MS);
    } catch {
      cancelRecording(); stream?.getTracks().forEach(track=>track.stop());
      if (live.current) { setPhase('idle'); setStatus('Microphone unavailable. Allow access in Safari settings or type using the keyboard.'); }
    } finally {
      if (live.current && document.hidden) setPhase('idle');
    }
  }
  function stop() {
    const rec = recording.current;
    if (rec && rec.recorder.state !== 'inactive') { rec.send = true; clearTimeout(rec.timer); setPhase('finishing'); rec.recorder.stop(); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(output); setStatus('Copied! Paste into Messages or WhatsApp.'); }
    catch { outputRef.current?.focus(); outputRef.current?.select(); setStatus('Select and copy the result manually.'); }
  }
  function updateDictionary(rows) {
    if (!saveDictionary(userId,rows)) { setStatus('Could not save on this device.'); return false; }
    setDictionary(rows); return true;
  }
  function teach(event) {
    event.preventDefault();
    if (!word.trim() || !spelling.trim()) return;
    const next = dictionaryRows([{source:word,spelling}, ...dictionary.filter(row=>row.source!==word.trim())]);
    if (updateDictionary(next)) { setWord(''); setSpelling(''); setStatus('Spelling saved on this device.'); }
  }
  function clear() {
    setSource(''); setOutput(''); setClip(null); setStatus('');
  }

  return <>
    <header className="entry-bar"><Brand/><div className="flex gap-3 items-center"><a href="/apps/"><ArrowLeft size={18}/>All apps</a><SignOut/></div></header>
    <main className="content finglish">
      <header className="page-head"><div><h1>Finglish</h1><p>Speak Persian. Write it in English letters.</p></div></header>
      <section className="panel finglish-main">
        <div className="finglish-actions">
          <button className="primary finglish-mic" disabled={busy && phase!=='recording'} onClick={phase==='recording'?stop:start}>
            {phase==='recording'?<Square aria-hidden/>:<Mic aria-hidden/>}
            {phase==='recording'?'Stop & convert':phase==='permission'?'Allow microphone…':phase==='finishing'?'Finishing…':'Speak Persian'}
          </button>
          {phase==='recording' && <button className="olt-quiet" onClick={()=>{cancelRecording();setPhase('idle');setStatus('Recording discarded.');}}><X aria-hidden size={18}/>Cancel</button>}
          {clip && !busy && <><button className="olt-quiet" onClick={()=>convert(clip)}>Convert recording</button><button className="olt-quiet" onClick={()=>{setClip(null);setStatus('Recording discarded.');}}>Discard recording</button></>}
        </div>
        <small>Only records after you tap Speak. Stop & convert sends audio to OpenAI for transcription and Finglish conversion; Convert text sends your typed draft. No message history is saved by this app. Review before copying.</small>
        <label htmlFor="finglish-source">Persian or mixed text</label>
        <textarea id="finglish-source" rows={3} maxLength={TEXT_LIMIT} value={source} disabled={busy} onChange={event=>setSource(event.target.value)} placeholder="من نمی‌دونم بریم اونجا" dir="auto" lang="fa"/>
        <button className="olt-quiet" disabled={busy || !source.trim()} onClick={()=>convert()}>Convert text</button>
        <div className="finglish-result-head"><label htmlFor="finglish-output">Finglish result</label><button className="primary" disabled={busy || !output.trim()} onClick={copy}><Copy size={18} aria-hidden/>Copy</button></div>
        <textarea ref={outputRef} id="finglish-output" rows={4} maxLength={3000} value={output} disabled={busy} onChange={event=>setOutput(event.target.value)} placeholder="man nemidoonam berim oonja" dir="ltr" spellCheck={false}/>
        <div className="finglish-result-head"><p role="status" aria-live="polite">{phase==='converting'?'Converting…':status}</p><button className="olt-quiet" disabled={busy} onClick={clear}>Clear</button></div>
      </section>
      <details className="panel finglish-dictionary">
        <summary>My spellings ({dictionary.length})</summary>
        <p>Teach the app preferred word spellings. These are saved on this browser for your account and shared with OpenAI only during conversion. Avoid private names on a shared device.</p>
        <form onSubmit={teach}>
          <label htmlFor="finglish-word">Word in Persian</label><input id="finglish-word" dir="auto" maxLength={80} value={word} onChange={event=>setWord(event.target.value)}/>
          <label htmlFor="finglish-spelling">My Finglish spelling</label><input id="finglish-spelling" maxLength={80} value={spelling} onChange={event=>setSpelling(event.target.value)}/>
          <button className="olt-quiet" disabled={busy || !word.trim() || !spelling.trim() || (dictionary.length>=DICTIONARY_LIMIT && !dictionary.some(row=>row.source===word.trim()))}><Plus size={18} aria-hidden/>Remember spelling</button>
        </form>
        {dictionary.map(row=><div key={row.source} className="finglish-dictionary-row"><span dir="auto">{row.source} → {row.spelling}</span><button className="olt-quiet" disabled={busy} onClick={()=>updateDictionary(dictionary.filter(item=>item.source!==row.source))} aria-label={'Remove spelling for '+row.source}><X aria-hidden size={18}/></button></div>)}
        {!!dictionary.length && <button className="olt-quiet" disabled={busy} onClick={()=>{if(window.confirm('Clear all saved spellings on this device?'))updateDictionary([]);}}>Clear saved spellings</button>}
      </details>
      <footer><a href="/privacy/#privacy">Privacy &amp; help</a></footer>
    </main>
  </>;
}
