import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

// Only host configuration chooses the destination. Never accept an app-supplied URL.
function signature(secret, timestamp, id, raw) {
  if(typeof secret!=='string'||Buffer.byteLength(secret)<32)throw Error('Missing relay secret');
  return createHmac('sha256',secret).update(timestamp+'.'+id+'.').update(raw).digest('hex');
}

export function verifyWake(raw,headers,secrets,now=Date.now()){
  const at=headers.get('x-olt-time'),id=headers.get('x-olt-id'),mac=headers.get('x-olt-signature');
  if(!/^\d{10}$/.test(at)||Math.abs(Number(at)-Math.floor(now/1000))>300||
    !/^[0-9a-f-]{36}$/.test(id)||!/^([a-f0-9]{64})$/.test(mac))return null;
  // The receiver must insert id atomically in its replay cache before scheduling.
  return secrets.some(key=>timingSafeEqual(Buffer.from(signature(key,at,id,raw),'hex'),Buffer.from(mac,'hex')))?id:null;
}

export function relay(env, send=fetch, wait=ms=>new Promise(r=>setTimeout(r,ms))) {
  const url=new URL(env.OLT_WAKE_URL);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw Error('Invalid receiver');
  const secret=env.OLT_WAKE_SECRET;
  const body=JSON.stringify({event:'ready',version:1});
  return async()=>{
    const id=randomUUID();
    for(let i=0;i<3;i++){
      const at=String(Math.floor(Date.now()/1000));
      const headers={'content-type':'application/json','x-olt-time':at,'x-olt-id':id,
        'x-olt-signature':signature(secret,at,id,body)};
      let res;
      try {res=await send(url,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(5000)});}
      catch { /* bounded retry below */ }
      if(res?.ok)return;
      if(res && res.status<500)throw Object.assign(Error('Receiver refused'),{status:res.status,retryAfter:60,terminal:true});
      if(i<2)await wait(1000*2**i+Math.random()*500);
    }
    throw Object.assign(Error('Receiver unavailable'),{terminal:true});
  };
}
