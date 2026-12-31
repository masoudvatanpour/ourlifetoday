import {today} from './dateUtils.js';

export const columns='date,workout,division,type,score,variant';
export const example=columns+'\n2025-04-10,Sprint,Rx,time,8:20,400m\n2025-04-11,Circuit,Scaled,rounds,4+8,\n2025-04-11,Squat,Rx,lb,3x95;3x105,';

// One score per line. Quoted fields may contain commas and escaped quotes.
function fields(line,fail){
  const cells=[];
  const field=/(?:[ \t]*"((?:[^"]|"")*)"[ \t]*|([^",]*))(,|$)/y;
  for(;;){
    const match=field.exec(line);
    if(!match)fail('Check quotes and commas.');
    cells.push((match[1]?.replaceAll('""','"')??match[2]).trim());
    if(!match[3])return cells;
  }
}
function parseSets(type,score,fail){
  if(type==='time' && /^\d{1,4}:[0-5]\d$/.test(score) && /[1-9]/.test(score))return [score.split(':').map(Number)];
  if(type==='rounds' && /^\d{1,4}\s*\+\s*\d{1,4}$/.test(score) && /[1-9]/.test(score))return [score.split('+').map(Number)];
  if(type==='reps' && /^[1-9]\d{0,3}$/.test(score))return [[Number(score),null]];
  if(type==='lb'||type==='kg'){
    const sets=score.split(';');
    if(sets.length>20)fail('Use up to 20 sets per lift.');
    return sets.map(set=>{
      const m=/^([1-9]\d{0,3})\s*[x×]\s*(\d{1,4}(?:\.\d{1,2})?)$/i.exec(set.trim());
      if(!m||+m[2]<=0||+m[2]>2000)fail('Use reps × weight, for example 3x95;3x105.');
      return [+m[1],+m[2]];
    });
  }
  fail('Choose time (8:20), rounds (4+8), reps (36), lb or kg (3x95).');
}

export function parseTrainingCSV(text,lastDay=today()){
  if(text.length>200000)throw Error('Split this file into smaller batches.');
  const [header,...lines]=text.trim().split(/\r\n?|\n/);
  const titles=fields(header,()=>{throw Error('Check the header row.');}).join(',').toLowerCase();
  if(titles!==columns && titles!==columns.slice(0,-8))throw Error('Start with the header shown in the example.');
  const seen=new Set(), records=[];
  lines.forEach((line,i)=>{
    if(!line.trim())return;
    const fail=msg=>{throw Error('Line '+(i+2)+' — '+msg);};
    const cells=fields(line,fail);
    if(cells.length<5||cells.length>6 || (cells.length===6&&!titles.endsWith('variant')))fail('Check the number of fields.');
    const [date,title,grade,format,score,variant='']=cells;
    if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
      new Date(date).toISOString().slice(0,10)!==date||date<'1900-01-01'||date>lastDay)fail('Use a valid date through today, YYYY-MM-DD.');
    const key=title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    if(!key||title.length>140||variant.length>120||/[\x00-\x1f]/.test(title+variant))fail('Check the workout name or variant.');
    const division=grade.toLowerCase(),type=format.toLowerCase();
    if(!['rx','scaled'].includes(division))fail('Use Rx or Scaled.');
    const sets=parseSets(type,score,fail);
    const unit=['lb','kg'].includes(type)?type:'', kind=unit?'weight':type;
    const id=[date,key,division,kind].join('|');
    if(seen.has(id))fail('Duplicate workout, division and score type. Combine lifting sets on one line.');
    seen.add(id);
    records.push({date,title,division,kind,unit,sets,variant});
  });
  if(!records.length||records.length>500)throw Error('Use 1 to 500 results per import.');
  return records;
}
