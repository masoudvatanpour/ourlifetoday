import {lazy,Suspense} from 'react';
import AgentPanel from '../components/AgentPanel';
import { directory } from '../lib/agentApps';
const Daybook=lazy(()=>import('../components/Daybook'));
const MiraPanel=lazy(()=>import('./Mira').catch(()=>({default:({close})=><button onClick={close}>Mira unavailable · Close</button>})));
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Building2, BookOpen, Bell, CalendarDays, Car, ChefHat,
  Dices, Dumbbell, Gamepad2, Hash, House, LayoutGrid, LockKeyhole, Search, ShieldCheck, ShoppingCart, Sparkles,
  Piano, Mic, PanelsTopLeft, Target, Wallet, Wrench } from 'lucide-react';
import DirectoryHeader from '../components/DirectoryHeader';
import { groupLabels, prioritizePersonalApps } from '../lib/directoryCatalog';
import { libraryCountFilter } from '../lib/libraryTracker';
import { counterToday } from '../lib/counters';
import { mealCard, mealItem } from '../lib/meals';
import { familyItem, plannerCard } from '../lib/familyPlanner';
import { openStudioFile } from '../lib/studio';
import { isStudioOwner } from '../lib/studioOwner';
import { emptyResource, resourceTransition, directoryStatus, countStatus } from '../lib/directoryStatus';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';

const icons = { Wallet, Hash, Piano, Mic, PanelsTopLeft, Gamepad2, Dices, BookOpen, Dumbbell, ShieldCheck, CalendarDays, Target,
  ChefHat, Building2, Bell, ShoppingCart, Car, Sparkles, Wrench };

// Keep packaged cards distinct without changing their saved catalog or relying on grid order.
const packageColors = {
  ShieldCheck: '#9dcaff', ShoppingCart: '#c5e98a', Car: '#ffaba5',
  Sparkles: '#80e0ce', Wrench: '#ffbd85',
};

export default function AllApps() {
  const { supabaseUser, loading, sessionError, retrySession, authConfigured } = useAuth();
  return <Directory key={supabaseUser?.id ?? 'guest'} user={supabaseUser}
    sessionLoading={loading} sessionError={sessionError} retrySession={retrySession} authConfigured={authConfigured} />;
}


