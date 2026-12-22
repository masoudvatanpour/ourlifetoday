import { createClient } from "npm:@supabase/supabase-js@2.103.3";
import { validRequest, instructions, MAX_AUDIO_BYTES, MAX_BODY_BYTES, MAX_TEXT_LENGTH } from "./policy.js";

const origins = new Set(["https://ourlifetoday.vercel.app","https://kids.ourlifetoday.com","https://ourlifetoday.com","https://www.ourlifetoday.com"]);
Deno.serve(async req => {
  const origin = req.headers.get("origin");
  const headers = {"Access-Control-Allow-Origin":origin && origins.has(origin) ? origin : "https://ourlifetoday.vercel.app","Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
  const respond = (body: unknown,status=200) => Response.json(body,{status,headers});
  if (origin && !origins.has(origin)) return respond({error:"Origin not allowed"},403);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return respond({error:"Method not allowed"},405);
  let transcript: string | undefined;
  try {
    const token = req.headers.get("authorization");
    if (!token?.startsWith("Bearer ")) return respond({error:"Sign in required"},401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const authClient = createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error} = await authClient.auth.getUser(token.slice(7));
    if (error || !user || user.is_anonymous) return respond({error:"Sign in required"},401);
    const reader = req.body?.getReader();
    if (!reader) return respond({error:"Missing draft"},400);
    const decoder = new TextDecoder();
    let size=0, raw="";
    while (true) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>MAX_BODY_BYTES){await reader.cancel();return respond({error:"Recording or text is too large"},413);}
      raw+=decoder.decode(value,{stream:true});
    }
    raw+=decoder.decode();
    let body; try{body=JSON.parse(raw);}catch{return respond({error:"Invalid request"},400);}
    if(!validRequest(body)) return respond({error:"Invalid text, recording or dictionary"},400);
    const key=Deno.env.get("OPENAI_API_KEY");
    if(!key)return respond({error:"AI service is not configured"},503);
    const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
    async function reserve(){
      const {data,error}=await admin.rpc("olt_ai_reserve",{uid:user!.id});
      if(error) return 503;
      return data===true?200:429;
    }
    function unavailable(status:number) {
      return respond({error:status===429?"AI access is unavailable or the shared daily limit was reached.":"AI service unavailable. Try again later.",transcript},status);
    }
    let text=body.text;
    if(body.audio){
      let bytes;
      try { bytes=Uint8Array.from(atob(body.audio),char=>char.charCodeAt(0)); }
      catch { return respond({error:"Invalid recording"},400); }
      if(!bytes.length || bytes.length>MAX_AUDIO_BYTES) return respond({error:"Recording too large or empty"},413);
      const slot=await reserve(); if(slot!==200)return unavailable(slot);
      const audio=new FormData();
      audio.append("model",Deno.env.get("OPENAI_TRANSCRIBE_MODEL") || "gpt-transcribe");
      audio.append("file",new Blob([bytes]),"recording."+body.format);
      const result=await fetch("https://api.openai.com/v1/audio/transcriptions",{
        method:"POST",headers:{"Authorization":"Bearer "+key},body:audio,signal:AbortSignal.timeout(30000)
      });
      if(!result.ok)return respond({error:"Speech transcription is unavailable. Try typing or keyboard dictation."},502);
      const data=await result.json();
      if(typeof data.text!=="string" || !data.text.trim())return respond({error:"No speech recognized. Try again."},422);
      transcript=data.text.trim().slice(0,MAX_TEXT_LENGTH);
      if(data.text.trim().length>MAX_TEXT_LENGTH)return respond({error:"Message is too long. Review the transcript and convert the part you want.",transcript},422);
      text=transcript;
    }
    const slot=await reserve(); if(slot!==200)return unavailable(slot);
    const result=await fetch("https://api.openai.com/v1/responses",{
      method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
      body:JSON.stringify({model:"gpt-4.1-mini",store:false,max_output_tokens:1000,instructions,input:JSON.stringify({text,dictionary:body.dictionary})}),
      signal:AbortSignal.timeout(25000)
    });
    if(!result.ok)return respond({error:"Finglish conversion is unavailable. Try again later.",transcript},502);
    const data=await result.json();
    const converted=(data.output??[]).filter((item:any)=>item.type==="message").flatMap((item:any)=>item.content??[]).filter((part:any)=>part.type==="output_text").map((part:any)=>part.text).join("\n").trim();
    if(!converted || converted.length>3000)return respond({error:"No usable Finglish result returned. Try a shorter message.",transcript},502);
    return respond({text:converted,transcript});
  } catch {return respond({error:"Conversion unavailable. Try again later.",transcript},503);}
});
