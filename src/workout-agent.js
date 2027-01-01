import {dailyScores} from './lib/dailyScores.js';
import { busUpdates } from './lib/busUpdates.js';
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
  let stopUpdates;
  supabase.auth.onAuthStateChange((_,next) => {
    if (next?.user.id !== owner) {
      stopUpdates?.();
      document.getElementById('app').replaceChildren();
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
  const sourceWarning = document.getElementById('source-warning');
  function updateStatus() {
    const summary = studio ? gymFeedStatus(result, { online: navigator.onLine, refreshing }) : {
      tone: navigator.onLine ? 'ok' : 'warning',
      message: navigator.onLine ? 'My workouts · Personal plans' : 'Offline — showing last loaded personal plans.',
      importAt: null, checkedAt: null,
    };
    // Never hide degraded freshness.
    const warning = summary.tone === 'warning' ? summary.message : '';
    if (sourceWarning.textContent !== warning) sourceWarning.textContent = warning;
    sourceWarning.hidden = !warning;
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

  let plans = new Map();
  let personalError = false;
  async function loadPlans() {
    const { data: rows, error: readError } = await supabase.from('workout_days').select('day,title,plan')
      .order('day',{ascending:false}).abortSignal(AbortSignal.timeout(8000));
    if (readError) throw readError;
    plans = new Map(rows.map(row=>[row.day,row]));
  }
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
        plan:'No imported or personal plan was found for this date.' }),
    });
    const days = dates.map((date,i)=>({...format(date),label:['Today','Tomorrow'][i] || 'Planned'}));
    const history = [...all.keys()].filter(key=>key<today()).sort().reverse().map(format);
    const index = day === 'log' ? 'log' : day === 'reserve' ? 'reserve' : day === 'history' || day < today() ? (history.length ? 'history' : 0) : Math.max(0, dates.indexOf(day));
    window.setWorkout({days,history}, index);
  }
  // Reserve tab (Studio only): schedule snapshot + my reservation queue.
  window.reserveState = { enabled: Boolean(studio), sessions: [], reservations: [], checkedAt: null, error: null, actionError: null };
  let submitting = false;
  let reserveVersion = 0;
  const lastConfirmed = Object.create(null);
  async function loadReserve() {
    const version = ++reserveVersion;
    if (!studio) return;
    const actionError = window.reserveState?.actionError || null;
    try {
      const schedReq = supabase.from('workout_schedule').select('payload,updated_at').abortSignal(AbortSignal.timeout(8000)).maybeSingle();
      const skipSelect = 'id,created_at,updated_at,session_start,session_end,session_date,coach,source,status,detail,skipped_at,withdraw_state,auto_logged,correction_needed';
      const legacySelect = 'id,created_at,updated_at,session_start,session_date,coach,source,status,detail';
      let { data: rows, error: e2 } = await supabase.from('workout_reservations')
        .select(skipSelect).gte('session_date', today()).order('session_start')
        .abortSignal(AbortSignal.timeout(8000));
      if (e2) {
        ({ data: rows, error: e2 } = await supabase.from('workout_reservations')
          .select(legacySelect).gte('session_date', today()).order('session_start')
          .abortSignal(AbortSignal.timeout(8000)));
      }
      const { data: sched, error: e1 } = await schedReq;
      if (version !== reserveVersion) return;
      if (e1 || e2) throw e1 || e2;
      for (const r of rows || []) {
        if (['booked','waitlisted'].includes(r.status)) lastConfirmed[r.session_date] = r;
      }
      for (const date of Object.keys(lastConfirmed)) {
        if (!rows?.some(r=>r.session_date===date && ['booked','waitlisted','cancel_requested','requested','booking'].includes(r.status))) delete lastConfirmed[date];
      }
      window.reserveState = { enabled: true, lastConfirmed, sessions: sched?.payload?.sessions || [],
        reservations: rows || [], checkedAt: sched?.payload?.checked_at || sched?.updated_at || null,
        error: null, actionError };
    } catch {
      if (version !== reserveVersion) return;
      window.reserveState = { ...window.reserveState, enabled: true, actionError,
        error: 'Could not refresh reservations. Check PushPress before retrying.' };
    }
  }
  window.reserveAction = async (kind, value, late = false) => {
    if (submitting || !studio) return;
    submitting = true;
    let actionError = null;
    const notice = document.getElementById('reservation-feedback');
    if (notice && kind === 'refresh') notice.textContent = 'Checking status…';
    try {
      if (kind !== 'refresh') {
        const { data: receipt, error } = kind === 'book'
          ? await supabase.rpc('request_reservation', { args: {
              starts_at: value, accept_late_cancel: late, join_waitlist: true,
              client_request_id: 'app-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10) } })
          : kind === 'skip'
          ? await supabase.rpc('skip_reservation', { args: { id: value } })
          : kind === 'unskip'
          ? await supabase.rpc('unskip_reservation', { args: { id: value } })
          : await supabase.rpc('cancel_reservation', { args: { id: value, accept_late_cancel: late } });
        if (error) throw error;
        if (!receipt?.id || !receipt.status) throw new Error('Missing receipt');
      }
    } catch (error) {
      actionError = error.message === 'late cancellation confirmation required'
        ? 'The late cancellation window has started. Review the time and try again.'
        : error.message === 'daily limit reached' ? 'Request limit reached. Check PushPress directly.'
        : ['23505','P0001'].includes(error.code) ? 'Change not saved. Check your reservation before retrying.'
        : 'Could not confirm this change. Check status before retrying.';
    }
    window.reserveState = { ...window.reserveState, actionError };
    try { await loadReserve(); } finally { submitting = false; }
    const onLog = document.querySelector('.tab[data-day="log"][aria-selected="true"]');
    const onReserve = document.querySelector('.tab[data-day="reserve"][aria-selected="true"]');
    show(onLog ? 'log' : onReserve ? 'reserve' : (window.workoutView()?.day?.date || today()));
  };

  // Result logging (Studio only): queued entries + personal records.
  window.logState = { enabled: Boolean(studio), logs: [], records: [], error: null };
  async function loadLogs() {
    if (!studio) return;
    try {
      const [{ data: logs, error: e1 }, { data: records, error: e2 }, { data: days, error: e3 }] = await Promise.all([
        supabase.from('workout_result_logs')
          .select('id,session_date,session_start,division,result_text,status,clarification_question,clarification_answer,detail')
          .order('session_date', { ascending: false }).limit(30)
          .abortSignal(AbortSignal.timeout(8000)),
        supabase.from('workout_personal_records')
          .select('movement,record_lb,note,recorded_on').order('movement')
          .abortSignal(AbortSignal.timeout(8000)),
        supabase.from('workout_score_days').select('session_date,scores,checked_at')
          .order('session_date',{ascending:false}).limit(90).abortSignal(AbortSignal.timeout(8000)),
      ]);
      if (e1 || e2) throw e1 || e2;
      window.logState = { enabled: true, logs: dailyScores(days||[],logs||[]), records: records || [], error: e3?'PushPress history unavailable.':null };
    } catch {
      window.logState = { ...window.logState, enabled: true,
        error: 'Result logging unavailable — the result-log migration may not have run yet.' };
    }
  }
  let busy=false;
  window.scoreView={};
  // A read or failed interpretation can expose the provider's actual fields.
  // Build with DOM APIs only. The next submit re-reads the form on the server.
  function offerScoreFields(card,data,date){
    if(!data.revision)return;
    const box=document.createElement('div');
    box.dataset.scoreFields='';
    const node=(tag,label,parent)=>{
      const element=document.createElement(tag);
      if(label)element.textContent=label;
      parent.append(element);
      return element;
    };
    data.results.forEach((part,index)=>{
      if(part.scores.length||!part.fields?.length||!part.divisions?.length||part.sets>20)return;
      const panel=node('details','',box);
      const title=part.title||'Workout';
      node('summary','Enter fields for '+title,panel);
      const label=node('label','Division ',panel);
      const division=node('select','',label);
      const selected=document.getElementById('log-division').value;
      node('option','Choose',division).value='';
      for(const option of part.divisions){
        const item=node('option',option,division);
        if(option.toLowerCase()===selected)item.selected=true;
      }
      const group=node('div','',panel);
      function addSet(){
        const set=node('fieldset','',group);
        node('legend','Set '+group.children.length,set);
        for(const key of part.fields){
          const unit=key==='weight'?(part.unit==='IMPERIAL'?' (lb)':' (kg)'):'';
          const label=node('label',key[0].toUpperCase()+key.slice(1)+unit,set);
          const field=node('input','',label);
          field.name=key;
          field.type='number';
          field.inputMode=key==='weight'?'decimal':'numeric';
          field.step=key==='weight'?'any':'1';
          field.min=key==='weight'?'0.01':key==='reps'&&!part.fields.includes('rounds')?'1':'0';
          field.max=key==='seconds'?'59':key==='weight'?'2000':'9999';
          field.required=true;
          if(key==='reps'&&part.fields.includes('rounds'))field.value='0';
        }
      }
      addSet();
      if(part.sets!==1){
        const add=node('button','Add set',panel);
        const remove=node('button','Remove last set',panel);
        add.type=remove.type='button';
        const update=()=>{
          add.disabled=group.children.length>=(part.sets||20);
          remove.disabled=group.children.length===1;
        };
        add.onclick=()=>{addSet();update()};
        remove.onclick=()=>{group.lastElementChild.remove();update()};
        update();
      }
      const note=node('textarea','',node('label','Notes for this result',panel));
      note.rows=2;
      note.maxLength=1200;
      note.value=document.getElementById('log-text').value;
      const save=node('button','Log '+title,panel);
      save.type='button';
      save.className='state-action';
      save.onclick=()=>{
        if(document.getElementById('score-date').value!==date)return box.remove();
        division.required=true;
        if(!division.reportValidity())return;
        for(const field of group.querySelectorAll('input'))if(!field.reportValidity())return;
        const sets=Array.from(group.children,set=>Object.fromEntries(Array.from(set.querySelectorAll('input'),f=>[f.name,f.valueAsNumber])));
        window.logAction('manual',date,division.value,note.value,undefined,{index,revision:data.revision,division:division.value,sets});
      };
    });
    if(box.children.length){
      card.append(box);
      document.getElementById('score-date').addEventListener('input',()=>box.remove(),{once:true});
    }
  }
  window.logAction = async (kind,value,division,text,roundsChoice,answer)=>{
    const manual=kind==='manual';
    if(busy||!studio)return;
    const el=id=>document.getElementById(id);
    const date=el('score-date')?.value||value;
    const finish=el('score-finish')?.value.trim();
    const input=manual?text.trim():[el('strength-result')?.value.trim() && 'Strength: '+el('strength-result').value.trim(),
      el('metcon-result')?.value.trim() && 'Metcon '+el('score-type').value+': '+el('metcon-result').value.trim(),text?.trim(),finish&&'Finish time: '+finish].filter(Boolean).join('\n');
    const read=kind==='read';
    const card=el('score-feedback')?.closest('.log-card');
    card?.querySelector('[data-score-review]')?.remove();
    const oldFields=card?.querySelector('[data-score-fields]');
    if(!manual)oldFields?.remove();
    const draft=()=>Array.from(card?.querySelectorAll('input,textarea,select')||[],field=>field.value).join('\0');
    const submitted=draft();
    const display=(message,error=false)=>{
      window.scoreView={message,error};
      const box=el('score-feedback');
      if(box){box.textContent=message;box.setAttribute('role',error?'alert':'status');box.style.color=error?'#b42318':''}
    };
    if(!read&&input.length>1200)return display('Shorten your entry to 1,200 characters. Nothing sent.',true);
    if(!read&&!manual&&(!input||!division))return display('Choose a division and enter your result.',true);
    busy=true;
    display(read?'Reading PushPress…':'Logging and checking PushPress…');
    try{
      const {data,error}=await supabase.functions.invoke('olt-score',{body:{op:read?'read':manual?'manual':'log',date,division,input:read?'':input,roundsChoice,answer,requestId:crypto.randomUUID()},signal:AbortSignal.timeout(65000)});
      if(error||!data)throw Error();
      if(data.results) await loadLogs();
      const lines=[data.error||(read?'PushPress · '+date:'Verified in PushPress · '+date)];
      if(data.notice)lines.push(data.notice);
      for(const part of data.results||[]){
        if(!part.scores.length)continue;
        lines.push((part.title||part.type)+(part.scores.length>1?' · '+part.scores.length+' entries':''));
        for(const score of part.scores){
          const sets=score.sets?.length?score.sets:[score];
          lines.push(score.division+' · '+sets.map(({primaryScore:a,secondaryScore:b})=>
            /time/i.test(part.type)?a+':'+String(b).padStart(2,'0'):
            /weight/i.test(part.type)?a+' × '+b+' '+(score.unit==='IMPERIAL'?'lb':score.unit==='METRIC'?'kg':''):
            b==null?String(a):a+' + '+b).join(', '));
          if(score.athleteComment)lines.push(score.athleteComment);
        }
      }
      if(lines.length===1&&!data.error)lines.push('No scores recorded.');
      if(read||data.error&&!data.review&&!data.question){
        const open=(data.results||[]).filter(p=>!p.scores.length&&p.fields?.length!==0);
        if(open.length)lines.push('Available in PushPress',...open.map(p=>{
          const count=p.sets>1?p.sets+' sets · ':'';
          const names=p.fields?.join(' + ')||String(p.type).replace(/^for[ _]/i,'').replace(/_/g,' ').toLowerCase();
          const unit=p.fields?.includes('weight')?(p.unit==='IMPERIAL'?' (lb)':p.unit==='METRIC'?' (kg)':''):'';
          return (p.title||'Workout')+' · '+count+names+unit;
        }));
      }
      display(lines.join('\n'),Boolean(data.error&&!data.review&&!data.question));
      if(!card?.isConnected||draft()!==submitted)return;
      if(manual){
        if(!data.error||!data.revision||data.revision!==answer.revision)oldFields?.remove();
        if(!data.error)el('score-finish')?.parentElement?.remove();
        el('score-feedback')?.scrollIntoView({block:'nearest'});
        return;
      }
      if(data.question?.kind==='time'){
        let field=el('score-finish');
        if(!field){
          const label=document.createElement('label');
          label.textContent=data.question.label+' (mm:ss)';
          field=document.createElement('input');
          field.id='score-finish';
          field.type='text';
          field.placeholder='Example 14:35';
          field.maxLength=32;
          field.autocomplete='off';
          field.setAttribute('aria-describedby','score-feedback');
          label.append(' ',field);
          card.querySelector('.log-row').before(label);
          // Never carry an answer to a different day or a revised score.
          for(const id of ['score-date','score-type','metcon-result']){
            el(id)?.addEventListener('input',()=>label.remove(),{once:true});
          }
        }
        field.focus();
      }else if(!read&&!data.error)el('score-finish')?.parentElement?.remove();
      if(data.review){
        const review=document.createElement('div');
        review.dataset.scoreReview='';
        for(const choice of data.review.choices){
          const description=document.createElement('p');
          description.textContent=choice;
          const button=document.createElement('button');
          button.type='button';
          button.className='state-action';
          button.textContent='Log '+data.review.score+' · '+data.review.division;
          button.setAttribute('aria-label',button.textContent+' for '+choice);
          button.onclick=()=>{
            if(draft()===submitted)window.logAction(kind,date,division,text,choice);
            else review.remove();
          };
          review.append(description,button);
        }
        card.addEventListener('input',()=>review.remove(),{once:true});
        card.append(review);
      }else if(data.results&&(read||data.error))offerScoreFields(card,data,date);
    }catch{display('PushPress could not be confirmed. Check scores before submitting again.',true)}
    finally{busy=false}
  };
  await Promise.all([loadReserve(), loadLogs(), loadFeed(), loadPlans()]);
  show(today());
  updateStatus();
  const personalWarning = document.getElementById('personal-warning');
  async function refresh() {
    if (refreshing || !navigator.onLine) return;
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
          result = { feed:null, source:'unavailable', checkedAt:null };
          location.replace('/apps/');
          return;
        }
      }
      await Promise.all([loadReserve(), loadLogs(), loadFeed(), loadPlans().then(() => {
        personalError = false;
      }).catch(() => { personalError = true; })]);
      personalWarning.hidden = !personalError;
      // Do not replace the selected day.
      show(selected());
    } catch {
      result = { ...result, source: result.feed ? 'retained' : 'unavailable' };
      personalWarning.hidden = false;
    } finally {
      refreshing = false;
      updateStatus();
    }
  }
  window.addEventListener('offline', updateStatus);
  window.addEventListener('online', updateStatus);
  window.setInterval(updateStatus, 60000);
  window.addEventListener('olt-pull-refresh', event => {
    event.preventDefault();
    refresh();
  });
  if (studio) {
    // Keep drafts and unsaved selections intact while a worker is active.
    const activeTab = () => document.querySelector('.tab[aria-selected="true"]')?.dataset.day;
    const editing = () => document.querySelector('#app textarea:focus,#app input:focus,#app select:focus') ||
      Array.from(document.querySelectorAll('#app textarea,#app input')).some(el=>el.value) ||
      Array.from(document.querySelectorAll('#app select')).some(el=>el.selectedIndex!==Math.max(0,Array.from(el.options).findIndex(o=>o.defaultSelected)));
    stopUpdates = busUpdates(supabase,owner,async()=>{
      const tab=activeTab();
      if (submitting || refreshing || editing() || !['reserve','log'].includes(tab)) return;
      if (tab==='reserve') await loadReserve(); else await loadLogs();
      if (!document.hidden && tab===activeTab() && !submitting && !editing()) show(tab);
    });
  }
  if (studio) mount().catch(() => { /* Ask is optional; don't blank workouts. */ });

}
installPullToRefresh({
  refresh: () => {
    if (window.dispatchEvent(new Event('olt-pull-refresh', { cancelable: true }))) location.reload();
  },
  feedback: { vibrate: () => false, tick() {}, dispose() {} },
});
start().catch(()=>{
  document.getElementById('source-warning').hidden = true;
  document.getElementById('app').innerHTML='<section class="card state" role="alert"><h2>Couldn’t load workouts</h2><p>Your saved workouts have not been changed.</p><button class="state-action" id="retry-workout">Try again</button></section>';
  document.getElementById('retry-workout').addEventListener('click', () => location.reload());
});
