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
import { readGymFeed, gymFeedStatus } from './lib/workoutFreshness.js';

async function start() {
  if (!supabase) throw new Error('Session service unavailable');
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError) throw authError;
  const session = auth.session;
  if (!session) return location.replace('/login?next=/workout/');
  const owner = session.user.id;
  supabase.auth.onAuthStateChange((_,next) => {
    if (next?.user.id !== owner) {
      document.getElementById('app').replaceChildren();
      document.getElementById('personal').hidden = true;
      document.getElementById('source').hidden = true;
      document.getElementById('workout-options').hidden = true;
      document.getElementById('open-workout-options').hidden = true;
      document.getElementById('source-warning').hidden = true;
      document.getElementById('personal-warning').hidden = true;
      location.replace('/apps/');
    }
  });
  const { data: settings, error } = await supabase.from('workout_settings').select('enabled').maybeSingle();
  if (error) throw error;
  if (!settings?.enabled) {
    document.getElementById('app').innerHTML = '<section class="card state"><h2>Workouts aren’t enabled</h2><p>Open App settings &amp; status below your apps and choose Enable Workouts to get started.</p><a class="state-action" href="/apps/">All apps</a></section>';
    return;
  }
  const { data: studio, error: accessError } = await supabase.from('studio_access').select('user_id').maybeSingle();
  if (accessError) throw accessError;
  let result = { feed: null, source: 'unavailable', checkedAt: null };
  let refreshing = false;
  let saving = false;
  let personalCheckedAt = null;
  const status = document.getElementById('source');
  const sourceWarning = document.getElementById('source-warning');
  const options = document.getElementById('workout-options');
  const optionsButton = document.getElementById('open-workout-options');
  options.addEventListener('toggle', () => optionsButton.setAttribute('aria-expanded', String(options.open)));
  optionsButton.addEventListener('click', () => {
    options.open = true;
    options.querySelector('summary').focus({preventScroll:true});
    options.scrollIntoView({block:'start'});
  });
  const refreshButton = document.getElementById('refresh-workout');
  const dateTime = value => new Date(value).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function updateStatus() {
    const summary = studio ? gymFeedStatus(result, { online: navigator.onLine, refreshing }) : {
      tone: navigator.onLine ? 'ok' : 'warning',
      message: navigator.onLine ? 'My workouts · Personal plans' : 'Offline — showing last loaded personal plans.',
      importAt: null, checkedAt: null,
    };
    status.dataset.tone = summary.tone;
    // Routine import metadata lives in Options; never hide degraded freshness.
    const warning = summary.tone === 'warning' ? summary.message : '';
    if (sourceWarning.textContent !== warning) sourceWarning.textContent = warning;
    sourceWarning.hidden = !warning;
    const setText = (selector, text) => {
      const node = status.querySelector(selector);
      if (node.textContent !== text) node.textContent = text;
    };
    setText('[data-message]', summary.message);
    setText('[data-import]', studio
      ? 'Last gym import: ' + (summary.importAt === null ? 'Unknown' : dateTime(summary.importAt)) : '');
    setText('[data-checked]', [
      studio && 'Last successful live check: ' + (summary.checkedAt === null ? 'Not yet' : dateTime(summary.checkedAt)),
      personalCheckedAt && 'Personal plans checked: ' + dateTime(personalCheckedAt),
    ].filter(Boolean).join(' · '));
    refreshButton.disabled = refreshing || !navigator.onLine;
    refreshButton.textContent = refreshing ? 'Refreshing…' : 'Refresh workouts';
    status.hidden = false;
  }

  async function loadFeed() {
    if (!studio) return;
    result = await readGymFeed({
      previous: result,
      live: async () => {
        const { data: row, error: feedError } = await supabase.from('workout_feed').select('payload')
          .abortSignal(AbortSignal.timeout(8000)).maybeSingle();
        if (feedError) throw feedError;
        return row?.payload;
      },
      fallback: async () => {
        const { data: auth, error } = await supabase.auth.getSession();
        if (error || auth.session?.user.id !== owner) throw new Error('Session unavailable');
        const response = await fetch('/api/workout', {
          headers: { Authorization: 'Bearer '+auth.session.access_token }, cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('Fallback unavailable');
        return response.json();
      },
    });
  }

  const panel = document.getElementById('personal');
  const form = panel.querySelector('form');
  const fields = form.elements;
  let plans = new Map();
  let personalError = false;
  async function loadPlans() {
    const { data: rows, error: readError } = await supabase.from('workout_days').select('day,title,plan')
      .order('day',{ascending:false}).abortSignal(AbortSignal.timeout(8000));
    if (readError) throw readError;
    plans = new Map(rows.map(row=>[row.day,row]));
    personalCheckedAt = Date.now();
  }
  await Promise.all([loadReserve(), loadLogs(), loadFeed(), loadPlans()]);
  function show(day) {
    const dates = [...new Set([today(),addDays(today(),1),...[...plans.keys()].filter(key=>key>today())])].sort();
    const feed = result.feed;
    const all = new Map([...(feed?.history || []),...(feed?.days || [])].map(d=>[d.date,d]));
    for (const [date,item] of plans) {
      all.set(date,{...item,date,personal:true,summary:item.plan.slice(0,90),parts:[{name:item.title}]});
    }
    const format = date => ({
      date, dateLabel:formatShort(date), weekday:new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'}),
      ...(all.get(date) || { personal:true, title:'No workout available for this day',
        plan:studio ? 'No imported or personal plan was found for this date. Open Options to add your own workout or refresh the gym import.' : 'Open Options to add a workout.' }),
    });
    const days = dates.map((date,i)=>({...format(date),label:['Today','Tomorrow'][i] || 'Planned'}));
    const history = [...all.keys()].filter(key=>key<today()).sort().reverse().map(format);
    const index = day === 'log' ? 'log' : day === 'reserve' ? 'reserve' : day === 'history' || day < today() ? (history.length ? 'history' : 0) : Math.max(0, dates.indexOf(day));
    window.setWorkout({days,history}, index);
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
    if (refreshing || saving) { form.querySelector('[role=alert]').textContent='Please wait for the current update to finish.'; return; }
    saving = true;
    const item=Object.fromEntries(new FormData(form));
    const button=form.querySelector('button');
    button.disabled=true;
    let error;
    try {
      ({error} = await supabase.from('workout_days').upsert({...item,owner_id:owner}));
    } catch (err) { error = err; }
    finally { saving = false; button.disabled=false; }
    form.querySelector('[role=alert]').textContent=error ? 'Couldn’t save. Please try again.' : '';
    if (!error) {
      plans.set(item.day,item);
      panel.open=false;
      options.open=false;
      show(item.day);
      window.scrollTo({top:0,behavior:'auto'});
      (document.querySelector('.tab[aria-selected="true"]') || optionsButton).focus({preventScroll:true});
    }
  };
  // Reserve tab (Studio only): schedule snapshot + my reservation queue.
  window.reserveState = { enabled: Boolean(studio), sessions: [], reservations: [], checkedAt: null, error: null };
  async function loadReserve() {
    if (!studio) return;
    try {
      const [{ data: sched, error: e1 }, { data: rows, error: e2 }] = await Promise.all([
        supabase.from('workout_schedule').select('payload,updated_at').abortSignal(AbortSignal.timeout(8000)).maybeSingle(),
        supabase.from('workout_reservations')
          .select('id,session_start,session_date,coach,source,status,detail')
          .gte('session_date', today()).order('session_start')
          .abortSignal(AbortSignal.timeout(8000)),
      ]);
      if (e1 || e2) throw e1 || e2;
      window.reserveState = { enabled: true, sessions: sched?.payload?.sessions || [],
        reservations: rows || [], checkedAt: sched?.payload?.checked_at || sched?.updated_at || null, error: null };
    } catch {
      window.reserveState = { ...window.reserveState, enabled: true,
        error: 'Reservations unavailable — the Reserve migration may not have run yet.' };
    }
  }
  window.reserveAction = async (kind, value) => {
    try {
      const { error } = kind === 'book'
        ? await supabase.rpc('request_reservation', { args: {
            starts_at: value, join_waitlist: true,
            client_request_id: 'app-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) } })
        : await supabase.rpc('cancel_reservation', { args: { id: value } });
      if (error) throw error;
    } catch {
      window.reserveState = { ...window.reserveState, error: 'Could not save that change. Please try again.' };
    }
    await loadReserve();
    show(window.workoutView()?.day?.date || today());
  };

  // Result logging (Studio only): queued entries + personal records.
  window.logState = { enabled: Boolean(studio), logs: [], records: [], error: null };
  async function loadLogs() {
    if (!studio) return;
    try {
      const [{ data: logs, error: e1 }, { data: records, error: e2 }] = await Promise.all([
        supabase.from('workout_result_logs')
          .select('id,session_date,session_start,division,result_text,status,clarification_question,clarification_answer,detail')
          .order('session_date', { ascending: false }).limit(30)
          .abortSignal(AbortSignal.timeout(8000)),
        supabase.from('workout_personal_records')
          .select('movement,record_lb,note,recorded_on').order('movement')
          .abortSignal(AbortSignal.timeout(8000)),
      ]);
      if (e1 || e2) throw e1 || e2;
      window.logState = { enabled: true, logs: logs || [], records: records || [], error: null };
    } catch {
      window.logState = { ...window.logState, enabled: true,
        error: 'Result logging unavailable — the result-log migration may not have run yet.' };
    }
  }
  window.logAction = async (kind, value, division, text) => {
    try {
      if (!text?.trim()) throw new Error('empty');
      const { error } = kind === 'submit'
        ? await supabase.rpc('submit_result_log', { args: {
            session_date: value, division, result_text: text.trim(),
            client_request_id: 'app-log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) } })
        : await supabase.rpc('answer_result_clarification', { args: { id: value, answer: text.trim() } });
      if (error) throw error;
    } catch {
      window.logState = { ...window.logState, error: 'Could not save that result. Please try again.' };
    }
    await loadLogs();
    show(document.querySelector('.tab[data-day="log"][aria-selected="true"]') ? 'log' : (window.workoutView()?.day?.date || today()));
  };
  await loadReserve();
  panel.hidden=false;
  show(today());
  updateStatus();
  options.hidden=false;
  optionsButton.hidden=false;
  const personalWarning = document.getElementById('personal-warning');
  async function refresh() {
    if (refreshing || saving || !navigator.onLine) return;
    refreshing = true;
    updateStatus();
    const selected = () => document.querySelector('.tab[data-day="log"][aria-selected="true"]') ? 'log' : document.querySelector('.tab[data-day="reserve"][aria-selected="true"]') ? 'reserve' : window.workoutView()?.day?.date || 'history';
    try {
      if (studio) {
        const {data, error} = await supabase.from('studio_access').select('user_id')
          .abortSignal(AbortSignal.timeout(8000)).maybeSingle();
        if (error) {
          result = { ...result, source: result.feed ? 'retained' : 'unavailable' };
          return;
        }
        if (!data) {
          // Access can be revoked independently of the user's sign-in.
          document.getElementById('app').replaceChildren();
          document.getElementById('workout-agent').replaceChildren();
          options.hidden = true;
          optionsButton.hidden = true;
          panel.hidden = true;
          result = { feed:null, source:'unavailable', checkedAt:null };
          location.replace('/apps/');
          return;
        }
      }
      await Promise.all([loadReserve(), loadLogs(), loadFeed(), loadPlans().then(() => {
        personalError = false;
      }).catch(() => { personalError = true; })]);
      personalWarning.hidden = !personalError;
      // Do not replace the selected day, or discard the open form.
      show(selected());
    } catch {
      result = { ...result, source: result.feed ? 'retained' : 'unavailable' };
      personalWarning.hidden = false;
    } finally {
      refreshing = false;
      updateStatus();
    }
  }
  refreshButton.addEventListener('click', refresh);
  window.addEventListener('offline', updateStatus);
  window.addEventListener('online', updateStatus);
  window.setInterval(updateStatus, 60000);
  window.addEventListener('olt-pull-refresh', event => {
    event.preventDefault();
    refresh();
  });
  if (studio) mount().catch(() => { /* Ask is optional; don't blank workouts. */ });

}
installPullToRefresh({
  refresh: () => {
    if (window.dispatchEvent(new Event('olt-pull-refresh', { cancelable: true }))) location.reload();
  },
  feedback: { vibrate: () => false, tick() {}, dispose() {} },
});
start().catch(()=>{
  document.getElementById('source').hidden = true;
  document.getElementById('workout-options').hidden = true;
  document.getElementById('open-workout-options').hidden = true;
  document.getElementById('source-warning').hidden = true;
  document.getElementById('app').innerHTML='<section class="card state" role="alert"><h2>Couldn’t load workouts</h2><p>Your saved workouts have not been changed.</p><button class="state-action" id="retry-workout">Try again</button></section>';
  document.getElementById('retry-workout').addEventListener('click', () => location.reload());
});
