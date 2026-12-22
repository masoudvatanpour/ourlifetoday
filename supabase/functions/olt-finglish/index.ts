import { createClient } from "npm:@supabase/supabase-js@2.103.3";
import { instructions, makeHandler } from "./handler.js";

const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const service = createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{
  auth:{persistSession:false,autoRefreshToken:false}
});
const key = Deno.env.get("OPENAI_API_KEY");
async function provider(path: string, body: FormData | string) {
  if (!key) throw new Error("AI not configured");
  const headers: Record<string,string> = {Authorization:"Bearer "+key};
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  const response = await fetch("https://api.openai.com/v1/"+path,{
    method:"POST",headers,body,signal:AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error("AI service unavailable");
  return await response.json();
}

Deno.serve(makeHandler({
  async authorize(auth: string) {
    const client = createClient(url,anon,{
      global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}
    });
    const {data:{user},error} = await client.auth.getUser(auth.slice(7));
    if (error || !user || user.is_anonymous) return null;
    const {data:membership,error:accessError} = await client.from("studio_access").select("user_id").maybeSingle();
    return {id:user.id,studio:!accessError && membership?.user_id === user.id};
  },
  async reserve(uid: string) {
    if (!key) throw new Error("AI not configured");
    const {data,error} = await service.rpc("olt_ai_reserve",{uid});
    if (error) throw new Error("Quota unavailable");
    return data === true;
  },
  async transcribe(audio: Uint8Array) {
    const form = new FormData();
    form.append("file",new Blob([new Uint8Array(audio)],{type:"audio/wav"}),"message.wav");
    form.append("model",Deno.env.get("OPENAI_FINGLISH_TRANSCRIBE_MODEL") || "gpt-transcribe");
    form.append("prompt","Conversational Iranian Persian, with occasional English names and words. Transcribe in the languages spoken; do not translate.");
    return (await provider("audio/transcriptions",form)).text;
  },
  async convert(text: string, dictionary: {from:string,to:string}[]) {
    const data = await provider("responses",JSON.stringify({
      model:"gpt-4.1-mini",store:false,max_output_tokens:1000,instructions,
      input:JSON.stringify({message:text,spelling_preferences:dictionary})
    }));
    if (data.status !== "completed") throw new Error("Incomplete conversion");
    return (data.output || []).filter((v: any)=>v.type==="message")
      .flatMap((v: any)=>v.content || []).filter((v: any)=>v.type==="output_text")
      .map((v: any)=>v.text).join("\n");
  },
}));
