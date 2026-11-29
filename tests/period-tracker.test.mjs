import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPeriodTracker as build,periodDates,buildTrainingLevel} from '../engine/period-tracker.mjs';
import {makePlanRecord} from '../engine/training-plan.mjs';
const today='2027-06-10',week=['Upper A','Lower A','Cardio H + core','Upper B','Lower B','Cardio Z','Recupero'];
const programFor=d=>week[(new Date(d+'T12:00:00Z').getUTCDay()+6)%7];
const targetsFor=d=>({kcal:programFor(d)==='Recupero'?1800:2000,proteine:160,carboidrati:160,grassi:60,fibre:25});
const workout=(date,kcal,cardio,program=programFor(date))=>({id:date,data:date,programma:program,stato:'completato',kcal_attive:kcal,durata_cardio_min:cardio,durata_pesi_min:60});
const tables={Allenamenti:[workout('2027-06-08',860,17),workout('2027-06-09',564,48),workout('2027-06-11',999,90)]};
const args={today,tables,programFor,targetsFor};
test('default week sums only recorded sessions; today has zero recorded calories',()=>{
 const a=build(args),d=build({...args,period:'day'});
 assert.equal(a.period,'week');assert.equal(a.calories.actual,1424);assert.equal(d.calories.actual,0);
 assert.equal(d.metrics.sessions.actual,0);assert.equal(a.metrics.cardio.actual,65);assert.equal(a.metrics.cardio.full,300);assert.equal(a.cardioPlanned,220);assert.equal(a.cardioGap,80);
 assert.equal(a.metrics.sessions.full,6);assert.equal(a.metrics.sessions.expected,4);assert.equal(a.metrics.steps.score,null);
});
test('future entries excluded and month bounds correct',()=>{
 const a=build({...args,period:'month'});assert.equal(a.start,'2027-06-01');assert.equal(a.end,'2027-06-30');assert.equal(a.daily.length,30);assert.equal(a.calories.actual,1424);assert.equal(periodDates('2028-02-15','month').length,29);
});
test('forecasts need two prior comparable completed sessions, never later sessions',()=>{
 const a=build({...args,period:'day',tables:{Allenamenti:[...tables.Allenamenti,workout('2027-05-27',400,25,'Upper B'),workout('2027-06-03',600,25,'Upper B')]}});
 assert.equal(a.calories.forecast,500);assert.equal(a.calories.actual,0);assert.equal(a.metrics.minutes.expected,85);
});
test('confirmed plan wins; missing measured calories remain missing',()=>{
 const plan={schema_version:'1.0',date:today,program:'Upper B',cardio:{duration_min:35,phases:[]},core_minutes:0,exercises:[]};
 const a=build({...args,period:'day',confirmedPlans:[makePlanRecord(plan,today+'T08:00:00Z')],tables:{Allenamenti:[workout(today,null,15)]}});
 assert.equal(a.cardioPlanned,35);assert.equal(a.calories.actual,null);assert.equal(a.calories.partial,true);assert.equal(a.daily[0].source,'confermato');
});
test('nutrition totals use each day type and unknown nutrition stays unknown',()=>{
 const a=build(args);assert.equal(a.nutrition.kcal.actual,null);assert.equal(a.nutrition.kcal.expected,8000);assert.equal(a.nutrition.kcal.full,13800);
});

