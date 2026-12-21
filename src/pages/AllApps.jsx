import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Building2, BookOpen, Bell, CalendarDays, Car, ChefHat,
  Dumbbell, Gamepad2, Hash, House, KeyRound, LayoutGrid, LockKeyhole, Search, ShieldCheck, ShoppingCart, Sparkles,
  Piano, PanelsTopLeft, Target, Wallet, Wrench } from 'lucide-react';
import AgentPanel from '../components/AgentPanel';
import { directory } from '../lib/agentApps';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { sections, workouts } from '../lib/apps';
import { libraryCountFilter } from '../lib/libraryTracker';
import { counterToday } from '../lib/counters';
import { studioFile } from '../lib/studio';

const icons = { Wallet, Hash, Piano, PanelsTopLeft, Gamepad2, BookOpen, Dumbbell, ShieldCheck, CalendarDays, Target,
  ChefHat, Building2, Bell, ShoppingCart, Car, Sparkles, Wrench, KeyRound };

export default function AllApps() {
  const { supabaseUser } = useAuth();
  return <Directory key={supabaseUser?.id ?? 'guest'} user={supabaseUser} />;
}

function Directory({ user }) {
  const [studio, setStudio] = useState([]);
  const [category, setCategory] = useState('All apps');
  const search = useRef(null);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [libraryCount,setLibraryCount] = useState(null);
  useEffect(() => {
    if (!user) return;
    let controller;
    let active = true;
    async function loadCount() {
      controller?.abort();
      controller = new AbortController();
      const {signal} = controller;
      try {
        const {count,error} = await supabase.from('library_tracker_items').select('id',{head:true,count:'exact'}).or(libraryCountFilter()).abortSignal(signal);
        if (active && !signal.aborted) setLibraryCount(error ? null : count);
      } catch { if (active && !signal.aborted) setLibraryCount(null); }
    }
    loadCount();
    window.addEventListener('focus',loadCount);
    const timer = setInterval(loadCount,60000);
    return () => { active=false; controller?.abort(); clearInterval(timer); window.removeEventListener('focus',loadCount); };
  },[user]);
  const [benefitCount, setBenefitCount] = useState(null);
  useEffect(() => {
    if (!user) return;
    let controller, active=true;
    async function load() {
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      try {
        const {count,error}=await supabase.from('benefit_tasks').select('id',{head:true,count:'exact'})
          .eq('done',false).or('priority.eq.urgent,due_date.lte.'+counterToday()).abortSignal(signal);
        if(active&&!signal.aborted)setBenefitCount(error?null:count);
      } catch { if(active&&!signal.aborted)setBenefitCount(null); }
    }
    load();window.addEventListener('focus',load);
    const timer=setInterval(load,60000);
    return()=>{active=false;controller?.abort();clearInterval(timer);window.removeEventListener('focus',load);};
  },[user]);
  const [training, setTraining] = useState(null);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    studioFile('catalog', signal).then(json => {
      if (json && !signal.aborted) setStudio([
        { title:'Family Storybooks', href:'/studio/family-books', icon:'BookOpen', color:'#f6d8e8', detail:'Your private illustrated family books and classic stories' },
        { title:'Piano Coach', href:'/studio/piano', icon:'Piano', color:'#e2dafa', detail:'Practice a melody with live note feedback' },
        { title:'Shopping list', href:'/studio/list', icon:'ShoppingCart', color:'#d4f1dd', detail:'Start from a photo, voice dictation or text' },
        { title:'iPhone widgets', href:'/studio/widgets', icon:'PanelsTopLeft', color:'#dfd2ff', detail:'Set up Home Screen widgets for personal apps' },
        { title:'Connect a client', href:'/studio/connections', icon:'ShieldCheck', color:'#d6ed9c', detail:'Manage read-only MCP access' },
        ...JSON.parse(json),
      ]);
    }).catch(() => { if (!signal.aborted) setError('Some apps couldn’t load. Refresh to try again.'); });
    supabase.from('workout_settings').select('enabled').abortSignal(signal).maybeSingle().then(({ data, error }) => {
      if (!signal.aborted && !error) setTraining(data?.enabled ?? false);
    });
    return () => controller.abort();
  }, [user]);

  async function toggleTraining() {
    setError('');
    const { error } = await supabase.from('workout_settings').upsert({ owner_id: user.id, enabled: !training });
    if (error) setError('Couldn’t save your workout preference.');
    else setTraining(!training);
  }
  const filters = [['All apps', LayoutGrid], ['My apps', House]];
  if (studio.length) filters.push(['My Studio', PanelsTopLeft]);
  const groups = [
    sections[0],
    { title: 'My apps', apps: (training ? [...sections[1].apps,workouts] : sections[1].apps).filter(app => user || !app.privateOnly) },
    { title: 'My Studio', apps: studio },
    ...(user ? [{ title: 'Admin / Advanced', apps: [
      { title:'Pairing token generator', href:'/admin/token-generator', icon:'KeyRound', color:'#e8e3f5', detail:'Connect Muse or Codex to an app Ask panel' },
    ] }] : []),
  ];
  const results = groups.filter(s => category === 'All apps' || category === s.title)
    .map(s => ({ ...s, apps: s.apps.filter(app =>
      [s.title, app.title, app.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(s => s.apps.length);

  return (
    <div className="shell directory">
      <nav className="rail" aria-label="App categories">
        <Brand />
        <div className="rail-label">Browse</div>
        {filters.map(([label, Icon]) => (
          <button className="nav-item" key={label} aria-pressed={label === category}
            onClick={() => { setCategory(label); setQuery(''); window.scrollTo(0, 0); }}>
            <Icon aria-hidden />{label}
          </button>
        ))}
      </nav>
      <div className="workspace">
        <header className="entry-bar">
          <Brand />
          {user
            ? <div className="flex items-center gap-3">{studio.length > 0 && <AgentPanel app={directory} />}<SignOut /></div>
            : <Link className="olt-quiet" to="/login">Sign in</Link>}
        </header>
        <main className="content">
          <header className="page-head">
            <div><h1>{category}</h1>{user && <p className="text-sm">{user.email}</p>}</div>
            <label className="search"><Search size={18} aria-hidden />
              <input ref={search} type="search" aria-label="Search apps" placeholder="Search apps" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
          </header>
          {error && <p role="alert">{error}</p>}
          <span className="sr-only" role="status">{query && results.length > 0
            ? `Matching apps: ${results.reduce((count, group) => count + group.apps.length, 0)}` : ''}</span>
          {results.map(({ title, apps }) => (
            <section key={title} aria-label={title}>
              {category !== title && title !== 'Public' && <h2>{title}</h2>}
              <div className={'app-grid' + (title === 'Public' ? ' public-apps' : '')}>
                {apps.map(app => <AppCard key={app.href} app={app} attention={user && app.href==='/library' ? libraryCount : user && app.href==='/benefits' ? benefitCount : null} locked={!user && title === 'My apps'} />)}
              </div>
              {title === 'My apps' && training !== null && !query &&
                <button className="olt-quiet mt-4" onClick={toggleTraining}><Dumbbell size={17} />
                  {training ? 'Hide Workouts' : 'Add Workouts'}</button>}
            </section>
          ))}
          {!results.length && <p role="status">No matching apps. <button className="underline" onClick={() => { setQuery(''); search.current.focus(); }}>Clear search</button></p>}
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
      {attention>0&&<span className="app-lock" style={{color:'#991b1b',fontWeight:700}}>{attention} {attention===1?'item':'items'} need attention</span>}
      {locked && <span className="app-lock"><LockKeyhole size={14} aria-hidden />Sign in</span>}
    </a>
  );
}
