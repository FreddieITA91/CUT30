// Independent evidence for movement; never estimate steps from distance or add treadmill to daily totals.
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'));
const steps=v=>{if(v==null||String(v).trim()==='')return null;const n=Number(v);return Number.isInteger(n)&&n>=0&&n<=150000?n:null;};
const max=values=>values.length?Math.max(...values):null;
const valid=r=>r&&validDay(r.data)&&!['annullato','eliminato'].includes(String(r.stato||r.contesto||'').toLowerCase());
function latest(rows,key){const m=new Map();for(const r of rows){if(!r)continue;const k=key(r);if(!k)continue;const p=m.get(k);if(!p||String(r.updated_at||'')>=String(p.updated_at||''))m.set(k,r);}return [...m.values()];}
export function parseStepRows(values,required){
 if(!Array.isArray(values)||!values.length)return [];
 const header=values[0].map(String);if(required.some(k=>!header.includes(k)))throw Error('Intestazioni passi non valide');
 return values.slice(1).filter(r=>r&&r[0]!=null&&r[0]!=='').map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]??''])));
}
export function buildStepEvidence({measures=[],workouts=[],segments=[],remote=null}={}){
 const m=latest([...measures,...(remote?.Misure||[])],r=>r.id).filter(valid);
 const w=latest([...workouts,...(remote?.Allenamenti||[])],r=>r.id).filter(valid);
 const seg=latest([...segments,...(remote?.CardioSegmenti||[])],r=>validDay(r.data)&&Number(r.numero_segmento)>0?r.data+'#'+Number(r.numero_segmento):r.id).filter(valid);
 const dates=new Set([...m,...w,...seg].map(r=>r.data));const result=new Map();
 for(const date of dates){
  const daily=max(m.filter(r=>r.data===date).map(r=>steps(r.passi_giornalieri)).filter(v=>v!==null));
  const legacy=max(w.filter(r=>r.data===date).map(r=>steps(r.passi_tapis)).filter(v=>v!==null));
  const measured=seg.filter(r=>r.data===date&&String(r.modalita).trim().toLowerCase()==='tapis').map(r=>steps(r.passi_tapis)).filter(v=>v!==null);
  const detail=measured.length?measured.reduce((a,b)=>a+b,0):null;
  const treadmill=max([legacy,detail].filter(v=>v!==null));
  const actual=max([daily,treadmill].filter(v=>v!==null));
  result.set(date,{actual,daily,treadmill,legacy,detail,source:actual===null?'missing':daily!==null&&(treadmill===null||daily>=treadmill)?'daily':detail!==null&&detail===treadmill?'segments':'workout',partial:daily===null||treadmill!==null&&treadmill>daily});
 }
 return result;
}
