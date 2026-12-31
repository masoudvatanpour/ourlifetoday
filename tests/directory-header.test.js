import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const page = read('src/pages/AllApps.jsx');
const header = read('src/components/DirectoryHeader.jsx');

test('directory menu preserves category and Ask eligibility checks', () => {
  assert.match(page, /if \(studioApps\.length\) filters\.push\(\['Studio'/);
  assert.match(page, /adminApps=\{adminApps\}/);
  assert.match(header, /user && adminApps.length>0/);
  assert.doesNotMatch(page, /apps: adminApps/);
  assert.match(page, /\/admin\/connections/);
  assert.doesNotMatch(header, /AgentPanel/);
  assert.match(page, /user && !sessionError && !sessionLoading && studio\.length > 0 &&\s*<div className="assistant-space">\s*<div className="assistant-dock">\s*<AgentPanel app=\{directory\} \/>\s*\{studio\.some/);
  assert.match(read('public/workout/index.html'), /class="assistant-dock" id="workout-agent"/);
  const menu = header.slice(header.indexOf('<nav id={menuId}'), header.indexOf('</nav>'));
  assert.ok(menu.includes('<Link className="directory-category" to="/login">Sign in</Link>'));
  assert.doesNotMatch(header.slice(0, header.indexOf('<nav id={menuId}')), /<NotificationBell|<SignOut|to="\/login"/);
});

test('directory menu keeps native navigation buttons, disclosure state and sign-out together', () => {
  assert.match(header, /aria-expanded=\{open\} aria-controls=\{menuId\}/);
  assert.match(header, /<nav id=\{menuId\}[^>]+hidden=\{!open\}/);
  assert.match(header, /aria-pressed=\{label === current\}/);
  assert.match(header, /\{user && <div className="directory-menu-account">[\s\S]*?<SignOut \/>/);
  assert.match(header, /event\.key !== 'Escape'/);
  for (const event of ['pointerdown','focusin','keydown']) {
    assert.ok(header.includes("document.addEventListener('" + event + "'"));
    assert.ok(header.includes("document.removeEventListener('" + event + "'"));
  }
  assert.match(header, /trigger\.current\?\.focus\(\)/);
  assert.doesNotMatch(page, /<SignOut/);
});

test('Floating Ask uses the existing dialog, has a name, and does not send on launch', () => {
  const agent = read('src/components/AgentPanel.jsx');
  assert.match(agent, /<Sparkles size=\{20\} aria-hidden\/> Ask/);
  assert.match(agent, /aria-label="Ask an agent" aria-haspopup="dialog"/);
  assert.match(agent, /onClick=\{\(\) => \{ setOpen\(true\); dialog\.current\.showModal\(\); \}\}/);
  assert.match(read('src/components/DirectoryHeader.css'), /min-height: 44px/);
});

test('user-facing names match the three directory sections',async()=>{
  const {groupLabels}=await import('../src/lib/directoryCatalog.js');
  assert.deepEqual(groupLabels,{'My apps':'Family Apps','Kids & family':'Kids Apps',Studio:'My Studio'});
  assert.match(header,/adminApps.map/);
});
