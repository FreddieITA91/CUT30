import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeSetEffort,readSetEffort,decideSetProgression} from '../engine/cut30.mjs';
import {previousSessionRows,sessionRows,exerciseTrend,historicalTestRows,workoutInsights,measuredHistoryRows,historyPresentation,exerciseChartTrend} from '../engine/workout-log.mjs';
import {WORKOUTS} from '../engine/workout-catalog.mjs';
const items=WORKOUTS['Upper A'],ex=items.find(x=>x.id==='incline'),date='2026-06-01';
const row=(id,data,programma,esercizio,carico_kg,ripetizioni,type='allenante',unit='kg per mano | palestra A | attrezzo manubri')=>({id,data,programma,esercizio,carico_kg,ripetizioni,numero_serie:1,unita_carico:unit,origine:encodeSetEffort('fixture',{tipo_serie:type,rir:2}),updated_at:data+'T12:00:00Z'});
const rows=[row('a','2026-05-01','Legacy','Dumbbell Incline Bench Press',12,8),row('b','2026-05-02','Test submassimale pre-app','Panca inclinata manubri',14,9,'test_submassimale','kg dichiarati'),row('c','2026-05-03','Legacy','Panca piana',30,10),row('d','2026-05-04','Legacy','Panca inclinata manubri','',10),row('e',date,'Upper A','Panca inclinata manubri',16,10),row('f','2026-05-01','Other','Panca inclinata manubri',13,9)];
test('history spans programs but never mixes sessions or invents measurements',()=>{assert.equal(previousSessionRows(ex,rows,date,'Upper A',items).length,1);assert.equal(previousSessionRows(ex,rows,date,'Upper A',items)[0].data,'2026-05-01');assert.equal(measuredHistoryRows(ex,rows,date,items).length,4);assert.equal(sessionRows(ex,rows,date,'Upper A',items).length,1);assert.equal(exerciseTrend(ex,rows,date,'Upper A',items).points.length,3);});
test('legacy tests are visible separately and never used as training progression',()=>{assert.equal(readSetEffort(rows[1].origine).tipo_serie,'test_submassimale');assert.equal(historicalTestRows(ex,rows,date,items).length,1);assert.equal(decideSetProgression([rows[1]],{min:8,max:10},3),null);assert.equal(workoutInsights(ex,[],[rows[1]],date).advice,null);});

test('test-only history is rendered in the comparison card instead of an empty session',()=>{
 const fixture=[row('g','2026-05-02','Test submassimale pre-app','Chest press',40,8,'test_submassimale','kg macchina'),row('h','2026-05-02','Test submassimale pre-app','Panca piana',30,10,'test_submassimale','kg dichiarati')];
 const v=historyPresentation([],fixture,'Eseguito senza misurazione');
 assert.equal(v.kind,'test');assert.equal(v.title,'Test storici');assert.equal(v.rows.length,2);
 assert.match(v.compact,/Chest press 40 kg × 8/);assert.match(v.compact,/Panca piana 30 kg × 10/);
 assert.equal(v.showAdditionalTests,false);assert.doesNotMatch(v.subtitle,/senza misurazione|Nessuno storico/);
});
test('normal sessions keep their own card, tests remain separate, and empty states remain honest',()=>{
 const v=historyPresentation([rows[0]],[rows[1]],'Nessuno storico');
 assert.equal(v.kind,'session');assert.equal(v.rows[0].id,'a');assert.equal(v.showAdditionalTests,true);
 const empty=historyPresentation([],[],'Storico non sincronizzato');assert.equal(empty.kind,'empty');assert.equal(empty.compact,'Storico non sincronizzato');assert.equal(empty.subtitle,empty.compact);
});

test('chart includes each historical test without merging variants or polluting training volume',()=>{
 const bench=items.find(x=>x.id==='bench');
 const fixture=[row('x','2026-05-02','Test submassimale pre-app','Chest press',40,8,'test_submassimale','kg macchina'),row('y','2026-05-02','Test submassimale pre-app','Panca piana',30,10,'test_submassimale','kg dichiarati'),row('z',date,'Upper A','Chest press',45,8),row('w','2026-05-03','Legacy','Chest press','',8)];
 const v=exerciseChartTrend(bench,fixture,date,'Upper A',items);
 assert.equal(v.points.length,3);assert.equal(v.testCount,2);assert.equal(v.sessionCount,1);
 assert.deepEqual(v.points.map(p=>p.plotValue),[320,300,360]);
 assert.equal(v.points[0].volume,null);assert.equal(v.points[1].volume,null);
 assert.equal(v.latestSession.volume,360);assert.equal(v.latestSession.sets,1);
 assert.equal(exerciseTrend(bench,fixture,date,'Upper A',items).points.length,1);
 const only=exerciseChartTrend(bench,fixture.slice(0,2),date,'Upper A',items);
 assert.equal(only.latestSession,null);assert.equal(only.points.length,2);
});

test('chart preserves measured same-variant volume with inconsistent gym or equipment tags without enabling comparison',()=>{
 const curl=items.find(e=>e.id==='curl');
 const fixture=[1,2,3].map((n,i)=>({...row('curl'+n,'2026-05-04','Upper B','Curl con manubri',10,8,'allenante','kg per mano | palestra '+(i===2?'A':'B')+' | attrezzo non identificato'),numero_serie:n}));
 const v=exerciseChartTrend(curl,fixture,date,'Upper A',items);
 assert.equal(v.points.length,1);assert.equal(v.latestSession.plotValue,240);assert.equal(v.latestSession.plotKg,10);
 assert.equal(v.latestSession.volume,null);assert.equal(v.latestSession.comparable,false);assert.equal(v.latestSession.indicativeTotal,true);
 assert.equal(v.latestSession.reps,24);assert.equal(v.latestSession.sets,3);
 const incompatible=fixture.map((r,i)=>i===2?{...r,unita_carico:'kg totale | palestra A | attrezzo non identificato'}:r);
 assert.equal(exerciseChartTrend(curl,incompatible,date,'Upper A',items).latestSession.plotValue,null);
});
