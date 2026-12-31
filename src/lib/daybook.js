import { counterDayOffset as shift, counterToday } from './counters.js';
import { readGymFeed, gymFeedStatus } from './workoutFreshness.js';

export const links = {
  Reminders: '/parent/reminders',
  Shopping: '/studio/list',
  Rentals: '/rentals/reminders',
  Library: '/library',
  Benefits: '/benefits',
  Workout: '/workout/',
};
const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const datePattern =
  /\b(?:on |by |for )?(today|tonight|tomorrow|sunday|monday|tuesday|wednesday|thursday|friday|saturday|in \d{1,3} days?|\d{4}-\d\d-\d\d)\b/i;

function resolveDay(word, day) {
  if (!word) return '';
  const index = weekdays.indexOf(word);
  if (index >= 0) return shift(day, (index - new Date(day + 'T12:00Z').getUTCDay() + 7) % 7);
  if (word.startsWith('in ')) return shift(day, Number(word.split(' ')[1]));
  if (word.includes('-'))
    return Number.isFinite(Date.parse(word)) && shift(word, 0) === word ? word : '';
  return word === 'tomorrow' ? shift(day, 1) : day;
}

export function drafts(input, day = counterToday()) {
  return input
    .split(
      /(?:[;\n]+|[.!?]\s+|(?:,\s*|\s+and\s+)(?:and\s+)?(?=(?:remind|buy|add|record|log|note|schedule|call|pick up|shopping|rental|groceries|pay|email|text|book|finish|check)\b))/i,
    )
    .map((s) => s.trim().replace(/[.!?,]+$/, ''))
    .filter(Boolean)
    .flatMap((raw) => {
      const shopping =
        /^(buy |pick up |shopping(?: list)?[: ]|groceries[: ])|(?:to|on) (?:my |the )?(?:shopping|grocery) list$/i.test(
          raw,
        );
      const rental = /\b(rental|rentals|property|landlord)\b/i.test(raw);
      const sum = raw.match(/(?:\$\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?) dollars?\b)/i);
      const amount = (sum?.[1] || sum?.[2] || '').replaceAll(',', '');
      const target = shopping ? 'Shopping' : rental ? 'Rentals' : 'Reminders';
      const kind =
        amount && /\b(record|log|paid|spent|expense)\b/i.test(raw)
          ? /repair|maintenance|upkeep/i.test(raw)
            ? 'Maintenance'
            : 'Expense'
          : 'Reminder';
      const date = resolveDay(raw.match(datePattern)?.[1].toLowerCase(), day);
      const base = {
        target,
        kind,
        amount,
        property_id: '',
        date: date || (rental && kind !== 'Reminder' ? day : ''),
      };
      if (shopping) {
        const list = raw
          .replace(/^(?:buy |pick up |add |shopping(?: list)?[: ]+|groceries[: ]+)/i, '')
          .replace(/ (?:to|on) (?:my |the )?(?:shopping|grocery) list$/i, '');
        return (list || raw)
          .split(/,\s*(?:and )?| and /i)
          .filter(Boolean)
          .map((title) => ({ ...base, title: title.trim() }));
      }
      let title = raw.replace(/^(?:remind me to |reminder: *|rentals?: *)/i, '');
      if (date) title = title.replace(datePattern, '').replace(/ +/g, ' ').trim();
      return [{ ...base, title: title || raw }];
    });
}

export function writeSpec(row) {
  const { target, kind, property_id, date } = row;
  const title = row.title.trim();
  if (!title || title.length > (target === 'Shopping' ? 160 : target === 'Rentals' ? 350 : 200))
    throw Error('Check title');
  if (target === 'Shopping') return ['studio_list', { title }];
  if (target === 'Reminders') return ['personal_reminders', { title, due_date: date || null }];
  const amount = kind === 'Reminder' ? 0 : Number(row.amount);
  if (
    target !== 'Rentals' ||
    !property_id ||
    !date ||
    !['Reminder', 'Expense', 'Maintenance'].includes(kind) ||
    (kind !== 'Reminder' && (!(amount > 0) || !/^\d{1,12}(\.\d{1,2})?$/.test(row.amount)))
  )
    throw Error('Check rental');
  return ['rental_entries', { title, kind, date, property_id, amount, priority: 'medium' }];
}

export async function readRows(query, signal) {
  const { data, error } = await query.abortSignal(signal);
  if (error || !data) throw Error('Unavailable');
  return data;
}

