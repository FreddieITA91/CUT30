// Descriptive personal evidence, not a clinical or normative fitness score.
import {configRows,readCheck,shift,validDay} from './coach-policy.mjs';
import {byIdLatest} from './cut30.mjs';
const n=v=>v==null||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null;
const median=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length?(b.length%2?b[i]:(b[i-1]+b[i])/2):null;};
const round=v=>v===null?null:Math.round(v*10)/10;
function series(rows){const map=new Map();for(const r of rows){if(!map.has(r.date))map.set(r.date,[]);map.get(r.date).push(r.value);}return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,v])=>({date,value:round(median(v))}));}
function metric(id,label,unit,points,today,days,kind='measurement'){
 const all=series(points.filter(x=>validDay(x.date)&&x.date<=today&&Number.isFinite(x.value))),recent=all.filter(x=>x.date>=shift(today,1-days));
 const baseline=all[0]||null,current=recent.at(-1)||null,prior=recent[0]||null;
 return {id,label,unit,kind,points:recent,baseline,current,change:recent.length>=2&&kind==='measurement'?round(current.value-prior.value):null,median:round(median(recent.map(x=>x.value))),count:recent.length};
}
export function buildAthleticProfile({today,days=30,measures=[],config=[],events=[]}){
 if(!validDay(today)||![7,30,90].includes(days))throw Error('Finestra profilo non valida');
 const comparisons=domain=>events.flatMap(e=>(e.evidence||[]).filter(v=>v.domain===domain&&v.trend!=='uncertain'&&Number.isFinite(v.change)).map(v=>({date:e.date,value:v.change})));
 const checkDates=[...new Set(configRows(config).map(x=>String(x.chiave)).filter(k=>k.startsWith('coach_check_v1_')).map(k=>k.slice('coach_check_v1_'.length)).filter(validDay))];
 const checks=checkDates.map(d=>readCheck(config,d)).filter(Boolean);
 const checkPoints=k=>checks.filter(x=>x[k]!==null).map(x=>({date:x.date,value:x[k]}));
 const weight=byIdLatest(measures).filter(x=>String(x.contesto).toLowerCase()==='mattino a digiuno'&&n(x.peso_kg)>0).map(x=>({date:x.data,value:n(x.peso_kg)}));
 const m=(id,label,unit,points,kind)=>metric(id,label,unit,points,today,days,kind);
 const metrics=[m('strength','Forza · confronto omogeneo','%',comparisons('forza'),'comparison'),m('aerobic','Efficienza aerobica · confronto omogeneo','%',comparisons('cardio'),'comparison'),m('endurance','Resistenza muscolare · test standard','rep',checkPoints('endurance')),m('weight','Peso mattutino a digiuno','kg',weight),m('waist','Circonferenza vita','cm',checkPoints('waist')),m('sleep','Sonno','h',checkPoints('sleep')),m('fatigue','Fatica percepita (1–5)','/5',checkPoints('fatigue')),m('restHR','FC a riposo','bpm',checkPoints('restHR')),m('mobility','Mobilità caviglia · lato più limitato','cm',checkPoints('mobility'))];
 return {days,metrics,coverage:metrics.filter(m=>m.count).length,note:'Variazioni forza/cardio rispetto a sedute comparabili, non livelli assoluti. Peso e vita non misurano direttamente massa grassa. Nessun dato = non disponibile.'};
}
