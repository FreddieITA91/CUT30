import {readSetEffort} from './cut30.mjs';
import {resolveExercise} from './muscle-coverage.mjs';
// CUT30 training log: public-domain exercise imagery, no personal data.
const source='https://raw.githubusercontent.com/yuhonas/free-exercise-db/f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises/';
const guides={
 bench:['Barbell_Bench_Press_-_Medium_Grip','Petto e tricipiti','Piedi stabili, scapole raccolte e polsi sopra i gomiti. Abbassa verso il petto con controllo, poi spingi senza rimbalzare.','Tensione sul petto; gomiti e polsi stabili. Evita dolore alla spalla e arco eccessivo.'],
 row:['Dumbbell_Incline_Row','Dorsali e centro schiena','Appoggia il torace alla panca; tira i gomiti indietro, pausa breve e ritorno controllato.','Senti la schiena contrarsi, non il collo; evita slanci.'],
 incline:['Incline_Dumbbell_Press','Petto superiore','Panca inclinata moderatamente, piedi a terra. Abbassa i manubri ai lati del petto e spingi mantenendo i polsi neutri.','Tensione nella parte alta del petto, non dolore alla spalla.'],
 pulldown:['Wide-Grip_Lat_Pulldown','Dorsali','Blocca le cosce; porta i gomiti verso i fianchi e la barra davanti al petto. Ritorna lentamente.','Senti i dorsali allungarsi e contrarsi; evita tirate dietro la nuca e oscillazioni.'],
 shoulder:['Dumbbell_Shoulder_Press','Deltoidi e tricipiti','Addome attivo, schiena neutra; spingi sopra la testa senza inarcare la zona lombare.','Spalle attive; evita dolore, compensi lombari e spinta delle gambe.'],
 lateral:['Side_Lateral_Raise','Deltoide laterale','Gomiti leggermente flessi, solleva le braccia lateralmente fino a un’altezza confortevole, poi scendi lentamente.','Tensione laterale della spalla; non sollevare le spalle verso le orecchie.'],
 curl:['Dumbbell_Bicep_Curl','Bicipiti','Tieni i gomiti vicino ai fianchi; fletti senza oscillare il busto e distendi con controllo.','Tensione sul bicipite, non sulla zona lombare.'],
 pushdown:['Triceps_Pushdown','Tricipiti','Gomiti fermi ai fianchi, estendi gli avambracci verso il basso; risali senza spostare le spalle.','Contrazione dietro il braccio; niente slancio del tronco.'],
 squat:['Barbell_Squat','Quadricipiti e glutei','Piedi stabili, ginocchia in linea con le punte. Scendi entro la mobilità controllabile e risali mantenendo il busto stabile.','Pressione distribuita sul piede, lavoro di gambe e glutei; niente dolore articolare.'],
 rdl:['Romanian_Deadlift','Femorali e glutei','Ginocchia morbide, spingi il bacino indietro con il carico vicino alle gambe. Fermati prima di perdere la posizione neutra.','Allungamento dei femorali, glutei attivi; non forzare la zona lombare.'],
 split:['Split_Squat_with_Dumbbells','Quadricipiti e glutei','Per la variante bulgara appoggia il piede posteriore su una panca stabile. Scendi sul piede anteriore, mantenendo il ginocchio in linea.','Carico principalmente sulla gamba anteriore; equilibrio e controllo prima del peso.'],
 curlleg:['Lying_Leg_Curls','Femorali','Allinea il ginocchio al perno della macchina; fletti senza sollevare il bacino e torna lentamente.','Contrazione dietro la coscia; evita compensi della schiena.'],
 calf:['Standing_Calf_Raises','Polpacci','Spingi sull’avampiede, solleva i talloni, pausa e abbassa in modo controllato.','Contrazione e allungamento del polpaccio, senza rimbalzi.'],
 crunch:['Cable_Crunch','Addominali','In ginocchio, fletti il tronco avvicinando le costole al bacino; non tirare il cavo con le braccia.','Addome contratto; evita di trasformarlo in un movimento del bacino.'],
 plank:['Plank','Core','Gomiti sotto le spalle, bacino neutro, glutei e addome attivi. Respira durante la tenuta.','Tronco stabile; interrompi se perdi posizione o senti dolore lombare.'],
 deadbug:['Dead_Bug','Core','Supino, anche e ginocchia flesse; estendi lentamente braccio e gamba opposti senza inarcare la schiena.','Addome attivo e bacino immobile; riduci l’ampiezza se perdi controllo.'],
 pallof:['Pallof_Press','Core antirotazione','Posizionati di lato al cavo, mani al petto. Estendi le braccia resistendo alla rotazione del busto.','Tensione addominale laterale, bacino e spalle immobili.'],
 'ub-pullup':['Band_Assisted_Pull-Up','Dorsali e bicipiti','Usa l’assistenza necessaria, tira i gomiti verso il basso e risali senza slancio. Discesa controllata.','Dorsali attivi; non compensare col collo. La foto mostra una variante assistita con elastico.'],
 'ub-dbpress':['Dumbbell_Bench_Press','Petto e tricipiti','Piedi saldi, scapole stabili; abbassa i manubri in controllo e spingi verso l’alto.','Tensione del petto; non lasciare cadere i gomiti oltre una posizione confortevole.'],
 'ub-cablerow':['Seated_Cable_Rows','Dorsali e centro schiena','Busto stabile e schiena neutra; tira la maniglia verso l’addome, pausa e rilascio controllato.','Contrazione della schiena; evita di dondolare.'],
 'ub-chest':['Cable_Crossover','Petto','Gomiti leggermente piegati, avvicina le mani davanti al torace in un arco controllato.','Petto in tensione, senza dolore anteriore della spalla.'],
 'ub-rear':['Reverse_Flyes','Deltoidi posteriori','Busto stabile, apri le braccia lateralmente con gomiti morbidi; ritorno lento.','Parte posteriore delle spalle attiva; evita di alzare le spalle.'],
 'lb-press':['Leg_Press','Quadricipiti e glutei','Appoggia tutta la pianta del piede; abbassa finché il bacino resta aderente, spingi senza bloccare bruscamente le ginocchia.','Lavoro delle cosce, bacino stabile; nessun dolore a ginocchia o schiena.'],
 'lb-hip':['Barbell_Hip_Thrust','Glutei','Scapole appoggiate, mento leggermente raccolto; estendi le anche con costole basse e pausa in alto.','Contrazione dei glutei, non iperestensione lombare.'],
 'lb-extension':['Leg_Extensions','Quadricipiti','Allinea le ginocchia al perno; estendi lentamente e controlla la discesa senza slanci.','Tensione sulla parte anteriore della coscia, movimento senza dolore.'],
 'lb-curl':['Seated_Leg_Curl','Femorali','Regola il sedile e blocca le cosce; fletti le ginocchia e ritorna in controllo.','Contrazione dietro la coscia senza sollevare il bacino.'],
 'lb-core':['Hanging_Leg_Raise','Addominali e flessori anca','Dalla sospensione stabile porta le ginocchia verso il tronco, limitando l’oscillazione. La foto mostra la variante a gambe distese.','Addome attivo, bacino controllato; non usare lo slancio.'],
 'cz-cardio':['Walking_Treadmill','Resistenza aerobica','Procedi a intensità moderata e sostenibile; regola ritmo e pendenza in funzione del piano e della percezione dello sforzo.','Respiro più rapido ma conversazione ancora possibile; riduci se compaiono sintomi.'],
 walk:['Walking_Treadmill','Recupero attivo','Cammina a ritmo facile o esegui mobilità confortevole. Non inseguire un obiettivo intenso.','Respiro tranquillo, sensazione di recupero.']
};
guides['ub-lateral']=guides.lateral;guides['ub-bicep']=guides.curl;guides['ub-tricep']=guides.pushdown;guides['lb-calf']=guides.calf;
const alternatives={
 'Chest press':['Cable_Chest_Press','Petto e tricipiti','Regola l’altezza delle impugnature, appoggia il busto se previsto dalla macchina; spingi e ritorna con controllo.','Tensione sul petto, spalle stabili; la foto mostra una variante ai cavi.'],
 'Leg press':guides['lb-press'],'Lat machine':guides.pulldown
};
export const namesFor=e=>String(e.name).split('/').map(x=>x.trim()).filter(Boolean);
export const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function guideFor(e,variant){const g=(variant&&alternatives[variant])||guides[e.id];if(!g)return null;return {frames:[source+g[0]+'/0.jpg',source+g[0]+'/1.jpg'],muscle:g[1],technique:g[2],feel:g[3]};}
export function matching(e,rows){const keys=namesFor(e).map(norm);return rows.filter(r=>keys.includes(norm(r.esercizio)));}
export function latestSession(e,rows,date){const all=matching(e,rows).filter(x=>String(x.data)<date&&x.data);const last=all.map(x=>x.data).sort().at(-1);return all.filter(x=>x.data===last).sort((a,b)=>Number(a.numero_serie)-Number(b.numero_serie));}
export function workingCount(e,rows,readEffort){
 const groups=new Map();
 for(const x of matching(e,rows)){if(readEffort(x.origine).tipo_serie!=='allenante'||!String(x.unita_carico||'').includes(' | palestra ')||!String(x.unita_carico||'').includes(' | attrezzo '))continue;
 const num=Number(x.numero_serie);if(!Number.isInteger(num)||num<1||x.carico_kg===''||x.carico_kg==null||!Number.isFinite(Number(x.carico_kg))||Number(x.carico_kg)<0||!Number.isInteger(Number(x.ripetizioni))||Number(x.ripetizioni)<1)continue;
 const key=norm(x.esercizio)+'|'+norm(x.unita_carico);if(!groups.has(key))groups.set(key,new Map());const m=groups.get(key);m.set(num,(m.get(num)||0)+1);}
 return Math.max(0,...[...groups.values()].map(m=>[...m.values()].filter(v=>v===1).length));
}
export function unitParts(unit){const m=String(unit||'').match(/^(.+?) \| palestra (A|B) \| attrezzo (.+)$/);return m?{type:m[1],gym:m[2],equipment:m[3]}:null;}
export function nextSet(e,rows){const occupied=new Set(matching(e,rows).map(x=>Number(x.numero_serie)));for(let i=1;i<=25;i++)if(!occupied.has(i))return i;return null;}
// GIF89a, 256-color fixed RGB palette; LZW resets before code width grows.
export function encodeGif(width,height,frames,delay=85){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>1024||height>1024||!frames.length||frames.some(x=>x.length!==width*height*4))throw Error('Fotogrammi non validi');
 const b=[],u=n=>b.push(n&255,(n>>8)&255),s=x=>{for(const c of x)b.push(c.charCodeAt(0));};
 s('GIF89a');u(width);u(height);b.push(247,0,0);
 for(let i=0;i<256;i++)b.push(Math.round((i>>5)*255/7),Math.round(((i>>2)&7)*255/7),(i&3)*85);
 b.push(33,255,11);s('NETSCAPE2.0');b.push(3,1,0,0,0);
 for(const frame of frames){b.push(33,249,4,4);u(delay);b.push(0,0,44);u(0);u(0);u(width);u(height);b.push(0,8);
 const bytes=[];let bits=0,buf=0;const code=c=>{buf|=c<<bits;bits+=9;while(bits>=8){bytes.push(buf&255);buf>>>=8;bits-=8;}};
 for(let p=0;p<frame.length;p+=4){if(p%800===0)code(256);code((frame[p]&224)|((frame[p+1]&224)>>3)|(frame[p+2]>>6));}code(257);if(bits)bytes.push(buf&255);
 for(let i=0;i<bytes.length;i+=255){const chunk=bytes.slice(i,i+255);b.push(chunk.length,...chunk);}b.push(0);}
 b.push(59);return new Uint8Array(b);
}
export async function photoGif(frames){
 const images=await Promise.all(frames.map(src=>new Promise((res,rej)=>{const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.onload=()=>res(img);img.onerror=rej;img.src=src;})));
 const canvas=document.createElement('canvas');canvas.width=320;canvas.height=240;const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const data=images.map(img=>{ctx.fillStyle='#fff';ctx.fillRect(0,0,320,240);const scale=Math.min(320/img.width,240/img.height),w=img.width*scale,h=img.height*scale;ctx.drawImage(img,(320-w)/2,(240-h)/2,w,h);return ctx.getImageData(0,0,320,240).data;});
 return URL.createObjectURL(new Blob([encodeGif(320,240,data)],{type:'image/gif'}));
}

