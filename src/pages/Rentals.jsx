import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Bell, Building2, CalendarDays, Check, ChevronRight, CircleDollarSign,
  LayoutDashboard, Pencil, Plus, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { refreshInstalledNotificationBadge } from '../lib/notifications';
import { portfolio, money, types } from '../lib/rentals';
import { today, formatDateDisplay } from '../lib/dateUtils';
import { Brand } from '../components/Brand';
import Editor from '../components/Editor';
import SignOut from '../components/SignOut';
import './Rentals.css';

const navigation = [
  ['', 'Overview', LayoutDashboard], ['/properties', 'Properties', Building2],
  ['/reminders', 'Reminders', Bell], ['/maintenance', 'Upkeep', Wrench], ['/finances', 'Finances', CircleDollarSign],
];
const propertyDefaults = {
  address: '', status: 'leased', tenant_name: '', tenant_email: '', tenant_phone: '',
  monthly_rent: '', deposit: '', lease_start: '', lease_end: '',
};
const entryDefaults = {
  title: '', property_id: '', date: '', notes: '', priority: 'medium', done: false, amount: '',
};

async function rows(table, signal) {
  const items = [];
  for (let index = 0; ; index += 200) {
    const { data, error } = await supabase.from(table).select('*').order('id')
      .range(index, index + 199).abortSignal(signal);
    if (error) throw error;
    items.push(...data);
    if (data.length < 200) return items;
  }
}

export default function Rentals() {
  const { supabaseUser } = useAuth();
  const [data, setData] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const { data: owner, error } = await supabase.from('rental_owners').select('owner_id').abortSignal(signal).maybeSingle();
      if (error) throw error;
      if (!owner) {
        const { error: enrollError } = await supabase.from('rental_owners')
          .insert({ owner_id: supabaseUser.id }).abortSignal(signal);
        if (enrollError && enrollError.code !== '23505') return 'restricted';
      } else if (owner.owner_id !== supabaseUser.id) return 'restricted';
      const [properties, entries] = await Promise.all([rows('rental_properties', signal), rows('rental_entries', signal)]);
      return { properties, entries };
    }
    load().then(result => { if (!signal.aborted) setData(result); })
      .catch(() => { if (!signal.aborted) setData('error'); });
    return () => controller.abort();
  }, [supabaseUser.id, attempt]);

  if (!data || typeof data === 'string') return (
    <main className="content">
      <a className="olt-quiet" href="/apps/"><ArrowLeft size={16} />All apps</a>
      <h1 className="mt-6">Rental Brain</h1>
      {!data && <p role="status">Loading portfolio…</p>}
      {data === 'restricted' && <div className="space-y-4 mt-3"><p>This Google account doesn’t have rental access.</p><SignOut /></div>}
      {data === 'error' && <button className="primary mt-4" onClick={() => { setData(null); setAttempt(n => n + 1); }}>Retry loading portfolio</button>}
    </main>
  );
  return <Portfolio data={data} setData={setData} account={supabaseUser.email} ownerId={supabaseUser.id} />;
}

