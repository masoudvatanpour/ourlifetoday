import InfoPopup from '../components/InfoPopup';
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Headphones, KeyboardMusic, Mic, RotateCcw, Square } from 'lucide-react';
import { supabase } from '../lib/supabase';
import AppHeader from '../components/AppHeader';
import { lessons, label, play, start, summary } from '../lib/piano';
import { createPianoAudio } from '../lib/pianoAudio';
import './Piano.css';

const whites = [60, 62, 64, 65, 67, 69, 71, 72];
const keyMap = {a:60,w:61,s:62,e:63,d:64,f:65,t:66,g:67,y:68,h:69,u:70,j:71,k:72};

const groups = [...new Set(lessons.map(l => l.group ?? 'Warm-ups'))];

function Score({ notes, beats, current, demo }) {
  const focus = demo ?? current;
  const first = Math.max(0, Math.min(notes.length - 8, 4 * Math.floor((focus - 2) / 4)));
  return <ol className="pc-score" aria-label="Exercise">
    {notes.slice(first, first + 8).map((key, offset) => {
      const index = first + offset;
      const length = beats[index] ?? 1;
      const done = index < focus;
      const sharp = !whites.includes(key);
      const step = whites.indexOf(sharp ? key-1 : key);
      return <li key={index} className={index===focus?'now':done?'played':''}
        aria-label={label(key) + ', ' + length + (length === 1 ? ' beat' : ' beats')}
        aria-current={index===focus?'step':undefined}>
        <svg viewBox="0 0 44 88" aria-hidden="true">
          {[18,28,38,48,58].map(y=><path key={y} d={'M-160 '+y+'H204'} stroke="currentColor" opacity=".25" />)}
          <g transform={'translate('+(sharp ? 27 : 22)+' '+(68-step*5)+')'} fill="currentColor">
            {step===0 && <path d="M-11 0H11" stroke="currentColor" />}
            {sharp && <text x="-19" y="6" fontSize="19">♯</text>}
            <ellipse rx="6.3" ry="4.7" transform="rotate(-23)" fill={length===2?'none':'currentColor'} stroke="currentColor" strokeWidth="1.6" />
            {length===.5 && <path d={step>=6?'M-6 32q14 -6 11 -18q-1 8 -11 11Z':'M5  -32q14 6 11 18q-1 -8 -11 -11Z'} />}
            <path d={step>=6?'M-5.6 0v32':'M5.6 0v-32'} stroke="currentColor" strokeWidth="1.6" />
          </g>
        </svg>
        <span>{label(key)}</span>
      </li>;
    })}
  </ol>;
}

function Keys({ target, onKey, pressed, disabled }) {
  function key(note, black, style) {
    const active = note===pressed;
    return <button type="button" key={note} style={style} aria-label={'Play '+label(note)} disabled={disabled}
      className={[black?'black':'white', note===target?'target':'',active?'pressed':''].join(' ')}
      onClick={()=>onKey(note)}>
      {(note===target || !black) && <span>{label(note)}</span>}
    </button>;
  }
  return <div className="pc-keys" aria-label="Piano keys">
    {whites.map(note=>key(note,false))}
    {whites.map((note,i)=>whites[i+1]-note===2 && key(note+1,true,{left:(i+1)*12.5+'%'}))}
  </div>;
}

