import test from 'node:test';
import assert from 'node:assert/strict';
import {policyFor,policyProgram,policyCardio,reviewChallenge,validateCheck,shift,POLICY_PREFIX,CHECK_PREFIX} from '../engine/coach-policy.mjs';
import {buildAthleticProfile} from '../engine/athletic-profile.mjs';
import {suggestTrainingDraft} from '../engine/cut30.mjs';
import {buildPeriodTracker} from '../engine/period-tracker.mjs';
const start='2026-11-30',days=Array.from({length:7},(_,i)=>shift(start,i));
test('baseline prospective and actual weekly prescription exactly matches target',()=>{
 assert.equal(policyFor([],shift(start,-1)),null);const p=policyFor([],start);assert.equal(p.steps,9000);
 assert.equal(days.map(policyProgram).filter(x=>x!=='Recupero').length,5);
 assert.equal(days.reduce((sum,d)=>sum+policyCardio(policyProgram(d),p),0),220);
 assert.equal(days.reduce((sum,d)=>sum+suggestTrainingDraft({},d,{coachPolicy:p}).cardio.duration_min,0),220);
 const a=buildPeriodTracker({today:days[6],programFor:policyProgram,targetsFor:()=>({}),coachPolicyFor:d=>policyFor([],d)});
 assert.equal(a.metrics.steps.full,63000);assert.equal(a.metrics.cardio.full,220);assert.equal(a.cardioPlanned,220);assert.equal(a.metrics.sessions.full,5);
});
test('three closed complete weeks, documented recovery and comparable progress required',()=>{
 const today='2026-12-21',config=Array.from({length:21},(_,i)=>{const date=shift(start,i);return {chiave:CHECK_PREFIX+date,valore:JSON.stringify(validateCheck({sleep:8,fatigue:2},date))};});
 const weeks=[0,7,14].map(i=>({start:shift(start,i),complete:true,steps:64000,stepsGoal:63000,cardio:225,cardioGoal:220,sessions:5,sessionsGoal:5}));
 const input={today,config,weeks,performance:[{date:shift(start,18),outcome:'improvement'}]};
 assert.equal(reviewChallenge({...input,config:[]}).status,'hold');assert.equal(reviewChallenge({...input,weeks:weeks.slice(1)}).status,'hold');
 const r=reviewChallenge(input);assert.equal(r.status,'advance');assert.equal(r.proposal.steps,9500);assert.equal(r.proposal.cardio,220);
 const saved=[...config,{chiave:POLICY_PREFIX+r.effective,valore:JSON.stringify(r.proposal)}];
 assert.equal(policyFor(saved,today).steps,9000);assert.equal(policyFor(saved,r.effective).steps,9500);assert.equal(reviewChallenge({...input,config:saved}).status,'scheduled');
 assert.equal(reviewChallenge({...input,performance:[{date:shift(start,17),outcome:'decline'},{date:shift(start,18),outcome:'decline'}]}).status,'recovery');
});
test('profile never assigns unmeasured scores or compares post-workout and fasting weights',()=>{
 const profile=buildAthleticProfile({today:'2026-12-01',days:30,measures:[{id:'a',data:start,peso_kg:85,contesto:'post allenamento'},{id:'b',data:'2026-12-01',peso_kg:86,contesto:'mattino a digiuno'}]});
 assert.equal(profile.coverage,1);assert.equal(profile.metrics.find(x=>x.id==='strength').current,null);assert.equal(profile.metrics.find(x=>x.id==='weight').current.value,86);assert.equal(profile.metrics.find(x=>x.id==='weight').change,null);
 assert.throws(()=>validateCheck({fatigue:6},start));
});
