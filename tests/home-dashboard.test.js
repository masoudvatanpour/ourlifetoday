import test from 'node:test';
import assert from 'node:assert/strict';
import {
  layout,
  move,
  monthCells,
  sunlight,
  nextPickup,
  clock,
  preferenceKey,
} from '../src/pages/home/model.js';
import { readCard, localPlan, changeRow } from '../src/pages/home/data.js';
import { prioritizePersonalApps } from '../src/lib/directoryCatalog.js';
import { returnRoute } from '../src/lib/returnRoute.js';
import { today } from '../src/lib/dateUtils.js';
import handler from '../api/forecast.js';

test('Home Dashboard is private, independent of the child dashboard, with exact login return', () => {
  const count = (signedIn) =>
    prioritizePersonalApps({ signedIn }).personalApps.filter((a) => a.href === '/home').length;
  assert.equal(count(false), 0);
  assert.equal(count(true), 1);
  assert.equal(returnRoute('/home/'), '/home');
  assert.equal(returnRoute('/dashboard'), '/goals');
  for (const path of ['/home?next=//example.com', '//home', '/home/other'])
    assert.equal(returnRoute(path), '/apps/');
});
test('Home ignores private card injection and broken layouts, reorder is immutable', () => {
  const original = layout('home').order;
  const restored = layout('home', {
    order: ['weather', 'weather', 'family', 'reminders'],
    hidden: original,
    wide: ['goals', 'clock'],
  });
  assert.deepEqual(restored.hidden, []);
  assert.deepEqual(restored.wide, ['clock']);
  assert.deepEqual(restored.order, ['weather', 'clock', 'calendar', 'daylight', 'year', 'bins']);
  assert.deepEqual(move(restored.order, 'weather', 'clock'), original);
  assert.equal(restored.order[0], 'weather');
  assert.notEqual(preferenceKey('a'), preferenceKey('b'));
});
test('Calendar, collection and approximate sunlight respect leap days, year rollover and Pacific DST', () => {
  assert.equal(monthCells('2024-03-01', -1).cells.at(-1), '2024-02-29');
  assert.equal(nextPickup('2026-12-31', 5), '2027-01-01');
  assert.equal(nextPickup('2027-01-01', 5), '2027-01-01');
  assert.equal(nextPickup('2027-01-01', null), null);
  const winter = sunlight('2027-01-01', 'Seattle'),
    summer = sunlight('2027-06-21', 'Seattle');
  assert.match(clock(winter.rise), /^7:5\d AM$/);
  assert.match(clock(summer.set), /^9:1\d PM$/);
  assert.ok(summer.minutes > 950 && winter.minutes < 530);
});
test('Local schedule reads only the active account, validates and preserves data', () => {
  const storage = {
    getItem(key) {
      assert.equal(key, 'olt:planner:v1:a');
      return JSON.stringify({
        todayEvents: [{ id: 'a', time: '12:00', title: 'Lunch', date: '2027-01-01' }],
      });
    },
  };
  assert.deepEqual(localPlan('agenda', 'a', '2027-01-01', storage), [
    { title: 'Lunch', time: '12:00', date: '2027-01-01' },
  ]);
  assert.throws(() => localPlan('meals', 'a', '2027-01-01', { getItem: () => '{' }));
});
test('No private feed calls for non-Studio workouts. Gym imports require matching date and reflect distinct scores.', async () => {
  const seen = [];
  const data = {
    workout_days: null,
    workout_reservations: [],
    workout_score_days: [],
    workout_result_logs: [
      { status: 'logged', session_date: '2027-01-01', result_text: 'Lift' },
      { status: 'logged', session_date: '2027-01-01', result_text: 'Time' },
    ],
    workout_feed: { payload: { days: [{ date: '2027-01-02', title: 'Tomorrow' }] } },
  };
  const db = {
    from(key) {
      seen.push(key);
      const q = new Proxy(
        { abortSignal: async () => ({ data: data[key] }) },
        { get: (t, k) => t[k] || (() => q) },
      );
      return q;
    },
  };
  const ctx = { day: '2027-01-01', db };
  await readCard('workout', ctx);
  assert.deepEqual(seen, ['workout_days']);
  const result = await readCard('workout', { ...ctx, studio: true });
  assert.equal(result.plan, undefined);
  assert.match(result.warning, /unknown/);
  assert.equal(result.scores.length, 2);
});
test('Counter mutations reject old days, never replay a timeout, and only render confirmed totals', async () => {
  let calls = 0;
  const db = {
    rpc(name, params) {
      assert.equal(name, 'adjust_daily_counter');
      assert.deepEqual(params, { p_id: 'a', p_delta: 1 });
      return {
        abortSignal() {
          calls++;
          return calls === 1 ? { error: new Error('timeout') } : { data: 9 };
        },
      };
    },
  };
  const row = { id: 'a', day: today(), total: 2 };
  await assert.rejects(changeRow(db, 'counters', { ...row, day: '2001-01-01' }, 1));
  assert.equal(calls, 0);
  await assert.rejects(changeRow(db, 'counters', row, 1));
  assert.equal(calls, 1);
  assert.equal(row.total, 2);
  assert.equal((await changeRow(db, 'counters', row, 1)).total, 9);
});
test('Forecast permits only selected city names, uses fixed NWS origin and returns reduced hourly data', async (t) => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    urls.push(url);
    assert.ok(url.startsWith('https://api.weather.gov/'));
    assert.equal(options.headers.Authorization, undefined);
    return Response.json({
      properties:
        urls.length === 1
          ? { gridId: 'SEW', gridX: 1, gridY: 2 }
          : {
              periods: [
                { startTime: '2027-01-01T00:00:00Z', temperature: 50, temperatureUnit: 'F', extra: 1 },
              ],
            },
    });
  });
  const res = {
    status(n) {
      this.code = n;
      return this;
    },
    json(x) {
      this.payload = x;
    },
    setHeader() {},
  };
  for (const city of ['__proto__', 'https://example.com', undefined, ['Seattle']]) {
    await handler({ method: 'GET', query: { city } }, res);
    assert.equal(res.code, 400);
  }
  assert.equal(urls.length, 0);
  await handler({ method: 'GET', query: { city: 'Seattle' } }, res);
  assert.equal(res.code, 200);
  assert.equal(urls.length, 2);
  assert.equal(res.payload.hours[0].temp, 50);
  assert.equal(res.payload.hours[0].extra, undefined);
});