export const UNKNOWN_EQUIPMENT='non identificato';
export function sessionRows(ex,rows,date,program,items){
 return rows.filter(r=>r.data===date&&r.programma===program&&resolveExercise(r.esercizio,items)?.id===ex.id).sort((a,b)=>Number(a.numero_serie)-Number(b.numero_serie));
}
// History is exercise-scoped, not prescription-scoped. Preserve date/program as
// session identity; tests are observations, never a set of a normal workout.
export const isHistoricalTest=r=>readSetEffort(r?.origine).tipo_serie==='test_submassimale'||r?.programma==='Test submassimale pre-app';
const measured=r=>r?.id&&typeof r.data==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.data)&&Number.isFinite(Date.parse(r.data+'T12:00:00Z'))&&r.carico_kg!==''&&r.carico_kg!=null&&Number.isFinite(Number(r.carico_kg))&&Number(r.carico_kg)>=0&&r.ripetizioni!==''&&r.ripetizioni!=null&&Number.isInteger(Number(r.ripetizioni))&&Number(r.ripetizioni)>0;
export function measuredHistoryRows(ex,rows,through,items){
 return rows.filter(r=>measured(r)&&r.data<=through&&resolveExercise(r.esercizio,items)?.id===ex.id);
}
export function historicalTestRows(ex,rows,through,items){
 return measuredHistoryRows(ex,rows,through,items).filter(isHistoricalTest).sort((a,b)=>a.data.localeCompare(b.data)||String(a.esercizio).localeCompare(String(b.esercizio)));
}
export function previousSessionRows(ex,rows,date,program,items){
 const past=measuredHistoryRows(ex,rows,date,items).filter(r=>r.data<date&&!isHistoricalTest(r));
 const last=[...past].sort((a,b)=>a.data.localeCompare(b.data)||String(a.updated_at||'').localeCompare(String(b.updated_at||''))||String(a.programma||'').localeCompare(String(b.programma||''))).at(-1);
 return last?past.filter(r=>r.data===last.data&&r.programma===last.programma).sort((a,b)=>Number(a.numero_serie)-Number(b.numero_serie)):[];
}
// A single presentation model keeps the compact summary and detailed card consistent.
export function historyPresentation(past=[],tests=[],emptyHistory='Nessuno storico'){
 const hasSession=past.length>0,hasTests=tests.length>0;
 const kind=hasSession?'session':hasTests?'test':'empty';
 const rows=hasSession?past:tests;
 const value=r=>String(r.carico_kg)+' kg × '+String(r.ripetizioni);
 const last=past.at(-1);
 const latestTestDate=tests.at(-1)?.data;
 const latestTests=tests.filter(r=>r.data===latestTestDate);
 const compact=hasSession?value(last)+' · '+last.esercizio:hasTests?latestTests.slice(0,2).map(r=>r.esercizio+' '+value(r)).join(' / ')+(latestTests.length>2?' · +'+(latestTests.length-2):'')+' · test storico':emptyHistory;
 return {kind,rows,compact,title:hasSession?'Ultima seduta':hasTests?'Test storici':'Ultima seduta',
 subtitle:hasSession?past[0].data+' · '+(past[0].programma||'Programma non specificato'):hasTests?tests.length+' misurazion'+(tests.length===1?'e':'i')+' · pre-app':emptyHistory,
 showAdditionalTests:hasSession&&hasTests};
}
// Completion counts actual unique working sets, not cross-machine comparisons.
export function sessionWorkingCount(rows,readEffort){
 const groups=new Map();
 for(const r of rows){
 const num=Number(r.numero_serie);
 if(!Number.isInteger(num)||num<1)continue;
 if(!groups.has(num))groups.set(num,[]);groups.get(num).push(r);
 }
 return [...groups.values()].filter(g=>g.length===1&&readEffort(g[0].origine).tipo_serie==='allenante'&&g[0].carico_kg!==''&&g[0].carico_kg!=null&&Number.isFinite(Number(g[0].carico_kg))&&Number(g[0].carico_kg)>=0&&Number.isInteger(Number(g[0].ripetizioni))&&Number(g[0].ripetizioni)>0).length;
}
export function nextSessionSet(rows){
 const occupied=new Set(rows.map(r=>Number(r.numero_serie)));
 for(let i=1;i<=25;i++)if(!occupied.has(i))return i;
 return null;
}