function Directory({ user, sessionLoading, sessionError, retrySession, authConfigured }) {
  const [daybook, setDaybook] = useState(() => location.hash === '#daybook' ? 'opening' : null);
  const closeDaybook = () => {
    setDaybook(null);
    if (location.hash === '#daybook') history.replaceState(null, '', location.pathname + location.search);
  };
  const [miraOpen,openMira]=useState(false);
  const [category, setCategory] = useState('All apps');
  const search = useRef(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const [resources, setResources] = useState(() => Object.fromEntries(
    ['library','benefits','studio','workout'].map(key => [key,emptyResource()])));
  const [saving, setSaving] = useState(false);
  const [gateExpired, setGateExpired] = useState(false);
  // Loading gate: hold the grid until session + workout/studio checks settle
  // so cards never prepend/shift after first paint. A timeout (and any
  // error phase) releases the gate so a failed check never blanks the page.
  useEffect(() => {
    const timer = setTimeout(() => setGateExpired(true), 4000);
    return () => clearTimeout(timer);
  }, []);
  const refreshRef = useRef(null);
  const changeInProgress = useRef(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    async function fetchResource(key, reader, signal) {
      function commit(phase,value) {
        if (active) setResources(previous => ({...previous,[key]:resourceTransition(previous[key],phase,value)}));
      }
      commit('loading');
      try {
        const value = await reader(signal);
        if (signal.aborted) throw signal.reason;
        commit('ready',value);
        return {empty: Array.isArray(value) ? value.length===0 : value===0 || value===false};
      } catch (error) { commit('error'); throw error; }
    }
    async function loadLibrary(signal) {
      const {count,error} = await supabase.from('library_tracker_items').select('id',{head:true,count:'exact'}).or(libraryCountFilter()).abortSignal(signal);
      if (error) throw error;
      if (!Number.isInteger(count)) throw new Error('Count unavailable');
      return count;
    }
    async function loadBenefits(signal) {
      if (!await isStudioOwner(user.id,signal)) return null;
      const {count,error} = await supabase.from('benefit_tasks').select('id',{head:true,count:'exact'})
        .eq('done',false).or('priority.eq.urgent,due_date.lte.'+counterToday()).abortSignal(signal);
      if (error) throw error;
      if (!Number.isInteger(count)) throw new Error('Count unavailable');
      return count;
    }
    async function loadStudio(signal) {
      const catalog = await openStudioFile('catalog',signal);
      if (!catalog) return [];
      return [
        ...(catalog.owner ? [{ title:'Mira', href:'/studio/mira', icon:'Sparkles', color:'#c9b5fa', detail:'Talk about your apps', privateOnly:true }, { title: 'Benefits Hub', href: '/benefits', icon: 'Wallet', color: '#ffdc73', detail: 'Contributions, coverage and deadlines', privateOnly: true }] : []),
        { title:'Family Storybooks', href:'/studio/family-books', icon:'BookOpen', color:'#ffb6d8', detail:'Your private illustrated family books and classic stories' },
        { title:'Finglish', href:'/studio/finglish', icon:'Mic', color:'#ffb6d8', detail:'Speak Farsi, copy English-letter Persian' },
        { title:'Piano Coach', href:'/studio/piano', icon:'Piano', color:'#9dcaff', detail:'Practice a melody with live note feedback' },
        { title:'Shopping list', href:'/studio/list', icon:'ShoppingCart', color:'#ffb6d8', detail:'Start from a photo, voice dictation or text' },
        { title:'iPhone Widgets', href:'/studio/widgets', icon:'PanelsTopLeft', color:'#dfd2ff', detail:'Set up Home Screen widgets for personal apps' },
        ...(catalog.owner ? [{ title:'Usage Reports', href:'/admin/usage', icon:'BarChart3', privateOnly:true },
          { title:'External Accounts', href:'/admin/external-accounts', icon:'Cable', privateOnly:true },
          { title:'Message Bus', href:'/admin/message-bus', icon:'Activity', privateOnly:true }] : []),
        { title:'Connection Center', href:'/admin/connections', icon:'ShieldCheck', color:'#d6ed9c', detail:'Pair, inspect and revoke agents, MCP clients and widgets' },
        ...[plannerCard(catalog), mealCard(catalog)].filter(Boolean),
        ...JSON.parse(catalog.content)
          .filter(item => !familyItem(item) && !mealItem(item) && item.href !== '/benefits' && item.href !== '/studio/mira')
          .map(item => ({ ...item, color: packageColors[item.icon] ?? item.color })),
      ];
    }
    async function loadWorkout(signal) {
      const {data,error} = await supabase.from('workout_settings').select('enabled').abortSignal(signal).maybeSingle();
      if (error) throw error;
      return data?.enabled ?? false;
    }
    const readers = {library:loadLibrary,benefits:loadBenefits,studio:loadStudio,workout:loadWorkout};
    const pollers = Object.fromEntries(Object.entries(readers).map(([key,reader]) => [key,startBoundedPoll({
      key:'directory-'+key,authKey:'directory-'+key+':'+user.id,
      policy: ['library','benefits'].includes(key)?pollPolicies.directoryCount:pollPolicies.directoryCatalog,
      read:signal=>key==='workout'&&changeInProgress.current?{continue:false}:fetchResource(key,reader,signal),
      onError:()=>{if(active)setResources(previous=>({...previous,[key]:resourceTransition(previous[key],'error')}));},
      onPause:()=>{if(active)setResources(previous=>({...previous,[key]:resourceTransition(previous[key],'error')}));},
    })]));
    const refresh = (keys=Object.keys(readers)) => Promise.all(keys.map(key=>pollers[key].refresh()));
    refreshRef.current = refresh;
    const pull = event => { event.preventDefault(); refresh(); };
    window.addEventListener('olt-pull-refresh',pull);
    return () => {
      active=false; refreshRef.current=null; Object.values(pollers).forEach(p=>p.stop());
      window.removeEventListener('olt-pull-refresh',pull);
    };
  },[user]);

  // A failed Studio access check can never reveal the decrypted catalog.
  const studio = resources.studio.phase !== 'error' && online ? (resources.studio.value || []) : [];
  const training = resources.workout.value;
  const canUseDaybook = user && !sessionLoading && !sessionError &&
    (daybook ? resources.studio.value : studio)?.some(app=>app.href==='/studio/mira');
  const { personalApps, familyApps, studioApps, adminApps } = prioritizePersonalApps({ training, studio, signedIn: !!user });
  const current = category === 'Studio' && !studioApps.length ? 'All apps' : category;
  const summary = directoryStatus(resources,online);

  async function toggleTraining() {
    if (!user || !online || saving || resources.workout.phase !== 'ready') return;
    if (training && !window.confirm('Disable Workouts? This turns off access to Workouts and its widget until you enable it again. Saved workouts will remain.')) return;
    changeInProgress.current=true; setSaving(true); setError('');
    try {
      const { error } = await supabase.from('workout_settings').upsert({ owner_id: user.id, enabled: !training });
      if (error) throw error;
      setResources(previous=>({...previous,workout:resourceTransition(previous.workout,'ready',!training)}));
    } catch { setError('Couldn’t confirm your workout preference. Check the refreshed setting before retrying.'); }
    finally {
      changeInProgress.current=false;
      await refreshRef.current?.(['workout']);
      setSaving(false);
    }
  }
  const filters = [['All apps', LayoutGrid], ['My apps', House], ['Kids & family', Gamepad2]];
  if (studioApps.length) filters.push(['Studio', PanelsTopLeft]);
  const groups = [
    ...(user
      ? [{ title: 'My apps', apps: personalApps }, { title: 'Kids & family', apps: familyApps }]
      : [{ title: 'Kids & family', apps: familyApps }, { title: 'My apps', apps: personalApps }]),
    { title: 'Studio', apps: studioApps },
  ];
  const initialChecksPending = !!user && ['studio','workout'].some(key =>
    resources[key].phase === 'loading' && resources[key].checkedAt === null);
  const showSkeleton = !gateExpired && (sessionLoading || initialChecksPending);
  const results = groups.filter(s => current === 'All apps' || current === s.title)
    .map(s => ({ ...s, apps: s.apps.filter(app =>
      [groupLabels[s.title] || s.title, app.title, app.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(s => s.apps.length);

  return (
    <div className="shell directory">
      <div className="workspace">
        <DirectoryHeader filtered={current !== 'All apps' || !!query.trim()} filters={filters} current={current} user={user}
          sessionLoading={sessionLoading} adminApps={adminApps}
          canUseDaybook={canUseDaybook} onDaybook={() => setDaybook('opening')}
          onCategoryChange={label => { setCategory(label); setQuery(''); window.scrollTo(0, 0); }} />
        <main className="content">
          <header className="page-head">
            <div><h1>{groupLabels[current] || current}</h1></div>
            <label className="search"><Search size={18} aria-hidden />
              <input ref={search} type="search" aria-label="Search apps" placeholder="Search apps" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
          </header>
          {canUseDaybook && <>
            <button className="olt-quiet" style={{marginBottom:12,background:'#16463e',color:'white',padding:'10px 18px',minHeight:46}} onClick={daybook ? closeDaybook : () => setDaybook('opening')}>
              <CalendarDays size={18} aria-hidden/>
              <span aria-live="polite">{daybook === 'opening' ? 'Opening Daybook… Cancel' : 'Daybook · Plan & capture'}</span>
            </button>
            {daybook && <Suspense fallback={null}>
              <Daybook key={user.id} uid={user.id} onOpen={() => setDaybook('open')} close={closeDaybook} />
            </Suspense>}
          </>}
          {sessionError && <div className="directory-status" data-tone="warning" role="alert">
            <span>Couldn’t check your sign-in. Public apps are still available.</span>
            <button className="olt-quiet" onClick={retrySession}>Try again</button>
          </div>}
          {!authConfigured && <p className="directory-status" data-tone="warning" role="status">Sign-in is unavailable. Public apps are still available.</p>}
          {user && summary.tone === 'warning' && <div className="directory-status" data-tone="warning">
            <div role="status" aria-live="polite">
              <strong>{summary.text}</strong>
              {resources.studio.phase === 'error' && <p>Studio availability could not be verified.</p>}
              {resources.workout.phase === 'error' && <p>Workout preference could not be verified.</p>}
            </div>
            <button className="olt-quiet" disabled={!online || saving || Object.values(resources).some(item=>item.phase==='loading')}
              onClick={()=>refreshRef.current?.()}>Try again</button>
          </div>}
          {error && <p className="directory-status" data-tone="warning" role="alert">{error}</p>}
          <span className="sr-only" role="status">{query && results.length > 0
            ? `Matching apps: ${results.reduce((count, group) => count + group.apps.length, 0)}` : ''}</span>
          {showSkeleton && <div aria-busy="true">
            <span className="sr-only" role="status">Loading apps…</span>
            <div className="app-grid" aria-hidden="true">
              {Array.from({length:8},(_,i) => <div key={i} className="app-card panel" />)}
            </div>
          </div>}
          {!showSkeleton && results.map(({ title, apps }) => (
            <section key={title} aria-label={groupLabels[title] || title}>
              {current !== title && <h2>{groupLabels[title] || title}</h2>}
              <div className="app-grid">
                {apps.map(app => <AppCard key={app.href} app={app} attention={user ? countStatus(app.href==='/library' ? resources.library : app.href==='/benefits' ? resources.benefits : null,online) : null} locked={!user && (title === 'My apps' || app.href === '/goals' || app.href === '/2027-goals')} />)}
              </div>
            </section>
          ))}
          {!showSkeleton && !results.length && <div className="panel directory-empty" role="status"><h2>{user && summary.tone!=='ok' ? 'No matching loaded apps' : 'No matching apps'}</h2>
            <p>Try a different app name or browse all apps.</p>
            <button className="olt-quiet" onClick={() => { setQuery(''); setCategory('All apps'); search.current.focus(); }}>Clear search</button>
          </div>}
          {user && training === false && <div className="directory-status">
            <div><strong>Workouts</strong><p>Workouts are turned off.</p></div>
            <button className="olt-quiet" disabled={saving || !online || resources.workout.phase !== 'ready'}
              onClick={toggleTraining}><Dumbbell size={17} aria-hidden />
              {saving ? 'Saving…' : 'Enable Workouts'}</button>
          </div>}
          <footer className="site-links"><a href="/weekly-family-planner/">Weekly family planner</a><a href="/privacy/">Privacy &amp; help</a></footer>
          {user && !sessionError && !sessionLoading && studio.length > 0 &&
            <div className="assistant-space">
              <div className="assistant-dock">
                <AgentPanel app={directory} />
                {studio.some(app=>app.href==='/studio/mira') && <>
                  <button aria-haspopup="dialog" onClick={()=>openMira(true)}><Sparkles size={20} aria-hidden/> Mira</button>
                  {miraOpen && <Suspense fallback={<button onClick={()=>openMira(false)}>Cancel</button>}>
                    <MiraPanel close={()=>openMira(false)}/>
                  </Suspense>}
                </>}
              </div>
            </div>}
        </main>
      </div>
    </div>
  );
}

function AppCard({ app, locked, attention }) {
  const Icon = icons[app.icon];
  return (
    <a href={app.href} id={app.id} className="app-card panel">
      <span className="app-icon" style={{ '--app-accent': app.color }}><Icon aria-hidden /></span>
      {!attention?.count && <ArrowUpRight className="app-arrow" size={18} aria-hidden />}
      <strong>{app.title}</strong>
      <p>{app.detail}</p>
      {attention?.count > 0 && <span className="app-badge">
        <span aria-hidden="true">{attention.count > 99 ? '99+' : attention.count}</span>
        <span className="sr-only">{attention.text}</span>
      </span>}
      {attention && !attention.count && <span className="app-lock" data-tone={attention.tone}>{attention.text}</span>}
      {locked && <span className="app-lock"><LockKeyhole size={14} aria-hidden />Sign in</span>}
    </a>
  );
}
