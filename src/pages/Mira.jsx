import {useRef,useEffect,useState} from 'react';
import {Mic,MicOff,PhoneOff,X,AudioLines} from 'lucide-react';
import {useAuth} from '../lib/AuthContext';
import {supabase} from '../lib/supabase';
import {sources,lookupForCall} from '../lib/mira';
import AppHeader from '../components/AppHeader';
import './mira.css';

export default function Mira({close}) {
  const {supabaseUser}=useAuth();
  const dialog=useRef(), video=useRef(), audio=useRef(), current=useRef();
  const [selected,select]=useState([]);
  const [status,setStatus]=useState(''), [busy,setBusy]=useState(false);
  const [live,setLive]=useState(false), [muted,setMuted]=useState(false);
  const [caption,setCaption]=useState(''), [blocked,setBlocked]=useState(false);
  const [checks,setChecks]=useState({});
  function stop(message='Call ended') {
    const s=current.current;
    if(!s)return;
    current.current=null;
    s.controller.abort();
    clearTimeout(s.idle);
    clearTimeout(s.timer);
    s.call?.disconnect().catch(()=>{});
    for(const el of [audio.current,video.current]) if(el){el.pause();el.srcObject=null;}
    setLive(false);setBusy(false);setMuted(false);setBlocked(false);
    setStatus(message);setCaption('');
  }
  useEffect(()=>{
    const el=dialog.current;
    if(close)el.showModal();
    const hide=()=>{if(document.hidden)stop('Call ended while away')};
    const leave=()=>stop();
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',leave);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',leave);
      stop();el?.close();
    };
  },[]);
  async function start(){
    if(current.current)return;
    const s={controller:new AbortController(),reads:0};
    current.current=s;
    const active=()=>current.current===s;
    const idle=()=>{
      clearTimeout(s.idle);
      s.idle=setTimeout(()=>{if(active())stop('Call ended after 90 seconds of silence')},90000);
    };
    setChecks({});
    setBusy(true);setStatus('Connecting…');
    s.timer=setTimeout(()=>{if(active())stop('Connection timed out. Try again.')},45000);
    try {
      const {createNuanceConversation}=await import('@nuancelabs/js-sdk');
      if(!active())return;
      const call=s.call=createNuanceConversation({
        visitorId:false,mediaDevices:{cameraEnabled:false},maxSessionSeconds:300,
        token:async()=>{
          if(!active()||s.requested)throw Error();
          s.requested=true;
          const {data,error}=await supabase.functions.invoke('olt-mira',{body:{},signal:s.controller.signal});
          if(error?.context?.status===429)s.message='Wait 20 seconds between starts. Six starts per UTC day.';
          if(!active()||error||!data?.token)throw Error();
          return data.token;
        }
      });
      call.onChange(e=>{
        if(!active())return;
        if(e.type==='tracks-changed'){
          call.avatar.videoTrack?.attach(video.current);
          call.avatar.audioTrack?.attach(audio.current);
          if(call.avatar.audioTrack) audio.current.play().catch(()=>{if(active())setBlocked(true)});
        }
        if(e.type==='avatar-presented'&&!s.presented){
          s.presented=true;clearTimeout(s.timer);idle();
          s.timer=setTimeout(()=>{if(active())stop('Five-minute call ended')},300000);
          setLive(true);setStatus('Connected');
          call.sendInterfaceEvent({type:'response.create',response:{instructions:'Introduce yourself briefly as Mira, an AI assistant, and ask how you can help.'}}).catch(()=>{});
        }
        if(e.type==='speaking-changed')idle();
        if(e.type==='media-failed')stop('Microphone unavailable. Check permission and try again.');
        if(e.type==='session-ended')stop('Call ended');
        if(e.type==='state-changed'&&e.state==='failed')stop(s.message||'Could not connect. Check your microphone and try again.');
        if(e.type==='state-changed'&&e.state==='disconnected')stop();
      });
      call.onInterfaceEvent(e=>{
        if(active()&&e.type==='session.output_transcript.delta')setCaption(c=>(c+e.delta).slice(-190));
      });
      call.onToolCall(async tool=>{
        if(!active())return;
        const result=await lookupForCall(supabase,supabaseUser.id,selected,tool,s);
        if(!active())return;
        const app=tool.arguments?.app;
        const label=sources.includes(app)?app:'App';
        const report=outcome=>setChecks(previous=>({...previous,[label]:outcome}));
        report(result.error||'Sending…');
        try{
          await call.sendToolResult(tool.callId,result);
          if(active()&&!result.error)report('Checked');
        }catch{
          if(active()){report('Delivery failed');stop('Could not send the answer. Try again.');}
        }
      });
      await call.connect();
    }catch{if(active())stop(s.message||'Could not connect. Check your microphone and try again.');}
  }
  async function toggle(){
    const s=current.current;
    if(!s?.call)return;
    try{
      const user=s.call.user;
      await (muted?user.unmuteAudio():user.muteAudio());
      if(current.current===s)setMuted(user.isMuted);
    }catch{if(current.current===s)stop('Microphone unavailable.')}
  }
  const Frame=close?'dialog':'main';
  return <>
    {!close && <AppHeader title="Mira" signOut={false} />}
    <Frame ref={dialog} className="mira-frame" aria-label="Mira AI assistant" onCancel={()=>{stop();close?.()}}>
    <header><span className="mira-mark"><AudioLines aria-hidden/></span>
      <div><h1>Mira</h1><small>AI assistant · English</small></div>
      {close && <button aria-label="Close Mira" onClick={()=>{stop();close()}}><X/></button>}
    </header>
    <div hidden={!busy}>
      <video ref={video} autoPlay playsInline muted/>
      <audio ref={audio} autoPlay/>
      <p>{caption}</p>

    </div>
    {!busy&&<>
      <h2>What’s on your mind?</h2>
      <p>Try “What’s due this week?” or “What’s on my shopping list?”</p>
      <fieldset><legend>Let Mira read during this call</legend>
        {sources.map(name=><label key={name}><input type="checkbox" checked={selected.includes(name)}
          onChange={e=>select(e.target.checked?[...selected,name]:selected.filter(x=>x!==name))}/>{name}</label>)}
      </fieldset>
      <p>Starting shares your microphone and requested details from checked apps with <a href="https://app.nuancelabs.ai/privacy" target="_blank" rel="noreferrer">Nuance Labs</a>. Camera off. Avoid sensitive information.</p>
      <small>$0.10/min · Up to 5 minutes · Ends when hidden</small>
    </>}
    <div aria-live="polite">{Object.entries(checks).map(([app,outcome])=>
      <div key={app}><small>{app} · {outcome}</small></div>)}</div>
    <p role="status">{status}</p>
    {blocked&&<button onClick={()=>audio.current.play().then(()=>setBlocked(false)).catch(()=>{})}>Enable sound</button>}
    <div className="mira-actions">
      {!busy?<button onClick={start}><Mic/>Start conversation</button>:<>
        {live&&<button onClick={toggle}>{muted?<MicOff/>:<Mic/>}{muted?'Unmute':'Mute'}</button>}
        <button className="mira-end" onClick={()=>stop()}><PhoneOff/>{live?'End call':'Cancel'}</button>
      </>}
    </div>
  </Frame></>
}
