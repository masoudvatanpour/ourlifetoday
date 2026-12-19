import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import { workout, directory, promptFor } from '../src/lib/agentApps.js';
import { PGlite } from '@electric-sql/pglite';
import { createWorker, fingerprint, processOne } from '../scripts/agent/worker.js';

const token = () => 'olt_' + randomBytes(32).toString('hex');
test('worker sends the token only in the header and refuses redirects', async () => {
  const env = { OLT_AGENT_TOKEN: token(), OLT_SUPABASE_URL: 'https://abc.supabase.co', OLT_PUBLISHABLE_KEY: 'sb_publishable_test' };
  assert.throws(() => createWorker({ ...env, OLT_SUPABASE_URL: 'http://other' }));
  const call = createWorker(env, async (url, options) => {
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers['x-agent-token'], env.OLT_AGENT_TOKEN);
    assert.equal(options.body, '{"op":"claim","args":{}}');
    assert.equal(url, 'https://abc.supabase.co/rest/v1/rpc/agent_worker');
    return Response.json(null);
  });
  assert.equal(await call('claim'), null);
});

test('Postgres enforces RLS, pairing, leases, action consent, expiry and revocation', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const alice = randomUUID(), bob = randomUUID(), a = token(), b = token(), m = token();
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${alice}'), ('${bob}');
    create function auth.uid() returns uuid language sql as
      $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
    grant usage on schema auth to authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/202612170001_agent_bridge.sql','utf8'));
  const query = async (sql, params = []) => (await db.query(sql,params)).rows;
  async function account(uid, op, args = {}, app = 'workout', agent = 'codex') {
    await db.exec("reset role; set role authenticated; set test.uid = '" + uid + "'");
    return (await query('select agent_account($1,$2,$3,$4) as r',[op,app,agent,{account:uid,...args}]))[0].r;
  }
  async function worker(secret, op, args = {}) {
    await db.exec("reset role; set role anon; set request.headers = '" + JSON.stringify({'x-agent-token':secret}) + "'");
    return (await query('select agent_worker($1,$2) as r',[op,args]))[0].r;
  }
  await assert.rejects(account(bob,'status',{account:alice}), /sign in required/);
  await account(alice,'connect',{ fingerprint:fingerprint(a), actions:true });
  await account(alice,'connect',{ fingerprint:fingerprint(m) },'workout','muse');
  await account(bob,'connect',{ fingerprint:fingerprint(b) });
  const connection = (await account(alice,'status')).id;
  const id = await account(alice,'ask',{connection, question:'What is Rx?', context:'Step ups'});
  assert.deepEqual(await query('select id from agent_requests'), [{id}]);
  await assert.rejects(query('select lease from agent_requests'), /permission denied/);
  await assert.rejects(query('select * from agent_private.connections'), /permission denied/);
  await assert.rejects(query('delete from agent_requests'), /permission denied/);
  await assert.rejects(account(bob,'disconnect',{connection}), /connection changed/);
  assert.deepEqual(await query('select id from agent_requests'), []);
  await assert.rejects(worker(token(),'claim'),/unauthorized/);
  await assert.rejects(query('select id from agent_requests'),/permission denied/);
  await assert.rejects(query("select agent_account('status','workout','codex','{}')"),/permission denied/);
  assert.equal(await worker(b,'claim'),null);
  assert.equal(await worker(m,'claim'),null);
  const job = await worker(a,'claim');
  assert.equal(job.context,'Step ups');
  assert.equal(await worker(a,'claim'),null);
  const reply = {id,lease:job.lease,answer:'Prescribed'};
  await assert.rejects(worker(b,'reply',reply),/stale/);
  await assert.rejects(worker(a,'reply',{...reply,action:'open_goals'}),/denied/);
  await db.exec("reset role; update agent_requests set leased_until = now() - interval '1 minute'");
  const next = await worker(a,'claim');
  await assert.rejects(worker(a,'reply',reply),/stale/);
  await worker(a,'reply',{...reply,lease:next.lease});
  await assert.rejects(worker(a,'reply',{...reply,lease:next.lease}),/stale/);
  const suggestion = {action:'show_today',answer:'View today'};
  await assert.rejects(worker(m,'suggest',suggestion),/denied/);
  const sid = await worker(a,'suggest',suggestion);
  const decision = {connection,id:sid,decision:'accepted'};
  await account(alice,'decide',decision);
  await assert.rejects(account(alice,'decide',decision),/stale/);
  assert.equal(await worker(a,'receipt',{id:sid}),'accepted');
  await account(alice,'disconnect',{connection});
  assert.deepEqual(await query('select id from agent_requests'), []);
  await assert.rejects(worker(a,'claim'),/unauthorized/);
  const other = (await account(bob,'status')).id;
  await account(bob,"ask",{connection:other,question:"First message"});
  await db.exec("reset role; update agent_private.usage set submissions = 30");
  await assert.rejects(account(bob,'ask',{connection:other, question:'Limit?'}), /daily limit/);
  await db.exec("reset role; update agent_private.connections set expires_at = now()");
  await assert.rejects(worker(b,'claim'),/unauthorized/);
});


