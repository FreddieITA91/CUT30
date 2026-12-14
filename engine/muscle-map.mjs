// Mappa muscolare stile cartello attrezzo: sagoma fronte/retro, muscoli primari e secondari evidenziati.
export const REGIONS=['pecs','delts','biceps','forearms','abs','obliques','quads','adductors','traps','rear_delts','lats','triceps','lower_back','glutes','hamstrings','calves'];
export const LABELS={pecs:'Pettorali',delts:'Deltoidi',biceps:'Bicipiti',forearms:'Avambracci',abs:'Addominali',obliques:'Obliqui',quads:'Quadricipiti',adductors:'Adduttori',traps:'Trapezio',rear_delts:'Deltoidi posteriori',lats:'Gran dorsale',triceps:'Tricipiti',lower_back:'Lombari',glutes:'Glutei',hamstrings:'Femorali',calves:'Polpacci'};
const M=(p,s=[])=>({p,s});
export const EXERCISE_MUSCLES={
 bench:M(['pecs'],['delts','triceps']),row:M(['lats','traps'],['rear_delts','biceps']),incline:M(['pecs','delts'],['triceps']),
 pulldown:M(['lats'],['biceps','traps','rear_delts']),shoulder:M(['delts'],['triceps','traps']),lateral:M(['delts'],['traps','rear_delts']),
 curl:M(['biceps'],['forearms']),pushdown:M(['triceps']),squat:M(['quads','glutes'],['adductors','hamstrings','lower_back']),
 rdl:M(['hamstrings','glutes'],['lower_back','forearms']),split:M(['quads','glutes'],['adductors','hamstrings']),curlleg:M(['hamstrings'],['calves']),
 calf:M(['calves']),crunch:M(['abs'],['obliques']),plank:M(['abs'],['obliques','delts']),deadbug:M(['abs'],['obliques']),pallof:M(['obliques'],['abs']),
 'ub-pullup':M(['lats'],['biceps','rear_delts','traps']),'ub-dbpress':M(['pecs'],['delts','triceps']),'ub-cablerow':M(['lats','traps'],['biceps','rear_delts']),
 'ub-chest':M(['pecs'],['delts']),'ub-rear':M(['rear_delts'],['traps']),'ub-lateral':M(['delts'],['traps','rear_delts']),'ub-bicep':M(['biceps'],['forearms']),
 'ub-tricep':M(['triceps']),'lb-press':M(['quads','glutes'],['hamstrings','adductors']),'lb-hip':M(['glutes'],['hamstrings','lower_back']),
 'lb-extension':M(['quads']),'lb-curl':M(['hamstrings'],['calves']),'lb-calf':M(['calves']),'lb-core':M(['abs'],['obliques','forearms'])
};
const BY_GROUP={Petto:M(['pecs'],['delts','triceps']),Schiena:M(['lats','traps'],['biceps','rear_delts']),Spalle:M(['delts'],['traps']),Braccia:M(['biceps','triceps'],['forearms']),Quadricipiti:M(['quads'],['glutes']),Posteriori:M(['hamstrings','glutes']),Polpacci:M(['calves']),Core:M(['abs'],['obliques'])};
export function musclesFor(ex){if(!ex)return null;return EXERCISE_MUSCLES[ex.id]||BY_GROUP[ex.muscle]||null;}

