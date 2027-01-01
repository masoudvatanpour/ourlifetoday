import { useState } from 'react';
import {
  Bell,
  BookOpen,
  ShoppingCart,
  CalendarDays,
  Check,
  Plus,
  Minus,
  Dumbbell,
  Target,
  Users,
  Hash,
  Utensils,
  Sun,
  CalendarRange,
  Trash2,
  ArrowUpRight,
  Clock,
  CloudSun,
  CheckCircle2,
} from 'lucide-react';
import { addDays, formatShort } from '../../lib/dateUtils';
import { needsAttention, libraryDeadlineLabel } from '../../lib/libraryTracker';
import { MAX_COUNT } from '../../lib/counters';
import { clock, dayName } from './model';
import { localPlan } from './data';
import { useCard } from './useCard';
import { TimeCard, CityPicker, Calendar, Daylight, Year, Bins, Weather, Setup } from './Outdoors';

export const cards = {
  clock: ['Clock', Clock],
  weather: ['Weather', CloudSun],
  reminders: ['Reminders', Bell, '/parent/reminders', 'blue'],
  goals: ['Yearly goals', Target, '/2027-goals', 'purple'],
  workout: ['Workout', Dumbbell, '/workout/', 'orange'],
  counters: ['Counters', Hash, '/counters', 'teal'],
  family: ['Family goals', Users, '/goals', 'teal'],
  library: ['Library', BookOpen, '/library', 'orange'],
  shopping: ['Shopping list', ShoppingCart, '/studio/list', 'purple'],
  calendar: ['Calendar', CalendarDays],
  agenda: ['Family schedule', Clock, '/studio/family-os', 'purple'],
  meals: ['Meals today', Utensils, '/studio/meal-planner', 'orange'],
  daylight: ['Daylight', Sun, null, 'orange'],
  year: ['Year in view', CalendarRange, null, 'teal'],
  bins: ['Collection days', Trash2, null, 'purple'],
};
export function Failure({ error, retry }) {
  return (
    <div className="hd-error" role="status">
      {error} {retry && <button onClick={retry}>Check again</button>}
    </div>
  );
}
function Empty({ children }) {
  return (
    <div className="hd-empty">
      <CheckCircle2 size={26} />
      {children}
    </div>
  );
}
function Meter({ value }) {
  return (
    <div className="hd-meter" aria-hidden="true">
      <i style={{ width: value + '%' }} />
    </div>
  );
}
function Goals({ data: { rows, score } }) {
  if (!rows.length) return <Empty>No goals on your scorecard</Empty>;
  return (
    <>
      <div className="hd-score">
        <div className="hd-ring" style={{ '--pct': score.score + '%' }}>
          <b>{score.score}%</b>
        </div>
        <div>
          <b>
            {score.met} of {score.total} met
          </b>
          <p>Annual progress</p>
        </div>
      </div>
      {rows.slice(0, 3).map((row, i) => (
        <div className="hd-goal" key={i}>
          <div className="hd-align">
            <b>{row.title}</b>
            <span>{row.count}</span>
          </div>
          <Meter value={row.percent} />
        </div>
      ))}
    </>
  );
}
function Family({ data }) {
  if (!data.length) return <Empty>No family profiles yet</Empty>;
  return (
    <>
      {data.slice(0, 4).map((k) => {
        const { completed, total } = k.days.at(-1);
        return (
          <div key={k.id} className="hd-goal">
            <div className="hd-align">
              <b>{k.name}</b>
              <span>{total ? completed + ' / ' + total + ' today' : 'Free day'}</span>
            </div>
            <Meter value={total ? (100 * completed) / total : 0} />
          </div>
        );
      })}
      <div className="hd-history">
        {data[0].days.map(({ date }, i) => {
          const sum = (key) => data.reduce((n, k) => n + k.days[i][key], 0);
          return (
            <div key={date} aria-label={dayName(date) + ' ' + sum('completed') + ' of ' + sum('total')}>
              <span>
                <i style={{ height: (sum('completed') / (sum('total') || 1)) * 100 + '%' }} />
              </span>
              {dayName(date)}
            </div>
          );
        })}
      </div>
    </>
  );
}
function Workout({ data: { personal, plan, bookings = [], scores = [], warning } }) {
  return (
    <div className="hd-workout">
      {bookings.map((b, i) => (
        <span key={i} className="hd-badge">
          {clock(b.session_start)} · {b.status}
        </span>
      ))}
      <h3>{personal?.title || plan?.title || (!warning ? 'No plan for today' : 'Today')}</h3>
      <p>
        {String(
          personal?.plan || plan?.summary || plan?.parts?.map((p) => p.name).join(' · ') || '',
        ).slice(0, 140)}
      </p>
      {scores.map((s) => (
        <div className="hd-result" key={s.id}>
          <Check size={16} /> {s.result_text}
        </div>
      ))}
      {warning && <Failure error={warning} />}
    </div>
  );
}
function Reading({ data, day }) {
  if (!data.length) return <Empty>No tracked books</Empty>;
  const ready = data.filter((b) => b.status === 'ready').length;
  return (
    <>
      <div className="hd-totals">
        <div>
          <strong>{data.filter((b) => b.status === 'loan').length}</strong>On loan
        </div>
        <div>
          <strong>{ready}</strong>Ready
        </div>
        <div>
          <strong>{data.filter((b) => ['waiting', 'paused'].includes(b.status)).length}</strong>On hold
        </div>
      </div>
      {data.slice(0, 2).map((b) => (
        <div className="hd-row" key={b.id}>
          <div>
            <b>{b.title}</b>
            <p className={needsAttention(b, day) ? 'hd-alert' : ''}>{libraryDeadlineLabel(b, day)}</p>
          </div>
        </div>
      ))}
    </>
  );
}
function Checklist({ id, data, day, act, blocked }) {
  const [filter, set] = useState(false);
  const tasks = id === 'reminders';
  const items = filter ? data.filter((r) => r.due_date && r.due_date <= day) : data;
  return (
    <>
      {tasks && (
        <div className="hd-switch">
          {['Open', 'Due now'].map((s, i) => (
            <button key={s} aria-pressed={!!i === filter} onClick={() => set(!!i)}>
              {s}
            </button>
          ))}
        </div>
      )}
      {!items.length && <Empty>{tasks ? 'All caught up' : 'Shopping list is clear'}</Empty>}
      {items.slice(0, tasks ? 4 : 5).map((r) => {
        const due = r.due_date;
        const label = !due
          ? ''
          : due < day
            ? 'Overdue'
            : due === day
              ? 'Today'
              : due === addDays(day, 1)
                ? 'Tomorrow'
                : formatShort(due);
        return (
          <div className="hd-row" key={r.slug || r.id}>
            <button
              className="hd-check"
              disabled={blocked}
              aria-label={'Complete ' + r.title}
              onClick={() => act(r)}
            >
              <Check size={18} />
            </button>
            <b>{r.title}</b>
            {label && (
              <span className={due < day ? 'hd-alert' : due === day ? 'hd-due' : ''}>{label}</span>
            )}
          </div>
        );
      })}
    </>
  );
}
function Counters({ data, act, blocked }) {
  if (!data.length) return <Empty>No counters for today</Empty>;
  return data.slice(0, 4).map((r) => (
    <div className="hd-row" key={r.id}>
      <b>{r.displayLabel}</b>
      <div className="hd-step">
        <button
          disabled={blocked || r.total === 0}
          aria-label={'Decrease ' + r.displayLabel}
          onClick={() => act(r, -1)}
        >
          <Minus />
        </button>
        <output>{r.total}</output>
        <button
          disabled={blocked || r.total >= MAX_COUNT}
          aria-label={'Increase ' + r.displayLabel}
          onClick={() => act(r, 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  ));
}
function DevicePlan({ id, uid, day }) {
  let rows;
  try {
    rows = localPlan(id, uid, day, localStorage);
  } catch {
    return <Failure error="Saved plan unavailable on this device." />;
  }
  return (
    <>
      {!rows.length && <Empty>No plans on this device</Empty>}
      {rows.slice(0, 4).map((row, i) => (
        <div key={i} className="hd-row">
          <div>
            <p>{row.slot || (row.date === day ? 'Today' : 'Tomorrow') + ' · ' + row.time}</p>
            <b>{row.title || row.name}</b>
          </div>
        </div>
      ))}
      {!!rows.length && <div className="hd-micro">On this device</div>}
    </>
  );
}
const connected = {
  weather: Weather,
  reminders: Checklist,
  shopping: Checklist,
  goals: Goals,
  counters: Counters,
  library: Reading,
  family: Family,
  workout: Workout,
};
function Connected(props) {
  const { id } = props;
  const { data, error, retry, busy, failed, act } = useCard(id, {
    uid: props.uid,
    day: props.day,
    city: id === 'weather' ? props.city : null,
    studio: id === 'workout' ? props.studio : null,
  });
  const Body = connected[id];
  return (
    <>
      {error && id === 'weather' && !data && <CityPicker {...props} />}
      {error && <Failure error={error} retry={retry} />}
      {data !== undefined ? (
        <Body {...props} data={data} act={act} blocked={busy || failed || !!error || props.editing} />
      ) : (
        !error && (
          <div className="hd-loading" role="status">
            Loading…
          </div>
        )
      )}
    </>
  );
}
export function Card(props) {
  const { id, day, city, editing } = props;
  const [title, Icon, href, tone] = cards[id];
  const label = id === 'goals' ? day.slice(0, 4) + ' goals' : title;
  const Body =
    (id === 'weather' || id === 'daylight') && !city
      ? Setup
      : {
          clock: TimeCard,
          calendar: Calendar,
          year: Year,
          bins: Bins,
          daylight: Daylight,
          agenda: DevicePlan,
          meals: DevicePlan,
        }[id] || Connected;
  return (
    <div className={'hd-card hd-' + id + '-card'} data-tone={tone}>
      {!['clock', 'weather'].includes(id) && (
        <div className="hd-heading">
          <div>
            <Icon size={19} />
          </div>
          <h2>{label}</h2>
          {href && !editing && (
            <a aria-label={'Open ' + title} href={href}>
              <ArrowUpRight size={19} />
            </a>
          )}
        </div>
      )}
      <Body {...props} />
    </div>
  );
}
