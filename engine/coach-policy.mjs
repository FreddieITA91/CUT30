// Prospective, versioned policy. Never infer recovery or change a closed week's target.
export const COACH_START='2026-11-30';
export const WEEK=['Upper A','Lower A','Cardio H + core','Upper B','Recupero','Cardio Z','Recupero'];
export const POLICY_PREFIX='coach_week_v1_';
export const CHECK_PREFIX='coach_check_v1_';
const num=v=>v==null||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null;
export const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&shift(d,0)===d;
export const monday=d=>shift(d,-(new Date(d+'T12:00:00Z').getUTCDay()+6)%7);
const baseline={version:1,effective:COACH_START,steps:9000,cardio:220,reason:'Configurazione iniziale: 3 pesi, 2 cardio, 2 recuperi; sfida fissa indipendente dal lavoro.'};
export function configRows(raw=[]){return Array.isArray(raw[0])?raw.slice(1).map(x=>({chiave:x[0],valore:x[1]})):raw;}
export function policyFor(raw,date){
 if(!validDay(date)||date<COACH_START)return null;
 const rows=configRows(raw),seen=new Map(),conflicts=new Set();
 for(const r of rows){if(!String(r.chiave).startsWith(POLICY_PREFIX))continue;try{const p=JSON.parse(r.valore);if(p.version!==1||!validDay(p.effective)||monday(p.effective)!==p.effective||p.effective<=COACH_START||r.chiave!==POLICY_PREFIX+p.effective||!Number.isInteger(p.steps)||p.steps<9000||p.steps>12000||p.steps%500||!Number.isInteger(p.cardio)||p.cardio<220||p.cardio>300||p.cardio%10||typeof p.reason!=='string')continue;if(seen.has(p.effective)&&JSON.stringify(seen.get(p.effective))!==JSON.stringify(p))conflicts.add(p.effective);seen.set(p.effective,p);}catch{}}
 const records=[baseline,...[...seen.values()].filter(p=>!conflicts.has(p.effective))].filter(p=>p.effective<=date).sort((a,b)=>a.effective.localeCompare(b.effective));
 return {...records.at(-1),week:monday(date),sessions:5,strength:3,dedicated:2,conflict:conflicts.size>0};
}
export function policyProgram(date){return WEEK[(new Date(date+'T12:00:00Z').getUTCDay()+6)%7];}
export function policyCardio(program,policy){
 if(!policy)return null;
 if(program==='Recupero')return 0;
 if(program==='Cardio H + core'||program==='Cardio Z')return 55;
 // 110 min dedicated + remaining on three gym days, exact integer weekly sum.
 const remainder=policy.cardio-110,upper=Math.floor(remainder/3);
 return program.startsWith('Lower')?remainder-2*upper:upper;
}
export function readCheck(raw,date){
 const hits=configRows(raw).filter(x=>x.chiave===CHECK_PREFIX+date);
 if(hits.length!==1)return null;
 try{return validateCheck(JSON.parse(hits[0].valore),date);}catch{return null;}
}
export function validateCheck(input,date){
 if(!validDay(date))throw Error('Data non valida');
 const limits={sleep:[0,16],fatigue:[1,5],restHR:[30,200],waist:[40,200],mobility:[0,30],endurance:[0,100]};
 const out={date};
 for(const [k,[lo,hi]] of Object.entries(limits)){const v=num(input[k]);if(input[k]!=null&&String(input[k]).trim()!==''&&(v===null||v<lo||v>hi||(['fatigue','restHR','endurance'].includes(k)&&!Number.isInteger(v))))throw Error('Valore non valido: '+k);out[k]=v;}
 if(Object.keys(limits).every(k=>out[k]===null))throw Error('Inserisci almeno una misura.');
 return out;
}
export function reviewChallenge({today,config=[],weeks=[],performance=[]}){
 const current=policyFor(config,today),effective=shift(monday(today),7);
 if(!current)return {status:'baseline',effective:COACH_START,reason:'Prima settimana di coaching programmata.'};
 if(current.conflict)return {status:'hold',effective,reason:'Archivio target in conflitto: verifica sincronizzazione.'};
 if(configRows(config).some(r=>r.chiave===POLICY_PREFIX+effective))return {status:'scheduled',effective,reason:'Target futuro già confermato: non viene sovrascritto.'};
 const last=[0,1,2].map(i=>shift(monday(today),-7*(3-i))),selected=last.map(d=>weeks.find(w=>w.start===d));
 if(selected.some((w,i)=>!w||!w.complete||last[i]<COACH_START||w.stepsGoal!==current.steps*7||w.cardioGoal!==current.cardio||w.sessionsGoal!==5))return {status:'hold',effective,reason:'Servono tre settimane concluse, complete e con lo stesso target.'};
 const dates=last.flatMap(d=>Array.from({length:7},(_,i)=>shift(d,i))),checks=dates.map(d=>readCheck(config,d)).filter(x=>x&&x.sleep!==null&&x.fatigue!==null);
 const recent=dates.slice(-7).map(d=>readCheck(config,d)).filter(x=>x&&x.sleep!==null&&x.fatigue!==null);
 const flags=performance.filter(e=>e.date>=last[0]&&e.date<monday(today));
 if(recent.some(x=>x.fatigue>=4)||flags.filter(x=>x.outcome==='decline').length>=2)return {status:'recovery',effective,reason:'Affaticamento elevato o calo ripetuto: mantieni il target, riduci lo stimolo intenso e rivaluta il recupero.'};
 if(checks.length<15||recent.length<5||checks.some(x=>x.fatigue>=4)||recent.reduce((a,x)=>a+x.sleep,0)/recent.length<7)return {status:'hold',effective,reason:'Recupero non sufficientemente documentato o sonno medio recente inferiore a 7 ore.'};
 if(!selected.every(w=>w.steps>=w.stepsGoal&&w.cardio>=w.cardioGoal&&w.sessions>=w.sessionsGoal))return {status:'hold',effective,reason:'Consolida gli obiettivi correnti: niente compensazioni o aumenti automatici.'};
 if(!flags.some(x=>x.outcome==='improvement'||x.outcome==='maintenance'))return {status:'hold',effective,reason:'Mancano confronti prestazionali omogenei a sostegno della progressione.'};
 let steps=current.steps,cardio=current.cardio;
 // Alternate one dimension only; never raise intensity or HR automatically.
 if(steps<12000&&(cardio>=300||(steps-9000)/500<=(cardio-220)/10))steps+=500;
 else if(cardio<300)cardio+=10;
 else return {status:'hold',effective,reason:'Limiti della progressione automatica raggiunti: rivalutazione individuale.'};
 const reason=steps!==current.steps?'Tre settimane consolidate e recupero documentato: +500 passi/giorno.':'Tre settimane consolidate e recupero documentato: +10 min cardio/settimana, intensità invariata.';
 return {status:'advance',effective,reason,proposal:{version:1,effective,steps,cardio,reason}};
}
