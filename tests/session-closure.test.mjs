import test from 'node:test';
import assert from 'node:assert/strict';
import {dayBriefing,validateSessionClosure,sessionRating,buildSessionClosure} from '../engine/fitness-p0.mjs';
test('program-specific brief focuses on muscle groups without repeating exercise list',()=>{assert.match(dayBriefing('Upper B'),/Petto e dorsali/);assert.match(dayBriefing('Upper B'),/deltoidi posteriori/);assert.notEqual(dayBriefing('Upper A'),dayBriefing('Upper B'));assert.match(dayBriefing('Recupero'),/riposo/);});
test('closure requires actual duration, retains missing metrics and rejects invalid values',()=>{assert.throws(()=>validateSessionClosure({}),/durata/);assert.throws(()=>validateSessionClosure({durata_pesi_min:-1}),/non negativi/);assert.throws(()=>validateSessionClosure({durata_pesi_min:40,fc_media:150,fc_max:140}),/FC media/);const a=validateSessionClosure({durata_pesi_min:'40',durata_cardio_min:'0',kcal_attive:''});assert.equal(a.durata_pesi_min,40);assert.equal(a.durata_cardio_min,0);assert.equal(a.kcal_attive,'');assert.equal(a.fc_media,'');});
test('rating only after closure; 5 requires complete verified goals and progression',()=>{const a={closed:true,done:8,planned:8,registered:26,plannedSets:26,loadAvailable:true,cardio:20,cardioTarget:20,event:{outcome:'improvement'}};assert.equal(sessionRating({...a,closed:false}),null);assert.equal(sessionRating(a).rating,5);assert.equal(sessionRating({...a,provisional:true}).rating,4);assert.equal(sessionRating({...a,event:{outcome:'maintenance'}}).rating,4);assert.equal(sessionRating({...a,done:0,registered:0,cardio:0}).rating,1);assert.equal(sessionRating({...a,cardio:null}).provisional,true);assert.equal(sessionRating({...a,recovery:true}).rating,null);});
test('unavailable source is not fabricated as measured zero',()=>{const a=sessionRating({closed:true,done:2,planned:2,plannedSets:5,loadAvailable:false,event:{outcome:'baseline'}});assert.equal(a.provisional,true);assert.equal(a.rating,4);assert.deepEqual(a.missing,['serie non verificabili']);});

test('closure derives cardio, includes core in gym and preserves independent total calories',()=>{
 const summary={rows:[{}],minutes:48,distance:{value:5},treadmill_steps:{value:5300},kcal:{value:564}};
 const a=buildSessionClosure({durata_pesi_min:60,kcal_attive:800,fc_media:150,fc_max:180},{durata_cardio_min:48,durata_core_min:15},summary);
 assert.equal(a.durata_pesi_min,60);assert.equal(a.durata_core_min,0);assert.equal(a.durata_cardio_min,48);assert.equal(a.passi_tapis,5300);assert.equal(a.kcal_attive,800);
 assert.equal(buildSessionClosure({durata_pesi_min:30},{durata_cardio_min:20},null).durata_cardio_min,20);
 assert.equal(buildSessionClosure({},null,summary).durata_cardio_min,48);
 assert.throws(()=>buildSessionClosure({},null,null),/durata/);
});
