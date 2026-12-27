import Stripe from 'stripe';
import {createClient} from '@supabase/supabase-js';

const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function read(query){
  const {data,error}=await query;
  if(error)throw error;
  return data;
}
export function configured(env){
  return env.VERCEL_ENV!=='production' && env.VITE_BILLING_SANDBOX==='true'
    && /^sk_test_\w+$/.test(env.STRIPE_SECRET_KEY) && /^whsec_\w+$/.test(env.STRIPE_WEBHOOK_SECRET)
    && /^price_\w+$/.test(env.STRIPE_MONTHLY) && /^price_\w+$/.test(env.STRIPE_ANNUAL)
    && env.STRIPE_MONTHLY!==env.STRIPE_ANNUAL && !!env.BILLING_SANDBOX_SERVICE_KEY
    && /^https:\/\/[a-z0-9.-]+$/.test(env.BILLING_ORIGIN);
}
export function validPrice(p,cadence,prices){
  const annual=cadence==='annual';
  return p && p.id===prices[cadence] && p.livemode===false && p.currency==='usd'
    && p.unit_amount===(annual?1999:249) && p.recurring?.interval===(annual?'year':'month')
    && p.recurring.interval_count===1 && p.recurring.usage_type==='licensed';
}
export function snapshot(sub,prices){
  const item=sub.items.data[0];
  const cadence=item?.price.id===prices.annual?'annual':'monthly';
  if(sub.livemode!==false || sub.items.data.length!==1 || item.quantity!==1 || !validPrice(item.price,cadence,prices))
    return {state:'unsupported',valid_until:null,cadence:null};
  return {state:sub.status,cadence,valid_until:new Date(item.current_period_end*1000).toISOString()};
}
// Fetch current Stripe state for retries and out-of-order notifications. A concurrent
// update invalidates this read so the caller must retry with a fresh snapshot.
async function sync(db,stripe,row,prices){
  const {data}=await stripe.subscriptions.list({customer:row.customer,status:'all',limit:10});
  const sub=data.find(s=>!['canceled','incomplete_expired'].includes(s.status)) || data[0];
  if(!sub)return row;
  const values={...snapshot(sub,prices),used_trial:true,revision:row.revision+1};
  return read(db.from('plus_sandbox').update(values).eq('customer',row.customer)
    .eq('revision',row.revision).select().single());
}
async function handle(req,env){
  if(!configured(env))return reply(404);
  const stripe=new Stripe(env.STRIPE_SECRET_KEY,{maxNetworkRetries:1,timeout:6000});
  const db=createClient(env.VITE_SUPABASE_URL,env.BILLING_SANDBOX_SERVICE_KEY,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const prices={annual:env.STRIPE_ANNUAL,monthly:env.STRIPE_MONTHLY};
  const signature=req.headers.get('stripe-signature');
  if(signature){
    let event;
    try{event=stripe.webhooks.constructEvent(await req.text(),signature,env.STRIPE_WEBHOOK_SECRET);}
    catch{return reply(400);}
    if(event.livemode!==false)return reply(400);
    if(event.type.startsWith('customer.subscription.') || event.type==='checkout.session.completed'){
      const row=await read(db.from('plus_sandbox').select().eq('customer',event.data.object.customer).maybeSingle());
      if(row)await sync(db,stripe,row,prices);
    }
    return reply(200);
  }
  if(req.headers.get('origin')!==env.BILLING_ORIGIN)return reply(403);
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if(!token)return reply(401);
  const {data:{user},error}=await db.auth.getUser(token);
  if(error || !user || user.app_metadata.provider!=='google')return reply(401);
  const {action,rental}=await req.json();
  if(!['status','portal','monthly','annual'].includes(action))return reply(400);
  const page=env.BILLING_ORIGIN+'/pricing';
  const id=user.id;
  let row=await read(db.from('plus_sandbox').select().eq('user_id',id).maybeSingle());
  if(action==='portal'){
    if(!row)return reply(403);
    const portal=await stripe.billingPortal.sessions.create({customer:row.customer,return_url:page});
    return reply(200,{url:portal.url});
  }
  const client=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY,
    {global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false}});
  const owner=await read(client.from('studio_access').select('studio_role').eq('user_id',id).maybeSingle());
  const admin=owner?.studio_role==='owner';
  if(!await read(db.from('plus_preview').select().maybeSingle()))return reply(503);
  if(row && action!=='status')row=await sync(db,stripe,row,prices);
  const plus=await read(client.rpc('plus_access'));
  const subscribed=!!row && !['none','canceled','incomplete_expired'].includes(row.state);
  if(action==='status'){
    return reply(200,{plus,customer:!!row,subscribed,trial:!row?.used_trial,
      status:admin?'Complimentary':subscribed?row.state:'Household',
      metrics:admin?await read(db.rpc('plus_metrics')):undefined});
  }
  if(plus || subscribed)return reply(409);
  const price=await stripe.prices.retrieve(prices[action]);
  if(!price.active || !validPrice(price,action,prices))return reply(503);
  if(!row){
    const customer=await stripe.customers.create({description:'Family Plus sandbox'},
      {idempotencyKey:'olt-customer-'+id});
    row=await read(db.from('plus_sandbox').insert({user_id:id,customer:customer.id}).select().single());
  }
  const open=await stripe.checkout.sessions.list({customer:row.customer,status:'open',limit:1});
  const existing=open.data[0];
  if(existing?.metadata?.cadence===action)return reply(200,{url:existing.url});
  if(existing)await stripe.checkout.sessions.expire(existing.id);
  const checkout=await stripe.checkout.sessions.create({
    mode:'subscription',customer:row.customer,metadata:{cadence:action},
    line_items:[{price:price.id,quantity:1}],subscription_data:row.used_trial?{}:{trial_period_days:14},
    success_url:page+'?checkout=complete'+(rental===true?'&from=rentals':''),cancel_url:page+(rental===true?'?from=rentals':'')
  },{idempotencyKey:'olt-checkout-'+row.customer+'-'+Math.floor(Date.now()/1800000)+'-'+(existing?.id||'new')});
  return reply(200,{url:checkout.url});
}
export async function POST(req){
  try{return await handle(req,process.env);}
  catch{return reply(503);}
}
