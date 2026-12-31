import { exchange } from "./oauth.js";
import { handle } from "./handler.js";

// Fixed destination. The client token is never forwarded or logged by this adapter.
async function rpc(name: string, args: Record<string, unknown>) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const result = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/"+name, {
    method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify(args),
  });
  if (!result.ok) throw Error("Unavailable");
  return result.json();
}
Deno.serve(async req => {
  try {
    const path = new URL(req.url).pathname;
    if (path.endsWith('/olt-mcp/token')) return await exchange(req, rpc);
    const delegated = path.endsWith('/olt-mcp/mcp');
    const read = (digest_hex: string, operation: string, skip_rows: number, args: Record<string,unknown>) =>
      delegated ? rpc('olt_delegated_call',{digest_hex,operation,skip_rows,args}) : rpc('olt_mcp_read',{digest_hex,operation,skip_rows});
    return await handle(req, read, delegated);
  } catch {
    return new Response(null, {status:503, headers:{'Cache-Control':'no-store'}});
  }
});