function Portfolio({ data, setData, account, ownerId }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const section = pathname.split('/')[2] || '';
  const id = pathname.split('/')[3];
  const { properties, entries } = data;
  const selected = properties.find(p => p.id === id);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [filter, setFilter] = useState('');
  useEffect(() => {
    setFilter(''); setError(''); setShowDone(false); setDraft(null);
    window.scrollTo(0, 0);
  }, [pathname]);

  const date = today();
  const property = selected?.id || filter;
  const scoped = entries.filter(e => !property || e.property_id === property);
  const stats = portfolio(properties, scoped, date);
  const overview = !section;
  const isProperty = section === 'properties' && id;
  const isList = section === 'properties' && !id;
  const finances = section === 'finances';
  const reminders = section === 'reminders';
  const upkeep = section === 'maintenance';
  const defaultKind = finances ? 'Income' : upkeep ? 'Maintenance' : 'Reminder';
  const title = selected?.address || (isProperty ? 'Property unavailable' : navigation.find(([path]) => path === '/' + section)?.[1] || 'Portfolio overview');
  const upcoming = stats.pending;
  const history = scoped.filter(e => finances ? ['Income','Expense','Maintenance'].includes(e.kind)
    : upkeep ? ['Maintenance','Appliance'].includes(e.kind)
    : reminders ? e.kind === 'Reminder' && (showDone || !e.done) : true)
    .sort((a,b) => reminders ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));

  function edit(item) {
    setError('');
    setDraft(item);
  }
  function addEntry(kind = defaultKind) {
    edit({ ...entryDefaults, kind, date, property_id: property || properties[0]?.id || '' });
  }
  async function persist(item, remove = false) {
    if (busy) return;
    const key = item.kind ? 'entries' : 'properties';
    const table = supabase.from('rental_' + key);
    const fields = Object.fromEntries(Object.keys(item.kind ? entryDefaults : propertyDefaults).map(k => [k, item[k]]));
    if (item.kind) {
      fields.kind = item.kind;
      fields.amount = ['Income','Expense','Maintenance'].includes(item.kind) ? Number(item.amount) : 0;
      if (!item.title.trim() || !item.property_id || !item.date) return setError('Add a title, property and date.');
      if (['Income','Expense'].includes(item.kind) && !(fields.amount > 0)) return setError('Enter a positive amount.');
    } else {
      if (!item.address.trim()) return setError('Add a property address.');
      fields.monthly_rent = Number(item.monthly_rent);
      fields.deposit = Number(item.deposit);
      fields.lease_start ||= null;
      fields.lease_end ||= null;
      if (fields.lease_end && fields.lease_start > fields.lease_end) return setError('Lease end must follow the start date.');
    }
    if (remove && !window.confirm(item.kind ? 'Delete this entry?' : 'Delete this property and all its entries?')) return;
    setBusy(true); setError('');
    try {
      const query = remove ? table.delete().eq('id',item.id)
        : item.id ? table.update(fields).eq('id',item.id) : table.insert(fields);
      const { data: row, error: failed } = await query.select('*').single();
      if (failed || !row) throw failed;
      setData(previous => {
        const next = { ...previous, [key]: previous[key].filter(x => x.id !== row.id) };
        if (!remove) next[key].push(row);
        else if (!item.kind) next.entries = next.entries.filter(e => e.property_id !== row.id);
        return next;
      });
      setDraft(null);
      void refreshInstalledNotificationBadge(ownerId);
      if (!item.kind) navigate('/rentals/properties' + (remove ? '' : '/' + row.id));
    } catch {
      setError('The change could not be confirmed. Check the fields and your connection.');
    } finally { setBusy(false); }
  }

  function entryList(list, empty) {
    return list.length ? list.map(item => (
      <div className="rental-row" key={item.id}>
        {item.kind === 'Reminder' && <button className="rental-check" disabled={busy}
          aria-label={'Complete ' + item.title} aria-pressed={item.done} onClick={() => persist({ ...item, done: !item.done })}>
          {item.done && <Check size={16} />}
        </button>}
        <button className="entry-detail" onClick={() => edit(item)}>
          <span>
            <strong className={item.done ? 'line-through' : ''}>{item.title}</strong>
            <small>{item.kind} · {properties.find(p => p.id === item.property_id)?.address}</small>
          </span>
          <span>
            {item.amount > 0 && <strong>{money(item.amount)}</strong>}
            <small className={item.kind === 'Reminder' && !item.done && item.date < date ? 'overdue' : ''}>
              {item.kind === 'Reminder' && !item.done && item.priority === 'high' && 'High · '}{item.date}
            </small>
          </span>
          <ChevronRight size={17} />
        </button>
      </div>
    )) : <p className="rental-empty">{empty}</p>;
  }
  return (
    <div className="shell rentals">
      <nav className="rail goal-nav" aria-label="Rental navigation">
        <Brand title="Rental Brain" />
        <div className="rail-label">Portfolio</div>
        {navigation.map(([path, label, Icon]) => (
          <NavLink key={label} to={'/rentals' + path} end={!path} className="nav-item"><Icon aria-hidden />{label}</NavLink>
        ))}
      </nav>
      <div className="workspace">
        <header className="entry-bar">
          <a href="/apps/"><ArrowLeft />All apps</a>
          <div className="flex gap-3 items-center"><small>{account}</small><SignOut /></div>
        </header>
        <main className="content">
          {isProperty && <Link to="/rentals/properties" className="inline-flex gap-2 items-center mb-5 text-sm"><ArrowLeft size={16} />Properties</Link>}
          <header className="page-head">
            <div><h1>{title}</h1><p>{selected ? selected.status : formatDateDisplay(date)}</p></div>
            {(!id || selected) && <button className="primary" onClick={() => isList || !properties.length ? edit(propertyDefaults) : addEntry()}>
              <Plus size={17} />{isList || !properties.length ? 'Add property' : reminders ? 'Add reminder' : 'Add entry'}
            </button>}
          </header>
          {!draft && error && <p role="alert" className="text-red-800">{error}</p>}
          {!overview && !isProperty && !isList && <select aria-label="Filter by property" className="p-3 mb-5 max-w-full" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All properties</option>
            {properties.map(p => <option key={p.id} value={p.id}>{p.address}</option>)}
          </select>}
          {(overview || finances) && <div className="rental-metrics">
            {(finances ? [['Income', money(stats.income)], ['Costs', money(stats.expenses)], ['Net cash flow', money(stats.net)]]
              : [['Properties', properties.length], ['Monthly rent', money(stats.rent)], ['Open reminders', upcoming.length], ['Overdue', stats.overdue]])
              .map(([label,value]) => <div className="panel" key={label}><small>{label}</small><strong>{value}</strong></div>)}
          </div>}
          {finances && <p className="mb-5 text-sm text-gray-500">Totals include this month’s recorded transactions. Maintenance counts toward costs.</p>}
          {selected && <section className="panel p-5 mb-6">
            <div className="flex justify-between items-center"><h2>Lease details</h2><button className="olt-quiet" onClick={() => edit(selected)}><Pencil size={16} />Edit</button></div>
            <dl className="lease-details">
              {[['Tenant', selected.tenant_name],['Contact', [selected.tenant_email,selected.tenant_phone].filter(Boolean).join(' · ')],
                ['Monthly rent', money(selected.monthly_rent)], ['Deposit',money(selected.deposit)],['Lease start',selected.lease_start],['Lease end',selected.lease_end]]
                .map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}
            </dl>
          </section>}
          {(overview || isList) && <>
            <div className="rental-heading"><h2>Properties</h2>{overview && <Link to="/rentals/properties">View all <ArrowRight size={16} /></Link>}</div>
            <div className="property-grid">
              {properties.map(p => <Link to={'/rentals/properties/' + p.id} key={p.id} className="panel">
                <div><Building2 size={21} /><small>{p.status}</small></div>
                <strong>{p.address}</strong>
                <small><CalendarDays size={16} />{p.lease_end ? 'Lease ends ' + p.lease_end : 'No end date'}</small>
              </Link>)}
              {!properties.length && <p className="panel p-5">Add your first property to track its lease and expenses.</p>}
            </div>
          </>}
          {!isList && (!isProperty || selected) && <>
            <div className="rental-heading">
              <h2>{overview ? 'Upcoming reminders' : reminders ? 'Due dates' : 'Activity'}</h2>
              {overview && <Link to="/rentals/reminders">View all <ArrowRight size={16} /></Link>}
              {reminders && <label><input type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} /> Include completed</label>}
            </div>
            <section className="panel">{entryList(overview ? upcoming.slice(0,5) : history, overview || reminders ? 'No reminders due.' : 'No entries here yet.')}</section>
          </>}
        </main>
      </div>
      {draft && <Editor title={(draft.id ? 'Edit ' : 'Add ') + (draft.kind ? 'entry' : 'property')} error={error}
        busy={busy} onCancel={() => edit(null)} onSave={() => persist(draft)}>
        <RentalFields item={draft} properties={properties} onChange={setDraft} />
        {draft.id && <button className="text-red-700 flex gap-2 items-center" onClick={() => persist(draft,true)}><Trash2 size={16} />Delete</button>}
      </Editor>}
    </div>
  );
}

