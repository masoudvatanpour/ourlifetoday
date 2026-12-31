import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const origin='https://ourlifetoday.com';
const read=file=>readFileSync('dist/'+file,'utf8');
const write=(file,data)=>writeFileSync('dist/'+file,data);
const shell=read('index.html');
const arcade=read('games/index.html');
const urls=new Set();
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
function page(path,file,html,title,description){
  const url=origin+path;
  assert(!urls.has(url) && html.includes('<title>') && description);
  urls.add(url);
  const schema={'@context':'https://schema.org','@type':path==='/'?'WebSite':'WebPage',
    name:path==='/'?'Our Life Today':title,url,description};
  const tags=`<title>${escape(title)}</title>
  <link rel="canonical" href="${url}">
  <meta name="description" content="${escape(description)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Our Life Today">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script>`;
  write(file,html.replace(/<meta name="description"[^>]*>/gi,'').replace(/<title>[^<]*<\/title>/,()=>tags));
}

// Keep signed-in and unknown SPA routes out of search results.
write('private.html',shell.replace('</head>','<meta name="robots" content="noindex"></head>'));
const fallback=content=>shell.replace('<div id="root"></div>',`<div id="root"><noscript>${content}</noscript></div>`);
page('/','index.html',fallback(`<h1>Our Life Today</h1><p>Plan your week, track family routines and play together.</p>
<a href="/weekly-family-planner/">Printable weekly family planner</a> · <a href="/games/">Arcade</a> · <a href="/dice">Dice roller</a>`),
  'Our Life Today | Family organizer and games',
  'Organize family goals, reminders and library due dates. Print a weekly family planner or play a browser game together.');
page('/dice','dice.html',fallback('<h1>Online dice roller</h1><p>Enable JavaScript to roll dice, hold results and see the total.</p>'),
  'Online dice roller for board games | Our Life Today',
  'Roll up to six dice, hold individual results and see the total. Choose d4, d6, d8, d10, d12, d20 or d100. No sign-in required.');
page('/weekly-family-planner/','weekly-family-planner/index.html',read('weekly-family-planner/index.html'),
  'Free printable weekly family planner | Our Life Today',
  'Print a one-page Monday to Sunday schedule with room for appointments, who is responsible, what to prepare and a shared family goal.');
page('/games/','games/index.html',arcade,'Free browser games for families | Little Wins Arcade',
  'Play chess, checkers, basketball and arcade games in your browser. Try a claw machine, solve a maze or practice parking at the marina.');

// Only standalone local games linked from the public arcade are eligible.
const visible=arcade.replace(/<!--[\s\S]*?-->/g,'');
const cards=arcade.matchAll(/<a class="collection-card" href="[.]\/([a-z]+(?:\/|[.]html))">([\s\S]*?)<\/a>/g);
for(const [,slug,card] of cards){
  const [,summary,name]=card.match(/<h3 data-summary="([^"]+)">([^<]+)<\/h3>/);
  const file='games/'+slug+(slug.endsWith('/')?'index.html':'');
  if(!visible.includes('href="./'+slug+'"')){
    write(file,read(file).replace('<title>','<meta name="robots" content="noindex"><title>'));
    continue;
  }
  page('/games/'+slug,file,read(file),`Play ${name} online | Little Wins Arcade`,
    `${summary} Play ${name} in your browser at Little Wins Arcade.`);
}
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...urls].map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')}
</urlset>\n`);
write('robots.txt',`User-agent: *
Allow: /
Disallow: /api/
Disallow: /studio-assets/
Disallow: /packages/
Sitemap: ${origin}/sitemap.xml
`);
