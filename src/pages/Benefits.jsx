import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, Info, Check, CircleAlert, LockKeyhole, Plus, RefreshCw, Wallet, Trash2 } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import { supabase } from '../lib/supabase';
import { counterToday } from '../lib/counters';
import { LIMITS, SOURCES, amount, attentionTasks, emptyEmployer, emptyYear, money, maxRetirementRate, summarizeBenefits, taskOrder } from '../lib/benefits';
import './Benefits.css';

const taskFields='id,tax_year,title,details,due_date,priority,done';
const yearFields='tax_year,data,revision';
const coverageOptions=['Unknown','Enrolled','Waived','Not offered','Ended','Pending'];
const currentYear=()=>Number(counterToday().slice(0,4));
const dateLabel=date=>date ? new Date(date+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}) : 'No due date';

function NumberInput({label,value,onChange,max=100000000,step='0.01',hint}) {
  return <label className="benefit-field">{label}<input type="number" min="0" max={max} step={step} placeholder="Unknown"
    value={value??''} onChange={e=>onChange(amount(e.target.value))}/>{hint&&<small>{hint}</small>}</label>;
}
function TextInput({label,value,onChange,maxLength=100,type='text',required=false}) {
  return <label className="benefit-field">{label}<input type={type} required={required} value={value??''} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></label>;
}
function SelectInput({label,value,onChange,options}) {
  return <label className="benefit-field">{label}<select value={value} onChange={e=>onChange(e.target.value)}>
    {options.map(option=>Array.isArray(option)?<option key={option[0]} value={option[0]}>{option[1]}</option>:<option key={option}>{option}</option>)}
  </select></label>;
}
function CapCard({item}) {
  const over=item.status==='Over limit'||item.status==='Projected over';
  const pct=item.limit>0?Math.min(100,Math.max(0,item.known/item.limit*100)):0;
  return <article className={'benefit-meter '+(over?'benefit-danger':'')}>
    <div className="flex items-start justify-between gap-2 flex-wrap"><h3>{item.label}</h3><span className="benefit-status">{item.status}</span></div>
    <div className="benefit-amount">{money(item.known)} <small>{item.actualComplete?(item.verified?'entered YTD':'entered · verify'):'known · incomplete'}</small></div>
    <div className="benefit-progress" aria-label={item.limit==null?'Limit not established':Math.round(pct)+' percent of limit entered'}><span style={{width:pct+'%'}}/></div>
    <dl className="benefit-metrics"><div><dt>Reference limit</dt><dd>{money(item.limit)}</dd></div><div><dt>{item.remaining<0?'Excess entered':'Room remaining'}</dt><dd>{money(item.remaining==null?null:Math.abs(item.remaining))}</dd></div><div><dt>Year-end projection</dt><dd>{money(item.projected)}</dd></div></dl>
  </article>;
}

