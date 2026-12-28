// Keep /mcp on the app origin, regardless of the deployment's Supabase host.
// Only forward protocol headers. Never forward browser cookies or follow redirects.
export async function proxy(req, endpoint, send=fetch, base=process.env.VITE_SUPABASE_URL){
  const headers={'Cache-Control':'private, no-store'};
  const empty=status=>new Response(null,{status,headers});
  if(req.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST'}});
  if(req.headers.has('origin') || new URL(req.url).search)return empty(403);
  const forward=new Headers();
  for(const name of ['authorization','content-type','mcp-protocol-version']){
    if(req.headers.has(name))forward.set(name,req.headers.get(name));
  }
  try{
    const result=await send(base+'/functions/v1/olt-mcp/'+endpoint,{
      method:'POST',body:req.body,duplex:'half',headers:forward,redirect:'error',signal:AbortSignal.timeout(9000),
    });
    for(const name of ['content-type','www-authenticate','retry-after']){
      if(result.headers.has(name))headers[name]=result.headers.get(name);
    }
    return new Response(result.body,{status:result.status,headers});
  }catch{return empty(503);}
}
export default {fetch:req=>proxy(req,'mcp')};
