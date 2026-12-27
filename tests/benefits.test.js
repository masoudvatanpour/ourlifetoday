import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyYear,emptyEmployer,summarizeBenefits,hsaLimit,maxRetirementRate,attentionTasks,LIMITS } from '../src/lib/benefits.js';
import {returnRoute} from '../src/lib/returnRoute.js';
import {readFileSync} from 'node:fs';
import {prioritizePersonalApps} from '../src/lib/directoryCatalog.js';
const create=()=>({...emptyYear(),retirementOutside:0,retirementOutsideFuture:0,hsaOutside:0,hsaOutsideFuture:0,dependentOutside:0,dependentOutsideFuture:0,selfMonths:12,familyMonths:0,filing:'jointOrSingle',employers:[
  {...emptyEmployer('Employer A'),retirement:10000,match:3000,retirementRate:5,payRemaining:100000,hsa:1000,hsaEmployer:500,hsaFuture:3000,dependent:0,dependentFuture:0,esppGrantValue:20000,esppCash:17000,esppRate:10,esppPayRemaining:10000,verified:true},
  {...emptyEmployer('Employer B'),retirement:12000,match:0,retirementRate:4,payRemaining:100000,hsa:0,hsaEmployer:0,hsaFuture:0,dependent:4000,dependentFuture:3000,esppGrantValue:20000,esppCash:17000,esppRate:0,esppPayRemaining:0,verified:true}
]});
test('shared salary deferral limit excludes match; projects both employers',()=>{
 const d=create(),s=summarizeBenefits(d,2026);
 assert.equal(s.retirement.known,22000);assert.equal(s.retirement.projected,31000);
 assert.equal(s.retirement.status,'Projected over');assert.equal(s.match,3000);
 assert.equal(s.retirement.remaining,2500);assert.equal(maxRetirementRate(d,2026,d.employers[0].id),0);
 d.employers[1].retirementRate=1;assert.equal(maxRetirementRate(d,2026,d.employers[0].id),1.5);
 assert.equal(LIMITS[2027].retirement,25500);
});
test('unknown values cannot yield a complete projection; known excess still warns',()=>{
 const d=create();d.employers[1].retirement=null;
 let s=summarizeBenefits(d,2026);assert.equal(s.retirement.projected,null);assert.equal(s.retirement.remaining,null);
 assert.equal(maxRetirementRate(d,2026,d.employers[0].id),null);
 d.employers[0].retirement=25000;s=summarizeBenefits(d,2026);assert.equal(s.retirement.status,'Over limit');
});
test('HSA eligibility prorates, counts employer deposits; DCFSA household and filing rules',()=>{
 const d=create();assert.equal(hsaLimit(d,2026),4400);d.selfMonths=6;d.familyMonths=6;
 assert.equal(hsaLimit(d,2026),6575);assert.equal(summarizeBenefits(d,2026).hsa.known,1500);
 d.familyMonths=7;assert.equal(hsaLimit(d,2026),null);
 d.hsaOverride=6000;assert.equal(hsaLimit(d,2026),6000);
 d.dependentOutside=600;assert.equal(summarizeBenefits(d,2026).dependent.status,'Projected over');
 d.filing='separate';assert.equal(summarizeBenefits(d,2026).dependent.status,'Over limit');
 assert.equal(summarizeBenefits(d,2028).retirement.limit,null);
});
test('ESPP separates unrelated employers, combines only explicit related group; cash not rights',()=>{
 const d=create();let s=summarizeBenefits(d,2026);
 assert.equal(s.espp.length,2);assert.equal(s.espp[0].cash,17000);assert.equal(s.espp[0].known,20000);
 assert.notEqual(s.espp[0].status,'Review limit');
 d.employers.forEach(e=>e.esppGroup='Same affiliate');s=summarizeBenefits(d,2026);
 assert.equal(s.espp.length,1);assert.equal(s.espp[0].known,40000);assert.equal(s.espp[0].status,'Review limit');
});
test('tasks span years, including urgent and overdue; private route requires authentication',()=>{
 const t=[{done:false,due_date:'2027-01-01',priority:'normal'},{done:false,due_date:'2026-01-01',priority:'normal'},{done:false,priority:'urgent'},{done:true,priority:'urgent'}];
 assert.equal(attentionTasks(t,'2026-12-21').length,2);
 assert.equal(returnRoute('/benefits/'),'/benefits');
 const app=readFileSync('src/App.jsx','utf8');assert.ok(app.indexOf('if (!supabaseUser)')<app.indexOf("if (page === 'benefits')"));
 assert.match(app,/path="\/benefits" element={<Session page="benefits"/);
 const guest=prioritizePersonalApps({signedIn:false,training:false,studio:[]});
 assert.ok(!guest.personalApps.some(app=>app.href==='/benefits'));
 const member=prioritizePersonalApps({signedIn:true,training:false,studio:[]});
 assert.match(app,/<OwnerOnly userId=\{supabaseUser.id\}><Benefits/);
 assert.ok(!member.personalApps.some(app=>app.href==='/benefits'));
});
