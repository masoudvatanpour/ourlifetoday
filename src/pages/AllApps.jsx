import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Building2, BookOpen, Bell, CalendarDays, Car, ChefHat,
  Dumbbell, Gamepad2, Hash, House, KeyRound, LayoutGrid, LockKeyhole, Search, ShieldCheck, ShoppingCart, Sparkles,
  Piano, Mic, PanelsTopLeft, Target, Wallet, Wrench } from 'lucide-react';
import AgentPanel from '../components/AgentPanel';
import { directory } from '../lib/agentApps';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { sections, workouts } from '../lib/apps';
import { libraryCountFilter } from '../lib/libraryTracker';
import { counterToday } from '../lib/counters';
import { studioFile } from '../lib/studio';
import { emptyResource, resourceTransition, directoryStatus, countStatus } from '../lib/directoryStatus';
import { startBoundedPoll, pollPolicies } from '../lib/boundedPolling';
import { RefreshCw } from 'lucide-react';

const icons = { Wallet, Hash, Piano, Mic, PanelsTopLeft, Gamepad2, BookOpen, Dumbbell, ShieldCheck, CalendarDays, Target,
  ChefHat, Building2, Bell, ShoppingCart, Car, Sparkles, Wrench, KeyRound };

export default function AllApps() {
  const { supabaseUser, loading, sessionError, retrySession, authConfigured } = useAuth();
  return <Directory key={supabaseUser?.id ?? 'guest'} user={supabaseUser}
    sessionLoading={loading} sessionError={sessionError} retrySession={retrySession} authConfigured={authConfigured} />;
}

const groupLabels = { Public:'Kids & family', 'My apps':'My apps · Parent & family', 'My Studio':'My Studio', 'Admin / Advanced':'Admin / Advanced' };
const groupTabs = { Public:'Kids', 'My apps':'My apps', 'My Studio':'Studio', 'Admin / Advanced':'Admin' };
const dateTime = time => new Date(time).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'});