// Actual recorded sets only. Each point is one dated exercise session; no synthetic zeros.
export function exerciseTrend(ex,rows,through,program,items){
 const days=new Map(),validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
 for(const r of rows){
  if(!r?.id||!validDate(r.data)||r.data>through||isHistoricalTest(r)||resolveExercise(r.esercizio,items)?.id!==ex.id)continue;
  const n=Number(r.numero_serie);if(!Number.isInteger(n)||n<1)continue;
  const key=JSON.stringify([r.data,r.programma||'']);if(!days.has(key))days.set(key,new Map());
  const slots=days.get(key);if(!slots.has(n))slots.set(n,[]);slots.get(n).push(r);
 }
 let conflicts=0;
 const points=[];
 for(const [key,slots] of [...days.entries()].sort(([a],[b])=>a.localeCompare(b))){
  const [date,sessionProgram]=JSON.parse(key);
  const valid=[];
  for(const group of slots.values()){
   if(group.length!==1){conflicts++;continue;}
   const r=group[0],reps=Number(r.ripetizioni);
   if(r.ripetizioni===''||r.ripetizioni==null||!Number.isInteger(reps)||reps<1)continue;
   valid.push(r);
  }
  if(!valid.length)continue;
  const eligible=valid.filter(r=>readSetEffort(r.origine).tipo_serie!=='riscaldamento');
  const kg=eligible.filter(r=>r.carico_kg!==''&&r.carico_kg!=null&&Number.isFinite(Number(r.carico_kg))&&Number(r.carico_kg)>=0);
  if(!kg.length)continue; // no measured load in this session: never invent a point
  const kinds=new Set(kg.map(r=>norm(unitParts(r.unita_carico)?.type||r.unita_carico||'non specificato')));
  const variants=new Set(kg.map(r=>norm(r.esercizio)));
  // Mixed units/variants must not be silently aggregated as one maximum.
  const identities=new Set(kg.map(r=>{const u=unitParts(r.unita_carico);return u?JSON.stringify([norm(u.type),u.gym,norm(u.equipment)]):'';}));
  const mixed=kinds.size>1||variants.size>1||identities.size>1;
  const identity=identities.size===1?[...identities][0]:'';
  const comparable=!!identity&&kg.every(r=>{const u=unitParts(r.unita_carico);return u&&['kg macchina','kg per mano','kg totale'].includes(norm(u.type))&&!/^(non identificato|non specificato|corpo libero)$/i.test(u.equipment.trim());});
  const unclassified=eligible.filter(r=>readSetEffort(r.origine).tipo_serie==='non_specificata').length;
  const complete=eligible.length>0&&kg.length===eligible.length&&[...slots.values()].every(g=>g.length===1&&valid.includes(g[0]));
  const observedVolume=complete&&kinds.size===1&&variants.size===1&&kg.length?Math.round(kg.reduce((s,r)=>s+Number(r.carico_kg)*Number(r.ripetizioni),0)*100)/100:null;
  const observedKg=observedVolume!==null?Math.max(...kg.map(r=>Number(r.carico_kg))):null;
  const volume=!mixed?observedVolume:null;
  const unit=kinds.size===1?[...kinds][0]:'';
  points.push({date,program:sessionProgram,reps:eligible.reduce((s,r)=>s+Number(r.ripetizioni),0),kg:kg.length&&!mixed?Math.max(...kg.map(r=>Number(r.carico_kg))):null,unit,variant:variants.size===1?[...variants][0]:'',sets:eligible.length,mixed,volume,observedVolume,observedKg,mixedIdentity:identities.size>1,identity,comparable,unclassified,complete});
 }
 return {points,conflicts};
}