test('only known dashboard views survive sign-in, including shared display', () => {
  for (const view of ['display', 'family', 'home']) {
    const path = '/home#' + view;
    assert.equal(returnRoute(path), path);
    assert.equal(returnRoute('/home/#' + view), path);
  }
  for (const path of ['/home#display?next=/apps/', '/home#other', '/home#display/extra'])
    assert.equal(returnRoute(path), '/apps/');
});

test('forecast coalesces concurrent misses and backs off after an upstream failure', async t => {
  let now = 10_000, calls = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    if (calls > 2) throw Error('offline');
    return Response.json({ properties: calls === 1
      ? { gridId: 'SEW', gridX: 1, gridY: 2 }
      : { periods: [{ startTime: '2027-01-01T00:00:00Z', temperature: 50, temperatureUnit: 'F' }] } });
  });
  async function request(extra = {}) {
    const headers = {};
    const res = {
      status(n) { this.code = n; return this; },
      setHeader(k, v) { headers[k] = v; },
      json() { return { code: this.code, headers }; },
    };
    return handler({ method: 'GET', query: { city: 'Bothell', ...extra } }, res);
  }
  assert.equal((await request({ noise: '1' })).code, 400);
  const burst = await Promise.all(Array.from({ length: 10 }, () => request()));
  assert.ok(burst.every(r => r.code === 200));
  now += 60_000;
  assert.match((await request()).headers['Cache-Control'], /s-maxage=1740/);
  assert.equal(calls, 2);
  now += 1800_000;
  assert.equal((await request()).code, 503);
  assert.deepEqual(await request(), { code: 429, headers: { 'Retry-After': '60' } });
  assert.equal(calls, 3);
  now += 60_000;
  assert.equal((await request()).code, 503);
  assert.equal(calls, 4);
});
