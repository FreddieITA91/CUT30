import test from 'node:test';
import assert from 'node:assert/strict';
import {muscleMapSvg,musclesFor,REGIONS,EXERCISE_MUSCLES} from '../engine/muscle-map.mjs';
import {WORKOUTS} from '../engine/workout-catalog.mjs';
test('every strength exercise has a valid muscle map',()=>{for(const ex of Object.values(WORKOUTS).flat()){if(['cz-cardio','walk'].includes(ex.id))continue;const m=musclesFor(ex);assert.ok(m?.p.length,ex.id);for(const k of [...m.p,...m.s])assert.ok(REGIONS.includes(k),ex.id+':'+k);}});
test('svg highlights primary and secondary muscles, cardio has none',()=>{const svg=muscleMapSvg({id:'bench',muscle:'Petto'});assert.match(svg,/mm-m mm-p" data-muscle="pecs"/);assert.match(svg,/mm-m mm-s" data-muscle="triceps"/);assert.match(svg,/Primari: Pettorali/);assert.equal(muscleMapSvg({id:'cz-cardio',muscle:'Cardio'}),'');assert.match(muscleMapSvg({id:'x',muscle:'Core'}),/Addominali/);assert.ok(Object.keys(EXERCISE_MUSCLES).length>=31);});
test('compact map for expanded card keeps svg and legend small',()=>{const x=muscleMapSvg({id:'row',muscle:'Schiena'},{compact:true});assert.match(x,/^<div class="mm-mini"><svg/);assert.match(x,/Gran dorsale, Trapezio/);assert.doesNotMatch(x,/figure/);});
