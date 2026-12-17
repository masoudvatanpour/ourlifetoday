export function Brand() {
  return <div className="olt-brand"><img src="/star.svg" width="43" height="43" alt="" /><div><span>Our Life Today</span><small>FAMILY · WORK · PLAY</small></div></div>;
}

export function AppGarden() {
  return (
    <svg className="olt-garden" viewBox="0 0 450 350" aria-hidden="true">
      <defs>
        <pattern id="garden-dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.2" fill="#665183" opacity=".22" /></pattern>
      </defs>
      <circle cx="225" cy="172" r="143" fill="#eeebfb" />
      <circle cx="225" cy="172" r="143" fill="url(#garden-dots)" />
      <path d="M45 222c-7-35 67-91 171-125s195-34 208-3-63 92-167 126S52 257 45 222Z" stroke="#ad93dd" strokeWidth="2" fill="none" strokeDasharray="4 8" />
      <g stroke="#3e2c5c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(73 49) rotate(-12 40 40)">
          <rect width="80" height="80" rx="22" fill="#bcecd5" />
          <path d="M18 37 40 18l22 19v24H18Z" fill="#fffdf6" />
          <path d="M14 39 40 15l26 24" fill="none" strokeWidth="5" />
          <path d="M33 61V45h14v16" fill="#ffb9a0" />
        </g>
        <g transform="translate(298 50) rotate(12 40 40)">
          <rect width="80" height="80" rx="22" fill="#aecffb" />
          <path d="M30 29v-6q0-4 4-4h12q4 0 4 4v6" fill="none" />
          <rect x="15" y="28" width="50" height="32" rx="6" fill="#fffdf6" />
          <path d="M15 39q25 12 50 0" fill="none" />
          <rect x="36" y="40" width="8" height="9" rx="2" fill="#ffde79" />
        </g>
        <g transform="translate(78 214) rotate(10 40 40)">
          <rect width="80" height="80" rx="22" fill="#ffbea4" />
          <path d="M40 26H27q-9 0-12 12l-3 15q0 13 12 6l9-9h14l9 9q12 7 12-6l-3-15q-3-12-12-12Z" fill="#fffdf6" />
          <path d="M22 38h11m-5.5-5.5v11" strokeWidth="4" />
          <circle cx="50" cy="40" r="3.5" fill="#ac8fef" /><circle cx="58" cy="34" r="3.5" fill="#bcecd5" />
        </g>
        <g transform="translate(292 214) rotate(-10 40 40)">
          <rect width="80" height="80" rx="22" fill="#f6c5df" />
          <path d="M40 28Q30 21 15 23v33q15-2 25 5 10-7 25-5V23q-15-2-25 5Zm0 0v33" fill="#fffdf6" />
          <path d="m22 34 10 2m-10 7 10 2m16-9 10-2m-10 11 10-2" fill="none" strokeWidth="2.5" />
        </g>
      </g>
      <g transform="translate(146 85) rotate(8 80 80)">
        <path d="M80 4c5 0 8 6 11 13l17 37 42 4c13 1 17 10 7 19l-31 28 10 41c3 12-5 17-16 11l-40-23-38 23c-11 7-19 2-16-11l9-40L4 77c-9-9-5-18 8-19l40-4 17-38c3-7 6-12 11-12Z" fill="#ffde79" stroke="#3e2c5c" strokeWidth="4" strokeLinejoin="round"/>
        <ellipse cx="52" cy="101" rx="9" ry="5" fill="#f39b82"/><ellipse cx="108" cy="101" rx="9" ry="5" fill="#f39b82"/>
        <path d="M62 84v3m36-3v3m-24 13q6 8 13 0" fill="none" stroke="#3e2c5c" strokeWidth="4.5" strokeLinecap="round"/>
      </g>
      <circle cx="60" cy="188" r="7" fill="#fcbdab"/><circle cx="390" cy="175" r="8" fill="#98dbc1"/><circle cx="185" cy="50" r="5" fill="#f1bd43"/>
      <path d="M225 266v24m-12-12h24m23-238v26m-13-13h26" fill="none" stroke="#6d5199" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
