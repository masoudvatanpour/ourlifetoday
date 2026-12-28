import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';

const { rewrites } = JSON.parse(readFileSync('vercel.json', 'utf8'));
const pages = new Set(rewrites.map(route => route.destination));

for (const path of ['/index.html', '/games/index.html', '/stories/index.html']) {
  assert.ok(pages.has(path), `Missing Vercel rewrite to ${path}`);
}

function checkFile(path) {
  const file = statSync('dist' + path);
  assert.ok(file.isFile() && file.size > 0, `Invalid build output: ${path}`);
}

assert.equal(existsSync('dist/workout/data.json'),false);
for (const path of ['auto','clean','handyman','storekeeper']) assert.equal(existsSync('dist/apps/'+path),false);
checkFile('/src/workout-agent.js');
for (const asset of ['game.js', 'drive.js', 'map.js', 'view.js', 'parking.css', 'marina.jpg', 'three-license.txt']) {
  checkFile('/games/parking/' + asset);
}
for (const game of ['chess', 'checkers', 'sailing', 'basketball']) {
  checkFile('/games/' + game + '/cover.jpg');
}
for (const asset of ['play.js', 'splendor.css', 'three-license.txt']) {
  checkFile('/games/splendor/' + asset);
}
for (const asset of ['board.js', 'rules.js', 'play.js', 'play.css', 'table.js', 'invite.js',
  'chess/engine.js', 'chess/license.txt', 'basketball/game.js', 'basketball/physics.js',
  'basketball/view.js', 'sailing/game.js', 'sailing/course.js', 'sailing/view.js']) {
  checkFile('/games/' + asset);
}
for (const page of pages) checkFile(page);

const html = readFileSync('dist/index.html', 'utf8');
const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]);
assert.ok(assets.some(asset => asset.endsWith('.js')), 'No bundled JavaScript in index.html');
for (const asset of assets) checkFile(asset);
checkFile('/back-bar.css');
for (const asset of ['adventure.js', 'adventure.css', 'quest.js', 'world.js', 'dino/scene.jpg', 'guinea/scene.jpg',
  'tokens.css', 'primitives.css', 'player.css', 'player.js']) {
  checkFile('/games/' + asset);
}
console.log(`Verified ${pages.size} rewrite targets and ${assets.length} app assets.`);

const sitemap=readFileSync('dist/sitemap.xml','utf8');
const urls=Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),m=>new URL(m[1]));
assert.deepEqual(urls.map(u=>u.pathname),['/','/dice','/pricing','/games/','/daily-counter','/task-reminders']);
for(const url of urls){
  const route=rewrites.find(r=>r.source===url.pathname);
  const page=readFileSync('dist'+route.destination,'utf8');
  assert.ok(page.includes('rel="canonical" href="'+url.href+'"'));
  assert.equal(page.match(/name="description"/g)?.length,1);
  assert.ok(page.includes('property="og:title"') && !page.includes('noindex'));
}
assert.ok(readFileSync('dist/private.html','utf8').includes('noindex,nofollow'));
assert.ok(readFileSync('dist/robots.txt','utf8').includes('Sitemap: '+urls[0].origin+'/sitemap.xml'));

// Read-only catalog check for the dedicated sandbox preview. Never emit Stripe
// objects, credentials or provider errors into deployment logs.
const env=process.env;
if(env.VERCEL_ENV==='preview' && env.VERCEL_GIT_COMMIT_REF==='feature/family-plus-preview'
    && (env.VITE_BILLING_SANDBOX==='true' || env.STRIPE_MONTHLY || env.STRIPE_ANNUAL)){
  const {default:Stripe}=await import('stripe');
  const {validPrice,configured}=await import('../api/billing.js');
  if(env.VITE_BILLING_SANDBOX==='true'){
    if(!configured(env) || env.BILLING_ORIGIN!=='https://kids-git-feature-family-plus-preview-masouds-projects-6a7046b7.vercel.app' ||
        env.VITE_SUPABASE_URL!=='https://hbpgmxicawqjebbjyvgs.supabase.co'){
      throw Error('Check the Family Plus preview origin and sandbox configuration');
    }
    const {createClient}=await import('@supabase/supabase-js');
    const db=createClient(env.VITE_SUPABASE_URL,env.BILLING_SANDBOX_SERVICE_KEY,
      {auth:{persistSession:false,autoRefreshToken:false}});
    const {data,error}=await db.from('plus_preview').select('enabled').maybeSingle();
    if(error || !data?.enabled)throw Error('Family Plus sandbox unavailable');
  }
  const ids={monthly:env.STRIPE_MONTHLY,annual:env.STRIPE_ANNUAL};
  if(!/^sk_test_\w+$/.test(env.STRIPE_SECRET_KEY) ||
      !Object.values(ids).every(id=>/^price_\w+$/.test(id))){
    throw Error('Family Plus sandbox configuration incomplete');
  }
  const stripe=new Stripe(env.STRIPE_SECRET_KEY,{timeout:6000,maxNetworkRetries:1});
  const [monthly,annual]=await Promise.all(Object.values(ids).map(id=>
    stripe.prices.retrieve(id,{expand:['product']}).catch(()=>{
      throw Error('Family Plus sandbox price lookup failed');
    })));
  if(!monthly.active || !annual.active || !monthly.product.active ||
      monthly.product.id!==annual.product.id ||
      !validPrice(monthly,'monthly',ids) || !validPrice(annual,'annual',ids)){
    throw Error('Family Plus sandbox price mismatch');
  }
  console.log('Family Plus sandbox prices verified');
}