// Chart-only projection: test observations have an arithmetic kg × reps value,
// but are NOT workout volume. Keep each variant/test separate, including same-day tests.
export function exerciseChartTrend(ex,rows,through,program,items){
 const sessions=exerciseTrend(ex,rows,through,program,items);
 const seen=new Set();
 const tests=historicalTestRows(ex,rows,through,items).filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true;});
 const testPoints=tests.map((r,i)=>({kind:'test',date:r.data,program:r.programma,variant:r.esercizio,unit:r.unita_carico||'unità non specificata',kg:Number(r.carico_kg),reps:Number(r.ripetizioni),sets:null,volume:null,plotValue:Math.round(Number(r.carico_kg)*Number(r.ripetizioni)*100)/100,comparable:false,testIndex:i+1}));
 const sessionPoints=sessions.points.map(p=>({...p,kind:'session',plotValue:p.volume??p.observedVolume,plotKg:p.kg??p.observedKg,indicativeTotal:p.volume===null&&p.observedVolume!==null}));
 const points=[...testPoints,...sessionPoints].sort((a,b)=>a.date.localeCompare(b.date)||(a.kind===b.kind?0:a.kind==='test'?-1:1));
 return {points,conflicts:sessions.conflicts,latestSession:sessionPoints.at(-1)||null,testCount:testPoints.length,sessionCount:sessionPoints.length};
}