test('dashboard rendering does not reference the obsolete calorie or radar properties',async()=>{
 const {readFileSync}=await import('node:fs');const {runInNewContext}=await import('node:vm');
 const source=readFileSync(new URL('../experience.js',import.meta.url),'utf8');
 const a=build(args),daily=build({...args,period:'day'});
 const globals={window:{},document:{readyState:'loading',addEventListener(){}},renderDashboard(){},renderProgress(){},renderNutrition(){},render(){},h:String,localDate:()=>today,state:{tables},isDone:()=>false,programFor,targetsFor,n:Number,cfg:()=>0,buildTrainingLevel,buildStub:({period})=>period==='day'?daily:a,example:a,dayLabel:d=>d,parseDate:d=>new Date(d+'T12:00:00Z')};
 const injected=source.replace(/\}\)\(\);\s*$/, 'trackerEngine={buildPeriodTracker:buildStub,buildTrainingLevel};window.output=[radarCard(example),periodSelector(example),dailyPlanCard(example),cards(example),weekCard(example),muscleSummary(example),ringsCard(example),fullDashboard()];})();');
 runInNewContext(injected,globals);
 assert.equal(globals.window.output.length,8);
 assert.match(globals.window.output[6],/Anelli di avanzamento obiettivi/);
 assert.match(globals.window.output[7],/fit-dashboard/);
 assert.match(globals.window.output[7],/class="fit-level"/);
 assert.match(globals.window.output[7],/Livello CUT30/);
 assert.match(globals.window.output[7],/10 XP/);
 assert.match(globals.window.output[7],/data-fit-today/);
 assert.match(globals.window.output[0],/Esercizi confermati/);
 assert.match(globals.window.output[1],/aria-pressed="true"[^>]*>Settimana/);
 assert.match(globals.window.output[3],/Calorie attive oggi/);
 assert.match(globals.window.output[3],/Nessun allenamento registrato oggi/);
 assert.ok(!source.includes('a.values[i]'));
});

test('partial exercise and cardio records retain independent documented progress',()=>{
 const date='2027-06-07',w=build({...args,tables:{Allenamenti:[workout(date,500,91),workout('2027-06-08',400,null)],Esercizi:[{id:'e',data:date,programma:programFor(date),esercizio:build(args).daily[0].exercises[0].id,completato:true}]}});
 assert.equal(w.metrics.exercises.actual,1);assert.ok(w.metrics.exercises.score>0);assert.equal(w.metrics.exercises.partial,true);
 assert.equal(w.metrics.cardio.actual,91);assert.ok(w.metrics.cardio.score>0);assert.equal(w.metrics.cardio.partial,true);
 assert.equal(w.metrics.steps.score,null);assert.ok(w.metrics.minutes.score>0);
 assert.equal(w.coverage,4);assert.equal(w.partialCoverage,3);
});
test('partially recorded steps are a documented lower bound and missing cardio stays unknown',()=>{
 const date='2027-06-07',w=build({...args,tables:{Allenamenti:[workout(date,500,null)],Misure:[{id:'m',data:date,passi_giornalieri:6000}]}});
 assert.equal(w.metrics.steps.score,12.5);assert.equal(w.metrics.steps.partial,true);
 assert.equal(w.metrics.cardio.actual,null);assert.equal(w.metrics.cardio.score,null);
});

test('treadmill fallback and segment totals without double counting',()=>{
 const day='2027-06-07',seg={data:day,programma:'Upper A',numero_segmento:1,modalita:'tapis',durata_min:40,passi_tapis:5300,kcal_attive:440};
 const input={...args,today:day,period:'day',tables:{Allenamenti:[{...workout(day,700,40),passi_tapis:5300}],CardioSegmenti:[seg]}};
 const r=build(input);assert.equal(r.metrics.steps.actual,5300);assert.equal(r.metrics.steps.partial,true);assert.equal(r.metrics.cardio.actual,40);assert.equal(r.metrics.minutes.actual,100);assert.ok(r.metrics.minutes.expected>0);assert.equal(r.metrics.minutes.partial,true);assert.equal(r.calories.actual,700);
 const m=build({...input,tables:{...input.tables,Misure:[{id:'m',data:day,passi_giornalieri:10000}]}});assert.equal(m.metrics.steps.actual,10000);assert.equal(m.metrics.steps.partial,false);
 const live=build({...input,tables:{CardioSegmenti:[seg]}});assert.equal(live.metrics.cardio.actual,40);assert.equal(live.metrics.steps.actual,5300);assert.equal(live.calories.actual,440);assert.equal(live.calories.partial,true);
});
