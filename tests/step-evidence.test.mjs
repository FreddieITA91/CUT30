import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStepEvidence,parseStepRows} from '../engine/step-evidence.mjs';
import {buildPeriodTracker} from '../engine/period-tracker.mjs';
const a='2027-06-08',b='2027-06-09',c='2027-06-11';
const w=(date,value)=>({id:'a-'+date,data:date,passi_tapis:value,stato:'completato',durata_cardio_min:20});
const segment={id:'s',data:c,numero_segmento:1,modalita:'tapis',passi_tapis:3100,durata_min:26};
test('mix legacy and segment evidence in the same week, even if other segment fields invalid',()=>{
 const map=buildStepEvidence({workouts:[w(a,2100),w(b,5200),w(c,'')],segments:[{...segment,fc_media:'invalid'}]});
 assert.equal(map.get(a).actual,2100);assert.equal(map.get(b).actual,5200);assert.equal(map.get(c).actual,3100);
 const r=buildPeriodTracker({today:'2027-06-13',programFor:()=> 'Upper A',targetsFor:()=>({}),tables:{Allenamenti:[]},stepEvidence:{Allenamenti:[w(a,2100),w(b,5200),w(c,'')],CardioSegmenti:[segment]}});
 assert.equal(r.metrics.steps.actual,10400);assert.equal(r.stepDays,3);assert.equal(r.stepFullDays,0);assert.equal(r.metrics.steps.partial,true);assert.ok(r.metrics.steps.score>0);
});
test('daily total wins, no double count, corrected segment replaces older copy',()=>{
 const map=buildStepEvidence({workouts:[w(c,3000)],measures:[{id:'m',data:c,passi_giornalieri:8000}],segments:[segment],remote:{CardioSegmenti:[{...segment,passi_tapis:4000,updated_at:'2027-06-12T00:00:00Z'}]}});
 assert.equal(map.get(c).actual,8000);assert.equal(map.get(c).detail,4000);assert.equal(map.get(c).partial,false);
});
test('missing is null, explicit zero is zero; sheet parser reads columns by name',()=>{
 const rows=parseStepRows([['id','passi_giornalieri','data'],['m','',a],['m2',0,b]],['id','data','passi_giornalieri']);
 const map=buildStepEvidence({measures:rows});assert.equal(map.get(a).actual,null);assert.equal(map.get(b).actual,0);
});
