export const APP_TIME_ZONE = 'America/Los_Angeles';
const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});

export const localDateKey = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map((part) => String(part).padStart(2, '0')).join('-');

// Shared calendar day for Family Goals, Counters, Library, Benefits and related apps.
export const pacificDateKey = (date = new Date()) => {
  const parts = Object.fromEntries(pacific.formatToParts(date).map((part) => [part.type, part.value]));
  return [parts.year, parts.month, parts.day].join('-');
};

export const today = (date = new Date()) => pacificDateKey(date);

export const formatDateDisplay = (dateStr) => {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
};

export const formatShort = (dateStr) => {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const getWeekDates = (dateStr = today()) => {
  const d = new Date(dateStr + 'T12:00:00');
  const day = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return localDateKey(date);
  });
};

export const getWeekOf = (dateStr = today()) => getWeekDates(dateStr)[0];

export const getLastNDates = (n, fromDate = today()) => {
  const dates = [];
  const from = new Date(fromDate + 'T12:00:00');
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(from);
    d.setDate(from.getDate() - i);
    dates.push(localDateKey(d));
  }
  return dates;
};

export const getLast365Days = () => getLastNDates(365);

export const getDayName = (dateStr) => {
  const d = new Date(dateStr + 'T12:00:00');
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
};

export const getMonthLabel = (dateStr) => {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short' });
};

export const addDays = (dateStr, n) => {
  const d = new Date(dateStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return localDateKey(d);
};

export const isToday = (dateStr) => dateStr === today();

export const isFuture = (dateStr) => dateStr > today();