// Use the same RLS-scoped column grants as the destination pages.
export async function saveDraft(db, row, signal) {
  const [table, fields] = writeSpec(row);
  let match = db
    .from(table)
    .select('title')
    .ilike('title', fields.title.replace(/[\\%_]/g, '\\$&'));
  if (table === 'studio_list') match = match.eq('checked', false);
  if (table === 'personal_reminders') {
    match = match.eq('status', 'active').is('parent_slug', null);
    match = fields.due_date ? match.eq('due_date', fields.due_date) : match.is('due_date', null);
  }
  if (table === 'rental_entries') {
    match = match.match({
      property_id: fields.property_id,
      kind: fields.kind,
      date: fields.date,
      amount: fields.amount,
    });
    if (fields.kind === 'Reminder') match = match.eq('done', false);
  }
  if ((await readRows(match.limit(1), signal)).length) return 'Already listed';
  await readRows(db.from(table).insert(fields).select('title').single(), signal);
  return 'Saved';
}

async function workout(db, day, uid, signal) {
  const one = async (table, fields, filter = {}) =>
    (await readRows(db.from(table).select(fields).match(filter).limit(1), signal))[0];
  if (!(await one('workout_settings', 'enabled'))?.enabled) return [];
  const personal = await one('workout_days', 'title,plan', { day });
  if (personal) return [{ title: personal.title + ' · ' + personal.plan, date: day }];
  const result = await readGymFeed({
    live: async () => (await one('workout_feed', 'payload'))?.payload,
    fallback: async () => {
      const {
        data: { session },
      } = await db.auth.getSession();
      if (!session || session.user.id !== uid) throw Error();
      const response = await fetch('/api/workout', {
        headers: { Authorization: 'Bearer ' + session.access_token },
        cache: 'no-store',
        signal,
      });
      if (!response.ok) throw Error();
      return response.json();
    },
  });
  if (!result.feed) throw Error();
  const plan = [...result.feed.days, ...(result.feed.history || [])].find((p) => p.date === day);
  const status = gymFeedStatus(result);
  return [
    {
      title: plan?.summary || plan?.title || 'No plan listed',
      date: day,
      warning: status.tone === 'warning' ? status.message : '',
    },
  ];
}

export function sources(db, day, uid, signal) {
  const read = (q) => readRows(q.limit(101), signal);
  return {
    Reminders: () =>
      read(
        db
          .from('personal_reminders')
          .select('title,due_date,updated_at')
          .eq('status', 'active')
          .order('due_date')
          .order('updated_at'),
      ),
    Shopping: () =>
      read(db.from('studio_list').select('title').eq('checked', false).order('created_at')),
    Benefits: () =>
      read(
        db
          .from('benefit_tasks')
          .select('title,due_date,priority')
          .eq('done', false)
          .order('priority', { ascending: false })
          .order('due_date'),
      ),
    Library: () =>
      read(
        db
          .from('library_tracker_items')
          .select('title,status,deadline')
          .in('status', ['ready', 'loan'])
          .order('deadline'),
      ),
    Rentals: () =>
      read(
        db
          .from('rental_entries')
          .select('title,date,priority,property_id')
          .eq('kind', 'Reminder')
          .eq('done', false)
          .order('date'),
      ),
    Properties: () =>
      read(db.from('rental_properties').select('id,address,lease_end').order('lease_end')),
    Workout: () => workout(db, day, uid, signal),
  };
}

export function agenda(data, day) {
  const groups = { 'Needs attention': [], Today: [], 'Next 7 days': [], 'Follow up': [], Later: [] };
  for (const [source, items] of Object.entries(data)) {
    if (source === 'Shopping') continue;
    for (const item of items) {
      const lease = source === 'Properties';
      if (lease && (!item.lease_end || item.lease_end < day)) continue;
      const date = item.due_date || item.deadline || item.date || item.lease_end;
      const urgent = item.status === 'ready' || ['urgent', 'high'].includes(item.priority);
      const stale = !date && item.updated_at && item.updated_at.slice(0, 10) <= shift(day, -7);
      const waiting =
        ['Reminders', 'Rentals'].includes(source) &&
        /\b(waiting (on|for)|awaiting|pending confirmation)\b/i.test(item.title);
      const group =
        urgent || (date && date < day)
          ? 'Needs attention'
          : !date
            ? 'Follow up'
            : date === day
              ? 'Today'
              : date <= shift(day, 7)
                ? 'Next 7 days'
                : 'Later';
      const property = item.property_id && data.Properties?.find((p) => p.id === item.property_id);
      const prefix = lease
        ? 'Lease ends'
        : item.status === 'ready'
          ? 'Pick up'
          : item.status === 'loan'
            ? 'Return'
            : property?.address;
      groups[group].push({
        source: lease ? 'Rentals' : source,
        date,
        urgent,
        stale,
        waiting,
        warning: item.warning,
        title: [prefix, lease ? item.address : item.title].filter(Boolean).join(' · '),
        href: lease ? '/rentals' : links[source],
      });
    }
  }
  for (const list of Object.values(groups))
    list.sort(
      (a, b) =>
        Number(b.urgent) - Number(a.urgent) ||
        Number(!!b.stale) - Number(!!a.stale) ||
        (a.date || '9999').localeCompare(b.date || '9999'),
    );
  return groups;
}
