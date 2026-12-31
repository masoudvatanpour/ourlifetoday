import { Link } from 'react-router-dom';
import { House } from 'lucide-react';

export function Brand({ title = 'Our Life Today', home = false, onHome }) {
  const mark = (
    <>
      <span><House size={23} strokeWidth={2.3} aria-hidden /></span>
      {title}
    </>
  );
  if (!home) return <div className="brand">{mark}</div>;

  return (
    <Link className="brand" to="/apps/" replace aria-label={`${title} — All apps`}
      style={{ color: 'inherit', textDecoration: 'none', minHeight: 44 }}
      onClick={onHome}>
      {mark}
    </Link>
  );
}

export function AppGarden() {
  return (
    <svg viewBox="0 0 480 420" aria-hidden="true" className="garden">
      <circle cx="310" cy="154" r="84" fill="#f5cf72" />
      <path fill="#c4dcb9" d="M0 207Q89 159 249 240Q370 280 480 176V420H0Z"/>
      <path fill="#6ea182" d="M0 195Q129 322 344 226Q430 191 480 213V420H0Z"/>
      <g fill="#245945">
        <path d="M355 285q28-256 56 0M320 281q20-184 43 0M62 290q30-326 60 0"/>
        <circle cx="94" cy="275" r="42"/>
      </g>
      <path fill="#fef7dc" d="M141 304V191L199 136L259 191V304Z"/>
      <path fill="#e0af7b" d="M259 191H341V304H259Z"/>
      <path fill="#bb5d42" d="M129 194L199 126H288L354 194H250L199 145L150 194Z"/>
      <path fill="#172420" d="M183 304V251a16 16 0 0 1 32 0v53M277 222h17v32h-17zM307 222h17v32h-17z"/>
      <circle cx="199" cy="193" r="11" fill="#235c49"/>
      <path fill="#438062" d="M0 316Q188 248 480 304V420H0Z"/>
      <path fill="#174d3b" d="M0 384Q175 351 480 260V420H0Z"/>
      <path fill="#d6ed9c" d="M196 280Q310 307 193 337T175 420H28Q1 381 160 337T190 280"/>
      <path d="M66 119q11-6 20 6q8-14 19-13m8-22q10-3 15 6q6-10 13-9" fill="none" stroke="#245945" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  );
}
