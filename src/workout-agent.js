import { installPullToRefresh } from './lib/pullToRefresh.js';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { workout } from './lib/agentApps.js';

async function mount() {
  // The static workout page doesn't go through Vite's HTML pipeline.
  if (import.meta.env.DEV) {
    const runtime = '/@react-refresh';
    const { injectIntoGlobalHook } = await import(/* @vite-ignore */ runtime);
    injectIntoGlobalHook(window);
    window.$RefreshReg$ = () => {};
    window.$RefreshSig$ = () => type => type;
  }
  const root = createRoot(document.getElementById('workout-agent'));
  const { default: AgentPanel } = await import('./components/AgentPanel.jsx');
  function update() {
    const view = window.workoutView();
    if (!view) return;
    const app = workout(view.day, view.select, view.available);
    root.render(createElement(AgentPanel, { app }));
  }
  window.addEventListener('workout-change', update);
  update();
}

import { supabase } from './lib/supabase';
import { today, addDays, formatShort } from './lib/dateUtils';

async function start() {
  const session = (await supabase?.auth.getSession())?.data.session;
  if (!session) return location.replace('/login?next=/workout/');
  const owner = session.user.id;
  supabase.auth.onAuthStateChange((_,next) => {
    if (next?.user.id !== owner) location.replace('/apps/');
  });
  const { data: settings, error } = await supabase.from('workout_settings').select('enabled').maybeSingle();
  if (error) throw error;
  if (!settings?.enabled) {
    document.getElementById('app').textContent = 'Choose Add Workouts in My apps to get started.';
    return;
  }
  const { data: studio, error: accessError } = await supabase.from('studio_access').select('user_id').maybeSingle();
  if (accessError) throw accessError;
  let feed;
  if (studio) {
    // Supabase is the publishing path for the twice-daily gym pull (no Git
    // push, no approval card). Fall back to the bundled data.json feed
    // until the migration has run and the first sync has landed, so the
    // page never blanks during the transition.
    try {
      // Single-row table (check id = 1); no id filter, so the read does
      // not depend on a column grant for id. Surface errors instead of
      // silently falling back to the stale bundled feed.
      const { data: row, error: feedError } = await supabase.from('workout_feed').select('payload').maybeSingle();
      if (feedError) console.error('workout_feed read failed; using bundled feed', feedError);
      if (row?.payload?.days) feed = row.payload;
    } catch (feedError) { console.error('workout_feed read failed; using bundled feed', feedError); }
    if (!feed) {
      const response = await fetch('/api/workout', { headers: { Authorization: 'Bearer '+session.access_token }, cache:'no-store' });
      if (response.ok) feed = await response.json();
    }
    await mount();
  }
  document.getElementById('source').textContent = feed ? feed.gym+' · Scheduled import' :
    studio ? 'Gym import unavailable. Your own plan is still available.' : 'My workouts · Add your own gym plan';
  const panel = document.getElementById('personal');
  const form = panel.querySelector('form');
  const fields = form.elements;
  const { data: rows, error: readError } = await supabase.from('workout_days').select('day,title,plan').order('day',{ascending:false});
  if (readError) throw readError;
  const plans = new Map(rows.map(row=>[row.day,row]));
  function show(day) {
    const dates = [...new Set([today(),addDays(today(),1),...[...plans.keys()].filter(key=>key>today())])].sort();
    const all = new Map([...(feed?.history || []),...(feed?.days || [])].map(d=>[d.date,d]));
    for (const [date,item] of plans) {
      all.set(date,{...item,date,personal:true,summary:item.plan.slice(0,90),parts:[{name:item.title}]});
    }
    const format = date => ({
      date, dateLabel:formatShort(date), weekday:new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'}),
      ...(all.get(date) || { personal:true, title:'No workout planned',plan:'Add a workout above.' }),
    });
    const days = dates.map((date,i)=>({...format(date),label:['Today','Tomorrow'][i] || 'Planned'}));
    const history = [...all.keys()].filter(key=>key<today()).sort().reverse().map(format);
    window.setWorkout({days,history,updated:feed?.updated},day<today()?'history':dates.indexOf(day));
  }
  function edit(day) {
    fields.day.value=day;
    fields.title.value=plans.get(day)?.title || '';
    fields.plan.value=plans.get(day)?.plan || '';
  }
  fields.day.onchange=()=>edit(fields.day.value);
  panel.querySelector('summary').onclick=()=>{ if(!panel.open) edit(window.workoutView()?.day?.date || today()); };
  form.onsubmit=async event=>{
    event.preventDefault();
    const item=Object.fromEntries(new FormData(form));
    const button=form.querySelector('button');
    button.disabled=true;
    const { error }=await supabase.from('workout_days').upsert({...item,owner_id:owner});
    button.disabled=false;
    form.querySelector('[role=alert]').textContent=error ? 'Couldn’t save. Please try again.' : '';
    if (!error) { plans.set(item.day,item); panel.open=false; show(item.day); }
  };
  panel.hidden=false;
  show(today());
}
installPullToRefresh();
start().catch(()=>{ document.getElementById('app').textContent='Couldn’t load workouts. Refresh to try again.'; });