function Practice() {
  const [audio] = useState(createPianoAudio);
  const [lesson, setLesson] = useState(0);
  const [bpm, setBpm] = useState(72);
  const [result, setResult] = useState(start);
  const [demo, setDemo] = useState(null);
  const [input, setInput] = useState(null);
  const [status, setStatus] = useState('');
  const [pressed, setPressed] = useState(null);
  const release = useRef();
  const { notes, name, beats = [], group } = lessons[lesson];
  const finished = result.index === notes.length;
  const target = notes[demo ?? result.index];

  function stop(message = '') {
    audio.stop();
    clearTimeout(release.current);
    setDemo(null);
    setInput(null);
    setStatus(message);
    setPressed(null);
  }
  function reset(index) {
    stop();
    if (index !== lesson) setBpm(lessons[index].bpm ?? 72);
    setLesson(index);
    setResult(start);
  }
  function submit(note) {
    setPressed(note);
    clearTimeout(release.current);
    release.current = setTimeout(()=>setPressed(null),240);
    const time = performance.now();
    setResult(prev=>play(prev,notes,note,time));
  }
  function touch(note) {
    if (demo!==null || finished || input) return;
    try { audio.tone(note); } catch { setStatus('Sound unavailable. You can still practice.'); }
    submit(note);
  }
  function listen(source) {
    stop();
    if (source===input) return;
    setInput(source);
    setStatus('Connecting…');
    audio.listen(source,submit,setStatus,stop);
  }
  function hear() {
    stop();
    if (demo!==null) return;
    try { audio.preview(notes,bpm,setDemo,()=>stop(),beats); }
    catch { stop('Playback unavailable. Check your audio settings.'); }
  }
  useEffect(()=>{
    if (finished) stop();
  },[finished]);
  useEffect(()=>{
    const hide = () => { if (document.hidden) stop(); };
    const leave = () => stop();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',leave);
    return () => {
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',leave);
      clearTimeout(release.current);
      audio.stop();
    };
  },[audio]);
  useEffect(()=>{
    const keydown = event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.target.closest('input,select,textarea')) return;
      const key = keyMap[event.key.toLowerCase()];
      if (key) touch(key);
    };
    window.addEventListener('keydown',keydown);
    return ()=>window.removeEventListener('keydown',keydown);
  });

  const previewing = demo!==null;
  const heading = previewing ? 'Listen for' : finished ? 'Exercise complete' : 'Play';
  const feedback = previewing ? 'Follow the highlighted notes.' :
    finished ? summary(result, beats) :
    result.correct===false ? 'Heard '+label(result.last)+'. Try '+(result.last>target?'lower.':'higher.') :
    result.correct ? label(result.last)+' was right. Keep going.' :
    'Start on '+(target===60?'middle C':label(target))+'. Play one note at a time.';
  return <main className="content pc">
    <div className="pc-toolbar">
      <div className="pc-lesson">
        <small>{group ?? 'Warm-ups'} · Choose music</small>
        <h1>{name}<ChevronDown size={22} aria-hidden /></h1>
        <select aria-label="Choose exercise" value={lesson} onChange={e=>reset(Number(e.target.value))}>
          {groups.map(section=><optgroup key={section} label={section}>
            {lessons.map((l,i)=>(l.group ?? 'Warm-ups')===section &&
              <option key={l.name} value={i}>{l.name}</option>)}
          </optgroup>)}
        </select>
      </div>
      <div className="pc-actions">
        <button className="olt-quiet" onClick={hear}>{previewing?<Square size={17}/>:<Headphones size={17}/>}{previewing?'Stop':'Hear it'}</button>
        <select aria-label="Playback tempo" value={bpm} onChange={e=>setBpm(+e.target.value)} disabled={previewing}>
          {[48,60,72,90,108,120,144].map(b=><option key={b} value={b}>{b} bpm</option>)}
        </select>
        <button className="olt-quiet" aria-label="Restart exercise" onClick={()=>reset(lesson)}><RotateCcw size={17}/></button>
      </div>
    </div>
    <section className="pc-board">
      <div className="pc-cue">
        <div aria-live="polite">
          <h2>{heading} {target && <b>{label(target)}</b>}</h2>
          <p className={!previewing && result.correct===false?'retry':''}>{feedback}</p>
        </div>
        {finished && !previewing ?
          <button className="olt-quiet" onClick={()=>reset((lesson+1)%lessons.length)}>Next exercise</button> :
          <span className="pc-count">{previewing?'Preview':<><Check size={16} />{result.index} / {notes.length}</>}</span>}
      </div>
      <Score notes={notes} beats={beats} current={result.index} demo={demo}/>
      <Keys target={target} pressed={pressed} onKey={touch} disabled={!!input || previewing || finished} />
    </section>
    <section className="pc-input panel">
      <div>
        <h2>{input ? status : 'Playing a real piano?'}<InfoPopup title="Keyboard shortcuts">Computer keyboard · A S D F G H J K for white keys · W E T Y U for black keys</InfoPopup></h2>
        <p>{input ? 'Play one note at a time. Audio stays on this device.' : 'Use the microphone or tap the keys above.'}</p>
      </div>
      <div className="pc-actions">
        <button className="primary" disabled={finished} onClick={()=>listen('mic')}>
          {input==='mic'?<Square size={16}/>:<Mic size={17}/>}{input==='mic'?'Stop listening':'Use microphone'}</button>
        {navigator.requestMIDIAccess && <button className="olt-quiet" disabled={finished} onClick={()=>listen('midi')}>
          <KeyboardMusic size={18}/>{input==='midi'?'Disconnect':'MIDI'}</button>}
      </div>
      {status && !input && <p className="w-full" role="alert">{status}</p>}
    </section>
  </main>;
}

export default function Piano() {
  const [access,setAccess]=useState(null);
  useEffect(()=>{
    const controller = new AbortController();
    supabase.from('studio_access').select('user_id').abortSignal(controller.signal).maybeSingle()
      .then(({ data,error })=>{ if (!controller.signal.aborted) setAccess(!error && !!data); });
    return ()=>controller.abort();
  },[]);
  return <>
    <AppHeader title={access ? 'Piano Coach' : 'Our Life Today'} />
    {access ? <Practice /> : <main className="content" role="status">{access===null?'Opening…':'This app is unavailable for this account.'}</main>}
  </>;
}
