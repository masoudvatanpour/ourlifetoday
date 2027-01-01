import { APP_TIME_ZONE, addDays } from '../../lib/dateUtils.js';
import { dayOfYear, daysInYear } from '../../lib/yearlyGoals.js';

// Approximate public city centers. No GPS, street addresses or user coordinates.
export const cities = {
  Bellevue: [47.61, -122.2],
  Bothell: [47.76, -122.21],
  Everett: [47.98, -122.2],
  Kenmore: [47.76, -122.24],
  Kirkland: [47.68, -122.21],
  'Maple Valley': [47.39, -122.05],
  Redmond: [47.67, -122.12],
  Renton: [47.48, -122.22],
  Seattle: [47.61, -122.33],
  Tacoma: [47.25, -122.44],
  Woodinville: [47.75, -122.16],
};
export const views = {
  day: [
    'clock',
    'weather',
    'reminders',
    'goals',
    'workout',
    'counters',
    'calendar',
    'family',
    'library',
    'shopping',
  ],
  family: ['clock', 'weather', 'agenda', 'family', 'meals', 'shopping', 'library', 'calendar'],
  home: ['clock', 'weather', 'calendar', 'daylight', 'year', 'bins'],
};
export const names = { day: 'My day', family: 'Family', home: 'Home' };
export const initialWide = ['clock', 'weather'];
export const preferenceKey = (uid) => 'olt:home:v1:' + uid;
export function layout(view, saved) {
  const allowed = views[view];
  const safe = (list) =>
    Array.isArray(list) ? [...new Set(list.filter((id) => allowed.includes(id)))] : [];
  const order = [...new Set([...safe(saved?.order), ...allowed])];
  const hidden = safe(saved?.hidden);
  return {
    order,
    hidden: hidden.length === order.length ? [] : hidden,
    wide: safe(saved?.wide ?? initialWide),
  };
}
export function move(order, id, target) {
  const next = order.filter((key) => key !== id);
  if (!order.includes(id) || !order.includes(target)) return order;
  next.splice(order.indexOf(target), 0, id);
  return next;
}
export const toggle = (list, item) =>
  list.includes(item) ? list.filter((i) => i !== item) : [...list, item];
export const pacific = (time, options) =>
  new Intl.DateTimeFormat('en-US', { timeZone: APP_TIME_ZONE, ...options }).format(new Date(time));
export const clock = (time) => pacific(time, { hour: 'numeric', minute: '2-digit' });
export const hour = (time) => +pacific(time, { hourCycle: 'h23', hour: 'numeric' });
export const dayName = (date) => pacific(date + 'T12:00Z', { weekday: 'short' });
export function monthCells(day, offset) {
  const d = new Date(day + 'T12:00Z');
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + offset);
  const first = d.toISOString().slice(0, 10),
    blank = d.getUTCDay();
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return {
    first,
    cells: [
      ...Array(blank).fill(null),
      ...Array.from({ length: d.getUTCDate() }, (_, i) => addDays(first, i)),
    ],
  };
}
// NOAA fractional-year solar approximation, evaluated at local noon.
export function sunlight(day, city) {
  const [lat, lon] = cities[city];
  const rad = Math.PI / 180,
    g = (2 * Math.PI * (dayOfYear(day) - 1)) / daysInYear(+day.slice(0, 4));
  const { cos, sin, tan, acos } = Math;
  const equation =
    229.18 *
    (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const dec =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const angle = acos(cos(90.833 * rad) / (cos(lat * rad) * cos(dec)) - tan(lat * rad) * tan(dec)) / rad;
  const noon = Date.parse(day + 'T12:00Z') - (4 * lon + equation) * 60000;
  return { rise: noon - angle * 240000, set: noon + angle * 240000, minutes: Math.round(angle * 8) };
}
export function nextPickup(day, weekday) {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return null;
  return addDays(day, (weekday - new Date(day + 'T12:00Z').getUTCDay() + 7) % 7);
}
