import { cities } from '../src/pages/home/model.js';

async function nws(path, signal) {
  const res = await fetch('https://api.weather.gov/' + path, {
    signal,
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
export default async function handler(req, res) {
  const city = req.query.city;
  if (req.method !== 'GET' || typeof city !== 'string' || !Object.hasOwn(cities, city))
    return res.status(400).json({ error: 'Choose a listed city' });
  try {
    const result = await forecast(city, AbortSignal.timeout(9500));
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=300');
    return res.status(200).json(result);
  } catch {
    return res.status(503).json({ error: 'Forecast unavailable' });
  }
}