// Forme sul lato sinistro della figura (larga 100): replicate a specchio. 'c:' = forma centrale non specchiata.
const E=(cx,cy,rx,ry,r=0)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'"'+(r?' transform="rotate('+r+' '+cx+' '+cy+')"':'')+'/>';
const P=d=>'<path d="'+d+'"/>';
const R=(x,y,w,hh)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+hh+'" rx="2"/>';
const FRONT={
 delts:[E(23,45,6,7.5,20)],pecs:[P('M49 41 Q37 38 28 45 Q29 57 37 59 Q46 59 49 54 Z')],biceps:[E(18.5,63,3.8,10,10)],forearms:[E(13.5,96,3.4,13,8)],
 obliques:[E(37.5,80,3,13)],quads:[E(40.5,139,7,22,-4)],adductors:[E(46.8,130,2.4,13)],
 abs:['c:'+R(43.5,61,6,9)+R(50.5,61,6,9)+R(43.5,72,6,9)+R(50.5,72,6,9)+R(43.5,83,6,9)+R(50.5,83,6,9)+R(44,94,12,10)]
};
const BACK={
 traps:['c:'+P('M50 29 L45 35 Q36 37 30 41 Q40 46 44 54 Q47 63 50 72 Q53 63 56 54 Q60 46 70 41 Q64 37 55 35 Z')],
 rear_delts:[E(23,45,6,7.5,-20)],lats:[P('M41 52 Q30 54 28 64 Q31 82 46 94 Q43 76 46 62 Z')],triceps:[E(18.5,63,3.8,10,10)],forearms:[E(13.5,96,3.4,13,8)],
 lower_back:[E(46.5,92,2.6,10)],glutes:[E(41.5,116,8.5,9.5)],hamstrings:[E(41,146,6.5,18,-3)],calves:[E(40,183,5,12)]
};
const SIL=P('M50 31 Q41 31 38 34 Q26 35 21 42 Q14 45 13 58 L12 79 Q8 96 8 117 Q10 121 14 118 Q18 99 21 83 L25 64 Q30 72 32 86 Q30 98 31 108 Q28 130 30 165 Q31 186 34 206 L36 212 Q41 214 46 211 L47 200 Q49 176 49 165 L50 119 L51 165 Q51 176 53 200 L54 211 Q59 214 64 212 L66 206 Q69 186 70 165 Q72 130 69 108 Q70 98 68 86 Q70 72 75 64 L79 83 Q82 99 86 118 Q90 121 92 117 Q92 96 88 79 L87 58 Q86 45 79 42 Q74 35 62 34 Q59 31 50 31 Z')+'<circle cx="50" cy="17" r="11"/>';
function figure(shapes,x,sel){
 let out='<g transform="translate('+x+' 0)"><g class="mm-body">'+SIL+'</g>';
 for(const [key,list] of Object.entries(shapes)){
  const cls='mm-m'+(sel.p.includes(key)?' mm-p':sel.s.includes(key)?' mm-s':'');
  const left=list.filter(s=>!s.startsWith('c:')).join(''),center=list.filter(s=>s.startsWith('c:')).map(s=>s.slice(2)).join('');
  out+='<g class="'+cls+'" data-muscle="'+key+'"><title>'+LABELS[key]+'</title>'+center+left+(left?'<g transform="translate(100 0) scale(-1 1)">'+left+'</g>':'')+'</g>';
 }
 return out+'</g>';
}
export function muscleMapSvg(ex,{compact=false}={}){
 const m=musclesFor(ex);if(!m||(!m.p.length&&!m.s.length))return '';
 const sel={p:m.p,s:m.s.filter(k=>!m.p.includes(k))};
 const names=k=>k.map(x=>LABELS[x]).join(', ');
 const svg='<svg viewBox="-4 0 218 222" role="img" aria-label="Muscoli coinvolti: primari '+names(sel.p)+(sel.s.length?'; secondari '+names(sel.s):'')+'">'+figure(BACK,0,sel)+figure(FRONT,110,sel)+'</svg>';
 if(compact)return '<div class="mm-mini">'+svg+'<div class="mm-mini-txt"><span><i class="mm-dot mm-p"></i><b>'+names(sel.p)+'</b></span>'+(sel.s.length?'<span><i class="mm-dot mm-s"></i>'+names(sel.s)+'</span>':'')+'</div></div>';
 return '<figure class="mm-map">'+svg+
  '<figcaption><span><i class="mm-dot mm-p"></i>Primari: '+names(sel.p)+'</span>'+(sel.s.length?'<span><i class="mm-dot mm-s"></i>Secondari: '+names(sel.s)+'</span>':'')+'</figcaption></figure>';
}
