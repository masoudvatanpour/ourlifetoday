export async function read(query){
  const {data,error}=await query;
  if(error)throw error;
  return data;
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
export async function sync(db,stripe,row,prices){
  const {data}=await stripe.subscriptions.list({customer:row.customer,status:'all',limit:10});
  const sub=data.find(s=>!['canceled','incomplete_expired'].includes(s.status)) || data[0];
  if(!sub)return row;
  const values={...snapshot(sub,prices),used_trial:true,revision:row.revision+1};
  return read(db.from('plus_sandbox').update(values).eq('customer',row.customer)
    .eq('revision',row.revision).select().single());
}
