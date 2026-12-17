export function Brand() {
  return <div className="olt-brand"><img src="/star.svg" width="43" height="43" alt="" /><div><span>Our Life Today</span><small>THE LITTLE WINS CLUB</small></div></div>;
}

export function StarGarden() {
  return (
    <svg className="olt-garden" viewBox="0 0 450 350" aria-hidden="true">
      <defs>
        <pattern id="garden-dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.2" fill="#665183" opacity=".22" /></pattern>
      </defs>
      <circle cx="225" cy="172" r="143" fill="#eeebfb" />
      <circle cx="225" cy="172" r="143" fill="url(#garden-dots)" />
      <path d="M45 222c-7-35 67-91 171-125s195-34 208-3-63 92-167 126S52 257 45 222Z" stroke="#ad93dd" strokeWidth="2" fill="none" strokeDasharray="4 8" />
      <g transform="translate(82 71) rotate(-13 38 48)"><rect width="77" height="96" rx="22" fill="#bcecd5" stroke="#3e2c5c" strokeWidth="3"/><path d="M23 48l12 13 23-27" stroke="#3e2c5c" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round"/></g>
      <g transform="translate(306 173) rotate(14 40 48)"><rect width="77" height="96" rx="22" fill="#ffc5ad" stroke="#3e2c5c" strokeWidth="3"/><path d="M24 36h29m-29 13h23m-23 13h16" stroke="#3e2c5c" strokeWidth="5" strokeLinecap="round"/></g>
      <g transform="translate(146 85) rotate(8 80 80)">
        <path d="M80 4c5 0 8 6 11 13l17 37 42 4c13 1 17 10 7 19l-31 28 10 41c3 12-5 17-16 11l-40-23-38 23c-11 7-19 2-16-11l9-40L4 77c-9-9-5-18 8-19l40-4 17-38c3-7 6-12 11-12Z" fill="#ffde79" stroke="#3e2c5c" strokeWidth="4" strokeLinejoin="round"/>
        <ellipse cx="52" cy="101" rx="9" ry="5" fill="#f39b82"/><ellipse cx="108" cy="101" rx="9" ry="5" fill="#f39b82"/>
        <path d="M62 84v3m36-3v3m-24 13q6 8 13 0" fill="none" stroke="#3e2c5c" strokeWidth="4.5" strokeLinecap="round"/>
      </g>
      <circle cx="79" cy="249" r="9" fill="#fcbdab"/><circle cx="348" cy="72" r="10" fill="#bcecd5"/><circle cx="394" cy="135" r="5" fill="#f1c960"/>
      <path d="M108 242v24m-12-12h24m226-158v26m-13-13h26m-81 166v30m-15-15h30" fill="none" stroke="#6d5199" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