function EmployerEditor({employer:e,update,remove,rate}) {
  const n=(key,label,params={})=><NumberInput key={key} label={label} value={e[key]} onChange={v=>update(key,v)} {...params}/>;
  const t=(key,label,params={})=><TextInput key={key} label={label} value={e[key]} onChange={v=>update(key,v)} {...params}/>;
  const [expanded,setExpanded]=useState(!e.name);
  return <details className="panel benefit-employer" open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)}>
    <summary><span>{e.name||'Unnamed employer'}</span><small>{e.verified?'Reviewed '+(e.checked||''):'Needs verification'}</small></summary>
    <div className="benefit-editor">
      <div className="benefit-fields">{t('name','Employer name',{maxLength:80,required:true})}{t('checked','Last checked',{type:'date'})}</div>
      <h3>Retirement · 401(k)</h3>
      <div className="benefit-fields">{n('retirement','Employee deferrals YTD (pre-tax + Roth)')}{n('match','Employer match YTD')}{n('retirementRate','Employee deferral rate (%)',{max:100})}{n('payRemaining','Eligible gross pay remaining this year',{hint:'Include any eligible bonuses; enter 0 if no more pay.'})}</div>
      <p className="benefit-hint">{rate==null?'Enter all employee deferrals and remaining pay to estimate a maximum rate.':('Estimated maximum rate at this employer: '+rate.toFixed(2)+'% with other planned deferrals held fixed. Round down to a rate your payroll accepts.')}</p>
      <h3>Health and insurance coverage</h3>
      <div className="benefit-fields">{['medical','dental','vision','life','disability'].map(k=><SelectInput key={k} label={k[0].toUpperCase()+k.slice(1)} value={e[k]||'Unknown'} options={coverageOptions} onChange={v=>update(k,v)}/>)}</div>
      <h3>HSA and dependent care</h3>
      <div className="benefit-fields">{n('hsa','HSA employee YTD')}{n('hsaEmployer','HSA employer YTD')}{n('hsaFuture','HSA expected remaining (employee + employer)')}{n('dependent','Dependent care FSA YTD')}{n('dependentFuture','Dependent care FSA expected remaining')}</div>
      <h3>ESPP</h3>
      <div className="benefit-fields">{n('esppCash','Amounts withheld for purchases YTD')}{n('esppRate','ESPP paycheck rate (%)',{max:100})}{n('esppPayRemaining','Eligible ESPP pay remaining')}{n('esppGrantValue','Section 423 grant-date FMV rights accrued for this year',{hint:'Use plan administrator value, not cash withheld or market value today.'})}{t('esppGroup','Related employer group (optional)')}{t('esppStart','Offering start',{type:'date'})}{t('esppEnd','Offering end',{type:'date'})}{t('esppNext','Next purchase / election date',{type:'date'})}</div>
      <label className="benefit-field">Plan notes (optional)<textarea rows={2} value={e.notes||''} maxLength={1200} onChange={ev=>update('notes',ev.target.value)} placeholder="Enrollment, matching, vesting, deadlines, life insurance, or next step"/></label>
      <label className="benefit-check"><input type="checkbox" checked={Boolean(e.verified)} onChange={ev=>update('verified',ev.target.checked)}/> I checked these figures against my payroll / benefits records.</label>
      <button type="button" className="olt-quiet benefit-remove" onClick={remove}><Trash2 size={16} aria-hidden/> Remove employer from draft</button>
    </div>
  </details>;
}
function TaskEditor({initial,year,onCancel,onSave,busy}) {
  const [item,setItem]=useState(initial||{tax_year:year,title:'',details:'',due_date:'',priority:'normal'});
  const change=(key,value)=>setItem(old=>({...old,[key]:value}));
  return <form className="benefit-task-form" onSubmit={e=>{e.preventDefault();onSave({...item,title:item.title.trim(),details:item.details.trim(),due_date:item.due_date||null});}}>
    <TextInput label="Action" value={item.title} onChange={v=>change('title',v)} maxLength={180}/>
    <label className="benefit-field">What to do / check<textarea rows={2} maxLength={1200} value={item.details} onChange={e=>change('details',e.target.value)}/></label>
    <div className="benefit-fields"><TextInput label="Due date" type="date" value={item.due_date} onChange={v=>change('due_date',v)}/>
      <SelectInput label="Priority" value={item.priority} onChange={v=>change('priority',v)} options={['normal','urgent']}/></div>
    <div className="flex flex-wrap gap-2"><button className="primary" disabled={busy||!item.title.trim()}>Save action</button><button type="button" onClick={onCancel} className="olt-quiet" disabled={busy}>Cancel</button></div>
  </form>;
}