function RentalFields({ item, properties, onChange }) {
  function field(key, label, type = 'text', choices) {
    const props = { value: item[key] ?? '', onChange: e => onChange({ ...item, [key]: e.target.value }) };
    return <label className="rental-field">{label}
      {choices ? <select {...props}>{choices.map(choice => (
        <option key={choice.id || choice} value={choice.id || choice}>{choice.address || choice}</option>
      ))}</select> : type === 'textarea' ? <textarea {...props} rows={3} />
        : <input {...props} type={type} min={type === 'number' ? 0 : undefined} step={type === 'number' ? '0.01' : undefined} />}
    </label>;
  }
  if (!item.kind) return <>
    {field('address','Property address')}
    {field('status','Occupancy','select',['leased','vacant','renovating'])}
    {field('tenant_name','Tenant')}
    {field('tenant_phone','Phone','tel')}
    {field('tenant_email','Email','email')}
    {field('monthly_rent','Monthly rent ($)','number')}
    {field('deposit','Deposit ($)','number')}
    {field('lease_start','Lease start','date')}
    {field('lease_end','Lease end','date')}
  </>;
  return <>
    {field('kind','Entry type','select',types)}
    {field('property_id','Property','select',properties)}
    {field('title','Title')}
    {field('date',item.kind === 'Reminder' ? 'Due date' : 'Date','date')}
    {item.kind === 'Reminder' && field('priority','Priority','select',['high','medium','low'])}
    {['Income','Expense','Maintenance'].includes(item.kind) && field('amount','Amount ($)','number')}
    {field('notes','Notes','textarea')}
  </>;
}
