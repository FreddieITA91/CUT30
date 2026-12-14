/* CUT30 Engine Bridge — additive UI. Uses targeted private writes alongside delta sync.
   Carichi, Valutazioni and AnalisiAuto remain exclusively in private Google Sheets.
   Only explicit form submissions write a single identified row. */
(function cut30EngineBridge(){
  'use strict';
  let loadSheet=null,loadEpoch=0,loadReadAt=0,loadFailure='',engine=null, recipeEngine=null, cardioEngine=null, learningEngine=null, planEngine=null, auditEngine=null, auditSaving=false, planLoaded=false, planSaving=false, cardioLoaded=false, busy=false, loadedAt=0, currentRecipe=null;
  const cache={Carichi:[],Valutazioni:[],AnalisiAuto:[],CardioSegmenti:[],SchedeConfermate:[],CicloAuto:[]};
  const headers={
    Carichi:['id','data','programma','esercizio','numero_serie','carico_kg','ripetizioni','unita_carico','origine','updated_at'],
    Nutrizione:['id','data','pasto','alimento','quantita','unita','kcal','proteine','carboidrati','grassi','fibre','qualita','updated_at']
  };
  const fmtN=(v,d=0)=>Number(v||0).toLocaleString('it-IT',{maximumFractionDigits:d});
  const connected=()=>Boolean(token && Date.now()<tokenExpires-30000);
  function parseTable(raw){
    if(!Array.isArray(raw)||!raw.length)return [];
    const header=raw[0].map(String);
    return raw.slice(1).filter(r=>r && r[0]!=='' && r[0]!==undefined).map(r=>{
      const record={};header.forEach((k,i)=>record[k]=r[i]===undefined?'':r[i]);return record;
    });
  }
  function formatWarn(message){return '<div class="warning-note">'+h(message)+'</div>';}
  const loadReady=()=>loadSheet===state.prefs.sheetId&&loadReadAt>0;
  function publishLoads(rows,sheet){
    if(sheet!==state.prefs.sheetId)throw Error('Diario cambiato durante il caricamento');
    cache.Carichi=rows;loadSheet=sheet;loadReadAt=Date.now();loadFailure='';
    window.cut30SetLoadEvidence?.(rows,loadReadAt,sheet);
  }
  async function readLoadRows(){
    const sheet=state.prefs.sheetId;
    const response=await googleApi('/values/'+encodeURIComponent("'Carichi'!A:J")+'?valueRenderOption=UNFORMATTED_VALUE');
    const values=response.values||[];
    if(!values.length||headers.Carichi.some((k,i)=>String(values[0]?.[i]??'')!==k))throw Error('Intestazioni Carichi non valide');
    const rows=parseTable(values);
    if(sheet!==state.prefs.sheetId)throw Error('Diario cambiato durante il caricamento');
    return rows;
  }
  async function refreshLoads(){
    if(!connected()||setSaving)return;
    const sheet=state.prefs.sheetId,epoch=loadEpoch;
    try{const rows=await readLoadRows();if(epoch!==loadEpoch||setSaving||sheet!==state.prefs.sheetId)return;publishLoads(rows,sheet);}
    catch(err){if(epoch===loadEpoch&&sheet===state.prefs.sheetId)loadFailure=String(err.message||err);}
    if(currentPage==='training'&&!setSaving)render();
  }
  window.cut30RefreshTrainingLoads=refreshLoads;
  async function refreshCloud(silent=false){
    if(busy||setSaving||!connected()){if(!silent)toast('Connetti Google in Impostazioni per caricare i dati privati.');return;}
    busy=true;
    const sourceSheet=state.prefs.sheetId;
    try{
      await refreshLoads();
      // Optional reports cannot prevent the user from logging a set.
      try{
        const params=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
        params.append('ranges',"'Valutazioni'!A:L");params.append('ranges',"'AnalisiAuto'!A:P");
        const r=await googleApi('/values:batchGet?'+params.toString());
        if(sourceSheet===state.prefs.sheetId){cache.Valutazioni=parseTable(r.valueRanges?.[0]?.values||[]);cache.AnalisiAuto=parseTable(r.valueRanges?.[1]?.values||[]);}
      }catch(err){console.warn('CUT30 report access:',err.message);}
      try{await loadCardio();}catch(err){cardioLoaded=false;cache.CardioSegmenti=[];console.warn('Cardio detail unavailable');}
      try{await loadPlans();}catch(err){planLoaded=false;cache.SchedeConfermate=[];window.cut30SetConfirmedPlans?.([]);console.warn('Plan archive unavailable');}
      try{
        const meta=await googleApi('?fields=sheets.properties.title');
        cache.CicloAuto=meta.sheets?.some(x=>x.properties.title==='CicloAuto')?parseTable((await googleApi('/values/'+encodeURIComponent("'CicloAuto'!A:I")+'?valueRenderOption=UNFORMATTED_VALUE')).values||[]):[];
      }catch{cache.CicloAuto=[];}
      if(sourceSheet!==state.prefs.sheetId)throw Error('Diario cambiato durante la lettura');
      loadedAt=loadReady()?loadReadAt:0;
      if(engine&&!setSaving)render();
      if(!silent)toast('Motore CUT30: dati privati aggiornati.');
    }catch(err){console.error('CUT30 Engine refresh:',err);if(!silent)toast('Aggiornamento motore non riuscito: '+err.message);}
    finally{busy=false;}
  }
  function report(){
    if(!engine)return null;
    try{return engine.buildReport({
      Nutrizione:state.tables.Nutrizione,Allenamenti:state.tables.Allenamenti,
      Misure:state.tables.Misure,Carichi:cache.Carichi,Valutazioni:cache.Valutazioni
    },localDate());}catch(err){console.warn('CUT30 report:',err.message);return null;}
  }
  function summary(){
    const cycle=cache.CicloAuto.slice().sort((x,y)=>String(y.data_analisi).localeCompare(String(x.data_analisi)))[0];
    const a=report();
    const row=cache.AnalisiAuto.slice().sort((x,y)=>String(y.data_analisi).localeCompare(String(x.data_analisi)))[0];
    if(!a)return formatWarn('Motore analitico in caricamento.');
    return '<section class="panel cut30-engine"><div class="panel-head"><div><h2 class="section-title">CUT30 Engine · Analisi automatica</h2><p class="section-subtitle">Ultimi 14 giorni · Fonte Google Sheets privato</p></div><button type="button" class="btn btn-quiet btn-sm" data-cut30-refresh>↻ Aggiorna</button></div>'+
      '<div class="grid g3">'+
      '<div class="stat"><div class="label">Sessioni concluse</div><div class="number">'+fmtN(a.activity.workouts_completed)+'</div></div>'+
      '<div class="stat"><div class="label">Pesi / cardio</div><div class="number">'+fmtN(a.activity.weights_minutes)+' / '+fmtN(a.activity.cardio_minutes)+'</div><div class="note">Minuti · 14 giorni</div></div>'+
      '<div class="stat"><div class="label">Giorni con 3 pasti</div><div class="number">'+fmtN(a.nutrition.three_meal_days)+'/14</div></div>'+
      '<div class="stat"><div class="label">Serie confermate</div><div class="number">'+(loadedAt?fmtN(a.activity.recorded_sets):'—')+'</div></div>'+
      '<div class="stat"><div class="label">Voto medio</div><div class="number">'+(!loadedAt||a.activity.average_rating===null?'—':fmtN(a.activity.average_rating,2)+'/5')+'</div></div>'+
      '<div class="stat"><div class="label">Trend peso PRE</div><div class="number">'+(a.weight_pre.kg_per_week===null?'—':fmtN(a.weight_pre.kg_per_week,2)+' kg/sett')+'</div></div></div>'+
      (cycle?'<p class="sm">Ultimo ciclo automatico: '+h(cycle.data_analisi)+' · prossima scheda '+h(cycle.data_scheda)+' '+h(cycle.programma||'')+' · '+h(cycle.stato_scheda)+' · audit valutabili '+h(String(cycle.audit_valutabili))+'</p>':'<p class="tiny muted">Ciclo automatico server non ancora disponibile.</p>')+
      '<p class="tiny muted">Calorie stimate dal tracker: '+fmtN(a.activity.tracker_estimated_kcal)+' kcal (NON rappresentano il deficit).</p>'+
      (a.warnings.length?'<div class="warning-note">'+a.warnings.map(w=>'<p>'+h(w)+'</p>').join('')+'</div>':'')+
      '<p class="tiny muted">Analisi su dati locali sincronizzati e carichi privati. '+(row?'Ultimo report GitHub Actions: '+h(row.data_analisi)+'.':'Report server-side non ancora disponibile.')+
      ' '+(loadedAt?'Carichi aggiornati alle '+new Date(loadedAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})+'.':'Per caricare Carichi e Valutazioni: collega Google e premi Aggiorna.')+'</p></section>';
  }
  function latestLoads(){
    const sets=cache.Carichi.slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))||Number(b.numero_serie)-Number(a.numero_serie)).slice(0,12);
    const ratings=cache.Valutazioni.slice().sort((a,b)=>String(b.data).localeCompare(String(a.data))).slice(0,5);
    return '<section class="panel"><div class="panel-head"><h2 class="section-title">Carichi e valutazioni confermate</h2></div>'+
      '<div class="grid g2"><div><div class="small-title">Ultime serie</div>'+
      (sets.length?sets.map(x=>'<div class="entry"><div class="entry-main"><strong>'+h(x.esercizio)+'</strong><small>'+h(x.data)+' · serie '+h(String(x.numero_serie))+' · '+h(x.unita_carico||'unità non dichiarata')+'</small></div><div class="entry-val">'+h(String(x.carico_kg))+' kg × '+h(String(x.ripetizioni))+'</div></div>').join(''):'<p class="sm muted">Connetti Google per visualizzare le serie.</p>')+
      '</div><div><div class="small-title">Ultimi voti CUT30</div>'+
      (ratings.length?ratings.map(x=>'<div class="entry"><div class="entry-main"><strong>'+h(x.programma)+'</strong><small>'+h(x.data)+'</small></div><div class="entry-val">'+h(String(x.voto_1_5))+'/5</div></div>').join(''):'<p class="sm muted">Valutazioni non ancora caricate.</p>')+
      '</div></div></section>';
  }
  function cardioDraft(suggest){
    const c=suggest.cardio;
    const phases=c.phases.map(p=>'<div class="entry"><div class="entry-main"><strong>'+h(p.label)+' · '+p.duration_min+' min</strong><small>'+h(p.treadmill_speed_kmh.join('–'))+' km/h · pendenza '+p.incline_pct+'%</small></div><div class="entry-val">'+p.target_average_hr_bpm+' bpm<small> ('+h(p.indicative_range_bpm.join('–'))+')</small></div></div>').join('');
    return '<div class="small-title">Scheda calendarizzata · '+h(suggest.program)+'</div>'+
      '<p class="sm">'+h(suggest.date)+' · cardio '+c.duration_min+' min'+(c.target_average_hr_bpm===null?'':' · FC media indicativa '+fmtN(c.target_average_hr_bpm,1)+' bpm')+(suggest.core_minutes?' · core '+suggest.core_minutes+' min':'')+'</p>'+
      phases+'<p class="tiny muted">'+h(suggest.note)+'</p>';
  }
  function progressionDraft(suggest){
    if(suggest.status==='giornata_gia_conclusa')return '<p class="tiny muted">Giornata conclusa: nessuna nuova progressione da eseguire.</p>';
    const p=suggest.progression,c=p.cardio;
    const message=c.objective==='completa_volume_programmato'?'Ultima seduta '+c.previous_minutes+' min: obiettivo completare '+c.target_minutes+' min (+'+c.remaining_to_planned+' min).':c.objective==='consolida_efficienza'?'Ultima seduta '+c.previous_minutes+' min: consolida la durata e verifica efficienza a protocollo comparabile.':c.objective==='recupero'?'Giornata di recupero.':'Primo riferimento da registrare.';
    return '<div class="small-title">Progressione dallo storico</div><p class="sm">'+h(message)+'</p><p class="tiny muted">'+h(c.note)+'</p>'+
      (!loadedAt&&p.strength.length?'<p class="sm muted">Carichi privati non caricati: collega Google e aggiorna per visualizzare i riferimenti.</p>':'')+
      p.strength.map(ex=>'<div class="entry"><div class="entry-main"><strong>'+h(ex.exercise)+'</strong><small>'+h(ex.dose)+' · recupero '+h(ex.rest)+'</small>'+
      (ex.references.length?ex.references.map(r=>'<p class="tiny">'+h(r.exercise)+' · palestra '+h(r.gym)+' · '+h(r.equipment)+' · '+h(r.date)+': '+h(String(r.reference_kg))+' '+h(r.unit)+' × '+h(String(r.reference_reps))+' reps. '+(r.load_increase_allowed?'Incremento minimo disponibile condizionato.':r.conditional_target_reps===null?'Consolida/verifica prima di progredire.':'Obiettivo condizionato: '+r.conditional_target_reps+' reps allo stesso carico.')+' RIR '+(r.reference_rir??'—')+' · RPE '+(r.reference_rpe??'—')+'.'+' '+h(r.note)+'</p>').join(''):
      '<p class="tiny muted">'+(ex.status==='storico_non_comparabile'?'Storico senza identificazione attrezzo: registrare riferimento comparabile.':'Nessun riferimento comparabile disponibile.')+'</p>')+'</div></div>').join('');
  }
  async function loadCardio(){
    const sheet=state.prefs.sheetId,started=Date.now();
    const meta=await googleApi('?fields=sheets.properties.title');
    const exists=meta.sheets?.some(s=>s.properties.title==='CardioSegmenti');
    if(sheet!==state.prefs.sheetId)throw Error('Diario cambiato durante lettura cardio');
    if(!exists){cache.CardioSegmenti=[];cardioSource=sheet;cardioLoaded=true;window.cut30SetCardioEvidence?.([],started,sheet);return false;}
    const r=await googleApi('/values/'+encodeURIComponent("'CardioSegmenti'!A:O")+'?valueRenderOption=UNFORMATTED_VALUE');
    const values=r.values||[];
    if(values.length&&cardioEngine.CARDIO_HEADERS.some((k,i)=>values[0][i]!==k))throw new Error('Schema CardioSegmenti inatteso');
    if(sheet!==state.prefs.sheetId)throw Error('Diario cambiato durante lettura cardio');
    cache.CardioSegmenti=parseTable(values);cardioSource=sheet;cardioLoaded=true;window.cut30SetCardioEvidence?.(cache.CardioSegmenti,started,sheet);return true;
  }
  const cardioLabels={tapis:'Tapis roulant',piscina:'Nuoto / piscina',cyclette:'Cyclette',ellittica:'Ellittica',camminata:'Camminata',corsa:'Corsa',altro:'Altra attività'};
  let cardioSource=null;
  const cardioReady=()=>cardioLoaded&&cardioSource===state.prefs.sheetId;
  function cardioRegistered(){
    const day=selectedDate,workout=trainingFor(day),summary=flowEngine.sessionMetrics(workout);
    if(!cardioReady())return '<section class="wl-cardio-registered"><div class="wl-cardio-title"><b>Cardio registrato</b></div><p class="wl-cardio-empty">Dettaglio del diario non disponibile. '+(summary.cardio!==null?'Durata complessiva registrata: '+h(summary.cardio)+' min. ':'')+'Aggiorna o collega Google Sheets.</p></section>';
    let s;try{s=cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,day);}catch(err){return '<section class="wl-cardio-registered"><b>Cardio registrato</b>'+formatWarn(err.message)+'</section>';}
    const fmt=(v,suffix='',complete=true)=>v==null?'—':fmtN(v,2)+suffix+(complete?'':'*');
    const list=s.rows.map(r=>{
      const metrics=[['Distanza',fmt(r.distanza_km,' km')],['Velocità',fmt(r.velocita_kmh,' km/h')],['Pendenza',fmt(r.pendenza_pct,'%')],['Calorie',fmt(r.kcal_attive,' kcal')],['FC media',fmt(r.fc_media,' bpm')],['FC max',fmt(r.fc_max,' bpm')],['Passi tapis',fmt(r.passi_tapis)],['Passo /100 m',r.passo_sec_100m==null?'—':Math.floor(r.passo_sec_100m/60)+':'+String(r.passo_sec_100m%60).padStart(2,'0')]].filter(x=>x[1]!=='—');
      return '<article class="wl-cardio-record"><div class="wl-cardio-record-head"><div><small>SEGMENTO '+r.numero_segmento+' · '+h(r.programma)+'</small><b>'+h(cardioLabels[r.modalita]||r.modalita)+'</b></div><strong>'+fmt(r.durata_min,' min')+'</strong><button type="button" class="btn btn-quiet btn-sm" data-wl-cardio-edit="'+h(r.id)+'" '+(!connected()||day>localDate()||r.programma!==programFor(day)?'disabled':'')+'>Modifica</button></div>'+(metrics.length?'<div class="wl-cardio-record-metrics">'+metrics.map(([k,v])=>'<div><small>'+h(k)+'</small><b>'+h(v)+'</b></div>').join('')+'</div>':'<small class="wl-cardio-empty">Solo durata registrata.</small>')+'</article>';
    }).join('');
    const days=[...new Set(cache.CardioSegmenti.filter(r=>r.data&&r.data!==day&&r.data<=localDate()).map(r=>r.data))].sort().reverse();
    const history=days.length?'<details class="wl-cardio-history" data-wl-disclosure="cardio-history" '+(disclosureOpen('cardio-history')?'open':'')+'><summary>Storico cardio · '+days.length+' giorni</summary>'+days.map(d=>{try{const x=cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,d);return '<button type="button" data-wl-cardio-day="'+h(d)+'"><span>'+h(dayLabel(d,{day:'numeric',month:'short',year:'numeric'}))+' · '+h(Object.keys(x.modes).map(m=>cardioLabels[m]||m).join(', '))+'</span><b>'+fmt(x.minutes,' min')+'</b></button>';}catch{return '';}}).join('')+'</details>':'';
    return '<section class="wl-cardio-registered"><div class="wl-cardio-title"><div><b>Cardio registrato</b><small>'+s.rows.length+' segmenti · '+h(dayLabel(day,{day:'numeric',month:'long'}))+'</small></div><strong>'+(s.rows.length?fmt(s.minutes,' min'):summary.cardio!==null?fmt(summary.cardio,' min'):'—')+'</strong></div>'+
      (s.rows.length?'<div class="wl-cardio-totals"><div><small>Distanza</small><b>'+fmt(s.distance.value,' km',s.distance.complete)+'</b></div><div><small>Calorie</small><b>'+fmt(s.kcal.value,' kcal',s.kcal.complete)+'</b></div><div><small>FC media</small><b>'+fmt(s.hr_mean,' bpm',s.hr_coverage_minutes===s.minutes)+'</b></div></div>'+list+'<small class="wl-cardio-empty">* Dato parziale. I segmenti sono già parte della seduta: non sommare ai totali giornalieri.</small>':'<p class="wl-cardio-empty">'+(summary.cardio!==null&&summary.cardio>0?'Nel diario è registrato un totale di '+h(summary.cardio)+' min, senza dettaglio per attività.':'Nessun segmento cardio registrato per questa giornata.')+'</p>')+history+'</section>';
  }
  function segmentPanel(){
    let s;try{s=cardioEngine.summarizeCardioSegments(cardioReady()?cache.CardioSegmenti:[],selectedDate);}catch(err){return formatWarn(err.message);}
    const next=Math.max(0,...s.rows.map(r=>r.numero_segmento))+1;
    const field=(label,name,step='1')=>'<div class="field"><label>'+label+'</label><input name="'+name+'" type="number" step="'+step+'" min="'+(name==='pendenza_pct'?-30:0)+'"></div>';
    return '<section class="wl-cardio-log">'+
      '<form id="cut30-cardio-form" class="stack" novalidate><div class="form-row"><div class="field"><label>Numero segmento</label><input name="numero_segmento" type="number" min="1" max="99" value="'+next+'" required></div><div class="field"><label>Attività</label><select name="modalita">'+cardioEngine.MODES.map(m=>'<option>'+h(m)+'</option>').join('')+'</select></div>'+
      '<div class="field"><label>Durata (min)</label><input name="durata_min" type="number" step="0.1" min="0.1" max="600" required></div>'+
      field('Distanza (km)','distanza_km','0.001')+field('Velocità (km/h)','velocita_kmh','0.1')+'<div class="field"><label>Nuoto: passo / 100 m (m:ss)</label><input name="passo_sec_100m" type="text" inputmode="decimal" placeholder="2:34 o 2,34"></div>'+field('Tapis: pendenza (%)','pendenza_pct','0.1')+field('Calorie tracker','kcal_attive','0.1')+field('FC media (bpm)','fc_media')+field('FC max (bpm)','fc_max')+field('Passi tapis','passi_tapis')+
      '</div><button class="btn" type="submit" '+(!connected()||selectedDate>localDate()?'disabled':'')+'>Salva segmento</button><p class="tiny" data-wl-cardio-feedback role="status" aria-live="polite"></p><p class="tiny muted">Lascia vuoti i dati non misurati. Per correggere un segmento usa lo stesso numero e conferma. I segmenti alimentano automaticamente durata, distanza e passi cardio. Non reinserirli alla chiusura.</p></form></section>';
  }
  async function submitCardio(form){
    if(!connected())throw new Error('Collega Google prima di salvare');
    const date=selectedDate,program=programFor(date),sheet=state.prefs.sheetId;const assertSource=()=>{if(sheet!==state.prefs.sheetId||!connected())throw Error('Diario o autorizzazione cambiati');};if(date>localDate())throw Error('Non puoi registrare cardio futuro');
    const rec=cardioEngine.validateCardioSegment({...Object.fromEntries(new FormData(form)),data:date,programma:program,updated_at:new Date().toISOString()});
    const exists=await loadCardio();assertSource();
    if(!exists)await googleApi(':batchUpdate','POST',{requests:[{addSheet:{properties:{title:'CardioSegmenti',gridProperties:{rowCount:1000,columnCount:15,frozenRowCount:1}}}}]});
    const range="'CardioSegmenti'!A:O";
    const read='/values/'+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE';
    const before=(await googleApi(read)).values||[];assertSource();
    const head=cardioEngine.CARDIO_HEADERS;
    if(before.length&&head.some((k,i)=>before[0][i]!==k))throw new Error('Schema inatteso: nessuna modifica');
    if(!before.length)await googleApi('/values/'+encodeURIComponent("'CardioSegmenti'!A1:O1")+'?valueInputOption=RAW','PUT',{values:[head]});
    const matches=before.map((r,i)=>r[0]===rec.id?i:-1).filter(i=>i>0);
    if(matches.length>1)throw new Error('ID duplicato: correggere il diario prima di salvare');
    const body={values:[head.map(k=>rec[k]??'')]};
    if(matches.length){
      if(String(before[matches[0]][2])!==program)throw Error('Segmento associato a un programma diverso: nessuna modifica');
      if(!confirm('Sostituire il segmento #'+rec.numero_segmento+' di '+date+'?'))return;
      const n=matches[0]+1;
      const current=(await googleApi(read)).values||[];assertSource();
      if(JSON.stringify(current[n-1])!==JSON.stringify(before[n-1]))throw new Error('Segmento modificato nel cloud: aggiorna prima di correggere');
      await googleApi('/values/'+encodeURIComponent("'CardioSegmenti'!A"+n+':O'+n)+'?valueInputOption=RAW','PUT',body);
    }else await googleApi('/values/'+encodeURIComponent(range)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',body);
    const after=(await googleApi(read)).values||[];
    const saved=after.filter((r,i)=>i>0&&r[0]===rec.id);
    if(saved.length!==1||head.some((k,i)=>String(saved[0][i]??'')!==String(rec[k]??'')))throw new Error('Verifica scrittura non riuscita; aggiorna prima di riprovare');
    assertSource();await loadCardio();
    const prev=trainingFor(date);
    if(prev){const summary=cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,date);upsert('Allenamenti',{...prev,...cardioEngine.cardioTotals(prev,summary),updated_at:new Date().toISOString()});}
    cardioDrafts.delete(JSON.stringify([sheet,date,program,'cardio']));render();toast('Segmento cardio salvato e verificato');
  }
  function learningPanel(suggest){
    if(!suggest||suggest.status==='giornata_gia_conclusa')return '';
    try{
      const r=learningEngine.reviewTrainingHistory({Allenamenti:state.tables.Allenamenti,CardioSegmenti:cardioLoaded?cache.CardioSegmenti:[],Valutazioni:loadedAt?cache.Valutazioni:[]},suggest);
      return '<div class="small-title">Apprendimento adattivo · '+h(r.program)+'</div>'+
        '<p class="sm">Sedute precedenti comparabili: '+r.observations.length+' · volume sotto riferimento attuale: '+r.volume.below_reference+'/'+r.volume.observed+' · FC cardio verificabile: '+r.cardio_hr.observed+'</p>'+
        r.observations.map(o=>'<p class="tiny muted">'+h(o.date)+' · '+(o.minutes??'—')+' min · FC cardio '+(o.hr_mean_cardio??'—')+' · voto '+(o.rating??'—')+'</p>').join('')+
        r.actions.map(a=>'<p class="sm">'+h(a.text)+'</p>').join('')+'<p class="tiny muted">'+h(r.note)+'</p>';
    }catch(err){return formatWarn('Analisi storico non disponibile: '+err.message);}
  }
  async function loadPlans(){
    const meta=await googleApi('?fields=sheets.properties.title');
    const exists=meta.sheets?.some(s=>s.properties.title==='SchedeConfermate');
    if(!exists){cache.SchedeConfermate=[];window.cut30SetConfirmedPlans?.([]);planLoaded=true;return false;}
    const r=await googleApi('/values/'+encodeURIComponent("'SchedeConfermate'!A:F")+'?valueRenderOption=UNFORMATTED_VALUE');
    const values=r.values||[];
    if(values.length&&planEngine.PLAN_HEADERS.some((k,i)=>values[0][i]!==k))throw Error('Schema SchedeConfermate inatteso');
    cache.SchedeConfermate=parseTable(values);window.cut30SetConfirmedPlans?.(cache.SchedeConfermate);planLoaded=true;return true;
  }
  function currentDraft(day){
    const program=programFor(day);
    return engine.suggestTrainingDraft({Allenamenti:state.tables.Allenamenti,Carichi:cache.Carichi},day,{program,coachPolicy:window.cut30CoachPolicyFor?.(day),start_date:cfg('data_inizio')||'2026-11-02',exercises:/^(Upper|Lower) /.test(program)?WORKOUTS[program]:[]});
  }
  function createPlan(day){
    const d=currentDraft(day);
    const learn=learningEngine.reviewTrainingHistory({Allenamenti:state.tables.Allenamenti,CardioSegmenti:cardioLoaded?cache.CardioSegmenti:[],Valutazioni:loadedAt?cache.Valutazioni:[]},d);
    return planEngine.buildTrainingPlan(d,WORKOUTS[d.program]||[],learn);
  }
  function planPanel(suggest){
    try{
      const saved=cache.SchedeConfermate.filter(x=>x.data===selectedDate);
      if(saved.length>1)return formatWarn('Schede duplicate: verifica archivio privato.');
      const p=saved.length?planEngine.readPlanRecord(saved[0]):suggest.status==='giornata_gia_conclusa'?null:createPlan(selectedDate);
      if(!p)return '<p class="sm muted">Seduta conclusa senza scheda prospettica registrata.</p>';
      const check=planEngine.canConfirmPlan(p,localDate(),{plans:cache.SchedeConfermate,workouts:state.tables.Allenamenti,calendar:state.tables.Calendario,exercises:state.tables.Esercizi,loads:cache.Carichi,segments:cache.CardioSegmenti});
      return '<div class="small-title">'+(saved.length?'Obiettivo originale confermato':'Scheda completa · bozza')+' · '+h(p.program)+'</div>'+
        '<p class="sm">'+h(p.date)+(saved.length?' · confermata '+h(saved[0].confermato_utc):' · non ancora confermata')+' · cardio '+p.cardio.duration_min+' min · core '+p.core_minutes+' min</p>'+
        p.exercises.map(e=>'<div class="entry"><div class="entry-main"><strong>'+h(e.name)+'</strong><small>'+h(e.dose)+' · recupero '+h(e.rest)+'</small>'+e.references.map(r=>'<p class="tiny">'+h(r.gym)+' · '+h(r.equipment)+' · '+h(String(r.reference_kg??'—'))+' '+h(r.unit)+' × '+h(String(r.reference_reps??'—'))+' · '+h(r.note)+'</p>').join('')+'</div></div>').join('')+
        p.cardio.phases.map(x=>'<p class="tiny">'+h(x.label)+' · '+x.duration_min+' min · FC media '+x.target_average_hr_bpm+' bpm ('+h(x.indicative_range_bpm.join('–'))+') · '+h(x.treadmill_speed_kmh.join('–'))+' km/h · '+x.incline_pct+'%</p>').join('')+
        p.guidance.map(x=>'<p class="tiny muted">'+h(x)+'</p>').join('')+
        (saved.length?'<p class="tiny muted">Obiettivo originale non sovrascritto dal motore. Eventuali modifiche operative non riscrivono lo storico.</p>':
         '<button type="button" class="btn" data-cut30-confirm-plan '+(!connected()||!planLoaded||!loadedAt||!check.ok?'disabled':'')+'>Conferma obiettivi prima della seduta</button><p class="tiny muted">'+h(check.ok?'La conferma salva la scheda privata, non registra un allenamento. Richiede verifica cloud.':check.reason)+'</p>');
    }catch(err){return formatWarn('Scheda non disponibile: '+err.message);}
  }
  async function confirmPlan(){
    if(planSaving||!connected())return;
    planSaving=true;
    const date=selectedDate;
    try{
      // Capture what was shown before asynchronous reads, then refuse if it changed.
      const p=createPlan(date),displayed=JSON.stringify(p);
      if(!confirm('Confermi gli obiettivi per '+date+' prima di iniziare?'))return;
      const exists=await loadPlans();
      await loadCardio();
      const tabs=['Allenamenti','Calendario','Esercizi','Carichi'];
      const params=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
      const end={Allenamenti:'M',Calendario:'F',Esercizi:'F',Carichi:'J'};
      tabs.forEach(t=>params.append('ranges',"'"+t+"'!A:"+end[t]));
      const remote=await googleApi('/values:batchGet?'+params.toString());
      if(remote.valueRanges?.length!==tabs.length)throw Error('Verifica cloud incompleta');
      const data=Object.fromEntries(tabs.map((t,i)=>[t,parseTable(remote.valueRanges[i].values||[])]));
      const check=planEngine.canConfirmPlan(p,localDate(),{plans:cache.SchedeConfermate,
        workouts:[...state.tables.Allenamenti,...data.Allenamenti],calendar:[...state.tables.Calendario,...data.Calendario],
        exercises:[...state.tables.Esercizi,...data.Esercizi],loads:[...cache.Carichi,...data.Carichi],segments:cache.CardioSegmenti});
      if(!check.ok)throw Error(check.reason);
      if(selectedDate!==date||JSON.stringify(createPlan(date))!==displayed)throw Error('Scheda modificata durante la verifica: aggiorna e riconferma');
      // Do not silently confirm a stale calendar override.
      const cloudOverride=data.Calendario.find(x=>x.data===date&&x.stato!=='eliminato');
      if(cloudOverride&&cloudOverride.programma!==p.program)throw Error('Calendario cloud differente: sincronizza prima');
      if(!exists)await googleApi(':batchUpdate','POST',{requests:[{addSheet:{properties:{title:'SchedeConfermate',gridProperties:{rowCount:1000,columnCount:6,frozenRowCount:1}}}}]});
      const range="'SchedeConfermate'!A:F",read='/values/'+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE';
      const before=(await googleApi(read)).values||[],head=planEngine.PLAN_HEADERS;
      if(before.length&&head.some((k,i)=>before[0][i]!==k))throw Error('Schema inatteso');
      if(before.slice(1).some(r=>r[1]===date))throw Error('Obiettivo già presente: nessuna sovrascrittura');
      if(!before.length)await googleApi('/values/'+encodeURIComponent("'SchedeConfermate'!A1:F1")+'?valueInputOption=RAW','PUT',{values:[head]});
      const rec=planEngine.makePlanRecord(p,new Date().toISOString());
      await googleApi('/values/'+encodeURIComponent(range)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{values:[head.map(k=>rec[k])]});
      const after=(await googleApi(read)).values||[],matches=after.slice(1).filter(r=>r[1]===date);
      if(matches.length!==1||head.some((k,i)=>String(matches[0][i]??'')!==String(rec[k])))throw Error('Verifica archivio non riuscita: aggiorna prima di riprovare');
      await loadPlans();render();toast('Obiettivi confermati e verificati nel diario privato');
    }finally{planSaving=false;}
  }
  function auditPanel(){
    if(!planLoaded||!loadedAt)return '<p class="tiny muted">Aggiorna i dati privati per verificare gli obiettivi.</p>';
    try{
      const a=auditEngine.auditPerformance({SchedeConfermate:cache.SchedeConfermate,Allenamenti:state.tables.Allenamenti,Esercizi:state.tables.Esercizi,Carichi:cache.Carichi,CardioSegmenti:cardioLoaded?cache.CardioSegmenti:[]},selectedDate);
      if(a.status!=='valutato')return '<p class="tiny muted">Audit: '+h(a.reason)+'</p>';
      return '<div class="small-title">Valutazione automatica · proposta '+a.rating+'/5</div><p class="sm">'+h(a.outcome)+' · affidabilità '+h(a.confidence)+'</p>'+
        [...a.strengths,...a.issues,...a.next].map(t=>'<p class="tiny">'+h(t)+'</p>').join('')+
        '<p class="tiny muted">'+h(a.note)+'</p><button type="button" class="btn btn-quiet" data-cut30-save-audit '+(!connected()?'disabled':'')+'>Verifica e archivia audit privato</button>';
    }catch(err){return formatWarn('Audit non disponibile: '+err.message);}
  }
  async function saveAudit(){
    if(auditSaving||!connected())return;auditSaving=true;
    const date=selectedDate;
    try{
      if(!confirm('Archiviare il confronto verificato per '+date+'? Le valutazioni manuali non saranno modificate.'))return;
      if(!await loadPlans())throw Error('Scheda prospettica non disponibile');
      await loadCardio();
      const tabs=['Allenamenti','Esercizi','Carichi'];
      const params=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE'});
      const end={Allenamenti:'M',Calendario:'F',Esercizi:'F',Carichi:'J'};
      tabs.forEach(t=>params.append('ranges',"'"+t+"'!A:"+end[t]));
      const remote=await googleApi('/values:batchGet?'+params.toString());
      if(remote.valueRanges?.length!==tabs.length)throw Error('Verifica cloud incompleta');
      const data=Object.fromEntries(tabs.map((t,i)=>[t,parseTable(remote.valueRanges[i].values||[])]));
      const a=auditEngine.auditPerformance({...data,SchedeConfermate:cache.SchedeConfermate,CardioSegmenti:cache.CardioSegmenti},date);
      if(a.status!=='valutato')throw Error(a.reason);
      if(selectedDate!==date)throw Error('Data cambiata: riconferma');
      if(!confirm('Audit verificato sul cloud: '+a.rating+'/5 · '+a.outcome+'. Confermi archiviazione?'))return;
      const meta=await googleApi('?fields=sheets.properties.title');
      if(!meta.sheets?.some(s=>s.properties.title==='AuditPrestazioni'))await googleApi(':batchUpdate','POST',{requests:[{addSheet:{properties:{title:'AuditPrestazioni',gridProperties:{rowCount:1000,columnCount:8,frozenRowCount:1}}}}]});
      const range="'AuditPrestazioni'!A:H",read='/values/'+encodeURIComponent(range)+'?valueRenderOption=UNFORMATTED_VALUE';
      const head=auditEngine.AUDIT_HEADERS,before=(await googleApi(read)).values||[];
      if(before.length&&head.some((k,i)=>before[0][i]!==k))throw Error('Schema audit inatteso');
      const rec=auditEngine.makeAuditRecord(a,new Date().toISOString());
      const same=before.slice(1).filter(r=>r[0]===rec.id);
      if(same.length){if(same.length===1&&same[0][7]===rec.audit_json){toast('Audit identico già archiviato');return;}throw Error('Audit già presente e differente: preservato per revisione');}
      if(!before.length)await googleApi('/values/'+encodeURIComponent("'AuditPrestazioni'!A1:H1")+'?valueInputOption=RAW','PUT',{values:[head]});
      await googleApi('/values/'+encodeURIComponent(range)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{values:[head.map(k=>rec[k])]});
      const after=(await googleApi(read)).values||[],matches=after.slice(1).filter(r=>r[0]===rec.id);
      if(matches.length!==1||head.some((k,i)=>String(matches[0][i]??'')!==String(rec[k])))throw Error('Verifica audit non riuscita: aggiorna prima di riprovare');
      toast('Audit privato archiviato e verificato');
    }finally{auditSaving=false;}
  }
  // One persistent in-page countdown, independent of workout re-renders.
  let restEngine=null,restTimer=null,restAlerted=false,restDismissed=false,restCloseAt=0,restAudio=null,restSound='idle',restWake=null,restWakePending=false;
  function unlockRestAudio(){
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio){restSound='unavailable';return Promise.resolve(false);}
      restAudio??=new Audio();
      // Must be requested inside the user gesture, before the cloud write awaits.
      const p=restAudio.resume();
      return Promise.resolve(p).then(()=>{restSound=restAudio.state==='running'?'ready':'blocked';paintRest();return restSound==='ready';}).catch(()=>{restSound='blocked';paintRest();return false;});
    }catch{restSound='unavailable';return Promise.resolve(false);}
  }
  function playRestSound(){
    if(!restAudio||restAudio.state!=='running'){restSound='blocked';return false;}
    try{
      const t=restAudio.currentTime;
      // Pure sine tones with a soft attack and release: no harsh square-wave harmonics.
      // Hold the audible level instead of fading exponentially through the whole beep.
      const frequencies=[1000,1250,1500];
      for(let i=0;i<frequencies.length;i++){
        const o=restAudio.createOscillator(),g=restAudio.createGain(),start=t+i*.53;
        o.type='sine';o.frequency.value=frequencies[i];
        g.gain.setValueAtTime(.001,start);
        g.gain.exponentialRampToValueAtTime(.90,start+.045);
        g.gain.setValueAtTime(.90,start+.34);
        g.gain.exponentialRampToValueAtTime(.001,start+.46);
        o.connect(g);g.connect(restAudio.destination);o.start(start);o.stop(start+.48);
      }
      return true;
    }catch{restSound='blocked';return false;}
  }
  function releaseRestWake(){const lock=restWake;restWake=null;if(lock)Promise.resolve(lock.release()).catch(()=>{});}
  async function holdRestWake(){
    if(restWake||restWakePending||!restTimer||restAlerted||document.visibilityState!=='visible'||!navigator.wakeLock?.request)return;
    restWakePending=true;
    try{const lock=await navigator.wakeLock.request('screen');if(!restTimer||restAlerted||document.visibilityState!=='visible'){await lock.release();return;}restWake=lock;lock.addEventListener('release',()=>{if(restWake===lock)restWake=null;});}catch{}finally{restWakePending=false;}
  }
  function restNode(){
    let node=document.querySelector('#cut30-rest-timer');
    if(node)return node;
    node=document.createElement('aside');node.id='cut30-rest-timer';node.className='wl-rest-float';node.hidden=true;node.setAttribute('aria-label','Timer di recupero');
    node.innerHTML='<div class="wl-rest-top"><div><b data-rest-title>Recupero</b><small data-rest-exercise></small></div><strong data-rest-time aria-label="Tempo rimanente"></strong><button type="button" class="wl-rest-close" data-rest-close aria-label="Nascondi timer, avviso sonoro attivo" title="Nascondi timer">×</button></div><div class="wl-rest-track"><i data-rest-progress></i></div><div class="wl-rest-controls"><button type="button" data-rest-add>+30 s</button><button type="button" data-rest-audio>Suono</button><button type="button" data-rest-skip>Salta</button></div><small class="wl-rest-note" data-rest-note role="status"></small>';
    document.body.append(node);return node;
  }
  function paintRest(){
    if(!restEngine)return;
    const node=restNode();node.hidden=!restTimer||restDismissed;document.body.classList.toggle('wl-rest-active',!!restTimer&&!restDismissed);
    if(!restTimer)return;
    const left=restEngine.remainingSeconds(restTimer,Date.now());
    node.querySelector('[data-rest-title]').textContent=restAlerted?'Recupero terminato':'Recupero';
    node.querySelector('[data-rest-exercise]').textContent=restTimer.name;
    node.querySelector('[data-rest-time]').textContent=restEngine.formatRecovery(left);
    node.querySelector('[data-rest-progress]').style.width=Math.min(100,left/restTimer.seconds*100)+'%';
    node.classList.toggle('wl-rest-done',restAlerted);
    node.querySelector('[data-rest-skip]').textContent=restAlerted?'Chiudi':'Salta';
    node.querySelector('[data-rest-audio]').textContent=restAudio?.state==='running'?'Prova suono':'Attiva suono';
    const note=restAlerted?'Tempo scaduto. Riprendi quando sei pronto.':restAudio?.state==='running'?'Avviso sonoro attivo · recupero consigliato':'Tocca Attiva suono se l’audio è bloccato dal browser.';
    const noteNode=node.querySelector('[data-rest-note]');if(noteNode.textContent!==note)noteNode.textContent=note;
  }
  function tickRest(){
    if(!restEngine||!restTimer)return;
    if(restAlerted&&restCloseAt&&Date.now()>=restCloseAt){stopRest();return;}
    if(!restAlerted&&restEngine.remainingSeconds(restTimer,Date.now())===0){
      restAlerted=true;releaseRestWake();
      const played=playRestSound();restCloseAt=Date.now()+(played?1700:250);
      try{navigator.vibrate?.([350,150,350,150,350]);}catch{}
      toast(played?'Recupero terminato':'Recupero terminato · audio non disponibile');
    }
    paintRest();
  }
  function stopRest(){restTimer=null;restAlerted=false;restDismissed=false;restCloseAt=0;releaseRestWake();paintRest();}
  function dismissRest(){if(!restTimer)return;restDismissed=true;paintRest();}
  function beginRest(ex,rec){
    restTimer=restEngine.startRecovery({exercise:ex,recordId:rec.id,date:rec.data,now:Date.now()});restAlerted=false;restDismissed=false;restCloseAt=0;
    paintRest();holdRestWake();
  }
  let logEngine, flowEngine, muscleEngine, mapEngine=null, guideUrl=null;
  const logFeedback=new Map(),liveStarts=new Map();
  const liveKey=()=>JSON.stringify([state.prefs.sheetId,selectedDate,programFor(selectedDate)]);
  function liveData(items){
    const done=items.map(ex=>exerciseDone(ex,items)),start=liveStarts.get(liveKey());
    return logEngine.workoutLiveSummary(items.map(ex=>({id:ex.id,remaining:Math.max(0,ex.sets-logEngine.sessionWorkingCount(setRows(ex),engine.readSetEffort)),restSeconds:restEngine?.recoverySeconds(ex)})),done,start?(Date.now()-start)/1000:0);
  }
  function livePanel(items){
    if(selectedDate!==localDate()||isDone(selectedDate)||!items.length)return '';
    const s=liveData(items),active=liveStarts.has(liveKey()),next=items.find(x=>x.id===s.next);
    return '<section class="wl-live"><div><b>Allenamento live</b><small>'+(loadReady()?s.remaining+' serie mancanti · ~'+s.estimatedMinutes+' min (solo forza)':'Serie da verificare')+'</small></div><strong data-wl-elapsed>'+Math.floor(s.elapsedSeconds/60)+':'+String(s.elapsedSeconds%60).padStart(2,'0')+'</strong><button class="btn btn-quiet btn-sm" type="button" data-wl-live>'+ (active?'Ferma timer':'Avvia timer')+'</button>'+(next?'<button class="btn btn-sm" type="button" data-wl-next="'+h(next.id)+'">Prossimo: '+h(next.name)+'</button>':'')+'</section>';
  }
  function tickLive(){const node=document.querySelector('[data-wl-elapsed]');if(!node||!liveStarts.has(liveKey()))return;const sec=Math.max(0,Math.floor((Date.now()-liveStarts.get(liveKey()))/1000));node.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
  function insightPanel(i,hasHistoricalTests=false){
    const a=i.advice,p=i.records;
    const fmt=v=>v==null?'—':h(v);
    // Show only cards that carry a computed value: no placeholder 'non valutabile' / 'nessun riferimento'.
    const t=i.target,num=v=>Number(v).toLocaleString('it-IT',{maximumFractionDigits:1});
    const lab={increase:'↑ Aumenta carico',reps:'+1 ripetizione',hold:'Consolida',reduce:'↓ Riduci carico'};
    const targetCard=t?'<div class="wl-target wl-target-'+t.action+'"><div class="wl-target-head"><small>OBIETTIVO OGGI · '+h(lab[t.action])+'</small><small>'+h(t.unit)+'</small></div>'+
      '<div class="wl-target-total"><b>'+num(t.volume)+'</b><span>kg totali (kg × reps)</span>'+(t.deltaPct==null?'':'<em class="'+(t.deltaPct>=0?'up':'down')+'">'+(t.deltaPct>=0?'+':'')+t.deltaPct+'% vs '+h(t.lastDate.slice(8,10)+'/'+t.lastDate.slice(5,7))+'</em>')+'</div>'+
      '<div class="wl-target-sets">'+t.sets.map(x=>'<span class="'+(t.next&&t.next.set===x.set?'next':'')+(t.done.setNumbers.includes(x.set)?' done':'')+'">S'+x.set+' <b>'+num(x.kg)+'×'+x.reps+'</b></span>').join('')+'</div>'+
      (t.done.sets?'<div class="wl-target-progress"><i style="width:'+Math.min(100,t.done.pct)+'%"></i></div><small>Fatto '+num(t.done.volume)+' / '+num(t.volume)+' kg · '+t.done.sets+' serie</small>':'')+
      '<details class="wl-target-why"><summary>'+(t.ready?'Pronto ad aumentare il carico':'Perché questo obiettivo')+'</summary><small>'+h(t.reason)+'</small><ul>'+t.checks.map(c=>'<li class="'+(c.ok?'ok':'ko')+'">'+(c.ok?'✓':'✗')+' '+h(c.label)+'</li>').join('')+'</ul></details>'+
      (t.next?'<button class="btn btn-quiet btn-sm" type="button" data-wl-target>Usa S'+t.next.set+' · '+num(t.next.kg)+' kg × '+t.next.reps+'</button>':'')+'</div>':'';
    const cards=targetCard+(!t&&a?'<div><small>PROSSIMA SERIE</small><b>'+fmt(a.kg)+' kg × '+fmt(a.reps)+' reps (riferimento)</b><small>'+h(a.reason||'')+'</small><button class="btn btn-quiet btn-sm" type="button" data-wl-advice>Usa riferimento</button></div>':'')+
      (i.fatigue&&i.fatigue!=='non valutabile'?'<div><small>FATICA / RECUPERO</small><b>'+h(i.fatigue)+'</b><small>'+(i.fatigue==='elevata'?'Allunga il recupero, non forzare.':'Indicazione dalle serie registrate, non misura del recupero fisiologico.')+'</small></div>':'')+
      (p?'<div class="wl-pr"><small>RECORD · stesso attrezzo</small><b>'+fmt(p.kg)+' kg · '+fmt(p.reps)+' reps · '+fmt(p.volume)+' kg×reps</b><small>e1RM: '+fmt(p.e1rm)+' kg (stima, max 10 reps)'+(i.improved.length?' · Nuovo record: '+h(i.improved.map(k=>({kg:'carico',reps:'ripetizioni',volume:'volume',e1rm:'e1RM'})[k]).join(', ')):'')+'</small></div>':'');
    return cards?'<section class="wl-insights">'+cards+'</section>':'';
  }

  const logDrafts=new Map(), logOpen=new Set(), sessionDrafts=new Map(), disclosureState=new Set(), cardioDrafts=new Map();
  const disclosureKey=id=>JSON.stringify([state.prefs.sheetId,selectedDate,programFor(selectedDate),id]);
  const disclosureOpen=id=>disclosureState.has(disclosureKey(id));
  const logItems=(items=logExercises())=>items.map(ex=>({id:ex.id,done:exerciseDone(ex,items)}));
  function exerciseDone(ex,items=logExercises()){return checkedExercise(ex,selectedDate,items)||logEngine.sessionWorkingCount(setRows(ex),engine.readSetEffort)>=ex.sets;}
  // Only an explicit tap may add an open row. Refresh, save, and loading never add one.
  const openKey=(date,id)=>JSON.stringify([state.prefs.sheetId,date,programFor(date),id]);
  function isExerciseOpen(date,id){return logOpen.has(openKey(date,id));}
  function toggleExercise(date,id){const key=openKey(date,id);if(logOpen.has(key))logOpen.delete(key);else logOpen.add(key);}
  function collapseCompleted(date,id){return logOpen.delete(openKey(date,id));}

  const logKey=(date,id)=>String(state.prefs.sheetId)+'|'+date+'|'+id;
  function logPlan(){
    try{const saved=cache.SchedeConfermate.find(x=>x.data===selectedDate);
      return saved?planEngine.readPlanRecord(saved):isDone(selectedDate)?null:createPlan(selectedDate);
    }catch{return null;}
  }
  function logExercises(){const p=logPlan();return p?.exercises||WORKOUTS[programFor(selectedDate)]||[];}
  function setRows(ex){return logEngine.sessionRows(ex,loadReady()?cache.Carichi:[],selectedDate,programFor(selectedDate),logExercises());}
  function priorRows(ex,items=logExercises()){return logEngine.previousSessionRows(ex,loadReady()?cache.Carichi:[],selectedDate,programFor(selectedDate),items);}
  function checkedExercise(ex,date=selectedDate,items=logExercises()){const matches=state.tables.Esercizi.filter(x=>x.data===date&&x.programma===programFor(date)&&muscleEngine.resolveExercise(x.esercizio,items)?.id===ex.id).sort((a,b)=>String(b.updated_at||'').localeCompare(String(a.updated_at||'')));return String(matches[0]?.completato).toLowerCase()==='true';}
  const selectOptions=(values,selected)=>values.map(v=>'<option value="'+h(v)+'" '+(String(v)===String(selected)?'selected':'')+'>'+h(v)+'</option>').join('');
  function exerciseChart(ex,items){
    if(!loadReady())return '<p class="wl-trend-empty">'+(!connected()?'Storico non sincronizzato · collega Google':loadFailure?'Storico non disponibile':'Caricamento andamento storico…')+'</p>';
    const data=logEngine.exerciseChartTrend(ex,cache.Carichi,selectedDate,programFor(selectedDate),items),pts=data.points;
    if(!pts.length)return '<p class="wl-trend-empty">Grafico disponibile dalla prima misurazione di carico e ripetizioni.</p>';
    const latest=pts.at(-1),first=pts[0],session=data.latestSession,W=340,H=90,L=30,R=336,T=5,B=74;
    const hasNumeric=pts.some(p=>p.plotValue!==null),max=Math.max(1,...pts.map(p=>p.plotValue??0)),step=10**Math.floor(Math.log10(max)),scale=Math.ceil(max/step*2)/2*step;
    const bars=logEngine.categoricalBars(pts,L,R),y=v=>B-(B-T)*v/scale;
    const n=v=>Number(v.toFixed(2)),fmt=v=>v==null?'—':Number(v).toLocaleString('it-IT',{maximumFractionDigits:2}),short=d=>d.slice(8,10)+'/'+d.slice(5,7);
    const plot=bars.map(p=>{
      const test=p.kind==='test',indicative=!p.comparable||p.unclassified,ht=p.plotValue===null?4:Math.max(1,B-y(p.plotValue));
      const tip=p.date+' · '+(test?'TEST T'+p.testIndex+' · '+p.variant:p.program||'Seduta')+' · '+fmt(p.plotValue)+' kg × reps ('+p.unit+')'+(test?' · singola misurazione, non volume di seduta':indicative?' · confronto indicativo':'')+(p.indicativeTotal?' · totale aritmetico, palestre/attrezzi diversi':p.plotValue===null?' · volume non disponibile':'');
      return '<rect data-session-bar="'+h(p.date)+'" data-history-kind="'+p.kind+'" data-plot-value="'+h(p.plotValue??'')+'" x="'+n(p.x-p.width/2)+'" y="'+n(B-ht)+'" width="'+n(p.width)+'" height="'+n(ht)+'" rx="1.5" fill="'+(test?'#8b632b':p.plotValue===null?'#55545a':indicative?'#313b23':p.date===selectedDate?'#dcff92':'#b8f34b')+'" stroke="'+(test?'#f0bd69':p.plotValue===null?'#777':'#b8f34b')+'"'+(test||indicative?' stroke-dasharray="4 3"':'')+'><title>'+h(tip)+'</title></rect>';
    }).join('');
    const axes=(hasNumeric?[0,1]:[]).map(v=>'<line x1="'+L+'" x2="'+R+'" y1="'+n(y(v*scale))+'" y2="'+n(y(v*scale))+'" stroke="#434348" stroke-width=".6"/>'+(v?'<text x="26" y="'+n(y(v*scale)+4)+'" text-anchor="end">'+fmt(v*scale)+'</text>':'')).join('');
    const stride=Math.max(1,Math.ceil(bars.length/5));
    const dates=bars.filter((p,i)=>i===0||i===bars.length-1||i%stride===0&&i<bars.length-1&&bars.length-1-i>=stride).map(p=>'<text x="'+n(p.x)+'" y="86" text-anchor="middle"'+(p.kind==='test'?' fill="#f0bd69"':'')+'>'+(p.kind==='test'?'T'+p.testIndex+' ':'')+short(p.date)+'</text>').join('');
    const unit=session?.unit==='kg per mano'?'per mano':session?.unit==='kg macchina'?'carico macchina':session?.unit==='kg totale'?'carico totale':'unità dichiarata';
    const stats=session?'<div class="wl-volume-head"><strong data-volume="'+h(session.plotValue??'')+'">'+fmt(session.plotValue)+' <small>kg × reps</small></strong><small>Ultimo volume · '+h(unit)+(session.indicativeTotal?' · totale indicativo, palestre/attrezzi diversi':session.plotValue===null?' · volume non aggregabile':'')+(session.date===selectedDate&&!isDone(selectedDate)?' · seduta in corso':'')+'</small></div>':'<p class="tiny muted">Solo test disponibili: volume di seduta non registrato.</p>';
    const sessionStats=session?'<div class="wl-volume-stats"><span>Carico max <b>'+fmt(session.plotKg)+' kg</b></span><span>Ripetizioni <b>'+session.reps+'</b></span><span>Serie <b>'+session.sets+'</b></span></div>':'';
    const testLegend=data.testCount?'<div class="tiny muted"><span style="color:#f0bd69">■ T · Test storico</span> · '+data.testCount+' misurazion'+(data.testCount===1?'e':'i')+'<span style="color:#b8f34b"> · ■ Sedute</span></div>':'';
    return '<section class="wl-trend wl-trend-compact" data-trend-points="'+pts.length+'" data-test-points="'+data.testCount+'" title="Barre: kg × ripetizioni per seduta (riscaldamento escluso). T = test storico singolo. Tratteggio = indicativo, grigio = non aggregabile.'+(data.conflicts?' Conflitti: '+data.conflicts+'.':'')+'"><div class="wl-trend-top">'+stats+'<small class="wl-trend-range">'+h(first.date)+' → '+h(latest.date)+'</small></div>'+sessionStats+testLegend+'<svg class="wl-trend-svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Storico delle misurazioni: test singoli distinti dal volume di seduta"><g font-size="11" fill="#b5b5bd">'+axes+dates+'</g>'+plot+'</svg></section>';
  }
  function cardioPrescription(suggest){
    const records=cache.SchedeConfermate.filter(r=>r.data===selectedDate);
    let cardio=suggest.cardio,source='Programma indicativo';
    if(records.length===1){try{const p=planEngine.readPlanRecord(records[0]);if(p.program===suggest.program){cardio=p.cardio;source='Obiettivo confermato';}}catch{}}
    if(!cardio.duration_min)return '<div class="wl-cardio-plan"><b>Cardio</b><small>Nessun cardio obbligatorio programmato.</small></div>';
    return '<div class="wl-cardio-plan"><div class="wl-cardio-title"><div><b>Cardio · tapis roulant</b><small>'+source+' · FC indicativa '+h(cardio.target_average_hr_bpm)+' bpm</small></div><strong>'+cardio.duration_min+' min</strong></div><div class="wl-cardio-phases">'+cardio.phases.map(p=>'<div><b>'+h(p.label)+' · '+p.duration_min+' min</b><small>'+h(p.treadmill_speed_kmh.join('–'))+' km/h · '+p.incline_pct+'% · '+h(p.indicative_range_bpm.join('–'))+' bpm</small></div>').join('')+'</div><small>Adatta il ritmo alla fatica; non forzare la FC. Solo obiettivi, nessuna registrazione automatica.</small></div>';
  }
  function exerciseRow(ex,index,items){
    const rows=setRows(ex),past=priorRows(ex,items),tests=logEngine.historicalTestRows(ex,loadReady()?cache.Carichi:[],selectedDate,items);
    const performedWithoutMeasure=loadReady()&&state.tables.Esercizi.some(r=>r.data<selectedDate&&String(r.completato).toLowerCase()==='true'&&muscleEngine.resolveExercise(r.esercizio,items)?.id===ex.id);
    const emptyHistory=!loadReady()?(!connected()?'Storico non sincronizzato':loadFailure?'Storico non disponibile':'Storico in caricamento'):performedWithoutMeasure?'Eseguito senza misurazione':'Nessuno storico';
    const historyView=logEngine.historyPresentation(past,tests,emptyHistory);
    const testRowsMarkup=tests.map(r=>'<div class="wl-previous-set"><span>'+h(r.esercizio)+'</span><b>'+h(r.carico_kg)+' kg × '+h(r.ripetizioni)+'</b></div><p class="tiny muted">'+h(r.data)+' · '+h(r.unita_carico||'Unità non specificata')+'</p>').join('');
    const testNote='<p class="tiny muted">Test pre-app, data di comunicazione ove indicato. Esclusi dal volume allenante e dalla progressione automatica.</p>';
    const testPanel=historyView.showAdditionalTests?'<details class="wl-advanced"><summary>Test storici · '+tests.length+' misurazioni</summary>'+testRowsMarkup+testNote+'</details>':'';
    const count=logEngine.sessionWorkingCount(rows,engine.readSetEffort),complete=count>=ex.sets,manual=checkedExercise(ex,selectedDate,items),status=complete?'done':manual?'manually-checked':rows.length?'started':'todo';
    const names=logEngine.namesFor(ex),key=logKey(selectedDate,ex.id),draft=logDrafts.get(key)||{},last=past.filter(x=>logEngine.unitParts(x.unita_carico)&&logEngine.namesFor(ex).some(v=>logEngine.norm(v)===logEngine.norm(x.esercizio))).at(-1),unit=logEngine.unitParts(last?.unita_carico),variant=draft.esercizio||names.find(v=>logEngine.norm(v)===logEngine.norm(last?.esercizio))||names[0],guide=logEngine.guideFor(ex,variant);
    const restSeconds=restEngine?.recoverySeconds(ex),next=logEngine.nextSessionSet(rows),timed=ex.id==='plank'||ex.muscle==='Cardio',future=selectedDate>localDate(),disabled=!connected()||!loadReady()||future,saveDisabled=future||setSaving;
    const val=(k,fallback='')=>h(draft[k]??fallback);
    const dumbbell=/manubr/i.test(variant),barbell=/bilancier/i.test(variant);
    const defaultUnit=dumbbell?'kg per mano':barbell?'kg totale':'kg macchina';
    const defaultEquipment='';
    const feedback=logFeedback.get(key);
    const insights=openedInsights();
    function openedInsights(){const hist=logEngine.measuredHistoryRows(ex,loadReady()?cache.Carichi:[],selectedDate,items).filter(r=>!logEngine.isHistoricalTest(r));const i=logEngine.workoutInsights(ex,rows,hist,selectedDate);i.target=logEngine.sessionTarget?logEngine.sessionTarget(ex,rows,hist,selectedDate):null;return i;}
    const quick=rows.filter(r=>logEngine.unitParts(r.unita_carico)&&engine.readSetEffort(r.origine).tipo_serie==='allenante').at(-1)||last;
    const history=past.map(r=>'<div class="wl-previous-set"><span>S'+h(r.numero_serie)+' · '+h(r.esercizio)+'</span><b>'+h(r.carico_kg)+' kg × '+h(r.ripetizioni)+'</b></div>').join('');
    const refs=(ex.references||[]).map(r=>'<span class="wl-ref">'+h(r.exercise)+' · '+h(r.unit)+' · palestra '+h(r.gym)+' · '+h(r.equipment)+': '+h(r.reference_kg??'—')+' kg × '+h(r.reference_reps??'—')+(r.conditional_target_reps==null?'':' → '+h(r.conditional_target_reps)+' reps')+'<small>'+h(r.load_increase_allowed?'Incremento minimo solo se tecnica e recupero adeguati.':r.note||'')+'</small></span>').join('');
    const compact=h(historyView.compact);
    const opened=isExerciseOpen(selectedDate,ex.id);
    const image=guide?'<img class="wl-photo" src="'+h(guide.frames[0])+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.hidden=true">':'';
    const setList=rows.map(r=>'<div class="wl-set-record"><button type="button" class="wl-set-chip" data-wl-edit="'+h(r.id)+'" data-wl-id="'+h(ex.id)+'" '+(timed||disabled||!logEngine.unitParts(r.unita_carico)||!logEngine.namesFor(ex).some(v=>logEngine.norm(v)===logEngine.norm(r.esercizio))?'disabled':'')+'><span>S'+h(r.numero_serie)+'</span><b>'+h(r.carico_kg)+' kg × '+h(r.ripetizioni)+'</b></button><button type="button" class="wl-delete" data-wl-delete="'+h(r.id)+'" data-wl-id="'+h(ex.id)+'" aria-label="Elimina serie '+h(r.numero_serie)+'" title="Elimina serie" '+(disabled?'disabled':'')+'>×</button></div>').join('');

    return '<article class="wl-ex wl-'+status+'" data-wl-row="'+h(ex.id)+'" data-wl-open="'+(opened?'true':'false')+'"><div class="wl-compact-head"><button type="button" class="wl-row-toggle" data-wl-toggle="'+h(ex.id)+'" aria-expanded="'+opened+'"><span class="wl-thumb">'+image+'</span><span class="wl-name"><strong>'+h(ex.name)+'</strong><small>'+h(ex.dose)+' · '+h(ex.muscle)+(restSeconds?' · Rec. '+restEngine.formatRecovery(restSeconds):'')+'</small><small>Storico: '+compact+'</small></span><span class="wl-status"><b>'+h(timed?(manual?'✓':'—'):Math.min(count,ex.sets)+'/'+ex.sets)+'</b><small>'+h(complete?'Fatto':manual?'Spunta':rows.length?'In corso':'Da fare')+'</small></span><span class="wl-arrow">'+(opened?'⌃':'⌄')+'</span></button><button class="wl-info" type="button" data-wl-info="'+h(ex.id)+'" aria-label="Guida '+h(ex.name)+'">i</button></div>'+
      '<div class="wl-expand" '+(opened?'':'hidden inert style="display:none!important"')+'>'+
      (opened?'<div class="wl-visual'+(timed?' wl-visual-solo':'')+'">'+(mapEngine?mapEngine.muscleMapSvg(ex,{compact:true}):'')+(!timed?exerciseChart(ex,items):'')+'</div>':'')+(opened&&!timed?insightPanel(insights,tests.length>0):'')+
      '<div class="wl-meter" aria-label="Serie allenanti verificate">'+Array.from({length:ex.sets},(_,i)=>'<i class="'+(i<count?'filled':'')+'"></i>').join('')+'</div>'+
      (timed?'<label class="wl-manual"><input type="checkbox" data-exercise="'+h(ex.id)+'" '+(manual?'checked':'')+' '+(future?'disabled':'')+'> Conferma attività svolta (tempo nel diario seduta)</label>':
      '<div class="wl-entry">'+
      '<form novalidate class="wl-set-form" data-wl-form="'+h(ex.id)+'" data-wl-date="'+h(selectedDate)+'" '+(draft.editId?'data-edit-id="'+h(draft.editId)+'"':'')+'><div class="wl-fields">'+
      '<label>Variante<select name="esercizio">'+selectOptions(names,variant)+'</select></label>'+
      '<label>Serie<input name="serie" type="number" min="1" max="25" value="'+val('serie',next??'')+'" required></label>'+
      '<label>Kg<input name="kg" inputmode="decimal" type="number" min="0" step="any" value="'+val('kg')+'" placeholder="—" required></label>'+
      '<label>Ripetizioni<input name="reps" inputmode="numeric" type="number" min="1" max="100" value="'+val('reps')+'" placeholder="—" required></label>'+
      '</div><details class="wl-advanced" data-wl-disclosure="advanced-'+h(ex.id)+'" '+(disclosureOpen('advanced-'+ex.id)||draft.editId?'open':'')+'><summary>Opzioni serie · palestra, unità, RIR/RPE</summary><div class="wl-fields wl-equipment"><label>Palestra<select name="palestra">'+selectOptions(['A','B'],draft.palestra||unit?.gym||'A')+'</select></label>'+
      '<label>Macchinario (facoltativo)<input name="attrezzo" value="'+val('attrezzo',defaultEquipment)+'" placeholder="Nome / ID, se noto"></label>'+
      '<label>Unità<select name="unita">'+selectOptions(['kg macchina','kg per mano','kg totale'],draft.unita||unit?.type||defaultUnit)+'</select></label>'+
      '<label>Tipo serie<select name="tipo_serie">'+selectOptions(['allenante','riscaldamento','non_specificata'],draft.tipo_serie||'allenante')+'</select></label></div>'+
      '<div class="wl-fields wl-effort"><label>RIR<input name="rir" type="number" min="0" max="10" value="'+val('rir')+'" placeholder="—"></label><label>RPE<input name="rpe" type="number" min="1" max="10" step="0.5" value="'+val('rpe')+'" placeholder="—"></label></div></details>'+
      '<div class="wl-quick">'+(quick?'<button type="button" data-wl-repeat="'+h(ex.id)+'">Replica ultima serie</button>':'')+'<button type="button" data-wl-adjust="kg:-1">−1 kg</button><button type="button" data-wl-adjust="kg:1">+1 kg</button><button type="button" data-wl-adjust="reps:-1">−1 rep</button><button type="button" data-wl-adjust="reps:1">+1 rep</button></div>'+
       '<div class="wl-actions">'+(last?'<button class="btn btn-quiet" type="button" data-wl-copy="'+h(ex.id)+'">Copia valori dallo storico</button>':'')+'<button class="btn" type="submit" '+(saveDisabled?'disabled':'')+'>'+(setSaving?'Salvataggio…':'Salva serie')+'</button></div>'+
      '<p class="wl-save-feedback '+(feedback?.error?'wl-save-error':'')+'" data-wl-feedback role="status">'+(feedback?h(feedback.message):future?'Non puoi registrare una prestazione futura.':!connected()?'Google non collegato. Premi Salva serie per ricollegarti.':loadFailure?h(loadFailure):!loadReady()?'Lo storico sarà verificato al salvataggio.':'Indica carico e ripetizioni. Macchinario, RIR e RPE facoltativi.')+'</p></form></div>'+
      '<label class="wl-manual"><input type="checkbox" data-exercise="'+h(ex.id)+'" '+(manual?'checked':'')+' '+(future||complete?'disabled':'')+'> Spunta manuale (non sostituisce le serie verificate)</label>')+
      '<section class="wl-session-compare"><div class="wl-compare-past"><div class="wl-compare-title"><b>'+h(historyView.title)+'</b><small>'+h(historyView.subtitle)+'</small></div>'+(historyView.kind==='session'?history:historyView.kind==='test'?testRowsMarkup+testNote:'<p class="wl-empty-session">Nessun carico registrato</p>')+(past.length?'<button type="button" class="wl-history-link" data-wl-history-day="'+h(past[0].data)+'">Apri storico</button>':'')+'</div><div class="wl-compare-now"><div class="wl-compare-title"><b>Questa seduta</b><small>'+h(selectedDate)+' · '+rows.length+' serie</small></div>'+(setList?'<div class="wl-set-list">'+setList+'</div>':'<p class="wl-empty-session">'+(loadReady()?'Nessuna serie':'Da caricare')+'</p>')+'</div></section>'+testPanel+(refs?'<details class="wl-advanced"><summary>Riferimenti carico</summary>'+refs+'</details>':'')+'</div></article>';
  }
  const closureOpen=new Set();
  function briefing(program,suggest){
    let action='';
    try{
      const saved=cache.SchedeConfermate.filter(r=>r.data===selectedDate);
      if(saved.length===1)action='<small>Obiettivi originali confermati.</small>'+(isDone(selectedDate)&&connected()&&planLoaded&&loadedAt?'<button type="button" class="btn btn-quiet btn-sm" data-cut30-save-audit>Verifica e archivia audit</button>':'');
      else if(!isDone(selectedDate)&&!saved.length){
        const p=createPlan(selectedDate),check=planEngine.canConfirmPlan(p,localDate(),{plans:cache.SchedeConfermate,workouts:state.tables.Allenamenti,calendar:state.tables.Calendario,exercises:state.tables.Esercizi,loads:cache.Carichi,segments:cache.CardioSegmenti});
        if(check.ok)action='<button type="button" class="btn btn-quiet btn-sm" data-cut30-confirm-plan '+(!connected()||!planLoaded||!loadedAt?'disabled':'')+'>Conferma obiettivi</button>';
      }
    }catch{}
    return '<details class="wl-briefing" data-wl-disclosure="briefing" '+(disclosureOpen('briefing')?'open':'')+'><summary>Briefing di giornata <span>Focus e obiettivi</span></summary><p>'+h(flowEngine.dayBriefing(program))+'</p>'+action+'</details>';
  }
  function closureActive(){return closureOpen.has(disclosureKey('closure'));}
  function sessionClosure(form){
    if(!closureActive()||form.dataset.wlCloseKey!==disclosureKey('closure')||selectedDate>localDate()||setSaving)throw Error('Seduta non valida o salvataggio serie in corso.');
    const day=selectedDate,program=programFor(day),prev=trainingFor(day),stamp=now();
    const summary=cardioReady()?cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,day):null;
    const values=flowEngine.buildSessionClosure(Object.fromEntries(new FormData(form)),prev,summary);
    upsert('Allenamenti',{...prev,id:prev?.id||'a-'+day.replaceAll('-',''),data:day,programma:program,...values,stato:'completato',updated_at:stamp});
    upsert('Calendario',{id:'c-'+day.replaceAll('-',''),data:day,programma:program,stato:'completato',note:'Registrato da PWA',updated_at:stamp});
    closureOpen.delete(disclosureKey('closure'));sessionDrafts.delete(disclosureKey('closure'));liveStarts.delete(liveKey());
    if(restTimer?.date===day)stopRest();
    render();toast('Allenamento concluso · esito calcolato dai dati registrati');
    document.querySelector('.wl-session-end')?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function trainingPanel(){
    const program=programFor(selectedDate),suggest=currentDraft(selectedDate),ex=logExercises(),done=ex.filter(x=>exerciseDone(x,ex)).length;
    return '<section class="panel wl-shell"><div class="wl-heading"><div><span class="wl-kicker">CUT30 / TRAINING LOG · 3.13.0</span><h2>'+h(program)+'</h2><p>'+h(dayLabel(selectedDate,{weekday:'long',day:'numeric',month:'long'}))+' · '+(isDone(selectedDate)?'Seduta conclusa':'Sessione da svolgere')+'</p></div><div class="wl-count"><b>'+done+'/'+ex.length+'</b><small>ESERCIZI</small></div></div>'+
      briefing(program,suggest)+'<div class="progress wl-session-progress"><span style="width:'+(ex.length?done/ex.length*100:0)+'%"></span></div><div class="wl-toolbar"><span>Serie verificate · storico privato</span><button type="button" class="btn btn-quiet btn-sm" data-cut30-refresh>↻ Aggiorna</button></div>'+
      livePanel(ex)+'<div class="wl-list">'+ex.map(exerciseRow).join('')+'</div>'+cardioPrescription(suggest)+cardioRegistered()+'<details class="wl-advanced wl-cardio-details" data-wl-disclosure="cardio" '+(disclosureOpen('cardio')?'open':'')+'><summary>Aggiungi / modifica cardio</summary>'+segmentPanel()+'</details>'+sessionSummary(ex,done,suggest)+'</section>';
  }
  function sessionSummary(ex,done,suggest){
    const closed=isDone(selectedDate),ready=ex.length>0&&done===ex.length;
    const existing=trainingFor(selectedDate),segments=cardioReady()?cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,selectedDate):null;
    const metrics=flowEngine.sessionMetrics(existing||segments?.rows.length?{...existing,...cardioEngine.cardioTotals(existing,segments)}:null);
    const registered=ex.reduce((s,x)=>s+logEngine.sessionWorkingCount(setRows(x),engine.readSetEffort),0);
    const value=(v,unit)=>v===null?'—':h(fmtN(v,1))+unit;
    const title=closed?'Allenamento concluso':ready?'Esercizi completati':'Riepilogo della seduta';
    const score=closed?window.cut30LevelForDate?.(selectedDate):null,ev=score?.event,labels={improvement:'Miglioramento',maintenance:'Mantenimento',decline:'Calo ripetuto',baseline:'Costanza / riferimento',unknown:'Non valutabile'};
    const program=programFor(selectedDate),workout=trainingFor(selectedDate),plan=logPlan();
    const strength=/^(Upper|Lower) /.test(program),required=ex.filter(x=>x.muscle!=='Cardio'),plannedSets=strength?required.filter(x=>x.id!=='plank').reduce((s,x)=>s+x.sets,0):0;
    const result=flowEngine.sessionRating({closed,done:required.filter(x=>exerciseDone(x,ex)).length,planned:required.length,registered,plannedSets,cardio:metrics.cardio,cardioTarget:plan?.cardio?.duration_min??suggest?.cardio?.duration_min??0,core:null,coreTarget:0,loadAvailable:loadReady(),event:ev,provisional:!score||score.provisional,recovery:program==='Recupero'});
    const xp=closed?'<div class="wl-final-result" aria-live="polite"><div><small>ESITO ALLENAMENTO</small><strong>'+(result?.rating!=null?result.rating+'/5':'—')+'</strong><span>'+h(result?.label||'Non valutabile')+(result?.provisional?' · provvisorio':'')+'</span><div class="wl-rating-dots" aria-hidden="true">'+Array.from({length:5},(_,i)=>'<i class="'+(i<(result?.rating||0)?'filled':'')+'"></i>').join('')+'</div></div><div><small>ESPERIENZA</small><strong>'+(ev?(ev.applied>0?'+':'')+ev.applied:'—')+(ev?' XP':'')+'</strong><span>'+h(ev?labels[ev.outcome]:program==='Recupero'?'Nessun XP previsto':'Dati non sufficienti')+(score?.provisional?' · provvisorio':'')+'</span></div></div><small class="wl-result-note">Voto di aderenza al programma e progresso documentato, non misura fisiologica. XP dal motore esistente; nessun accredito duplicato.</small>':'';
    return '<section class="wl-session-end '+(closed||ready?'wl-ready':'')+'"><h3>'+title+'</h3><p>'+(closed?'Seduta confermata nel diario.':ready?'Registra i dati effettivi della seduta e conferma la conclusione.':'Riepilogo delle registrazioni effettuate.')+'</p>'+
      xp+'<div class="wl-end-grid"><div><small>Esercizi</small><b>'+done+'/'+ex.length+'</b></div><div><small>Serie allenanti verificate</small><b>'+(loadedAt?registered:'—')+'</b></div><div><small>Tempo registrato</small><b>'+value(metrics.minutes,' min')+(metrics.partialMinutes&&metrics.minutes!==null?'*':'')+'</b></div><div><small>Cardio</small><b>'+value(metrics.cardio,' min')+'</b></div><div><small>Calorie attive</small><b>'+value(metrics.kcal,' kcal')+'</b></div></div>'+
      (metrics.partialMinutes&&metrics.minutes!==null?'<p>* Durate parziali.</p>':'')+
      '<button type="button" class="btn wl-finish" data-wl-close-session '+(selectedDate>localDate()||setSaving?'disabled':'')+'>'+(closed?'Modifica dati della seduta':'Concludi allenamento')+'</button>'+
      '<div data-wl-closure-slot '+(closureActive()?'':'hidden')+'></div></section>';
  }
  function closeGuide(){const d=document.querySelector('#wl-guide');if(d)d.close();if(guideUrl){URL.revokeObjectURL(guideUrl);guideUrl=null;}d?.remove();}
  function openGuide(ex){
    closeGuide();const row=document.querySelector('[data-wl-row="'+ex.id+'"]'),variant=row?.querySelector('[name="esercizio"]')?.value||logEngine.namesFor(ex)[0],g=logEngine.guideFor(ex,variant);if(!g)return;
    const d=document.createElement('dialog');d.id='wl-guide';d.className='wl-guide';
    d.innerHTML='<div class="wl-guide-head"><div><span class="wl-kicker">TECNICA / '+h(ex.muscle)+'</span><h2>'+h(variant)+'</h2></div><button type="button" class="wl-info" data-wl-close aria-label="Chiudi guida">×</button></div>'+
      '<div class="wl-demo"><img src="'+h(g.frames[0])+'" alt="Posizione iniziale" referrerpolicy="no-referrer"><img src="'+h(g.frames[1])+'" alt="Posizione finale" referrerpolicy="no-referrer"><img class="wl-gif" alt="Dimostrazione GIF" hidden></div><small class="wl-demo-caption">Due posizioni dimostrative, non una ripresa continua. <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener noreferrer">Fonte foto</a>.</small>'+
      '<h3>Muscoli e obiettivo</h3>'+(mapEngine?mapEngine.muscleMapSvg(ex):'')+'<p>'+h(g.muscle)+' · '+h(ex.dose)+'</p><h3>Come eseguirlo</h3><p>'+h(g.technique)+'</p><h3>Come capire se lo fai bene</h3><p>'+h(g.feel)+'</p><h3>Recupero</h3><p>'+h(ex.rest)+'. Interrompi in caso di dolore acuto o perdita di controllo.</p>';
    document.body.append(d);d.addEventListener('close',()=>{if(document.querySelector('#wl-guide')===d){d.remove();if(guideUrl){URL.revokeObjectURL(guideUrl);guideUrl=null;}}});d.showModal();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)logEngine.photoGif(g.frames).then(url=>{if(!d.isConnected){URL.revokeObjectURL(url);return;}guideUrl=url;const img=d.querySelector('.wl-gif');img.src=url;img.hidden=false;d.querySelector('.wl-demo').classList.add('gif-ready');}).catch(()=>{});
  }
  function captureLog(form){if(!form?.dataset.wlForm)return;logDrafts.set(logKey(form.dataset.wlDate,form.dataset.wlForm),{...Object.fromEntries(new FormData(form)),editId:form.dataset.editId||''});}
  function fillLog(ex,rec,edit){
    const row=document.querySelector('[data-wl-row="'+ex.id+'"]'),form=row?.querySelector('form');if(!form||!rec)return;
    const unit=logEngine.unitParts(rec.unita_carico);if(!unit){toast('Storico senza attrezzo identificato: registra un nuovo riferimento.');return;}
    const effort=engine.readSetEffort(rec.origine),values={esercizio:logEngine.namesFor(ex).find(v=>logEngine.norm(v)===logEngine.norm(rec.esercizio))||rec.esercizio,kg:rec.carico_kg,reps:rec.ripetizioni,palestra:unit.gym,attrezzo:unit.equipment===logEngine.UNKNOWN_EQUIPMENT?'':unit.equipment,unita:unit.type,tipo_serie:edit?effort.tipo_serie:'allenante',rir:edit?effort.rir??'':'',rpe:edit?effort.rpe??'':''};
    if(edit)values.serie=rec.numero_serie;
    for(const [k,v] of Object.entries(values))if(form.elements[k])form.elements[k].value=v;
    if(edit)form.dataset.editId=rec.id;else delete form.dataset.editId;
    captureLog(form);render();document.querySelector('[data-wl-form="'+ex.id+'"] [name="kg"]')?.focus();
  }
  function ingredientRow(){
    return '<div class="cut30-ingredient-row form-row" style="margin:8px 0">'+
      '<div class="field"><label>Ingrediente</label><input name="name" required placeholder="Es. pasta secca"></div>'+
      '<div class="field"><label>g a crudo</label><input name="raw_g" type="number" step="0.1" min="0.1" required></div>'+
      '<div class="field"><label>kcal/100g</label><input name="kcal" type="number" step="0.1" min="0" required></div>'+
      '<div class="field"><label>Proteine/100g</label><input name="proteine" type="number" step="0.1" min="0" required></div>'+
      '<div class="field"><label>Carboidrati/100g</label><input name="carboidrati" type="number" step="0.1" min="0" required></div>'+
      '<div class="field"><label>Grassi/100g</label><input name="grassi" type="number" step="0.1" min="0" required></div>'+
      '<div class="field"><label>Fibre/100g</label><input name="fibre" type="number" step="0.1" min="0" required></div>'+
      '</div>';
  }
  function recipePanel(){
    return '<section class="panel cut30-engine"><div class="panel-head"><div><h2 class="section-title">Calcolatore ricetta · CUT30 Engine</h2><p class="section-subtitle">Da ingredienti pesati a crudo a porzione cotta</p></div></div>'+
      '<form id="cut30-recipe-form" class="stack"><div class="form-row">'+
      '<div class="field"><label>Nome ricetta</label><input name="recipe_name" required placeholder="Es. Pasta nasello e piselli"></div>'+
      '<div class="field"><label>Pasto</label><select name="meal"><option>Pranzo</option><option>Cena</option><option>Colazione</option><option>Spuntino</option></select></div>'+
      '<div class="field"><label>Peso totale COTTO (g)</label><input name="yield_g" type="number" min="0.1" step="0.1" placeholder="Se non misurato, lascia vuoto"></div>'+
      '<div class="field"><label>Porzione COTTA consumata (g)</label><input name="serving_g" type="number" min="0.1" step="0.1" required></div></div>'+
      '<div id="cut30-recipe-ingredients">'+ingredientRow()+ingredientRow()+'</div>'+
      '<div class="row wrap"><button type="button" class="btn btn-outline" data-cut30-add-ingredient>Aggiungi ingrediente</button><button class="btn btn-quiet" type="submit">Calcola porzione</button><button type="button" class="btn" data-cut30-save-recipe disabled>Registra pasto confermato</button></div>'+
      '<div id="cut30-recipe-result" class="warning-note">Il peso della sola porzione non consente un calcolo esatto se manca il peso totale cotto della ricetta.</div>'+
      '<p class="tiny muted">Inserisci per ogni ingrediente i valori per 100 g da etichetta o fonte affidabile. Le calorie dell’olio vanno incluse come ingrediente separato. Nessun dato viene salvato al solo calcolo.</p></form></section>';
  }
  function renderAddon(){
    if(!document.querySelector('#app') || !engine)return;
    const root=document.querySelector('#app');
    if(currentPage==='progress')root.insertAdjacentHTML('afterbegin',summary()+latestLoads());
    if(currentPage==='training'){
      const old=root.querySelector('.training-list')?.closest('.panel');if(old)old.outerHTML=trainingPanel();else root.insertAdjacentHTML('afterbegin',trainingPanel());
      const sf=root.querySelector('#training-form'),draft=sessionDrafts.get(disclosureKey('closure'));if(sf&&draft)for(const [k,v] of Object.entries(draft))if(sf.elements[k])sf.elements[k].value=v;
      const panel=sf?.closest('.panel'),slot=root.querySelector('[data-wl-closure-slot]');
      if(panel&&slot){slot.append(panel);panel.classList.add('wl-inline-panel','wl-closure-form');sf.dataset.wlCloseKey=disclosureKey('closure');
        const subtitle=panel.querySelector('.section-subtitle');if(subtitle)subtitle.textContent='Sala pesi include il core. Calorie e FC facoltative si riferiscono all’intera seduta, non al singolo cardio. Lascia vuoti i dati non rilevati.';
        const button=sf.querySelector('button[type="submit"]');if(button){button.textContent=isDone(selectedDate)?'Conferma aggiornamento':'Conferma chiusura allenamento';button.className='btn';}
        const summary=cardioReady()?cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,selectedDate):null;
        const auto=cardioEngine.cardioTotals(trainingFor(selectedDate),summary);
        sf.insertAdjacentHTML('afterbegin','<div class="warning-note">Cardio automatico: '+(String(auto.durata_cardio_min??'').trim()!==''?h(auto.durata_cardio_min)+' min':'non registrato')+(summary?.rows.length?' · '+summary.rows.length+' segmenti':!cardioReady()?' · dettaglio non disponibile':'')+'. Modifica i segmenti nella sezione cardio.</div>');
        sf.insertAdjacentHTML('beforeend','<button type="button" class="btn btn-quiet" data-wl-cancel-close>Annulla</button><p class="wl-save-feedback" data-wl-close-feedback role="status"></p>');
      }
      const cf=root.querySelector('#cut30-cardio-form'),cd=cardioDrafts.get(disclosureKey('cardio'));if(cf&&cd)for(const [k,v] of Object.entries(cd))if(cf.elements[k])cf.elements[k].value=v;
    }
    if(currentPage==='nutrition')root.insertAdjacentHTML('afterbegin',recipePanel());
  }
  function slug(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,45)||'esercizio';}
  async function saveRow(table,rec,expected=null){
    if(!connected())throw new Error('Account Google non collegato o sessione scaduta');
    const sheet=state.prefs.sheetId;
    const assertSource=()=>{if(sheet!==state.prefs.sheetId||!connected())throw Error('Diario o autorizzazione cambiati: aggiorna prima di riprovare');};
    const head=headers[table];
    const url="/values/"+encodeURIComponent("'"+table+"'!A:"+String.fromCharCode(64+head.length))+"?valueRenderOption=UNFORMATTED_VALUE";
    const data=await googleApi(url);
    assertSource();const values=data.values||[];
    if(!values.length || head.some((x,i)=>String(values[0][i]||'')!==x))throw new Error('Schema inatteso: '+table+'. Nessuna modifica eseguita.');
    const matches=values.map((r,i)=>i>0&&String(r[0])===rec.id?i:-1).filter(i=>i>0);
    if(matches.length>1)throw new Error('ID duplicato: riconciliare prima di scrivere');
    const previous=matches[0]??-1;
    if(table==='Carichi'&&previous>0&&(!expected||head.some((k,i)=>String(values[previous][i]??'')!==String(expected[k]??''))))throw new Error('Serie già presente o modificata nel cloud: aggiorna prima di correggere.');
    if(table==='Carichi'&&expected&&previous<0)throw new Error('Serie originale non più disponibile: aggiorna il diario.');
    if(table==='Carichi' && previous<0){
      const items=WORKOUTS[rec.programma]||[],resolved=muscleEngine.resolveExercise(rec.esercizio,items);
      const conflict=values.find((r,i)=>i>0 && String(r[1])===rec.data && String(r[2])===rec.programma && Number(r[4])===rec.numero_serie && (resolved?muscleEngine.resolveExercise(r[3],items)?.id===resolved.id:slug(String(r[3]||''))===slug(rec.esercizio)));
      if(conflict)throw new Error('Questa serie risulta già presente (ID '+String(conflict[0])+'). Evito il duplicato: correggi quella registrazione o richiedi una seconda sessione.');
    }
    const body={values:[head.map(k=>rec[k]??'')]};
    if(previous>0){
      const row=previous+1,range="'"+table+"'!A"+row+":"+String.fromCharCode(64+head.length)+row;
      await googleApi('/values/'+encodeURIComponent(range)+'?valueInputOption=RAW','PUT',body);
    }else{
      await googleApi('/values/'+encodeURIComponent("'"+table+"'!A:"+String.fromCharCode(64+head.length))+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',body);
    }
    assertSource();const after=await googleApi(url);assertSource();
    const verified=(after.values||[]).filter((r,i)=>i>0&&r[0]===rec.id);
    if(verified.length!==1)throw new Error('Verifica record non univoca: aggiorna il diario');
    const saved=verified[0];
    if(!saved)throw new Error('Scrittura inviata ma verifica del record non riuscita');
    const mismatch=head.some((key,index)=>String(saved[index]??'')!==String(rec[key]??''));
    if(mismatch)throw new Error('Il record esiste ma alcuni valori non coincidono: aggiorna il diario prima di riprovare.');
    return {row:saved,allRows:after.values||[]};
  }
  let setSaving=false;
  async function submitSet(form){
    if(setSaving)throw Error('Una serie è già in salvataggio. Attendi la verifica.');
    const date=form.dataset.wlDate,ex=logExercises().find(x=>x.id===form.dataset.wlForm),program=logPlan()?.program||programFor(date);
    if(!ex||program!==programFor(date)||date!==selectedDate||date>localDate())throw Error('Data o esercizio non validi.');
    if(!connected()){connectGoogle();throw Error('Collega Google, quindi premi nuovamente Salva serie. I dati inseriti restano nella scheda.');}
    const data=new FormData(form),exercise=String(data.get('esercizio')||'').trim();
    const number=Number(data.get('serie')),kg=Number(data.get('kg')),reps=Number(data.get('reps'));
    if(!logEngine.namesFor(ex).includes(exercise)||String(data.get('kg')??'').trim()===''||!Number.isInteger(number)||number<1||number>25||!Number.isFinite(kg)||kg<0||!Number.isInteger(reps)||reps<1||reps>100)throw Error('Serie/carico/ripetizioni non validi.');
    const gym=String(data.get('palestra')),eq=String(data.get('attrezzo')||'').trim()||logEngine.UNKNOWN_EQUIPMENT,type=String(data.get('unita'));
    if(!['A','B'].includes(gym)||!['kg macchina','kg per mano','kg totale'].includes(type)||eq.includes('|'))throw Error('Verifica palestra e unità. Il nome del macchinario è facoltativo e non può contenere |.');
    const unit=type+' | palestra '+gym+' | attrezzo '+eq;
    const sheet=state.prefs.sheetId;
    const canonical='s-'+date.replaceAll('-','')+'-'+slug(program)+'-'+ex.id+'-'+number;
    setSaving=true;loadEpoch++;
    try{
    publishLoads(await readLoadRows(),sheet);
    if(date!==selectedDate)throw Error('Data cambiata durante il salvataggio. Riprova dalla scheda corretta.');
    const before=logEngine.sessionWorkingCount(setRows(ex),engine.readSetEffort);
    const existing=cache.Carichi.find(x=>x.id===form.dataset.editId);
    if(form.dataset.editId&&!existing)throw Error('La serie da modificare non esiste più. Aggiorna la scheda.');
    if(existing&&(existing.data!==date||logEngine.norm(existing.esercizio)!==logEngine.norm(exercise)||Number(existing.numero_serie)!==number||existing.unita_carico!==unit))throw Error('Per correggere una serie mantieni variante, palestra, attrezzo e numero originali.');
    const same=setRows(ex).find(x=>Number(x.numero_serie)===number)||cache.Carichi.find(x=>x.id===canonical);
    if(!existing&&same){if(currentPage==='training')render();throw Error('Serie già presente: seleziona la serie registrata per modificarla.');}
    if(existing&&!confirm('Confermi la correzione della serie '+number+'?')){showSetFeedback(form,'Modifica annullata');return;}
    const rec={id:existing?.id||canonical,data:date,programma:program,esercizio:existing?.esercizio||exercise,numero_serie:number,carico_kg:kg,ripetizioni:reps,unita_carico:unit,
      origine:engine.encodeSetEffort('Confermato da utente PWA CUT30 Engine. Kg dichiarati, non confrontare macchine differenti.',{tipo_serie:data.get('tipo_serie'),rir:data.get('rir'),rpe:data.get('rpe')}),updated_at:new Date().toISOString()};
      const saved=await saveRow('Carichi',rec,existing||null);
      if(sheet!==state.prefs.sheetId)throw Error('Diario cambiato: verifica il salvataggio sul diario originale.');
      publishLoads(parseTable(saved.allRows),sheet);
      const after=logEngine.sessionWorkingCount(logEngine.sessionRows(ex,cache.Carichi,date,program,WORKOUTS[program]||[]),engine.readSetEffort);
      if(after>=ex.sets||before>=ex.sets&&after<ex.sets)upsert('Esercizi',{id:'e-'+date+'-'+ex.id,data:date,programma:program,esercizio:ex.id,completato:after>=ex.sets?'true':'false',updated_at:now()});
      const key=logKey(date,ex.id);logDrafts.set(key,{esercizio:exercise,palestra:gym,attrezzo:eq===logEngine.UNKNOWN_EQUIPMENT?'':eq,unita:type,tipo_serie:data.get('tipo_serie'),kg,reps});logFeedback.set(key,{message:'Serie '+number+' salvata e verificata.'});if(after>=ex.sets&&before<ex.sets&&date===selectedDate)collapseCompleted(date,ex.id);
      try{if(restEngine&&date===selectedDate&&restEngine.shouldStartRecovery({date,today:localDate(),editing:!!existing,verified:true,hasNext:after<ex.sets||(date===selectedDate&&logItems().some(x=>x.id!==ex.id&&!x.done)),exercise:ex}))beginRest(ex,rec);
      else if(!existing&&date===localDate())stopRest();}catch(err){console.warn('Timer non disponibile:',err);}
      setSaving=false;toast('Serie salvata e verificata sul Google Sheet privato');render();
    }finally{setSaving=false;}
    // Optional reports update independently; never block the next series.
  }
  async function deleteSet(id,exId){
    if(setSaving)throw Error('Salvataggio in corso: riprova');
    const date=selectedDate,sheet=state.prefs.sheetId,program=programFor(date),items=logExercises(),ex=items.find(x=>x.id===exId);
    const rec=ex&&setRows(ex).find(x=>String(x.id)===id);
    if(!rec||!connected()||!loadReady()||date>localDate())throw Error('Registrazione non disponibile o connessione scaduta');
    if(!confirm('Eliminare definitivamente '+rec.esercizio+' · serie '+rec.numero_serie+' ('+rec.carico_kg+' kg × '+rec.ripetizioni+') del '+date+'?'))return;
    const before=logEngine.sessionWorkingCount(setRows(ex),engine.readSetEffort);
    const assertSource=()=>{if(sheet!==state.prefs.sheetId||!connected())throw Error('Diario o autorizzazione cambiati');};
    setSaving=true;loadEpoch++;
    try{
      const mod=await import('./engine/delete-record.mjs?v=3.11.0');
      const after=await mod.deleteVerified({api:googleApi,assertSource,table:'Carichi',headers:headers.Carichi,expected:rec});
      assertSource();if(restTimer?.recordId===id)stopRest();publishLoads(parseTable(after),sheet);
      const remaining=logEngine.sessionWorkingCount(logEngine.sessionRows(ex,cache.Carichi,date,program,items),engine.readSetEffort);
      if(before>=ex.sets&&remaining<ex.sets){
        // Revoke all matching completion flags, including historical aliases, not other exercises.
        const matching=state.tables.Esercizi.filter(x=>x.data===date&&x.programma===program&&muscleEngine.resolveExercise(x.esercizio,items)?.id===ex.id&&String(x.completato).toLowerCase()==='true');
        for(const x of matching)upsert('Esercizi',{...x,completato:'false',updated_at:now()});
        upsert('Esercizi',{id:'e-'+date+'-'+ex.id,data:date,programma:program,esercizio:ex.id,completato:'false',updated_at:now()});
      }
      const key=logKey(date,ex.id);if(logDrafts.get(key)?.editId===id)logDrafts.delete(key);
      toast('Serie eliminata e verificata');render();
      // Sync checklist changes; the session itself stays confirmed unless edited explicitly.
      if(before>=ex.sets&&remaining<ex.sets)await sync();
      else window.cut30ArchiveExperience?.();
    }finally{setSaving=false;if(currentPage==='training')render();}
  }
  function computeRecipe(form){
    const info=new FormData(form);
    const ingredients=[...form.querySelectorAll('.cut30-ingredient-row')].map(r=>{
      const get=k=>r.querySelector('[name="'+k+'"]').value;
      const per100={};['kcal','proteine','carboidrati','grassi','fibre'].forEach(k=>per100[k]=Number(get(k)));
      return {name:get('name').trim(),raw_g:Number(get('raw_g')),per100};
    });
    const r=recipeEngine.calculateRecipe({
      ingredients,cooked_yield_g:Number(info.get('yield_g'))||null,
      serving_cooked_g:Number(info.get('serving_g'))||null
    });
    currentRecipe={result:r,name:String(info.get('recipe_name')||'').trim(),meal:String(info.get('meal')),date:selectedDate};
    const label=form.querySelector('#cut30-recipe-result'),save=form.querySelector('[data-cut30-save-recipe]');
    if(!r.serving){label.textContent=r.warning;save.disabled=true;return;}
    label.textContent='Porzione '+r.serving_cooked_g+' g: '+fmtN(r.serving.kcal)+' kcal; proteine '+fmtN(r.serving.proteine,1)+' g; carboidrati '+fmtN(r.serving.carboidrati,1)+' g; grassi '+fmtN(r.serving.grassi,1)+' g. Calcolo condizionato alla resa cotta.';
    save.disabled=!connected();
  }
  async function saveRecipe(form){
    if(!currentRecipe?.result?.serving)throw new Error('Calcola prima la porzione completa');
    const {name,meal,date,result:r}=currentRecipe;
    if(date!==selectedDate)throw new Error('Data modificata: ricalcola prima di registrare');
    const rec={
      id:form.dataset.recordId || (form.dataset.recordId='n-'+date.replaceAll('-','')+'-ricetta-'+Date.now().toString(36)),
      data:date,pasto:meal,alimento:name,quantita:r.serving_cooked_g,unita:'g',
      kcal:r.serving.kcal,proteine:r.serving.proteine,carboidrati:r.serving.carboidrati,
      grassi:r.serving.grassi,fibre:r.serving.fibre,
      qualita:'calcolato da ricetta; ingredienti dichiarati e resa cotta confermata; fonte macro input utente',
      updated_at:new Date().toISOString()
    };
    await saveRow('Nutrizione',rec);
    // Update current local view without rewriting it to Google. Sync remains user-controlled.
    const ix=state.tables.Nutrizione.findIndex(x=>x.id===rec.id);
    if(ix<0)state.tables.Nutrizione.push(rec);
    save();
    currentRecipe=null;
    toast('Porzione registrata nel database privato');
    render();
  }
  function showSetFeedback(form,message,error=false){
    const key=logKey(form.dataset.wlDate,form.dataset.wlForm);
    logFeedback.set(key,{message,error});
    const live=[...document.querySelectorAll('.wl-set-form')].find(x=>x.dataset.wlDate===form.dataset.wlDate&&x.dataset.wlForm===form.dataset.wlForm)||form;
    const p=live.querySelector('[data-wl-feedback]');
    if(p){p.textContent=message;p.classList.toggle('wl-save-error',error);}
  }
  function onSubmit(e){
    if(!e.target.dataset.wlForm&&!['cut30-recipe-form','cut30-cardio-form'].includes(e.target.id))return;
    e.preventDefault();e.stopImmediatePropagation();
    const form=e.target;
    if(form.dataset.pending==='1')return;
    const isSet=!!form.dataset.wlForm,isCardio=form.id==='cut30-cardio-form';
    const cardioFeedback=(message,error=false)=>{const p=form.querySelector('[data-wl-cardio-feedback]');if(p){p.textContent=message;p.classList.toggle('wl-save-error',error);}};
    if(isCardio){
      if(!form.checkValidity()){const invalid=form.querySelector(':invalid');cardioFeedback('Verifica '+(invalid?.parentElement?.querySelector('label')?.textContent||'il campo')+': '+(invalid?.validationMessage||'valore non valido'),true);invalid?.focus();form.reportValidity();return;}
      cardioFeedback('Salvataggio e verifica su Google Sheets…');const btn=form.querySelector('button[type="submit"]');if(btn){btn.disabled=true;btn.textContent='Salvataggio…';}
    }
    if(isSet){
      captureLog(form);
      if(setSaving){showSetFeedback(form,'Salvataggio in corso. Attendi la verifica.',true);return;}
      if(!form.checkValidity()){
        const invalid=form.querySelector(':invalid'),label=invalid?.closest('label')?.textContent?.trim()||'campo obbligatorio';
        showSetFeedback(form,'Verifica '+label+': '+(invalid?.validationMessage||'valore mancante o non valido'),true);
        const section=invalid?.closest('details');if(section)section.open=true;invalid?.focus();form.reportValidity();return;
      }
      if(form.dataset.wlDate===localDate()&&!form.dataset.editId){try{unlockRestAudio().catch(()=>{});}catch{}}
      showSetFeedback(form,'Salvataggio e verifica su Google Sheets…');
      const button=form.querySelector('button[type="submit"]');if(button){button.disabled=true;button.textContent='Salvataggio…';}
    }
    form.dataset.pending='1';
    const task=isSet?submitSet(form):form.id==='cut30-cardio-form'?submitCardio(form):Promise.resolve().then(()=>computeRecipe(form));
    Promise.resolve(task).catch(err=>{
      if(isSet)showSetFeedback(form,String(err.message||err),true);
      if(isCardio)cardioFeedback(String(err.message||err),true);
      toast('CUT30: '+err.message);console.error('CUT30 Engine input:',err.message);
    }).finally(()=>{
      form.dataset.pending='0';
      if(isCardio){const btn=form.querySelector('button[type="submit"]');if(btn){btn.disabled=!connected()||selectedDate>localDate();btn.textContent='Salva segmento';}const p=form.querySelector('[data-wl-cardio-feedback]');if(p&&!p.classList.contains('wl-save-error'))p.textContent='';}
      if(isSet){const button=form.querySelector('button[type="submit"]');if(button){button.disabled=form.dataset.wlDate>localDate();button.textContent='Salva serie';}
        // A background render may have replaced the old form while the request was pending.
        if(!setSaving)for(const live of document.querySelectorAll('.wl-set-form')){const btn=live.querySelector('button[type="submit"]');if(btn){btn.disabled=live.dataset.wlDate>localDate();btn.textContent='Salva serie';}}
      }
    });
  }
  function onInput(e){
    const cardio=e.target.closest('#cut30-cardio-form');if(cardio){cardioDrafts.set(disclosureKey('cardio'),Object.fromEntries(new FormData(cardio)));return;}
    const session=e.target.closest('#training-form');if(session){sessionDrafts.set(disclosureKey('closure'),Object.fromEntries(new FormData(session)));return;}
    const log=e.target.closest('.wl-set-form');if(log){captureLog(log);return;}
    const form=e.target.closest('#cut30-recipe-form');
    if(!form)return;
    currentRecipe=null;
    const button=form.querySelector('[data-cut30-save-recipe]');
    if(button)button.disabled=true;
    if(form.dataset.recordId)delete form.dataset.recordId;
    const result=form.querySelector('#cut30-recipe-result');
    if(result)result.textContent='Dati modificati: ricalcola la porzione prima di registrarla.';
  }
  function onClick(e){
    if(e.target.closest('[data-action="finish-training"]')&&restTimer?.date===selectedDate&&isDone(selectedDate))stopRest();
    if(e.target.closest('[data-rest-close]')){dismissRest();return;}
    if(e.target.closest('[data-rest-skip]')){stopRest();return;}
    if(e.target.closest('[data-rest-add]')){if(restTimer){restTimer=restEngine.extendRecovery(restTimer,Date.now(),30);restAlerted=false;restCloseAt=0;paintRest();holdRestWake();}return;}
    if(e.target.closest('[data-rest-audio]')){unlockRestAudio().then(ok=>{if(ok)playRestSound();paintRest();});return;}
    if(e.target.closest('[data-wl-live]')){if(selectedDate!==localDate()||isDone(selectedDate))return;const key=liveKey();if(liveStarts.has(key))liveStarts.delete(key);else liveStarts.set(key,Date.now());render();return;}
    const jump=e.target.closest('[data-wl-next]');if(jump){const id=jump.dataset.wlNext;if(!isExerciseOpen(selectedDate,id))toggleExercise(selectedDate,id);render();document.querySelector('[data-wl-row="'+id+'"]')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    const adjust=e.target.closest('[data-wl-adjust]');if(adjust){const [field,delta]=adjust.dataset.wlAdjust.split(':'),form=adjust.closest('form'),input=form?.elements[field];if(input&&input.value!==''){input.value=String(Math.min(field==='reps'?100:Infinity,Math.max(field==='kg'?0:1,Math.round((Number(input.value)+Number(delta))*100)/100)));captureLog(form);}return;}
    const repeat=e.target.closest('[data-wl-repeat]');if(repeat){const ex=logExercises().find(x=>x.id===repeat.dataset.wlRepeat);if(ex)fillLog(ex,setRows(ex).filter(r=>logEngine.unitParts(r.unita_carico)&&engine.readSetEffort(r.origine).tipo_serie==='allenante').at(-1)||priorRows(ex).filter(r=>logEngine.unitParts(r.unita_carico)&&logEngine.namesFor(ex).some(v=>logEngine.norm(v)===logEngine.norm(r.esercizio))).at(-1),false);return;}
    const tgt=e.target.closest('[data-wl-target]');if(tgt){const id=tgt.closest('[data-wl-row]')?.dataset.wlRow,items=logExercises(),ex=items.find(x=>x.id===id);if(ex){const rows=setRows(ex),hist=logEngine.measuredHistoryRows(ex,loadReady()?cache.Carichi:[],selectedDate,items).filter(r=>!logEngine.isHistoricalTest(r)),t=logEngine.sessionTarget(ex,rows,hist,selectedDate);if(t?.next){fillLog(ex,{...t.source,carico_kg:t.next.kg,ripetizioni:t.next.reps},false);const f=document.querySelector('[data-wl-row="'+id+'"] form');if(f?.elements.serie)f.elements.serie.value=t.next.set;}}return;}
    const use=e.target.closest('[data-wl-advice]');if(use){const id=use.closest('[data-wl-row]')?.dataset.wlRow,items=logExercises(),ex=items.find(x=>x.id===id);if(ex){const a=logEngine.workoutInsights(ex,setRows(ex),cache.Carichi.filter(r=>r.programma===programFor(selectedDate)&&muscleEngine.resolveExercise(r.esercizio,items)?.id===id),selectedDate).advice;if(a){fillLog(ex,{...a.source,carico_kg:a.kg,ripetizioni:a.reps},false);}}return;}
    const del=e.target.closest('[data-wl-delete]');if(del){e.preventDefault();deleteSet(del.dataset.wlDelete,del.dataset.wlId).catch(err=>toast('Eliminazione serie: '+err.message));return;}
    const history=e.target.closest('[data-wl-history-day]');if(history){if(setSaving)return;selectedDate=history.dataset.wlHistoryDay;render();return;}
    const toggle=e.target.closest('[data-wl-toggle]');if(toggle){e.preventDefault();if(logExercises().some(x=>x.id===toggle.dataset.wlToggle)){toggleExercise(selectedDate,toggle.dataset.wlToggle);render();}return;}
    const cardDay=e.target.closest('[data-wl-cardio-day]');if(cardDay){if(setSaving)return;selectedDate=cardDay.dataset.wlCardioDay;render();document.querySelector('.wl-cardio-registered')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    const cardEdit=e.target.closest('[data-wl-cardio-edit]');if(cardEdit){if(!cardioReady()||!connected())return;const r=cardioEngine.summarizeCardioSegments(cache.CardioSegmenti,selectedDate).rows.find(x=>x.id===cardEdit.dataset.wlCardioEdit);if(!r||r.programma!==programFor(selectedDate))return;cardioDrafts.set(disclosureKey('cardio'),Object.fromEntries(cardioEngine.CARDIO_HEADERS.filter(k=>!['id','data','programma','updated_at'].includes(k)).map(k=>[k,r[k]??''])));disclosureState.add(disclosureKey('cardio'));render();document.querySelector('#cut30-cardio-form')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(e.target.closest('[data-wl-close-session]')){if(selectedDate>localDate()||setSaving)return;closureOpen.add(disclosureKey('closure'));render();document.querySelector('#training-form')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
    if(e.target.closest('[data-wl-cancel-close]')){closureOpen.delete(disclosureKey('closure'));sessionDrafts.delete(disclosureKey('closure'));render();return;}
    const close=e.target.closest('[data-wl-close]');if(close){closeGuide();return;}
    const info=e.target.closest('[data-wl-info]');if(info){const ex=logExercises().find(x=>x.id===info.dataset.wlInfo);if(ex)openGuide(ex);return;}
    const edit=e.target.closest('[data-wl-edit]');if(edit){const ex=logExercises().find(x=>x.id===edit.dataset.wlId);if(ex)fillLog(ex,cache.Carichi.find(x=>x.id===edit.dataset.wlEdit),true);return;}
    const copy=e.target.closest('[data-wl-copy]');if(copy){const ex=logExercises().find(x=>x.id===copy.dataset.wlCopy);if(ex)fillLog(ex,priorRows(ex).filter(r=>logEngine.unitParts(r.unita_carico)&&logEngine.namesFor(ex).some(v=>logEngine.norm(v)===logEngine.norm(r.esercizio))).at(-1),false);return;}
    if(e.target.closest('[data-cut30-save-audit]')){e.preventDefault();saveAudit().catch(err=>toast('Audit: '+err.message));return;}
    if(e.target.closest('[data-cut30-confirm-plan]')){e.preventDefault();confirmPlan().catch(err=>toast('Conferma scheda: '+err.message));return;}
    if(e.target.closest('[data-cut30-refresh]')){e.preventDefault();refreshCloud();return;}
    if(e.target.closest('[data-cut30-add-ingredient]')){
      e.preventDefault();
      const container=document.querySelector('#cut30-recipe-ingredients');
      if(container && container.children.length<20)container.insertAdjacentHTML('beforeend',ingredientRow());
      currentRecipe=null;
      const save=document.querySelector('[data-cut30-save-recipe]');if(save)save.disabled=true;
      return;
    }
    if(e.target.closest('[data-cut30-save-recipe]')){
      e.preventDefault();
      const form=e.target.closest('form');
      if(form.dataset.pending==='1')return;
      form.dataset.pending='1';e.target.disabled=true;
      saveRecipe(form).catch(err=>{toast('Salvataggio ricetta non riuscito: '+err.message);console.error('CUT30 recipe:',err.message);e.target.disabled=false;}).finally(()=>{form.dataset.pending='0';});
    }
  }
  async function init(){
    try{
      [engine,recipeEngine,cardioEngine,learningEngine,planEngine,auditEngine]=await Promise.all([import('./engine/cut30.mjs'),import('./engine/recipes.mjs'),import('./engine/cardio-segments.mjs?v=3.13.6'),import('./engine/learning.mjs'),import('./engine/training-plan.mjs'),import('./engine/performance-audit.mjs')]);
      window.cut30RefreshPerformance=()=>loadCardio().then(()=>render()).catch(()=>{});
      [logEngine,flowEngine,muscleEngine]=await Promise.all([import('./engine/workout-log.mjs'),import('./engine/fitness-p0.mjs?v=3.12.0'),import('./engine/muscle-coverage.mjs')]);
      import('./engine/muscle-map.mjs?v=3.15.0').then(m=>{mapEngine=m;}).catch(err=>console.warn('CUT30 mappa muscolare non disponibile',err));
      try{restEngine=await import('./engine/rest-timer.mjs?v=3.11.0');restNode();setInterval(tickRest,250);setInterval(tickLive,1000);document.addEventListener('visibilitychange',()=>{tickRest();if(document.visibilityState==='visible')holdRestWake();});}catch(err){console.warn('CUT30 timer recupero non disponibile',err);}
      const originalRender=render;
      render=function(){const result=originalRender();if(result!==false)renderAddon();if(restEngine)paintRest();return result;};
      document.addEventListener('submit',onSubmit,true);
      document.addEventListener('click',onClick);
      document.addEventListener('input',onInput);
      document.addEventListener('toggle',e=>{const el=e.target,id=el.dataset?.wlDisclosure;if(id&&el.isConnected){const key=disclosureKey(id);if(el.open)disclosureState.add(key);else disclosureState.delete(key);}},true);
      document.addEventListener('change',onInput);
      document.addEventListener('change',e=>{const id=e.target.dataset?.exercise;if(id&&currentPage==='training'&&e.target.checked){const ex=logExercises().find(x=>x.id===id);if(ex&&(ex.id==='plank'||ex.muscle==='Cardio'))collapseCompleted(selectedDate,id);}},true);
      document.addEventListener('submit',e=>{if(e.target.id!=='training-form'||!e.target.dataset.wlCloseKey)return;e.preventDefault();e.stopImmediatePropagation();const f=e.target;if(!f.checkValidity()){f.reportValidity();return;}try{sessionClosure(f);}catch(err){const p=f.querySelector('[data-wl-close-feedback]');if(p){p.textContent=err.message;p.classList.add('wl-save-error');}else toast(err.message);}},true);
      render();
      setTimeout(()=>refreshCloud(true),1000);
      setInterval(()=>{if(document.visibilityState==='visible'&&connected()&&Date.now()-loadedAt>300000)refreshCloud(true);},90000);
    }catch(err){console.error('CUT30 Engine unable to load:',err);}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