/* CUT30 3.9: advice is read-only, scoped to confirmed working sets and identified equipment. */
const validWork=r=>!isHistoricalTest(r)&&readSetEffort(r.origine).tipo_serie==='allenante'&&r.carico_kg!==''&&r.carico_kg!=null&&Number.isFinite(Number(r.carico_kg))&&Number(r.carico_kg)>0&&Number.isInteger(Number(r.ripetizioni))&&Number(r.ripetizioni)>0;
function identityOf(r){
 const u=unitParts(r?.unita_carico);
 return u&&['kg macchina','kg per mano','kg totale'].includes(norm(u.type))&&!/^(non identificato|non specificato|corpo libero)$/i.test(u.equipment.trim())?JSON.stringify([norm(r.esercizio),norm(u.type),u.gym,norm(u.equipment)]):null;
}
function cleanWork(rows){
 const slots=new Map();
 for(const r of rows){const k=JSON.stringify([r.data,r.programma,Number(r.numero_serie)]);if(!slots.has(k))slots.set(k,[]);slots.get(k).push(r);}
 return [...slots.values()].filter(g=>g.length===1&&validWork(g[0])).map(g=>g[0]).sort((a,b)=>String(a.data).localeCompare(String(b.data))||Number(a.numero_serie)-Number(b.numero_serie));
}
const round1=v=>Math.round(v*10)/10;
export function repTarget(ex){
 const m=String(ex.dose||'').match(/×\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
 return m&&!/\bsec\b|\bmin\b/i.test(ex.dose)?[Number(m[1]),Number(m[2]||m[1])]:null;
}
export function workoutInsights(ex,current,history,through){
 const today=cleanWork(current.filter(r=>r.data===through)),past=cleanWork(history.filter(r=>r.data<through));
 const ref=today.at(-1)||past.at(-1),id=identityOf(ref),target=repTarget(ex);
 const comparable=id?past.filter(r=>identityOf(r)===id):[],now=id?today.filter(r=>identityOf(r)===id):[];
 const last=now.at(-1)||comparable.at(-1),effort=last?readSetEffort(last.origine):null;
 const hard=r=>{const e=readSetEffort(r.origine);return e.rir!=null&&e.rir!==''&&Number(e.rir)<=1||e.rpe!=null&&e.rpe!==''&&Number(e.rpe)>=9;};
 const easy=r=>{const e=readSetEffort(r.origine);return e.rir!=null&&e.rir!==''&&Number(e.rir)>=2||e.rpe!=null&&e.rpe!==''&&Number(e.rpe)<=8;};
 const previousRef=comparable.at(-1),previous=comparable.filter(r=>r.data===previousRef?.data&&r.programma===previousRef?.programma);
 const declines=now.filter((r,i)=>previous[i]&&Number(r.carico_kg)===Number(previous[i].carico_kg)&&Number(r.ripetizioni)<=Number(previous[i].ripetizioni)-2).length;
 const fatigue=now.filter(hard).length>=2||declines>=2?'elevata':now.some(hard)||declines?'attenzione':now.some(easy)?'gestibile':'non valutabile';
 let advice=null;
 if(last&&target&&id){
   const [lo,hi]=target,kg=Number(last.carico_kg),reps=Number(last.ripetizioni);
   const reduce=fatigue==='elevata'||hard(last)&&reps<lo;
   const progress=!now.length&&previous.length>=ex.sets&&previous.every(r=>Number(r.ripetizioni)>=hi&&easy(r));
   advice={kg:reduce?Math.max(0,round1(kg*.95)):kg,reps:reduce?lo:Math.max(lo,Math.min(hi,reps)),action:reduce?'reduce':progress?'progress':'hold',reason:reduce?'Fatica elevata o sotto obiettivo: riferimento −5%, scegli il carico disponibile inferiore e recupera di più.':progress?'Ultima seduta completata al limite alto con margine: valuta il minimo incremento disponibile, senza forzare.':'Mantieni il carico di riferimento e lavora nel range previsto.',source:last};
 }
 const e1=r=>Number(r.ripetizioni)<=10?round1(Number(r.carico_kg)*(1+Number(r.ripetizioni)/30)):null;
 const records=rs=>rs.length?{kg:Math.max(...rs.map(r=>Number(r.carico_kg))),reps:Math.max(...rs.map(r=>Number(r.ripetizioni))),e1rm:Math.max(0,...rs.map(r=>e1(r)||0))||null,volume:Math.max(...[...new Set(rs.map(r=>JSON.stringify([r.data,r.programma||''])))].map(d=>round1(rs.filter(r=>JSON.stringify([r.data,r.programma||''])===d).reduce((s,r)=>s+Number(r.carico_kg)*Number(r.ripetizioni),0))))}:null;
 const historical=records(comparable),currentRecord=records(now),best=records([...comparable,...now]);
 const improved=historical&&currentRecord?Object.keys(currentRecord).filter(k=>currentRecord[k]!=null&&historical[k]!=null&&currentRecord[k]>historical[k]):[];
 return {advice,fatigue,declines,records:best,improved,comparable:!!id,reference:ref||null};
}
export function categoricalBars(points,left=42,right=325){
 const step=Math.min(40,(right-left)/Math.max(1,points.length)),width=step*.86,start=(left+right-step*points.length)/2;
 return points.map((p,i)=>({...p,x:start+step*(i+.5),width}));
}
export function workoutLiveSummary(items,done,elapsedSeconds){
 const pending=items.filter((x,i)=>!done[i]),remaining=pending.reduce((s,x)=>s+Math.max(0,Number(x.remaining)||0),0);
 const seconds=pending.reduce((s,x)=>s+Math.max(0,Number(x.remaining)||0)*(40+(Number(x.restSeconds)||60)),0);
 return {remaining,next:pending[0]?.id||null,elapsedSeconds:Math.max(0,Math.floor(elapsedSeconds||0)),estimatedMinutes:Math.ceil(seconds/60)};
}

/* CUT30 3.16: daily target with double progression. Read-only suggestion; never writes data.
   Load increases only after every planned working set reached the top of the rep range with margin
   (RIR>=2 / RPE<=8), or twice in a row at the top when effort was not recorded. */
const STEP_RULES={'kg per mano':kg=>kg<10?1:2,'kg macchina':kg=>kg<50?2.5:5,'kg totale':kg=>kg<40?2.5:5};
export function loadStep(type,kg){const f=STEP_RULES[norm(type)];return f?f(Number(kg)||0):2.5;}
const e1rm=(kg,reps)=>kg*(1+reps/30);
const effortOf=r=>readSetEffort(r.origine);
const isHard=r=>{const e=effortOf(r);return e.rir!=null&&e.rir!==''&&Number(e.rir)<=1||e.rpe!=null&&e.rpe!==''&&Number(e.rpe)>=9;};
const hasEffort=r=>{const e=effortOf(r);return e.rir!=null&&e.rir!==''||e.rpe!=null&&e.rpe!=='';};
const isEasy=r=>{const e=effortOf(r);return e.rir!=null&&e.rir!==''&&Number(e.rir)>=2||e.rpe!=null&&e.rpe!==''&&Number(e.rpe)<=8;};
export function sessionTarget(ex,current,history,through){
 const range=repTarget(ex),planned=Number(ex?.sets)||0;if(!range||planned<1)return null;
 const [lo,hi]=range;
 const today=cleanWork(current.filter(r=>r.data===through)),past=cleanWork(history.filter(r=>r.data<through));
 const ref=today.at(-1)||past.at(-1),id=identityOf(ref);if(!id)return null;
 const byDay=new Map();
 for(const r of past.filter(r=>identityOf(r)===id)){const k=JSON.stringify([r.data,r.programma||'']);if(!byDay.has(k))byDay.set(k,[]);byDay.get(k).push(r);}
 const sessions=[...byDay.values()];if(!sessions.length)return null;
 const last=sessions.at(-1),prev=sessions.at(-2)||null,type=unitParts(last[0].unita_carico).type;
 const kg=Math.max(...last.map(r=>Number(r.carico_kg))),top=last.filter(r=>Number(r.carico_kg)===kg);
 const reps=r=>Number(r.ripetizioni),vol=rs=>round1(rs.reduce((s,r)=>s+Number(r.carico_kg)*reps(r),0));
 const step=loadStep(type,kg),known=top.filter(hasEffort);
 const atTop=rs=>rs.length>=planned&&rs.every(r=>reps(r)>=hi);
 const prevTop=prev?prev.filter(r=>Number(r.carico_kg)===kg):[];
 const margin=known.length===top.length?top.every(isEasy):known.length?false:null;
 const checks=[
  {key:'complete',label:Math.min(top.length,planned)+'/'+planned+' serie allenanti al carico massimo',ok:top.length>=planned},
  {key:'top',label:'Tutte a '+hi+'+ ripetizioni (limite alto)',ok:top.length>0&&top.every(r=>reps(r)>=hi)},
  {key:'margin',label:margin===null?'RIR/RPE non registrati: servono 2 sedute di fila al limite alto':'Margine RIR ≥2 / RPE ≤8',ok:margin===null?atTop(prevTop):margin},
  {key:'nohard',label:'Nessuna serie a cedimento (RIR 0–1 / RPE ≥9)',ok:!last.some(isHard)}
 ];
 const below=top.filter(r=>reps(r)<lo).length;
 let action,newKg=kg,setReps,reason;
 if(last.some(isHard)&&below>0||below>=Math.ceil(planned/2)){
  action='reduce';newKg=Math.max(step,Math.floor(kg*.95/step)*step);if(newKg>=kg)newKg=Math.max(0,kg-step);
  setReps=Array(planned).fill(lo);reason='Ultima seduta sotto il range o a cedimento: carico ridotto di circa 5% per tornare nel range con tecnica pulita.';
 }else if(checks.every(c=>c.ok)){
  action='increase';newKg=round1(kg+step);
  const best=Math.max(...top.map(r=>e1rm(kg,reps(r))));const fit=Math.round(30*(best/newKg-1));
  setReps=Array(planned).fill(Math.max(lo,Math.min(hi,fit)));
  reason='Pronto ad aumentare: +'+step+' kg (incremento minimo per '+type+'). Ripetizioni stimate dal massimale teorico, mantieni 2 RIR. Il totale può scendere: si riparte più in basso nel range e lo si recupera nelle sedute successive.';
 }else if(last.some(isHard)){
  action='hold';setReps=Array.from({length:planned},(_,i)=>Math.max(lo,Math.min(hi,reps(top[i]||top.at(-1)))));
  reason='Ultima seduta molto faticosa: ripeti le stesse ripetizioni allo stesso carico prima di progredire.';
 }else{
  action='reps';setReps=Array.from({length:planned},(_,i)=>Math.max(lo,Math.min(hi,reps(top[i]||top.at(-1))+1)));
  reason=top.every(r=>reps(r)>=hi)?'Limite alto raggiunto: conferma con RIR ≥2 (o una seconda seduta) prima di aumentare il carico.':'Stesso carico, +1 ripetizione per serie fino a '+hi+'. Al limite alto in tutte le serie con margine si aumenta il carico.';
 }
 const sets=setReps.map((r,i)=>({set:i+1,kg:newKg,reps:r}));
 const volume=round1(sets.reduce((s,x)=>s+x.kg*x.reps,0)),lastVolume=vol(last);
 const doneRows=today.filter(r=>identityOf(r)===id),doneVolume=vol(doneRows);
 const next=sets.find(x=>!doneRows.some(r=>Number(r.numero_serie)===x.set))||null;
 return {action,ready:action==='increase',unit:type,step,lastKg:kg,kg:newKg,range,sets,volume,lastVolume,lastDate:last[0].data,
  deltaPct:lastVolume?Math.round((volume/lastVolume-1)*100):null,checks,reason,
  done:{sets:doneRows.length,setNumbers:doneRows.map(r=>Number(r.numero_serie)),volume:doneVolume,pct:volume?Math.round(doneVolume/volume*100):0},next,source:last.at(-1)};
}
