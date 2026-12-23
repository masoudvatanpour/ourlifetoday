import { handle } from "./handler.js";

// Fixed destination. The client token is never forwarded or logged by this adapter.
async function read(digest_hex: string, operation: string, skip_rows: number) {
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const result = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/olt_mcp_read", {
    method:"POST",redirect:"error",signal:AbortSignal.timeout(6000),
    headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify({digest_hex,operation,skip_rows}),
  });
  if (!result.ok) throw Error("Unavailable");
  return result.json();
}
Deno.serve(req => handle(req, read));
