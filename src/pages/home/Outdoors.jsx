import { useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  CloudMoon,
  Sun,
  Moon,
  Snowflake,
  Sunrise,
  Sunset,
  MapPin,
  Droplets,
  Wind,
  Trash2,
  Recycle,
  Leaf,
} from 'lucide-react';
import { addDays, formatShort, today } from '../../lib/dateUtils';
import { dayOfYear, daysInYear } from '../../lib/yearlyGoals';
import { cities, pacific, clock, hour, monthCells, sunlight, nextPickup, dayName } from './model';

function Horizon({ night }) {
  return (
    <svg
      className="hd-scene"
      aria-hidden="true"
      viewBox="0 0 700 280"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id="hd-sky" x2=".25" y2="1">
          <stop stopColor={night ? '#192549' : '#346aa1'} />
          <stop offset=".45" stopColor={night ? '#5a679d' : '#8fc4dc'} />
          <stop offset=".72" stopColor={night ? '#c58d9b' : '#ffd19b'} />
        </linearGradient>
        <linearGradient id="hd-water" x2="0" y2="1">
          <stop stopColor="#d9c9b7" />
          <stop offset="1" stopColor="#4676a3" />
        </linearGradient>
        <linearGradient id="hd-shade">
          <stop stopColor="#071e3b" stopOpacity=".86" />
          <stop offset=".75" stopColor="#08254a" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="hd-glow">
          <stop stopColor="#ffe5ae" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff1c5" stopOpacity="0" />
        </radialGradient>
        <path id="hd-tree" d="M0 0l-5 17 3-1-7 15 4-1-8 17 6-2-10 17H17L7 45l6 2-8-17 4 1-7-15 3 1Z" />
      </defs>
      <path fill="url(#hd-sky)" d="M0 0h700v280H0z" />
      {night &&
        Array.from({ length: 55 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 103) % 700}
            cy={(i * i * 13) % 124}
            r={i % 3 === 0 ? 1 : 0.55}
            fill="#fff"
            opacity=".75"
          />
        ))}
      <circle cx="484" cy="90" r="115" fill="url(#hd-glow)" />
      <circle cx="484" cy="90" r="29" fill={night ? '#fffef4' : '#fff2bc'} />
      <path
        fill="#ffffff"
        opacity=".3"
        d="M297 94l51-5 27 1 24-5 43 7-90 5zm220-33 40-4 30-6 64 8-72 4z"
      />
      <path fill="#8994b0" d="M0 190L228 120l70 26 53-22 46 22 80-17 36 8 77-27 110 39v76H0Z" />
      <path
        fill="#586e91"
        d="M0 173l270-18 28-12 41 7 58-22 22 5 53 32 95-49 15-2 33-28 24 20 61 14v92H0Z"
      />
      <path
        fill="#f8dad1"
        d="M523 139l44-23 15-2 33-28 24 20 41 10-44-5-15-9 7 14-16-12-27 27 8-15-18 7-1-4zm-179 11 53-22 22 5 19 12-26-8-13 4 4-7-21 8 6-6z"
      />
      <path fill="#33597b" d="M0 124l192 9 74 29 84 10 40 17 50 7 57-8 66-32 26-3 75-28 36 1v110H0Z" />
      <path fill="url(#hd-water)" d="M0 196h700v84H0z" />
      {Array.from({ length: 48 }, (_, i) => (
        <path
          key={i}
          d={'M' + (430 + ((i * 71) % 102)) + ' ' + (199 + ((i * 7) % 77)) + 'h' + ((i * 29) % 45)}
          stroke="#fff1cd"
          opacity={0.2 + (i % 5) * 0.11}
          strokeWidth="1.4"
        />
      ))}
      <path fill="#214366" d="M0 138l168 36 45 22 175 17-226 11L0 210zm700 26-76 22-78 26 154 5z" />
      {[0, 1, 2].map((j) => (
        <g key={j} fill={['#23486a', '#143452', '#0c253d'][j]}>
          {Array.from({ length: 42 }, (_, i) => {
            const x = 300 + i * 10 + j * 29,
              base = 246 + j * 25 - (x - 480) * 0.23;
            const scale =
              0.08 + Math.pow(Math.abs(x - 475) / 225, 2) * (0.4 + ((i * 47) % 37) / 38) + j * 0.13;
            return (
              <use
                key={i}
                href="#hd-tree"
                transform={'translate(' + x + ',' + (base - scale * 60) + ') scale(' + scale + ')'}
              />
            );
          })}
          <path d={'M300 ' + (286 + j * 25) + 'l400-92v106H300Z'} />
        </g>
      ))}
      <path fill="url(#hd-shade)" d="M0 0h700v280H0z" />
    </svg>
  );
}
export function TimeCard({ now, day, city }) {
  const solar = city ? sunlight(day, city) : null;
  const night = solar ? now < solar.rise || now > solar.set : hour(now) < 7 || hour(now) >= 19;
  return (
    <div className="hd-time">
      <Horizon night={night} />
      <div className="hd-stamp">
        <span>{pacific(now, { weekday: 'long', month: 'long', day: 'numeric' })}</span>
        <div>
          {pacific(now, { hour: 'numeric', minute: '2-digit', hour12: true }).split(/\s/)[0]}
          <span>{hour(now) < 12 ? 'AM' : 'PM'}</span>
        </div>
        <span>Pacific Time</span>
      </div>
      {solar && (
        <div className="hd-solar">
          <span>
            <Sunrise />
            <span className="sr-only">Sunrise</span> {clock(solar.rise)}
          </span>
          <span>
            <Sunset />
            <span className="sr-only">Sunset</span> {clock(solar.set)}
          </span>
        </div>
      )}
    </div>
  );
}
function WeatherIcon({ period: p, size = 24 }) {
  const s = p.sky;
  const Icon = /thunder/i.test(s)
    ? CloudLightning
    : /snow|ice|sleet/i.test(s)
      ? Snowflake
      : /rain|shower|drizzle/i.test(s)
        ? CloudRain
        : /fog|haze/i.test(s)
          ? CloudFog
          : /partly|mostly sunny/i.test(s)
            ? p.day
              ? CloudSun
              : CloudMoon
            : /cloud|overcast/i.test(s)
              ? Cloud
              : p.day
                ? Sun
                : Moon;
  return (
    <Icon
      aria-hidden="true"
      size={size}
      color={[Sun, CloudSun].includes(Icon) ? 'var(--gold)' : 'var(--blue)'}
      strokeWidth={1.8}
    />
  );
}
export function CityPicker({ city, save }) {
  return (
    <label className="hd-city">
      <MapPin size={17} />
      <select aria-label="Forecast city" value={city} onChange={(e) => save({ city: e.target.value })}>
        <option value="">Choose city</option>
        {Object.keys(cities).map((name) => (
          <option key={name}>{name}</option>
        ))}
      </select>
    </label>
  );
}
export function Setup(props) {
  return (
    <div className="hd-setup">
      <CloudSun size={46} color="var(--gold)" />
      <b>Local forecast & daylight</b>
      <CityPicker {...props} />
      <p>
        Saved on this device. OLT requests the city forecast from the National Weather Service. No GPS.
      </p>
    </div>
  );
}
export function Weather({ data, now, city, save }) {
  const [weekly, setWeekly] = useState(false);
  const hours = data.hours.filter((p) => Date.parse(p.time) + 3600000 > now);
  const p = hours[0];
  if (!p || Date.parse(p.time) > +now + 3600000) return <p>Current forecast unavailable.</p>;
  const days = Object.values(
    hours.reduce((groups, h) => {
      const date = today(new Date(h.time));
      (groups[date] ??= []).push(h);
      return groups;
    }, {}),
  )
    .slice(0, 6)
    .map((rows) => {
      const peak = rows.reduce((a, b) => (a.temp > b.temp ? a : b));
      return {
        ...peak,
        low: Math.min(...rows.map((h) => h.temp)),
        rain: Math.max(-1, ...rows.map((h) => h.rain ?? -1)),
      };
    });
  const line = weekly ? days : hours.slice(0, 6);
  const temps = line.map((h) => h.temp),
    min = Math.min(...temps),
    max = Math.max(...temps);
  const points = line.map((h, i) => [
    (600 * (i + 0.5)) / line.length,
    48 - (36 * (h.temp - min)) / Math.max(max - min, 3),
  ]);
  const path = points
    .map(([x, y], i) =>
      i
        ? 'C' +
          (points[i - 1][0] + x) / 2 +
          ' ' +
          points[i - 1][1] +
          ' ' +
          (points[i - 1][0] + x) / 2 +
          ' ' +
          y +
          ' ' +
          x +
          ' ' +
          y
        : 'M' + x + ' ' + y,
    )
    .join(' ');
  return (
    <div className="hd-weather">
      <div className="hd-align">
        <CityPicker city={city} save={save} />
        <div className="hd-switch">
          {['Hourly', 'Daily'].map((s, i) => (
            <button key={s} aria-pressed={!!i === weekly} onClick={() => setWeekly(!!i)}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="hd-now">
        <WeatherIcon period={p} size={45} />
        <strong>{p.temp}°F</strong>
        <div>
          <b>{p.sky}</b>
          <div className="hd-micro">
            {p.rain != null && (
              <>
                <Droplets size={14} /> {p.rain}%
              </>
            )}{' '}
            <Wind size={15} /> {p.wind}
          </div>
        </div>
      </div>
      <div className="hd-points">
        {line.map((h) => (
          <div key={h.time}>
            <span>
              {weekly
                ? dayName(today(new Date(h.time)))
                : pacific(h.time, { hour: 'numeric' }).replace(/\s/, '').toLowerCase()}
            </span>
            <WeatherIcon period={h} size={20} />
            <b>{h.temp}°</b>
            {weekly && <span>{h.low}°</span>}
            <span className="sr-only">{h.sky}</span>
          </div>
        ))}
      </div>
      <svg viewBox="0 0 600 64" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="hd-blue" x2="0" y2="1">
            <stop stopColor="#488cfb" stopOpacity=".32" />
            <stop offset="1" stopColor="#488cfb" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d={path + ' L' + points.at(-1)[0] + ' 64 L' + points[0][0] + ' 64Z'}
          fill="url(#hd-blue)"
        />
        <path
          d={path}
          fill="none"
          stroke="var(--blue)"
          strokeWidth="2.25"
          vectorEffect="non-scaling-stroke"
        />
        {points.map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="4.7"
            fill="var(--card)"
            stroke="var(--blue)"
            strokeWidth="2.5"
          />
        ))}
      </svg>
      <div className="hd-micro">
        NWS forecast · {weekly ? 'Daily range from now' : 'Hourly temperatures'}
        {data.updated && ' · ' + clock(data.updated)}
      </div>
    </div>
  );
}
export function Calendar({ day }) {
  const [offset, set] = useState(0);
  const { first, cells } = monthCells(day, offset);
  return (
    <>
      <div className="hd-align">
        <button onClick={() => set(0)} title="Current month">
          <b>{pacific(first + 'T12:00Z', { month: 'long', year: 'numeric' })}</b>
        </button>
        <div>
          <button aria-label="Previous month" onClick={() => set(offset - 1)}>
            ‹
          </button>
          <button aria-label="Next month" onClick={() => set(offset + 1)}>
            ›
          </button>
        </div>
      </div>
      <div className="hd-month">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((s) => (
          <b key={s}>{s}</b>
        ))}
        {cells.map((v, i) => (
          <span key={i} aria-current={v === day ? 'date' : undefined}>
            {v && +v.slice(-2)}
          </span>
        ))}
      </div>
    </>
  );
}
export function Daylight({ day, city, now }) {
  const { rise, set, minutes } = sunlight(day, city);
  const t = Math.min(1, Math.max(0, (now - rise) / (set - rise)));
  return (
    <div className="hd-sun">
      <strong>
        {Math.floor(minutes / 60)}h {minutes % 60}m
      </strong>
      <p>{city} · Approx. daylight</p>
      <svg viewBox="0 0 260 100" aria-hidden="true">
        <path
          d="M12 88Q130 -64 248 88"
          stroke="var(--line)"
          strokeWidth="3"
          strokeDasharray="5 4"
          fill="none"
        />
        <path
          d="M12 88Q130 -64 248 88"
          stroke="var(--gold)"
          strokeWidth="3"
          pathLength="1"
          strokeDasharray={t + ' 1'}
          fill="none"
        />
        <circle cx={12 + 236 * t} cy={88 - 304 * t * (1 - t)} r="9" fill="var(--gold)" />
      </svg>
      <div className="hd-align">
        <span>Rise {clock(rise)}</span>
        <span>Set {clock(set)}</span>
      </div>
    </div>
  );
}
export function Year({ day }) {
  const year = +day.slice(0, 4),
    n = dayOfYear(day),
    length = daysInYear(year);
  return (
    <div className="hd-year">
      <strong>Day {n}</strong> of {length}
      <div aria-hidden="true">
        {Array.from({ length }, (_, i) => (
          <i key={i} className={i < n ? 'elapsed' : ''} />
        ))}
      </div>
      {length - n} days left in {year}
    </div>
  );
}
export function Bins({ day, bins = {}, save }) {
  return (
    <>
      {['Garbage', 'Recycling', 'Yard waste'].map((name, i) => {
        const Icon = [Trash2, Recycle, Leaf][i],
          date = nextPickup(day, bins[i]);
        return (
          <div key={name} className="hd-row">
            <Icon size={20} />
            <div>
              <b>{name}</b>
              <p>
                {date === day
                  ? 'Today'
                  : date === addDays(day, 1)
                    ? 'Tomorrow'
                    : date
                      ? formatShort(date)
                      : 'Not set'}
              </p>
            </div>
            <select
              aria-label={name + ' collection day'}
              value={date ? bins[i] : ''}
              onChange={(e) =>
                save({ bins: { ...bins, [i]: e.target.value === '' ? null : +e.target.value } })
              }
            >
              <option value="">Off</option>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((s, j) => (
                <option key={s} value={j}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      <p className="hd-micro">Weekly schedule on this device</p>
    </>
  );
}