function Directory({ user, sessionLoading, sessionError, retrySession, authConfigured }) {
  const [category, setCategory] = useState('All apps');
  const search = useRef(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [online, setOnline] = useState(() => navigator.onLine);
  const [resources, setResources] = useState(() => Object.fromEntries(
    ['library','benefits','studio','workout'].map(key => [key,emptyResource()])));
  const [saving, setSaving] = useState(false);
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
      const {count,error} = await supabase.from('benefit_tasks').select('id',{head:true,count:'exact'})
        .eq('done',false).or('priority.eq.urgent,due_date.lte.'+counterToday()).abortSignal(signal);
      if (error) throw error;
      if (!Number.isInteger(count)) throw new Error('Count unavailable');
      return count;
    }
    async function loadStudio(signal) {
      const json = await studioFile('catalog',signal);
      if (!json) return [];
      return [
        { title:'Family Storybooks', href:'/studio/family-books', icon:'BookOpen', color:'#f6d8e8', detail:'Your private illustrated family books and classic stories' },
        { title:'Finglish', href:'/studio/finglish', icon:'Mic', color:'#d4f1dd', detail:'Speak Farsi, copy English-letter Persian' },
        { title:'Piano Coach', href:'/studio/piano', icon:'Piano', color:'#e2dafa', detail:'Practice a melody with live note feedback' },
        { title:'Shopping list', href:'/studio/list', icon:'ShoppingCart', color:'#d4f1dd', detail:'Start from a photo, voice dictation or text' },
        { title:'iPhone widgets', href:'/studio/widgets', icon:'PanelsTopLeft', color:'#dfd2ff', detail:'Set up Home Screen widgets for personal apps' },
        ...JSON.parse(json),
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
  const current = category === 'My Studio' && !studio.length ? 'All apps' : category;
  const summary = directoryStatus(resources,online);
  const checked = Object.values(resources).map(resource=>resource.checkedAt).filter(time=>time!==null);
  const lastChecked = checked.length ? Math.min(...checked) : null;

  async function toggleTraining() {
    if (!online || saving || resources.workout.phase !== 'ready') return;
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
  const filters = [['All apps', LayoutGrid], ['Public', Gamepad2], ['My apps', House]];
  if (studio.length) filters.push(['My Studio', PanelsTopLeft]);
  if (user) filters.push(['Admin / Advanced',KeyRound]);
  const groups = [
    sections[0],
    { title: 'My apps', apps: (training ? [workouts,...sections[1].apps] : sections[1].apps).filter(app => user || !app.privateOnly) },
    { title: 'My Studio', apps: studio },
    ...(user ? [{ title: 'Admin / Advanced', apps: [
      { title:'Connection center', href:'/admin/connections', icon:'ShieldCheck', color:'#d6ed9c', detail:'Pair, inspect and revoke agents, MCP clients and widgets' },
    ] }] : []),
  ];
  const results = groups.filter(s => current === 'All apps' || current === s.title)
    .map(s => ({ ...s, apps: s.apps.filter(app =>
      [s.title, groupLabels[s.title], app.title, app.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(s => s.apps.length);

  return (
    <div className="shell directory">
      <nav className="rail" aria-label="App categories">
        <Brand />
        <div className="rail-label">Browse</div>
        {filters.map(([label, Icon]) => (
          <button className="nav-item" key={label} aria-pressed={label === current}
            onClick={() => { setCategory(label); setQuery(''); window.scrollTo(0, 0); }}>
            <Icon aria-hidden />{groupTabs[label] || label}
          </button>
        ))}
      </nav>
      <div className="workspace">
        <header className="entry-bar">
          <Brand />
          {user
            ? <div className="flex items-center gap-3">{studio.length > 0 && <AgentPanel app={directory} />}<SignOut /></div>
            : sessionLoading ? <span role="status" className="text-sm">Checking sign-in…</span>
              : <Link className="olt-quiet" to="/login">Sign in</Link>}
        </header>
        <main className="content">
          <header className="page-head">
            <div><h1>{groupLabels[current] || current}</h1>{user && <p className="text-sm">{user.email}</p>}</div>
            <label className="search"><Search size={18} aria-hidden />
              <input ref={search} type="search" aria-label="Search apps" placeholder="Search apps" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
          </header>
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
              onClick={()=>refreshRef.current?.()}><RefreshCw size={16} aria-hidden/>Refresh apps</button>
          </div>}
          {error && <p className="directory-status" data-tone="warning" role="alert">{error}</p>}
          <span className="sr-only" role="status">{query && results.length > 0
            ? `Matching apps: ${results.reduce((count, group) => count + group.apps.length, 0)}` : ''}</span>
          {results.map(({ title, apps }) => (
            <section key={title} aria-label={groupLabels[title] || title}>
              {current !== title && <h2>{groupLabels[title] || title}</h2>}
              <div className={'app-grid' + (title === 'Public' ? ' public-apps' : '')}>
                {apps.map(app => <AppCard key={app.href} app={app} attention={user ? countStatus(app.href==='/library' ? resources.library : app.href==='/benefits' ? resources.benefits : null,online) : null} locked={!user && title === 'My apps'} />)}
              </div>
              {title === 'My apps' && training !== null && !query &&
                <button className="olt-quiet mt-4" disabled={saving || !online || resources.workout.phase!=='ready'} onClick={toggleTraining}><Dumbbell size={17} />
                  {saving ? 'Saving…' : training ? 'Hide Workouts' : 'Add Workouts'}</button>}
            </section>
          ))}
          {!results.length && <div className="panel directory-empty" role="status"><h2>{user && summary.tone!=='ok' ? 'No matching loaded apps' : 'No matching apps'}</h2>
            <p>Try a different app name or browse all apps.</p>
            <button className="olt-quiet" onClick={() => { setQuery(''); setCategory('All apps'); search.current.focus(); }}>Clear search</button>
          </div>}
          {user && <details className="directory-status-details">
            <summary>App status &amp; refresh</summary>
            <div className="directory-status" data-tone={summary.tone}>
              <div role="status" aria-live="polite">
                <strong>{summary.text}</strong>
                <p>{lastChecked === null ? 'No successful checks yet.' : 'Oldest successful check: '+dateTime(lastChecked)}</p>
                {checked.length > 0 && checked.length < Object.keys(resources).length && <p>Some checks have not succeeded yet.</p>}
              </div>
              <button className="olt-quiet" disabled={!online || saving || Object.values(resources).some(item=>item.phase==='loading')}
                onClick={()=>refreshRef.current?.()}><RefreshCw size={16} aria-hidden/>Refresh apps</button>
            </div>
          </details>}
          <footer className="site-links"><a href="/privacy/">Privacy &amp; help</a>
            <a href="/privacy/#storage">Cookies &amp; storage</a><a href="/privacy/#terms">Using the site</a>
          </footer>
        </main>
      </div>
    </div>
  );
}

function AppCard({ app, locked, attention }) {
  const Icon = icons[app.icon];
  return (
    <a href={app.href} id={app.id} className="app-card panel">
      <span className="app-icon" style={{ background: app.color }}><Icon aria-hidden /></span>
      <ArrowUpRight className="app-arrow" size={18} aria-hidden />
      <strong>{app.title}</strong>
      <p>{app.detail}</p>
      {attention && <span className="app-lock" data-tone={attention.tone}>{attention.text}</span>}
      {locked && <span className="app-lock"><LockKeyhole size={14} aria-hidden />Sign in</span>}
    </a>
  );
}
