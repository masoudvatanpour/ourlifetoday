import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

test('owner isolation, scoped reads, expiry, exchange, rotation, replay and revocation',async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  const sql=p=>readFileSync(p,'utf8');
  await db.exec(`
    create role service_role;
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.jwt() returns jsonb language sql as $$ select current_setting('request.jwt.claims')::jsonb $$;
    create function auth.uid() returns uuid language sql as $$ select (auth.jwt()->>'sub')::uuid $$;
  `);
  await db.exec(sql('tests/delegated.fixture.sql'));
  await db.exec(sql('supabase/migrations/20261228234000_delegated_access.sql').replaceAll('public.','fixture.'));
  await db.exec(`
    insert into fixture.studio_access values('00000000-0000-4000-8000-000000000001','owner');
    insert into agent_private.client_grants(owner_id,client_id,audience,scopes,challenge,access_hash,refresh_hash,active_until)
      values('00000000-0000-4000-8000-000000000001','https://chatgpt.com/oauth/client.json',
        'https://ourlifetoday.com/mcp',array['today'],'fixture','legacy-access','legacy-refresh',now()+interval '1 day');
  `);
  await db.exec(sql('supabase/migrations/20261229180500_oauth_client_binding.sql').replaceAll('public.','fixture.'));
  await db.exec(sql('supabase/migrations/20261229230000_mcp_operations.sql').replaceAll('public.','fixture.'));
  const legacy=await db.query("select fixture.olt_exchange('refresh_token','legacy-refresh',null,'renewed','rotated') as ok");
  assert.equal(legacy.rows[0].ok,true);
  assert.equal((await db.query("select fixture.olt_delegated_call('renewed','add_reminder',0,'{}')->>'status' as outcome")).rows[0].outcome,"denied");
  await db.exec(sql('tests/delegated.assert.sql'));
  await db.exec(sql('tests/client-isolation.sql'));
  await db.exec(sql('tests/operations.assert.sql'));
  const {rows}=await db.query("select has_function_privilege('authenticated','fixture.olt_exchange(text,text,text,text,text,text)','execute') as allowed");
  assert.equal(rows[0].allowed,false);
});

import { createHash } from 'node:crypto';
import { authorization,callback,client,issuer,resource,returnURL,exchange } from '../supabase/functions/olt-mcp/oauth.js';
import { handle } from '../supabase/functions/olt-mcp/handler.js';
import { proxy } from '../api/mcp.js';
import { generateCredential } from '../src/lib/connectionManagement.js';

const verifier='a'.repeat(50);
const challenge=createHash('sha256').update(verifier).digest('base64url');
const binding={client_id:client,redirect_uri:callback,resource};
const params={...binding,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state:'opaque',scope:'olt.read'};
const url=(obj)=>new URLSearchParams(obj).toString();
test('only the registered ChatGPT client, resource and exact callback with S256',()=>{
  assert.deepEqual(authorization(url(params)),{clientId:client,challenge,state:'opaque'});
  for(const key of Object.keys(params))assert.equal(authorization(url({...params,[key]:''})),null);
  assert.equal(authorization(url(params)+'&state=again'),null);
  assert.equal(authorization(url({...params,client_id:'https://second.example/client'})),null);
  assert.throws(()=>returnURL('https://second.example/client','opaque'));
  assert.equal(authorization(url({...params,redirect_uri:callback+'/other'})),null);
  const deny=new URL(returnURL(client,'x&code=ignore'));
  assert.equal(deny.searchParams.get('error'),'access_denied');
  assert.equal(deny.searchParams.get('iss'),issuer);
  assert.equal(deny.searchParams.has('code'),false);
  const metadata=JSON.parse(readFileSync('public/oauth-issuer.json','utf8'));
  assert.equal(metadata.issuer,issuer);
  assert.ok(metadata.scopes_supported.includes("offline_access"));
  assert.ok(authorization(url({...params,scope:"olt.read offline_access"})));
  assert.equal(JSON.parse(readFileSync('public/oauth-resource.json','utf8')).resource,resource);
});

