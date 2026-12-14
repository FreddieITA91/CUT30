import test from 'node:test';
import assert from 'node:assert/strict';
import {sessionTarget,loadStep} from '../engine/workout-log.mjs';
import {encodeSetEffort} from '../engine/cut30.mjs';
import {WORKOUTS} from '../engine/workout-catalog.mjs';
const items=WORKOUTS['Upper B'],ex=items.find(x=>x.id==='ub-dbpress'); // 4 × 6–10
const U='kg per mano | palestra A | attrezzo Manubri';
const row=(data,set,kg,reps,eff={},extra={})=>({id:data+'-'+set,data,programma:'Upper B',esercizio:ex.name,numero_serie:set,carico_kg:kg,ripetizioni:reps,unita_carico:U,origine:encodeSetEffort('t',{tipo_serie:'allenante',...eff}),...extra});
const day=(data,kg,reps,eff)=>reps.map((r,i)=>row(data,i+1,kg,r,eff));
const T='2026-12-14';
test('all sets at top with RIR>=2 -> increase by minimum step, reps from e1RM, daily total split in sets',()=>{const t=sessionTarget(ex,[],day('2026-12-10',22,[10,10,10,10],{rir:2}),T);assert.equal(t.action,'increase');assert.equal(t.ready,true);assert.equal(t.kg,24);assert.equal(t.sets.length,4);assert.ok(t.sets.every(s=>s.kg===24&&s.reps>=6&&s.reps<=10));assert.equal(t.volume,t.sets.reduce((s,x)=>s+x.kg*x.reps,0));assert.equal(t.lastVolume,880);assert.ok(t.checks.every(c=>c.ok));});
test('below top -> same load, +1 rep per set capped at top',()=>{const t=sessionTarget(ex,[],day('2026-12-10',22,[10,9,8,8],{rir:2}),T);assert.equal(t.action,'reps');assert.equal(t.kg,22);assert.deepEqual(t.sets.map(s=>s.reps),[10,10,9,9]);assert.equal(t.volume,22*38);assert.equal(t.deltaPct,Math.round((22*38/(22*35)-1)*100));});
test('top reached without effort data needs two sessions in a row',()=>{const one=sessionTarget(ex,[],day('2026-12-10',22,[10,10,10,10]),T);assert.equal(one.action,'reps');assert.equal(one.ready,false);const two=sessionTarget(ex,[],[...day('2026-12-06',22,[10,10,10,10]),...day('2026-12-10',22,[10,10,10,10])],T);assert.equal(two.action,'increase');});
test('failure or below range -> reduce about 5% to available step',()=>{const t=sessionTarget(ex,[],day('2026-12-10',22,[8,6,5,5],{rir:0}),T);assert.equal(t.action,'reduce');assert.equal(t.kg,20);assert.ok(t.sets.every(s=>s.reps===6));});
test('hard but in range -> hold same reps',()=>{const t=sessionTarget(ex,[],day('2026-12-10',22,[9,8,8,7],{rpe:9.5}),T);assert.equal(t.action,'hold');assert.deepEqual(t.sets.map(s=>s.reps),[9,8,8,7]);});
test('progress today counts done sets and points to the next one; other equipment ignored',()=>{const hist=day('2026-12-10',22,[10,9,8,8],{rir:2});const today=[row(T,1,22,10,{rir:2})];const t=sessionTarget(ex,today,[...hist,row('2026-12-12',1,40,10,{rir:2},{unita_carico:'kg macchina | palestra A | attrezzo Chest press'})],T);assert.equal(t.lastKg,22);assert.equal(t.done.sets,1);assert.equal(t.done.volume,220);assert.equal(t.next.set,2);});
test('no target without identified equipment, rep range or history',()=>{assert.equal(sessionTarget(ex,[],[],T),null);assert.equal(sessionTarget(ex,[],day('2026-12-10',22,[10,10,10,10]).map(r=>({...r,unita_carico:'kg per mano | palestra A | attrezzo non identificato'})),T),null);assert.equal(sessionTarget(items.find(x=>x.id==='lb-core')??{dose:'3 × 40 sec',sets:3},[],[],T),null);});
test('load steps per unit',()=>{assert.equal(loadStep('kg per mano',8),1);assert.equal(loadStep('kg per mano',22),2);assert.equal(loadStep('kg macchina',40),2.5);assert.equal(loadStep('kg macchina',60),5);assert.equal(loadStep('kg totale',30),2.5);});
