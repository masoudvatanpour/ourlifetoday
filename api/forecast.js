import { cities } from '../src/pages/home/model.js';

async function nws(path, signal) {
  const res = await fetch('https://api.weather.gov/' + path, {
    signal,
    redirect: 'error',
    headers: {
      'User-Agent': 'OurLifeToday/1.0 (https://ourlifetoday.com)',
      Accept: 'application/geo+json',
    },
  });
  if (!res.ok) throw Error('Forecast unavailable');
  return (await res.json()).properties;
}
export async function forecast(city, signal) {
  const point = await nws('points/' + cities[city].join(','), signal);
  const grid = point.gridId + '/' + point.gridX + ',' + point.gridY;
  if (!/^[A-Z]{3}\/\d{1,4},\d{1,4}$/.test(grid)) throw Error('Unknown grid');
  const report = await nws('gridpoints/' + grid + '/forecast/hourly', signal);
  const hours = report.periods
    .filter(
      (p) =>
        Number.isFinite(p.temperature) &&
        p.temperatureUnit === 'F' &&
        Number.isFinite(Date.parse(p.startTime)),
    )
    .slice(0, 168)
    .map((p) => ({
      time: p.startTime,
      temp: p.temperature,
      day: p.isDaytime,
      sky: String(p.shortForecast || '').slice(0, 100),
      rain: p.probabilityOfPrecipitation?.value ?? null,
      wind: p.windSpeed,
    }));
  if (!hours.length) throw Error('No hourly forecast');
  return { hours, updated: report.updateTime };
}
// One slot per allowlisted city per warm instance. Coalesce concurrent misses
// and limit upstream retries even when a CDN miss occurs during an outage.
const cache = new Map();
const freshness = 1800;
export default async function handler(req, res) {
  const city = req.query?.city;
  if (req.method !== 'GET' || typeof city !== 'string' || !Object.hasOwn(cities, city)
      || Object.keys(req.query).length !== 1)
    return res.status(400).json({ error: 'Choose a listed city' });
  const now = Date.now();
  let entry = cache.get(city);
  if (entry?.retryAt > now) {
    res.setHeader('Retry-After', String(Math.ceil((entry.retryAt - now) / 1000)));
    return res.status(429).json({ error: 'Forecast temporarily paused' });
  }
  if (!entry || !(entry.expires > now)) {
    entry = { expires: now + freshness * 1000, result: forecast(city, AbortSignal.timeout(9500)) };
    cache.set(city, entry);
  }
  try {
    const result = await entry.result;
    const ttl = Math.max(0, Math.floor((entry.expires - Date.now()) / 1000));
    res.setHeader('Cache-Control', `public, max-age=${Math.min(300, ttl)}, s-maxage=${ttl}, stale-while-revalidate=300`);
    return res.status(200).json(result);
  } catch {
    cache.set(city, { retryAt: Date.now() + 60_000 });
    res.setHeader('Retry-After', '60');
    return res.status(503).json({ error: 'Forecast unavailable' });
  }
}
