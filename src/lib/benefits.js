// US federal reference limits. Plan rules and individual eligibility may differ.
export const LIMITS = {
  2026: { retirement: 24500, hsaSelf: 4400, hsaFamily: 8750, dependent: 7500, separate: 3750 },
  2027: { retirement: 25500, hsaSelf: 4500, hsaFamily: 9000, dependent: 7500, separate: 3750 },
};
export const SOURCES = {
  retirement: 'https://www.irs.gov/newsroom/401k-limit-increases-to-25500-for-2027-ira-limit-remains-7500',
  correction: 'https://www.irs.gov/retirement-plans/plan-participant-employee/retirement-topics-401k-and-profit-sharing-plan-contribution-limits',
  hsa: 'https://www.irs.gov/publications/p969',
  hsa2026: 'https://www.irs.gov/pub/irs-drop/rp-25-19.pdf',
  hsa2027: 'https://www.irs.gov/pub/irs-drop/rp-26-24.pdf',
  dependent: 'https://www.irs.gov/instructions/i2441',
  espp: 'https://uscode.house.gov/us/usc/119-124/t26/s423/',
};
export const money = n => n == null ? 'Not entered' : new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
export const amount = n => n === '' || n == null || !Number.isFinite(Number(n)) || Number(n)<0 ? null : Number(n);
const sum = values => Math.round(values.reduce((a,b)=>a+(b ?? 0),0)*100)/100;
export const complete = values => values.every(v=>v != null);
export function emptyEmployer(name='') {
  return { id: crypto.randomUUID(), name, retirement:null, match:null, retirementRate:null, payRemaining:null,
    hsa:null, hsaEmployer:null, hsaFuture:null, dependent:null, dependentFuture:null,
    esppCash:null, esppRate:null, esppPayRemaining:null, esppGrantValue:null, esppGroup:'', esppNext:'', esppStart:'', esppEnd:'',
    medical:'Unknown', dental:'Unknown', vision:'Unknown', life:'Unknown', disability:'Unknown', verified:false, checked:'', notes:'' };
}
export function emptyYear() {
  return { employers:[], selfMonths:null, familyMonths:null, hsaOutside:null, hsaOutsideFuture:null,
    hsaOverride:null, dependentOutside:null, dependentOutsideFuture:null, filing:'unknown', retirementOutside:null, retirementOutsideFuture:null };
}
export function hsaLimit(data, year) {
  const l=LIMITS[year]; if (!l) return null;
  const override=amount(data.hsaOverride);
  if (override!==null) return override;
  const self=amount(data.selfMonths), family=amount(data.familyMonths);
  if (self===null || family===null || !Number.isInteger(self) || !Number.isInteger(family) || self+family>12) return null;
  return Math.floor((self*l.hsaSelf+family*l.hsaFamily)/12*100)/100;
}
function rateProjection(rate,pay) {
  rate=amount(rate); pay=amount(pay);
  if (rate===0 || pay===0) return 0;
  return rate==null || pay==null || rate>100 ? null : Math.round(rate*pay)/100;
}
function bucket(label, limit, actual, future, verified=true) {
  const known=sum(actual), knownFuture=sum(future);
  const actualComplete=actual.length>0 && complete(actual);
  const forecastComplete=actualComplete && complete(future);
  const projected=forecastComplete ? sum([known,knownFuture]) : null;
  const remaining=limit==null || !actualComplete ? null : Math.round((limit-known)*100)/100;
  let status='Needs data';
  if (limit!=null && known>limit) status='Over limit';
  else if (limit!=null && sum([known,knownFuture])>limit) status='Projected over';
  else if (limit!=null && known===limit) status=actualComplete?'At limit':'At limit · verify';
  else if (forecastComplete && limit!=null && projected>=limit*.9) status='Near limit';
  else if (forecastComplete && limit!=null) status=verified?'On track':'Estimate';
  return {label,limit,known,actualComplete,knownFuture,projected,remaining,status,verified,forecastComplete};
}
export function summarizeBenefits(data,year) {
  const employers=data.employers || [], l=LIMITS[year], verified=employers.length>0 && employers.every(e=>e.verified);
  const map=k=>employers.map(e=>amount(e[k]));
  const retirement=bucket('401(k) employee deferrals',l?.retirement ?? null,[...map('retirement'),amount(data.retirementOutside)],
    [...employers.map(e=>rateProjection(e.retirementRate,e.payRemaining)),amount(data.retirementOutsideFuture)],verified);
  const hsa=bucket('HSA contributions',hsaLimit(data,year),[...map('hsa'),...map('hsaEmployer'),amount(data.hsaOutside)],
    [...map('hsaFuture'),amount(data.hsaOutsideFuture)],verified);
  const dcap=data.filing==='jointOrSingle'?l?.dependent:data.filing==='separate'?l?.separate:null;
  const dependent=bucket('Dependent care FSA',dcap??null,[...map('dependent'),amount(data.dependentOutside)],
    [...map('dependentFuture'),amount(data.dependentOutsideFuture)],verified);
  const groups=new Map();
  for (const e of employers) {
    const key=e.esppGroup?.trim().toLowerCase() || e.id;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(e);
  }
  const espp=[...groups.values()].map(group=>{
    const val=group.map(e=>amount(e.esppGrantValue));
    const cash=group.map(e=>amount(e.esppCash));
    const future=group.map(e=>rateProjection(e.esppRate,e.esppPayRemaining));
    const known=sum(val), all=complete(val);
    return {name:group.map(e=>e.name||'Unnamed employer').join(' + '),known,complete:all,
      status:known>25000?'Review limit':known===25000?'At limit':!all?'Needs plan data':'Review plan rights',
      cash:sum(cash),cashComplete:complete(cash),futureCash:complete(future)?sum(future):null};
  });
  return {retirement,hsa,dependent,espp,match:sum(map('match')),matchComplete:complete(map('match')) && employers.length>0};
}
export function maxRetirementRate(data,year,id) {
  const employer=data.employers.find(e=>e.id===id);
  const limit=LIMITS[year]?.retirement;
  if (!employer || !limit) return null;
  const paid=[...data.employers.map(e=>amount(e.retirement)),amount(data.retirementOutside)];
  const otherFuture=[...data.employers.filter(e=>e.id!==id).map(e=>rateProjection(e.retirementRate,e.payRemaining)),amount(data.retirementOutsideFuture)];
  const pay=amount(employer.payRemaining);
  if (!complete(paid)||!complete(otherFuture)||!pay) return null;
  return Math.min(100,Math.max(0,Math.floor((limit-sum(paid)-sum(otherFuture))/pay*10000)/100));
}
export function attentionTasks(tasks, today) {
  return tasks.filter(t=>!t.done && (t.priority==='urgent' || (t.due_date && t.due_date<=today)))
}
export function taskOrder(a,b) {
  return Number(a.done)-Number(b.done) || Number(b.priority==='urgent')-Number(a.priority==='urgent') ||
    (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.title.localeCompare(b.title);
}
