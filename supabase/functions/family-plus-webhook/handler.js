import {read,sync} from './sync.js';

const events=new Set(['checkout.session.completed','customer.subscription.created',
  'customer.subscription.updated','customer.subscription.deleted']);
export async function receive(req,verify,processCustomer){
  if(req.method!=='POST')return new Response(null,{status:405});
  const signature=req.headers.get('stripe-signature');
  if(!signature)return new Response(null,{status:400});
  if(!verify)return new Response(null,{status:503});
  let event;
  try{event=await verify(await req.text(),signature);}
  catch{return new Response(null,{status:400});}
  if(event?.livemode!==false)return new Response(null,{status:400});
  if(events.has(event.type)){
    const id=event.data?.object?.customer;
    if(typeof id!=='string'||!/^cus_[a-zA-Z0-9]+$/.test(id))return new Response(null,{status:400});
    try{await processCustomer(id);}
    catch{return new Response(null,{status:503});}
  }
  return new Response(null,{status:200});
}

export async function reconcile(db,stripe,prices,id){
  if(!await read(db.from('plus_preview').select('enabled').eq('enabled',true).maybeSingle()))
    throw Error('Preview disabled');
  const row=await read(db.from('plus_sandbox').select().eq('customer',id).maybeSingle());
  if(row)await sync(db,stripe,row,prices);
}
