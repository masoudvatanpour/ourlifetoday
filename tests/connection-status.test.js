import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expiryStatus, EXPIRY_WARNING_MS, connectionFields, activityStatus, quotaStatus, connectionDate, expiryCountdown, needsConnectionReview } from '../src/lib/connectionStatus.js';

test('connection expiry status never implies worker health',()=>{
  const now=Date.parse('2026-01-01T00:00:00Z');
  assert.equal(expiryStatus(new Date(now+EXPIRY_WARNING_MS+1).toISOString(),now).text,'Valid pairing');
  assert.equal(expiryStatus(new Date(now+EXPIRY_WARNING_MS).toISOString(),now).text,'Expires soon');
  assert.equal(expiryStatus(new Date(now).toISOString(),now).text,'Expired');
  assert.equal(expiryStatus(null,now).text,'Expiry unknown');
  assert.equal(expiryStatus('bad timestamp',now).text,'Expiry unknown');
});

test('connection center requests only allowed metadata and exact revocation targets',()=>{
  assert.equal(connectionFields.entries,'id,label,scopes,expires_at');
  for(const fields of Object.values(connectionFields))assert.doesNotMatch(fields,/fingerprint|token|secret/);
  const body=readFileSync('src/components/IntegrationOverview.jsx','utf8');
  assert.match(body,/select\('user_id'\).*maybeSingle/);
  assert.match(body,/select\('created_at'\)/);
  assert.doesNotMatch(body,/select\(['"]\*['"]\)/);
  assert.match(body,/delete\(\)\.eq\('id',connection\.id\)\.select\('id'\)/);
  assert.match(body,/eq\('expires_at',connection\.expires_at\)/);
  assert.match(body,/args:\{account:accountId,connection:connection\.id\}/);
  assert.match(body,/connection_meter_snapshot/);
  assert.match(body,/Quota and worker activity reporting unavailable/);
});

import { createHash } from 'node:crypto';
import { generateCredential,workerConnectionName,workerPermissions } from '../src/lib/connectionManagement.js';
import { returnRoute } from '../src/lib/returnRoute.js';
test('all four connection types have appropriate independent credentials and accurate display metadata',async()=>{
  for (const [kind,prefix] of [['entries','olt_'],['worker','olt_'],['widget','olt_widget_'],['mcp','olt_read_']]){
    const p=await generateCredential(kind);
    assert.match(p.token,new RegExp('^'+prefix+'[0-9a-f]{64}$'));
    assert.equal(p.fingerprint,createHash('sha256').update(p.token).digest('hex'));
  }
  const row={agent:'muse',app:{id:'reminders',title:'Reminders'}};
  assert.equal(workerConnectionName(row),'Muse · Reminders');
  assert.match(workerPermissions(row),/Legacy full-list/);
  assert.match(workerPermissions({...row,app:{id:'workout'},actions:true}),/propose actions/);
});
test('central Studio route keeps legacy links and removes duplicate setup mutations',()=>{
  for(const path of ['/admin/connections','/admin/token-generator','/studio/connections'])assert.equal(returnRoute(path),'/admin/connections');
  const app=readFileSync('src/App.jsx','utf8');
  assert.match(app,/path="\/admin\/connections" element=\{<Session page="connections"/);
  const connections=readFileSync('src/pages/Connections.jsx','utf8');
  assert.match(connections,/studio_access/);
  assert.ok(connections.indexOf("access!=='allowed'")<connections.indexOf('<IntegrationOverview'));
  const directory=readFileSync('src/pages/AllApps.jsx','utf8');
  assert.match(directory,/\/admin\/connections/);
  assert.doesNotMatch(directory,/Admin \/ Advanced/);
  assert.doesNotMatch(directory,/KeyRound/);
  for(const path of ['src/pages/Widgets.jsx','src/pages/Reminders.jsx','src/components/AgentPanel.jsx']){
    const source=readFileSync(path,'utf8');
    if(path==='src/pages/Reminders.jsx')assert.doesNotMatch(source,/\/admin\/connections|studio_access/);
    else assert.match(source,/\/admin\/connections#/);
    assert.doesNotMatch(source,/from\('(entry_connections|widget_connections|studio_mcp)'\)|change\('connect'|change\('disconnect'/);
  }
  const source=readFileSync('src/components/IntegrationOverview.jsx','utf8');
  assert.match(source,/\.insert\(payload\)/);
  assert.match(source,/generateCredential\(kind\)/);
  assert.match(source,/\.update\(\{label\}\)\.eq\('id',id\)/);
  assert.doesNotMatch(source,/\.upsert\(/);
});
test('reminder form separates date input and submit on narrow screens',()=>{
  const css=readFileSync('src/index.css','utf8');
  const source=readFileSync('src/pages/Reminders.jsx','utf8');
  assert.match(source,/reminder-add-form/);
  assert.match(css,/@media\(max-width:540px\)[\s\S]*?\.reminder-add-form \{ grid-template-columns:minmax\(0,1fr\) 44px;/);
  assert.match(css,/\.reminder-date \{ min-width:0;/);
  assert.match(css,/\.reminder-add-form input \{ min-width:0; width:100%;/);
  assert.match(css,/\.reminder-add-form > input \{ grid-column:1\/-1;/);
});

test('presence, seven-day expiry and quota thresholds display without assuming missing data is zero',()=>{
  const now=Date.parse('2026-12-21T00:00:00Z');
  assert.equal(EXPIRY_WARNING_MS,7*86400000);
  assert.equal(activityStatus(null,now).text,'Last activity not recorded');
  assert.equal(activityStatus(new Date(now-86400000).toISOString(),now).tone,'warning');
  assert.equal(activityStatus(new Date(now-1000).toISOString(),now).tone,'ok');
  assert.equal(quotaStatus(null),null);
  for(const [count,level] of [[49,null],[50,'50% · monitor usage'],[80,'80% · near cap'],[100,'100% · limit reached']]){
    assert.equal(quotaStatus({day_calls:count,day_cap:100,minute_calls:0,minute_cap:12}).level,level);
  }
});

test('review summary counts known issues and accepts epoch timestamps from refresh',()=>{
  const now=Date.parse('2026-01-01T00:00:00Z');
  const expiry=new Date(now+10*86400000).toISOString();
  assert.notEqual(connectionDate(now),'Not recorded');
  assert.equal(connectionDate(now),connectionDate(new Date(now).toISOString()));
  assert.equal(connectionDate(null),'Not recorded');
  assert.equal(connectionDate('invalid'),'Not recorded');
  assert.equal(expiryCountdown(expiry,now),'10d left');
  assert.equal(expiryCountdown(new Date(now+5*60000).toISOString(),now),'5m left');
  assert.equal(expiryCountdown(new Date(now).toISOString(),now),null);
  const quota={day_calls:1,day_cap:100,minute_calls:1,minute_cap:12};
  assert.equal(needsConnectionReview(expiry,new Date(now-1000).toISOString(),quota,now),false);
  assert.equal(needsConnectionReview(expiry,null,null,now),false);
  assert.equal(needsConnectionReview(new Date(now+86400000).toISOString(),null,quota,now),true);
  assert.equal(needsConnectionReview(expiry,new Date(now-86400000).toISOString(),quota,now),true);
  assert.equal(needsConnectionReview(expiry,null,{...quota,minute_calls:12},now),true);
  assert.equal(quotaStatus({...quota,minute_cap:0}),null);
  assert.equal(quotaStatus({...quota,minute_calls:undefined}),null);
});

test('connection card renders a readable review with collapsed management and honest unknowns',async()=>{
  const {createServer}=await import('vite');
  const {createElement}=await import('react');
  const {renderToStaticMarkup}=await import('react-dom/server');
  const vite=await createServer({server:{middlewareMode:true},appType:'custom'});
  try {
    const {ConnectionRow}=await vite.ssrLoadModule('/src/components/IntegrationOverview.jsx');
    const now=Date.parse('2026-01-01T00:00:00Z');
    const props={name:'Synthetic client',expires:new Date(now+86400000).toISOString(),now,permission:'May add only',scopes:['Reminders','Family Goals'],onRename:()=>{},onDisconnect:()=>{}};
    const card=renderToStaticMarkup(createElement(ConnectionRow,{...props,meter:{day_calls:80,day_cap:100,minute_calls:3,minute_cap:12,last_used:new Date(now-86400000).toISOString()}}));
    assert.match(card,/<h3>Synthetic client<\/h3>/);
    assert.match(card,/Expires soon/);
    assert.match(card,/aria-label="May add only"><li>Reminders<\/li><li>Family Goals<\/li>/);
    assert.match(card,/No activity for 24\+ hours/);
    assert.match(card,/value="80" max="100" aria-label="Daily requests for Synthetic client"/);
    assert.match(card,/20 left today/);
    assert.match(card,/80% · near cap/);
    assert.match(card,/<details class="connection-manage"><summary aria-label="Manage Synthetic client">[\s\S]*Rename connection[\s\S]*Revoke access<\/button>[\s\S]*<\/details>/);
    const unknown=renderToStaticMarkup(createElement(ConnectionRow,{...props,expires:null}));
    assert.match(unknown,/Expiry unknown/);
    assert.match(unknown,/Usage unavailable/);
    assert.doesNotMatch(unknown,/NaN|<progress|0 left today|Recent authenticated request/);
  } finally {await vite.close();}
});

test('admins only get assigned tiles and the manager editor opens on demand',()=>{
  const page=readFileSync('src/pages/Connections.jsx','utf8');
  assert.match(page,/owner \? <>[\s\S]*<StudioTeam[\s\S]*<IntegrationOverview[\s\S]*: <ManagedConnections member=/);
  assert.doesNotMatch(page,/Signing out keeps|These connections use/);
  const team=readFileSync('src/components/StudioTeam.jsx','utf8');
  assert.match(team,/<table className="team-table"/);
  assert.match(team,/\(adding\|\|editing\)&&<form/);
  assert.match(team,/<select value=""/);
  assert.doesNotMatch(team,/type="checkbox"/);
});