test('only opt-in, allowlisted fields and actions reach the panel', () => {
  const app = workout({date:'2026-12-17', token:'secret',parts:[{movements:[
    {name:'Step ups', url:'secret', scaled:{name:'Boxes',secret:'secret'}}
  ]}]}, () => {}, () => true);
  assert.match(app.context,/Step ups/);
  assert.doesNotMatch(app.context,/secret/);
  assert.doesNotMatch(directory.context,/https/);
  assert.equal(promptFor(app,' Hi ',false),'Hi');
  assert.match(promptFor(app,' Hi ',true),/Boxes/);
  assert.equal(app.actions.open_goals,undefined);
});

test('one scheduled run binds the reply to the claim, without passing the lease to the responder', async () => {
  const calls = [];
  const call = async (op, args) => {
    calls.push({op,args});
    return { id:'job', lease:'lease', question:'hi', actions:false };
  };
  assert.equal(await processOne(call, async input => {
    assert.deepEqual(input,{question:'hi',actions:false});
    return { id:'other', lease:'other', answer:'hello' };
  }), 'replied');
  assert.deepEqual(calls[1].args,{id:'job',lease:'lease',answer:'hello',action:undefined});
  assert.equal(await processOne(async () => null, assert.fail), 'idle');
  await assert.rejects(processOne(call, async () => ({answer:'hey',action:'show_today'})));
});

test('OpenAI rejections distinguish rate, quota and unknown causes without exposing provider details', async () => {
  const { providerFailure } = await import('../supabase/functions/olt-ask/provider.js');
  for (const [status, error, reason] of [
    [429, { code:'unknown', type:'insufficient_quota' }, 'quota'],
    [429, { message:'You exceeded your current quota' }, 'quota'],
    [429, { code:'rate_limit_exceeded' }, 'rate'],
    [429, { message:'private data' }, 'unknown_429'],
    [429, null, 'unknown_429'],
    [401, { message:'private data' }, 'access'],
    [500, { message:'private data' }, 'other'],
  ]) {
    const failure = providerFailure(status, {error});
    assert.equal(failure.reason,reason);
    assert.doesNotMatch(failure.error,/private data/);
  }
});

test('only an authorized Studio owner can read and delete their saved answers', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  const a = randomUUID(), b = randomUUID();
  await db.exec(`
    create role authenticated; create role anon; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${a}'), ('${b}');
    create function auth.uid() returns uuid language sql as
      $$select current_setting('test.uid')::uuid$$;
    grant usage on schema auth to authenticated;
    create table public.studio_access(user_id uuid primary key);
    grant select on public.studio_access to authenticated;
    insert into public.studio_access values ('${a}'), ('${b}');
  `);
  await db.exec(readFileSync('supabase/migrations/20261219045100_studio_answers.sql','utf8'));
  await db.exec(`
    set role service_role;
    insert into studio_answers(owner_id,app,question,answer) values
      ('${a}','workout','A','one'), ('${b}','directory','B','two');
    reset role; set role anon;
  `);
  await assert.rejects(db.query('select question from studio_answers'),/permission denied/);
  await db.exec(`reset role; set role authenticated; set test.uid='${a}'`);
  assert.deepEqual((await db.query('select answer from studio_answers')).rows,[{answer:'one'}]);
  await assert.rejects(db.query("update studio_answers set answer='fake'"),/permission denied/);
  assert.equal((await db.query("delete from studio_answers where question='B'")).affectedRows,0);
  assert.equal((await db.query('delete from studio_answers returning id')).rows.length,1);
  await db.exec(`reset role; delete from studio_access; set role authenticated; set test.uid='${b}'`);
  assert.equal((await db.query('select id from studio_answers')).rows.length,0);
});
