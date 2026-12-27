import {readFileSync,writeFileSync} from 'node:fs';

const origin='https://kids.ourlifetoday.com';
const shell=readFileSync('dist/index.html','utf8');
const pages=[
  ['/', 'index.html','Our Life Today | Family organizer, reminders and games',
   'Organize family goals, keep track of daily tasks and library deadlines, or play free browser games together.'],
  ['/dice','dice.html','Free online dice roller | Our Life Today',
   'Roll one to six dice, choose from d4 through d100, hold individual dice and see the total. No sign-in needed.'],
  ['/pricing','pricing.html','Free and Family Plus plans | Our Life Today',
   'Compare the free plan with the Family Plus preview for household planning and premium tools.'],
  ['/games/','games/index.html','Free family arcade games | Our Life Today',
   'Play browser games together, from chess and checkers to parking challenges and basketball.'],
  ['/daily-counter','daily-counter.html','Daily counter for habits and routines | Our Life Today',
   'Count practice sessions, glasses of water or completed chores. Give each counter a name and revisit previous days.'],
  ['/task-reminders','task-reminders.html','Personal reminders and to-do lists | Our Life Today',
   'Keep errands and upcoming deadlines together. Put the most important tasks first and check them off as you go.']
];
for(const [path,file,title,description] of pages){
  const url=origin+path;
  const data={'@context':'https://schema.org','@type':'WebPage',url,name:title,description};
  const tags=`<title>${title}</title>
    <link rel="canonical" href="${url}">
    <meta name="description" content="${description}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta name="twitter:card" content="summary">
    <script type="application/ld+json">${JSON.stringify(data)}</script>`;
  const html=path==='/games/'?readFileSync('dist/'+file,'utf8'):shell;
  writeFileSync('dist/'+file,html.replace(/<meta name="description"[^>]*>/,"").replace(/<title>.*?<\/title>/,tags));
}
writeFileSync('dist/private.html',shell.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>'));
writeFileSync('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(([path])=>`  <url><loc>${origin+path}</loc></url>`).join('\n')}
</urlset>\n`);
writeFileSync('dist/robots.txt',`User-agent: *
Allow: /
Disallow: /api/
Disallow: /packages/
Disallow: /studio-assets/
Sitemap: ${origin}/sitemap.xml
`);