export default function Benefits() {
  const [year,setYear]=useState(currentYear);
  const [today,setToday]=useState(counterToday);
  const [rows,setRows]=useState(null);
  const [tasks,setTasks]=useState(null);
  const [draft,setDraft]=useState(emptyYear);
  const [dirty,setDirty]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,reload]=useState(0);
  const [editingTask,setEditingTask]=useState(null);
  const [showInfo,setShowInfo]=useState(false);
  const [showDone,setShowDone]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setInterval(()=>setToday(counterToday()),60000);
    setRows(null);setTasks(null);setError('');
    Promise.all([
      supabase.from('benefit_years').select(yearFields).order('tax_year').abortSignal(controller.signal),
      supabase.from('benefit_tasks').select(taskFields).order('due_date').abortSignal(controller.signal)
    ]).then(([years,actions])=>{
      if(controller.signal.aborted)return;
      if(years.error||actions.error){setError('Could not load your Benefits Hub. Try refreshing.');return;}
      setRows(years.data);setTasks(actions.data);
      setDraft({...emptyYear(),...(years.data.find(r=>r.tax_year===year)?.data||{})});setDirty(false);
    }).catch(()=>{if(!controller.signal.aborted)setError('Could not load your Benefits Hub. Try refreshing.');});
    return()=>{controller.abort();clearInterval(timer);};
  },[revision,year]);
  function refresh() { if(!busy && (!dirty&&!editingTask || window.confirm('Discard unsaved benefit changes and refresh?'))){setEditingTask(null);reload(n=>n+1);} }
  useEffect(()=>{
    const pull=e=>{e.preventDefault();refresh();};
    const unload=e=>{if(dirty||busy||editingTask){e.preventDefault();e.returnValue='';}};
    window.addEventListener('olt-pull-refresh',pull);window.addEventListener('beforeunload',unload);
    return()=>{window.removeEventListener('olt-pull-refresh',pull);window.removeEventListener('beforeunload',unload);};
  },[dirty,busy,editingTask]);
  function changeYear(next) {
    if(busy||next===year)return;
    if((dirty||editingTask)&&!window.confirm('Switch years and discard unsaved changes?'))return;
    setEditingTask(null);setMessage('');setRows(null);setTasks(null);setYear(next);
  }
  function update(k,v){setDraft(old=>({...old,[k]:v}));setDirty(true);}
  function updateEmployer(id,k,v){
    setDraft(old=>({...old,employers:old.employers.map(e=>e.id===id?{...e,[k]:v,...(k!=='verified'&&k!=='checked'?{verified:false}:{})}:e)}));setDirty(true);
  }
  async function run(operation) {
    if(lock.current)return false;
    lock.current=true;setBusy(true);setMessage('');setError('');
    try {await operation();return true;} catch {setError('Could not confirm this change. Your draft is still here; refresh and check the saved record before retrying.');return false;}
    finally{lock.current=false;setBusy(false);}
  }
  async function savePlan(event) {
    event.preventDefault();
    if(!dirty||!rows)return;
    if(draft.employers.some(e=>!e.name.trim())){setError('Enter a name for each employer.');return;}
    if((draft.selfMonths??0)+(draft.familyMonths??0)>12){setError('HSA eligibility months cannot total more than 12.');return;}
    await run(async()=>{
      const existing=rows.find(r=>r.tax_year===year);
      const table=supabase.from('benefit_years');
      const q=existing?table.update({data:draft,revision:existing.revision+1}).eq('tax_year',year).eq('revision',existing.revision):table.insert({tax_year:year,data:draft});
      const {data,error}=await q.select(yearFields).single();
      if(error||!data)throw Error();
      setRows(old=>[...old.filter(r=>r.tax_year!==year),data]);setDirty(false);setMessage('Benefit plan saved.');
    });
  }
  async function saveTask(item){
    const {id,done,...payload}=item;
    const ok=await run(async()=>{
      const table=supabase.from('benefit_tasks');
      const {data,error}=await (id?table.update(payload).eq('id',id):table.insert(payload)).select(taskFields).single();
      if(error||!data)throw Error();
      setTasks(old=>[...old.filter(t=>t.id!==data.id),data]);setMessage('Action saved.');
    });
    if(ok)setEditingTask(null);
  }
  async function toggleTask(item){
    await run(async()=>{
      const {data,error}=await supabase.from('benefit_tasks').update({done:!item.done}).eq('id',item.id).select(taskFields).single();
      if(error||!data)throw Error();setTasks(old=>old.map(t=>t.id===data.id?data:t));
    });
  }
  async function removeTask(item){
    if(!window.confirm('Remove this action from Benefits Hub?'))return;
    await run(async()=>{
      const {data,error}=await supabase.from('benefit_tasks').delete().eq('id',item.id).select('id').single();
      if(error||!data)throw Error();setTasks(old=>old.filter(t=>t.id!==item.id));
    });
  }
  async function deleteYear(){
    if(!window.confirm('Delete the entire saved benefit plan for '+year+'? Its separate actions will remain.'))return;
    await run(async()=>{
      const r=rows.find(r=>r.tax_year===year);
      const {data,error}=await supabase.from('benefit_years').delete().eq('tax_year',year).eq('revision',r.revision).select('tax_year').single();
      if(error||!data)throw Error();
      setRows(old=>old.filter(r=>r.tax_year!==year));setDraft(emptyYear());setDirty(false);setMessage('Year plan removed.');
    });
  }
  const summary=summarizeBenefits(draft,year);
  const taskList=[...(tasks||[])].sort(taskOrder);
  const urgent=attentionTasks(taskList,today);
  const planFields=(key,label,opts={})=><NumberInput key={key} label={label} value={draft[key]} onChange={v=>update(key,v)} {...opts}/>;
  const years=[...new Set([currentYear()-1,currentYear(),currentYear()+1,...Object.keys(LIMITS).map(Number),...(rows||[]).map(r=>r.tax_year)])].sort((a,b)=>b-a);
  return <>
    <AppHeader title="Benefits Hub" />
    <main className="content benefits">
      <header className="benefit-heading">
        <div>
          <div className="benefit-title">
            <h1>Benefits Hub</h1>
            <button className="benefit-info" aria-label="About Benefits Hub" aria-expanded={showInfo}
              aria-controls="benefit-about" onClick={()=>setShowInfo(v=>!v)}><Info size={19} aria-hidden/></button>
          </div>
          <p className="benefit-eyebrow"><LockKeyhole size={15} aria-hidden/> Private · employment &amp; tax planning</p>
        </div>
        <button className="olt-quiet" aria-label="Refresh benefits" onClick={refresh} disabled={busy}><RefreshCw size={17} aria-hidden/><span>Refresh</span></button>
      </header>
      <div hidden={!showInfo} id="benefit-about" className="benefit-hint">
        Track deadlines across years and compare contributions and coverage by employer.
        Choose a tax year to edit your plan. See Federal sources &amp; calculation assumptions below for how estimates work.
        Keep account numbers, passwords and medical details out of your notes.
      </div>
      {error&&<p role="alert" className="benefit-error">{error}</p>}{message&&<p role="status" className="benefit-message">{message}</p>}
      {!rows||!tasks?<p role="status">{error?'Data unavailable.':'Loading your private benefits…'}</p>:<>
      <section className="benefit-attention panel" aria-labelledby="attention-heading"><header><div><h2 id="attention-heading">Action center</h2><p>{urgent.length} urgent or due · all tax years</p></div><button type="button" className="primary" disabled={busy||!!editingTask} onClick={()=>setEditingTask({})}><Plus size={18} aria-hidden/> Add action</button></header>
        {editingTask&&!editingTask.id&&<TaskEditor key="new" year={year} busy={busy} onSave={saveTask} onCancel={()=>setEditingTask(null)}/>}
        {!taskList.some(t=>!t.done)&&<p>No open actions. Add a payroll check, enrollment or correction deadline.</p>}
        <ul className="benefit-tasks">{taskList.filter(t=>!t.done||showDone).map(t=><li key={t.id}>
          {editingTask?.id===t.id?<TaskEditor key={t.id} initial={t} year={year} busy={busy} onSave={saveTask} onCancel={()=>setEditingTask(null)}/>:
            <><div className="benefit-task-main"><button type="button" className="olt-quiet benefit-check-btn" aria-label={(t.done?'Reopen ':'Complete ')+t.title} disabled={busy||!!editingTask} onClick={()=>toggleTask(t)}>{t.done?'Undo':<Check size={18} aria-hidden/>}</button>
            <div><strong className={t.done?'line-through':''}>{t.title}</strong><p className="benefit-task-meta"><span>{t.tax_year} · {dateLabel(t.due_date)}</span>
              {!t.done&&t.priority==='urgent'&&<strong className="benefit-urgent">Urgent</strong>}
              {!t.done&&t.due_date&&t.due_date<today&&<strong className="benefit-overdue">Overdue</strong>}</p>{t.details&&<p className="benefit-task-detail">{t.details}</p>}</div></div>
            <div className="benefit-task-actions"><button className="olt-quiet" disabled={busy||!!editingTask} onClick={()=>setEditingTask(t)}>Edit</button><button className="olt-quiet" disabled={busy||!!editingTask} onClick={()=>removeTask(t)} aria-label={'Remove '+t.title}><Trash2 size={16} aria-hidden/></button></div></>}
        </li>)}</ul>
        {taskList.some(t=>t.done)&&<button className="olt-quiet" onClick={()=>setShowDone(v=>!v)}>{showDone?'Hide completed':'Show completed'} ({taskList.filter(t=>t.done).length})</button>}
      </section>
      <div className="benefit-year-row"><h2>Annual contribution plan</h2><label className="benefit-year">Tax year <span><select value={year} disabled={busy} onChange={e=>changeYear(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select><ChevronDown size={18} aria-hidden/></span></label></div>
      {dirty&&<p className="benefit-message" role="status">Unsaved draft · totals below are a preview.</p>}
      {!LIMITS[year]&&<p className="benefit-error"><CircleAlert size={17} aria-hidden/> This year has no verified federal reference limits in the app. Enter data, but verify the limits separately.</p>}
      <section className="benefit-meters" aria-label="Contribution limits"><CapCard item={summary.retirement}/><CapCard item={summary.hsa}/><CapCard item={summary.dependent}/></section>
      <section className="panel benefit-espp"><h2>ESPP · plan by plan</h2>
        {!summary.espp.length?<p className="benefit-hint">Add an employer to track the plan.</p>:<div className="benefit-espp-grid">{summary.espp.map(g=><article key={g.name}><strong>{g.name}</strong><span className="benefit-status">{g.status}</span><dl className="benefit-metrics"><div><dt>Grant-date rights entered</dt><dd>{money(g.known)}{!g.complete?' · incomplete':''}</dd></div><div><dt>Cash withheld YTD</dt><dd>{money(g.cash)}{!g.cashComplete?' · incomplete':''}</dd></div><div><dt>Additional planned cash</dt><dd>{money(g.futureCash)}</dd></div></dl></article>)}</div>}
      </section>
      {draft.employers.length>0&&<section className="panel benefit-espp" aria-label="Coverage and current elections"><h2>Employer comparison</h2><div className="benefit-espp-grid">{draft.employers.map(e=><article key={e.id}><strong>{e.name||'Unnamed employer'}</strong><dl className="benefit-metrics"><div><dt>401(k) rate</dt><dd>{e.retirementRate==null?'Unknown':e.retirementRate+'%'}</dd></div><div><dt>ESPP rate</dt><dd>{e.esppRate==null?'Unknown':e.esppRate+'%'}</dd></div><div><dt>Medical</dt><dd>{e.medical}</dd></div><div><dt>Dental</dt><dd>{e.dental}</dd></div><div><dt>Vision</dt><dd>{e.vision}</dd></div><div><dt>Next ESPP date</dt><dd>{dateLabel(e.esppNext)}</dd></div></dl></article>)}</div></section>}
      <form onSubmit={savePlan} onInvalid={event=>{
        const section=event.target.closest('details');
        if(section)section.open=true;
      }}>
        <fieldset disabled={busy} className="benefit-fieldset">
          <details className="panel benefit-settings">
            <summary>Other contributions &amp; household details</summary>
            <p>Include only amounts missing from the employers below. Leave unknown amounts blank. Enter 0 for confirmed none.</p>
            <h3>401(k) contributions from other plans</h3>
            <div className="benefit-fields">
              {planFields('retirementOutside','Other plan employee deferrals YTD')}{planFields('retirementOutsideFuture','Other plan deferrals remaining')}
            </div>
            <h3>HSA coverage and other deposits</h3>
            <div className="benefit-fields">
              {planFields('selfMonths','Eligible self-only HSA months',{max:12,step:1})}{planFields('familyMonths','Eligible family HSA months',{max:12,step:1})}
              {planFields('hsaOverride','Verified effective HSA limit (optional)',{hint:'Only override after confirming eligibility, spouse allocation, catch-up or last-month rule.'})}
              {planFields('hsaOutside','Other / allocated spouse HSA contributions YTD')}{planFields('hsaOutsideFuture','Other / allocated spouse HSA contributions remaining')}
            </div>
            <h3>Dependent care FSA and filing status</h3>
            <div className="benefit-fields">
              <SelectInput label="DCFSA filing status" value={draft.filing} onChange={v=>update('filing',v)} options={[[ 'unknown','Not confirmed'],['jointOrSingle','Joint / single / eligible unmarried'],['separate','Married filing separately']]}/>
              {planFields('dependentOutside','Other / spouse DCFSA YTD')}{planFields('dependentOutsideFuture','Other / spouse DCFSA remaining')}
            </div>
          </details>
          <div className="benefit-year-row"><h2>Employers &amp; elections</h2><button className="olt-quiet" type="button" onClick={()=>update('employers',[...draft.employers,emptyEmployer()])} disabled={draft.employers.length>=12}><Plus size={17} aria-hidden/> Add employer</button></div>
          {!draft.employers.length&&<div className="panel benefit-empty"><Wallet size={32} aria-hidden/><p>Add employers to compare payroll and coverage.</p></div>}
          {draft.employers.map(e=><EmployerEditor key={e.id} employer={e} update={(k,v)=>updateEmployer(e.id,k,v)} rate={maxRetirementRate(draft,year,e.id)} remove={()=>{if(window.confirm('Remove employer from this year? Save the draft to apply.'))update('employers',draft.employers.filter(x=>x.id!==e.id));}}/>)}
          <div className="benefit-save"><button className="primary" disabled={!dirty||busy}>Save {year} plan</button>{rows.some(r=>r.tax_year===year)&&<button type="button" className="olt-quiet benefit-remove" onClick={deleteYear}>Delete saved year</button>}<span>{dirty?'Unsaved changes':'No unsaved changes'}</span></div>
        </fieldset>
      </form>
      <details className="panel benefit-sources"><summary>Federal sources &amp; calculation assumptions</summary>
        <h3>401(k)</h3>
        <p>Employer match this year: {draft.employers.some(e=>e.match!=null)?money(summary.match)+(summary.matchComplete?'':' (partial)'):'Not entered'}. The employee limit excludes matching contributions. Estimates use the standard limit for people under 50.</p>
        <h3>Health savings account (HSA)</h3>
        <p>Totals include employer deposits. The estimate uses eligible months of self-only and family coverage. Spouse allocations, other coverage, catch-up contributions and the last-month rule can change your limit.</p>
        <h3>Dependent care FSA</h3>
        <p>The estimate includes household contributions and uses your filing status. Your plan and earned income may limit eligibility.</p>
        <h3>Employee stock purchase plan (ESPP)</h3>
        <p>Each employer group is assessed separately. The §423 calculation uses the grant-date value of purchase rights. Paycheck deductions are shown separately. Confirm accrued rights with your plan administrator.</p>
        <h3>Federal references</h3>
        <p>Limits reviewed for 2026 and 2027. Calculator estimates are based on manually entered data. Verify payroll, administrator rules, filing status and eligibility before changing elections. The tracker does not change deductions or file corrections.</p><ul><li><a href={SOURCES.retirement} target="_blank" rel="noreferrer">IRS 401(k) 2026/2027 limits</a> · <a href={SOURCES.correction} target="_blank" rel="noreferrer">excess deferral correction</a></li><li><a href={SOURCES.hsa} target="_blank" rel="noreferrer">IRS HSA eligibility</a> · <a href={SOURCES.hsa2026} target="_blank" rel="noreferrer">2026</a> · <a href={SOURCES.hsa2027} target="_blank" rel="noreferrer">2027 limits</a></li><li><a href={SOURCES.dependent} target="_blank" rel="noreferrer">Dependent care exclusion</a></li><li><a href={SOURCES.espp} target="_blank" rel="noreferrer">26 USC §423 ESPP rule</a></li></ul></details>
      </>}
    </main></>;
}