test('HTTP authorization, discovery, gym read and rotation through the app proxy',async()=>{
  const {token:code,fingerprint}=await generateCredential('code');
  let access,refresh;
  const sha=x=>createHash('sha256').update(x).digest('hex');
  const rpc=async(name,args)=>{
    assert.equal(name,'olt_exchange_v2');
    assert.equal(args.requested_client,client);
    if(args.kind==='authorization_code'?(args.proof!==challenge||args.presented!==fingerprint):args.presented!==refresh)return false;
    access=args.access_digest;refresh=args.refresh_digest;return 'olt.read';
  };
  const read=async(hash,op)=>hash!==access?null:op==='discover'?{scopes:['today']}:{items:[{parts:['fixture']}]};
  const send=(path,data,headers={})=>proxy(new Request(issuer+'/'+path,{method:'POST',body:data,headers:{cookie:'never-forward',...headers}}),
    path,async (u,opts)=>{
      const req=new Request(u,opts);
      assert.equal(req.headers.has('cookie'),false);
      assert.equal(opts.redirect,'error');
      return path==='token'?exchange(req,rpc):handle(req,read,true);
    },'https://db.example');
  const token=args=>send('token',url(args),{'content-type':'application/x-www-form-urlencoded'});
  const mcp=(bearer,method,params={})=>send('mcp',JSON.stringify({id:1,jsonrpc:'2.0',method,params}),
    {'content-type':'application/json',authorization:'Bearer '+bearer});
  assert.match((await mcp('invalid','initialize')).headers.get('www-authenticate'),/oauth-protected-resource/);
  const body={...binding,grant_type:'authorization_code',code,code_verifier:verifier};
  assert.equal((await token({...body,resource:'https://other.invalid'})).status,400);
  assert.equal((await token({...body,code_verifier:'b'.repeat(50)})).status,400);
  const result=await token(body);
  assert.match(result.headers.get('cache-control'),/no-store/);
  const first=await result.json();
  assert.equal(first.expires_in,900);
  const tools=(await (await mcp(first.access_token,'tools/list')).json()).result.tools;
  assert.deepEqual(tools.map(t=>t.name),['olt_read_today']);
  assert.match(await (await mcp(first.access_token,'tools/call',{name:'olt_read_today'})).text(),/fixture/);
  const second=await (await token({client_id:client,grant_type:'refresh_token',refresh_token:first.refresh_token})).json();
  assert.notEqual(first.refresh_token,second.refresh_token);
  assert.equal((await mcp(first.access_token,'ping')).status,401);
  assert.equal((await mcp(second.access_token,'ping')).status,200);
});

test('add consent is explicit, valid only with the registered client and advertised separately',()=>{
  assert.equal(authorization(url(params)).allowAdd,undefined);
  assert.equal(authorization(url({...params,scope:'olt.read olt.add offline_access'})).allowAdd,true);
  assert.equal(authorization(url({...params,scope:'olt.read olt.delete'})),null);
  for(const name of ['issuer','resource'])assert.ok(JSON.parse(readFileSync('public/oauth-'+name+'.json')).scopes_supported.includes('olt.add'));
});

test('only a scoped OAuth addition reaches the write handler, never a manual token or malformed request',async()=>{
  const calls=[];
  async function run(name,args,delegated=true){
    const req=new Request('https://example.test/olt-mcp'+(delegated?'/mcp':''),{
      method:'POST',headers:{authorization:'Bearer '+(delegated?'olt_at_':'olt_read_')+'e'.repeat(64),'content-type':'application/json'},
      body:JSON.stringify({id:1,jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args}})});
    return (await handle(req,async(_,op,offset,input)=>{
      calls.push([op,offset,input]);
      return {status:op==='add_reminder'?'added':'denied'};
    },delegated)).json();
  }
  const good={title:'Test',date:'2028-02-29',source_ref:'item:abc-1'};
  const expense={...good,amount:4.25,property_id:'00000000-0000-4000-8000-000000000001'};
  for(const [name,args,delegated] of [
    ['olt_add_reminder',good,false],['olt_add_reminder',{...good,owner_id:'other'}],
    ['olt_add_reminder',{...good,date:'2026-02-29'}],['olt_add_reminder',{...good,source_ref:' '}],
    ['olt_add_expense',{...expense,amount:0}],['olt_add_expense',{...expense,amount:1.002}],
    ['olt_add_expense',{...expense,property_id:'guess'}],['olt_get_workout',{}],
    ['olt_rental_summary',{month:'2026-15'}],['olt_add_shopping_item',{title:'a'.repeat(161)}],
    ['olt_list_properties',{offset:991}],['olt_add_reminder',{title:' '}],
  ])assert.equal((await run(name,args,delegated)).error.code,-32602);
  assert.equal(calls.length,0);
  const result=(await run('olt_add_reminder',good)).result;
  assert.deepEqual(JSON.parse(result.content[0].text),{status:'added'});
  assert.deepEqual(calls,[['add_reminder',0,good]]);
  assert.equal((await run('olt_add_expense',expense)).error.code,-32602);
});
