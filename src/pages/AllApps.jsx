import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2, BookOpen, BriefcaseBusiness, Bell, CalendarDays, Car, ChefHat,
  Dumbbell, Gamepad2, House, LayoutGrid, LockKeyhole, Search, ShieldCheck, ShoppingCart, Sparkles,
  Store, Target, Wrench } from 'lucide-react';
import AgentPanel from '../components/AgentPanel';
import { directory } from '../lib/agentApps';
import { Brand } from '../components/Brand';
import SignOut from '../components/SignOut';
import { sections } from '../lib/apps';

const icons = { Gamepad2, BookOpen, Dumbbell, ShieldCheck, CalendarDays, Target,
  ChefHat, Building2, Bell, ShoppingCart, Car, Sparkles, Wrench };
const filters = [
  ['All apps', LayoutGrid], ['Family apps', House], ['Games', Gamepad2],
  ['Storybooks', BookOpen], ['Health', Dumbbell], ['Work', BriefcaseBusiness], ['Business demos', Store],
];

export default function AllApps() {
  const { supabaseUser } = useAuth();
  const userId = supabaseUser?.id;
  const [rentalOwner, setRentalOwner] = useState(null);
  useEffect(() => {
    setRentalOwner(null);
    if (!userId) return;
    let active = true;
    supabase.from('rental_owners').select('owner_id').maybeSingle().then(({ data }) => {
      if (active) setRentalOwner(data?.owner_id);
    });
    return () => { active = false; };
  }, [userId]);
  const [category, setCategory] = useState('All apps');
  const [query, setQuery] = useState('');
  const results = sections.filter(s => category === 'All apps' || category === s.title)
    .map(s => ({ ...s, apps: s.apps.filter(app =>
      (userId ? !app.ownerOnly || rentalOwner === userId : !app.signedInOnly) &&
      [s.title, app.title, app.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase())) }))
    .filter(s => s.apps.length);
  const shortcuts = results.filter(s => s.title !== 'Family apps' && s.title !== 'Business demos');
  const groups = results.filter(s => !shortcuts.includes(s));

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
          {supabaseUser
            ? <div className="flex items-center gap-3"><AgentPanel app={directory} /><SignOut /></div>
            : <Link className="olt-quiet" to="/login">Sign in</Link>}
        </header>
        <main className="content">
          <header className="page-head">
            <div><h1>{category}</h1><p className="text-sm">{supabaseUser ? `Signed in as ${supabaseUser.email}` : 'Browse freely. Sign in for private apps.'}</p></div>
            <label className="search"><Search size={18} aria-hidden />
              <input type="search" aria-label="Search apps" placeholder="Search apps" value={query} onChange={e => setQuery(e.target.value)} />
            </label>
          </header>
          {shortcuts.length > 0 && <div className="app-grid">
            {shortcuts.map(s => <AppCard key={s.title} app={s.apps[0]} category={s.title} />)}
          </div>}
          {groups.map(({ title, apps }) => (
            <section key={title}>
              {category !== title && <h2>{title}</h2>}
              <div className="app-grid">{apps.map(app => <AppCard key={app.href} app={app} />)}</div>
            </section>
          ))}
          {!results.length && <p role="status">No matching apps. <button className="underline" onClick={() => setQuery('')}>Clear search</button></p>}
        </main>
      </div>
    </div>
  );
}

function AppCard({ app, category }) {
  const { supabaseUser } = useAuth();
  const Icon = icons[app.icon];
  return (
    <a href={app.href} id={app.id} className="app-card panel">
      <span className="app-icon" style={{ background: app.color }}><Icon aria-hidden /></span>
      <ArrowUpRight className="app-arrow" size={18} aria-hidden />
      {category && <small>{category}</small>}
      <strong>{app.title}</strong>
      <p>{app.detail}</p>
      {app.requiresSignIn && !supabaseUser && <span className="app-lock"><LockKeyhole size={14} aria-hidden />Sign in</span>}
    </a>
  );
}
