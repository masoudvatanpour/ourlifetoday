import {useEffect,useState,useRef} from 'react';
import {Check,ArrowLeft,Star} from 'lucide-react';
import {Brand} from '../components/Brand';
import {useAuth} from '../lib/AuthContext';
import {billing,sandbox,usePlan} from '../lib/plan';
import {checkoutDestination} from '../lib/returnRoute';
import './Plans.css';

const guides={
  'daily-counter':['Daily counter','Keep a daily tally without starting a new note every morning.',
    ['Name a counter for something you repeat, like reading sessions or walks.','Tap + after each one. Use − to undo an extra tap.','Move between dates to review your totals. Copy yesterday’s labels to reuse a routine.'],'/counters','Counters'],
  'task-reminders':['Personal reminders','Give each errand a place and keep the next step in sight.',
    ['Write a short task, like “Return the library books.”','Add a due date when there’s a deadline. Move the next task to the top.','Check off completed tasks so the remaining list is easier to scan.'],'/parent/reminders','Reminders']
};
function Features({items}){
  return <ul>{items.map(item=><li key={item}><Check size={18} aria-hidden/>{item}</li>)}</ul>;
}
function Guide({guide}){
  const [title,intro,steps,path,name]=guides[guide];
  return <section className="plan-card guide"><h1>{title}</h1><p>{intro}</p><Features items={steps}/>
    <a className="plan-action" href={path}>Open {name}</a><p>Sign in with Google to save your changes.</p></section>;
}
function Pricing(){
  const {supabaseUser,loading,sessionError,retrySession}=useAuth();
  if(sandbox && sessionError)return <button className="plan-action" onClick={retrySession}>Sign-in unavailable · Retry</button>;
  return <Compare key={supabaseUser?.id || 'guest'} user={supabaseUser} pending={loading || sessionError}/>;
}
function Compare({user,pending}){
  const [annual,choose]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,failed]=useState(false);
  const [plan,retry]=usePlan(sandbox && !!user);
  const params=new URLSearchParams(location.search);
  const rental=params.get('from')==='rentals';
  const checks=useRef(0);
  const returned=params.get('checkout')==='complete';
  useEffect(()=>{
    const destination=checkoutDestination(returned,rental,plan);
    if(destination){location.replace(destination);return;}
    if(!returned || !plan || plan.error || !user || pending)return;
    if(checks.current>=4 || document.hidden || !navigator.onLine)return;
    const timer=setTimeout(()=>{
      if(document.hidden || !navigator.onLine)return;
      checks.current++;
      retry();
    },1500 * 2**checks.current);
    return ()=>clearTimeout(timer);
  },[returned,rental,plan,user,pending]);
  async function open(action){
    setBusy(true);failed(false);
    try{
      const {url}=await billing(action);
      location.assign(url);
    }catch{failed(true);setBusy(false);}
  }
  const price=annual?'$19.99':'$2.49';
  return <>
    <h1>One plan for your household</h1>
    <p>{sandbox?'Test checkout only. Use test cards. No real charges.':'Preview our plans. Your current access stays the same.'}</p>
    <div className="plan-toggle" role="group" aria-label="Billing frequency">
      <button aria-pressed={!annual} disabled={busy} onClick={()=>choose(false)}>Monthly</button>
      <button aria-pressed={annual} disabled={busy} onClick={()=>choose(true)}>Yearly · Save 33%</button>
    </div>
    <div className="plan-grid">
      <section className="plan-card"><h2>Free</h2>
        <p className="plan-price"><b>$0</b> / month</p>
        <Features items={['Everyday planning tools','Daily routines and reminders','Family activities and games']}/>
        <a className="plan-action" href="/apps/">{plan?.plus?'Browse apps':'Continue free'}</a>
      </section>
      <section className="plan-card plus"><h2><Star aria-hidden fill="currentColor" size={22}/> Family Plus</h2>
        <p className="plan-price" aria-live="polite"><b>{price}</b> / {annual?'year':'month'}</p>
        <Features items={['Everything in Free','Premium planning tools','One subscription for the household']}/>
        {!sandbox?<strong className="plan-status">Coming soon · 14-day free trial</strong>:
          pending?<p>Checking sign-in…</p>:!user?<a className="plan-action" href={'/login?next='+(rental?'/rentals':'/pricing')}>Sign in to continue</a>:
          !plan?<p role="status">Checking your plan…</p>:plan.error?<button className="plan-action" onClick={retry}>Plan unavailable · Retry</button>:
          <>
            {plan.plus && <p>Family Plus · {plan.status}</p>}
            {returned && !plan.plus && <button className="plan-action" onClick={retry}>Check activation again</button>}
            {plan.customer && <button disabled={busy} className="plan-action" onClick={()=>open('portal')}>Manage subscription</button>}
            {!plan.plus && !plan.subscribed && !returned && <>
              <p>Adults only. {plan.trial?'After 14 days, the':'The'} plan renews at {price} {annual?'yearly':'monthly'} until canceled. Cancel in My subscription before renewal.</p>
              <button disabled={busy} className="plan-action" onClick={()=>open(annual?'annual':'monthly')}>{plan.trial?'Start 14-day test trial':'Open test checkout'}</button>
            </>}
            {plan.plus && <a className="plan-action" href={rental?'/rentals':'/apps/'}>Continue to app</a>}
            {error && <p role="alert">Couldn’t open Stripe. Please try again.</p>}
          </>}
      </section>
    </div>
    {plan?.metrics && <section className="plan-card guide"><h2>Sandbox overview</h2>
      <p>{plan.metrics.paid} active · {plan.metrics.trials} trials · {plan.metrics.overdue} overdue · {plan.metrics.canceled} canceled</p>
      <p>Monthly recurring revenue estimate · ${(plan.metrics.cents/100).toFixed(2)}</p></section>}
    <a className="plan-help" href="/privacy/">Privacy &amp; help</a>
  </>;
}
export default function Plans({guide}){
  return <><header className="entry-bar"><Brand/><a className="olt-quiet" href="/apps/"><ArrowLeft size={16} aria-hidden/>All apps</a></header>
    <main className="plans">{guide?<Guide guide={guide}/>:<Pricing/>}</main></>;
}
