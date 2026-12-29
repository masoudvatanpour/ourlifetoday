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
  const legacy=await db.query("select fixture.olt_exchange('refresh_token','legacy-refresh',null,'renewed','rotated') as ok");
  assert.equal(legacy.rows[0].ok,true);
  await db.exec(sql('tests/delegated.assert.sql'));
  await db.exec(sql('tests/client-isolation.sql'));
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
    assert.equal(name,'olt_exchange');
    assert.equal(args.requested_client,client);
    if(args.kind==='authorization_code'?(args.proof!==challenge||args.presented!==fingerprint):args.presented!==refresh)return false;
    access=args.access_digest;refresh=args.refresh_digest;return true;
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
