import Stripe from 'npm:stripe@23.4.0';
import {createClient} from 'npm:@supabase/supabase-js@2.103.3';
import {receive,reconcile} from './handler.js';

const url=Deno.env.get('SUPABASE_URL');
const secret=Deno.env.get('STRIPE_WEBHOOK_SECRET') || '';
const key=Deno.env.get('STRIPE_SANDBOX_READ_KEY') || '';
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
// Dedicated test destination. No live credentials or other projects.
const ready=url==='https://hbpgmxicawqjebbjyvgs.supabase.co' && service &&
  /^whsec_\w+$/.test(secret) && /^(rk|sk)_test_\w+$/.test(key);
const prices={monthly:'price_1UrNNOB5hvj83VqaknIinXJf',annual:'price_1UrNNOB5hvj83VqafI7kv10l'};
const stripe=ready?new Stripe(key,{httpClient:Stripe.createFetchHttpClient(),timeout:6000,maxNetworkRetries:1}):null;
const provider=Stripe.createSubtleCryptoProvider();
Deno.serve(req=>receive(req,
  stripe?(body:string,sig:string)=>stripe.webhooks.constructEventAsync(body,sig,secret,300,provider):null,
  (id:string)=>reconcile(createClient(url!,service!,{auth:{persistSession:false,autoRefreshToken:false}}),stripe,prices,id)));
