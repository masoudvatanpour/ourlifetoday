import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {POST,configured,snapshot} from '../api/billing.js';
import {returnRoute} from '../src/lib/returnRoute.js';

test('sandbox only, exact return routes and no unsigned access',async()=>{
 const config={VITE_BILLING_SANDBOX:'true',STRIPE_SECRET_KEY:'sk_test_example',
   STRIPE_MONTHLY:'price_m',STRIPE_ANNUAL:'price_y',
   BILLING_SANDBOX_SERVICE_KEY:'example',BILLING_ORIGIN:'https://example.org'};
 assert.ok(configured(config));
 assert.ok(!configured({...config,VERCEL_ENV:'production'}));
 assert.ok(!configured({...config,STRIPE_SECRET_KEY:'sk_live_example'}));
 assert.equal(returnRoute('/pricing'),'/pricing');
 assert.equal(returnRoute('/pricing?next=https://example.org'),'/apps/');
 const response=await POST(new Request('https://example.org/api/billing',{method:'POST'}));
 assert.ok([403,404].includes(response.status));
});
test('only configured prices and single licensed test plans match',()=>{
 const price={id:'price_m',currency:'usd',livemode:false,unit_amount:249,
   recurring:{interval:'month',interval_count:1,usage_type:'licensed'}};
 const sub={livemode:false,status:'trialing',items:{data:[{quantity:1,price,current_period_end:2000000000}]}};
 const prices={monthly:'price_m',annual:'price_y'};
 assert.equal(snapshot(sub,prices).cadence,'monthly');
 assert.equal(snapshot({...sub,livemode:true},prices).state,'unsupported');
 price.unit_amount=499;
 assert.equal(snapshot(sub,prices).state,'unsupported');
 price.id=prices.annual;
 price.recurring.interval='year';
 price.unit_amount=1999;
 assert.equal(snapshot(sub,prices).cadence,'annual');
 price.unit_amount=3999;
 assert.equal(snapshot(sub,prices).state,'unsupported');
});
test('rental policies preserve ownership, support shared plans and revoke expired access',async t=>{
 const db=new PGlite();t.after(()=>db.close());
 const [a,b,owner]=Array.from({length:3},()=>randomUUID());
 const sql=name=>readFileSync('supabase/migrations/'+name+'.sql','utf8');
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema auth; grant usage on schema auth to authenticated;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${a}'),('${b}'),('${owner}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select '{"app_metadata":{"provider":"google"}}'::jsonb$$;
 create table studio_access(user_id uuid,studio_role text);
 insert into studio_access values ('${owner}','owner');`);
 await db.exec(sql('20261218162000_rental_workspace'));
 await db.exec(sql('20261227210000_family_plus_sandbox'));
 await db.exec(`insert into rental_owners values ('${a}'),('${b}');
 insert into rental_properties(owner_id,address) values ('${a}','A'),('${b}','B');`);
 const login=id=>db.exec(`reset role;set role authenticated;set test.uid='${id}'`);
 const read=async()=> (await db.query('select address from rental_properties')).rows.map(r=>r.address);
 await login(b);assert.deepEqual(await read(),['B']);
 await assert.rejects(db.query('select * from plus_sandbox'),/permission denied/);
 await assert.rejects(db.query('select plus_metrics()'),/permission denied/);
 await db.exec(`reset role;insert into plus_preview values(true);
 insert into plus_sandbox(user_id,customer,state,cadence,valid_until) values ('${a}','test','trialing','annual',now()+interval '1 day')`);
 await login(b);assert.deepEqual(await read(),[]);
 await assert.rejects(db.query("insert into rental_properties(address) values ('C')"),/row-level security/);
 await db.exec(`reset role;insert into plus_household values ('${b}','${a}')`);
 await login(b);assert.deepEqual(await read(),['B']);
 await login(a);assert.deepEqual(await read(),['A']);
 await db.exec("reset role;update plus_sandbox set state='active'");
 const cents=async()=> (await db.query('select plus_metrics() metrics')).rows[0].metrics.cents;
 assert.equal(await cents(),167);
 await db.exec("update plus_sandbox set cadence='monthly'");
 assert.equal(await cents(),249);
 await db.exec("reset role;update plus_sandbox set valid_until=now()-interval '1 day'");
 await login(b);assert.deepEqual(await read(),[]);
 await login(owner);assert.ok((await db.query('select plus_access() ok')).rows[0].ok);
});

test('sandbox webhook authenticates raw snapshots and retries failed writes',async()=>{
 const {default:Stripe}=await import('stripe');
 const {receive}=await import('../supabase/functions/family-plus-webhook/handler.js');
 const stripe=new Stripe('sk_test_example'),secret='whsec_example';
 const calls=[];
 const verify=(body,sig)=>stripe.webhooks.constructEventAsync(body,sig,secret,300,Stripe.createSubtleCryptoProvider());
 async function send({live=false,alter=false,fail=false,type='customer.subscription.updated'}={}){
   const payload=JSON.stringify({type,livemode:live,data:{object:{customer:'cus_Test'}}});
   const signature=stripe.webhooks.generateTestHeaderString({payload,secret});
   const req=new Request('https://example.org',{method:'POST',body:payload+(alter?' ':''),headers:{'stripe-signature':signature}});
   return (await receive(req,verify,async id=>{if(fail)throw Error();calls.push(id);})).status;
 }
 assert.equal(await send({alter:true}),400);
 assert.equal(await send({live:true}),400);
 assert.equal(await send({type:'unrelated'}),200);
 assert.equal(await send({fail:true}),503);
 assert.deepEqual(calls,[]);
 assert.equal(await send(),200);
 assert.deepEqual(calls,['cus_Test']);
});

test('preview requires an HTTPS origin without a path or trailing slash',()=>{
 const config={VITE_BILLING_SANDBOX:'true',STRIPE_SECRET_KEY:'sk_test_example',
   STRIPE_MONTHLY:'price_m',STRIPE_ANNUAL:'price_y',BILLING_SANDBOX_SERVICE_KEY:'example'};
 for(const BILLING_ORIGIN of ['invalid','https://example.org/','https://example.org/pricing','http://example.org'])
   assert.equal(configured({...config,BILLING_ORIGIN}),false);
});

test('checkout returns only after verified access and preserves the starting app',async()=>{
 const {checkoutDestination}=await import('../src/lib/returnRoute.js');
 for(const plan of [null,{error:true},{plus:false},{plus:'true'}])
   assert.equal(checkoutDestination(true,false,plan),null);
 assert.equal(checkoutDestination(false,false,{plus:true}),null);
 assert.equal(checkoutDestination(true,false,{plus:true}),'/apps/');
 assert.equal(checkoutDestination(true,true,{plus:true}),'/rentals');
});
