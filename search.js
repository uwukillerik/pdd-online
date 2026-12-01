(function(root){
const clean=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const stop=new Set('и а в во на с со при по из до за к ко от о об у е ли не но как какой какую какое каких каким какие какому вам вы вас ваш вашими ваше водитель должен должны данной данном данному данной этот эта этих это данном этом каком случае указанной перечисленных только может могут будет был для где что если чем все всех обо или допускается разрешается разрешено необходимо обязан'.split(' '));
const terms=s=>clean(s).split(' ').filter(w=>w.length>=3&&!stop.has(w));
const stem=w=>w.length>5?w.replace(/(иями|ями|ами|его|ого|ему|ому|ыми|ими|ий|ый|ая|яя|ое|ее|ые|ие|ую|юю|ах|ях|ам|ям|ов|ев|ом|ем|а|и|ы|у|я|е)$/,''):w;
const synonyms=[
 [/помеха справа|помеху справа/,'приближается справа равнозначных перекресток уступить'],
 [/зебр/,'пешеходный переход'],
 [/встречк/,'встречная полоса'],
 [/скоростн.{0,3} трасс/,'автомагистраль'],
 [/аварийк/,'аварийная сигнализация'],
 [/главн.{0,3} и второстепенн/,'главная дорога уступить перекресток']
];
const hexBits=h=>Array.from(h||'',n=>parseInt(n,16));
const weights=[0,1,1,2,1,2,2,3,1,2,2,3,2,3,3,4];
const dist=(a,b)=>a.reduce((n,x,i)=>n+weights[x^b[i]],0);
// The duplicates below were verified against the shipped WebP bytes (SHA-256).
// Never use the approximate photo hash to decide whether two questions are equal.
const sameDiagram={
  '0554':'0013','0555':'0014','0556':'0015','0559':'0018','0560':'0019','0563':'0022','0570':'0029',
  '0571':'0030','0600':'0058','0602':'0060','0608':'0066','0612':'0070','0627':'0085','0632':'0090',
  '0639':'0097','0640':'0098','0642':'0100','0653':'0111','0666':'0124','0667':'0125','0669':'0127',
  '0676':'0134','0681':'0139','0683':'0141','0684':'0142','0696':'0154','0710':'0168','0712':'0170',
  '0715':'0173','0723':'0182','0724':'0183','0734':'0193','0736':'0195','0738':'0197','0739':'0198',
  '0743':'0202','0747':'0206','0749':'0208','0764':'0223','0765':'0224','0766':'0225','0776':'0235',
  '0778':'0237','0781':'0240','0790':'0249','0791':'0250','0792':'0251','0793':'0252','0803':'0262',
  '0805':'0264','0806':'0265','0807':'0266','0816':'0275','0819':'0278','0821':'0281','0830':'0290',
  '0832':'0292','0833':'0293','0839':'0299','0847':'0307','0857':'0317','0858':'0318','0861':'0321',
  '0862':'0322','0871':'0331','0876':'0336','0878':'0338','0884':'0344','0890':'0350','0897':'0357',
  '0898':'0358','0899':'0359','0900':'0360','0909':'0369','0910':'0370','0912':'0372','0924':'0385',
  '0925':'0386','0927':'0388','0937':'0398','0938':'0399','0947':'0408','0960':'0421','0967':'0428',
  '0973':'0434','0975':'0436','0987':'0448','0989':'0450','0991':'0452','0993':'0454','1000':'0461',
  '1001':'0462','1002':'0463','1004':'0465','1013':'0475','1014':'0476','1016':'0478','1030':'0491',
  '1031':'0492','1046':'0506','1047':'0507','1057':'0517','1058':'0518',
};
const exact=s=>String(s??'').normalize('NFC').replace(/\s+/gu,' ').trim();
const ticketKey=q=>[q.k,q.b,q.n].join('-');
const exactList=values=>[...new Set((values||[]).map(exact))].sort();
function canonicalDiagram(file){
 const name=/^diagrams\/(\d{4})\.webp$/.exec(file||'')?.[1];
 return name?(sameDiagram[name]||name):file||null;
}
function duplicateKey(q,answers){
 const key=ticketKey(q);
 // Upstream #27: in both categories the diagram of 8/8 was reused for 10/8.
 // Until the catalogue illustration is corrected, keep those distinct situations.
 if(q.b===10&&q.n===8&&(q.k==='ABM'||q.k==='CD'))return 'isolated:'+key;
 return JSON.stringify([exact(q.q),q.a.map(exact),q.c,canonicalDiagram(q.i),exactList(q.t),exactList(q.r),exact(answers[key])]);
}
// Within the same ticket/question number, the two categories often use a
// different vehicle rendering or explanation. Compare the exercise itself;
// preserve decimal punctuation, word order, every option and the answer key.
const variantText=s=>exact(s).toLowerCase().replace(/ё/g,'е')
 .replace(/[–—−]/gu,'-')
 .replace(/(?<=\p{N})\s*-\s*(?=\p{N})/gu,'-')
 .replace(/(?<=\p{L})-(?=\p{L})/gu,' ')
 .replace(/(?<!\d),|,(?!\d)/gu,'')
 .replace(/["«»„“”]/gu,'')
 .replace(/[.!?:]+$/u,'').replace(/\s+/gu,' ').trim();
const exerciseKey=q=>JSON.stringify([variantText(q.q),q.a.map(variantText),q.c]);
// Manually reviewed same-ticket wording variants. Fingerprints guard the
// exact question, choice order/key, illustration, topics and rules. If a
// catalogue update changes either source, the exception stops applying.
const reviewedPositions=[
 ["1-20","6c81610e911bdf1b","7d3fe41d7246c5e5"],
 ["9-7","be25ca2e515e3460","4f38bdcf38e4219e"],
 ["10-6","f12fdc71e1d1224e","d4b80dfcfb6a0eab"],
 ["10-19","7b95b8d6065f3b93","ac284546bbcee84b"],
 ["20-18","929ac5a5c49d1b33","652e0d50a104bf0e"],
 ["27-11","0350b5e526501429","260070d0028fad61"],
 ["28-18","1613fb66b7b4f027","c87f89fc990eaf29"],
 ["35-1","a8107a24c6ee8d8f","72e356473a98ee45"],
];
function reviewedFingerprint(q){
 const fields=JSON.stringify([q.q,q.a,q.c,q.i||null,q.t||[],q.r||[]]);
 let h=0xcbf29ce484222325n;
 for(let i=0;i<fields.length;i++)h=BigInt.asUintN(64,(h^BigInt(fields.charCodeAt(i)))*0x100000001b3n);
 return h.toString(16).padStart(16,'0');
}
function create(rows,answers={}){
 const groupByTicket=new Map(),catalogueGroups=new Map(), exactGroups=new Map();
 const atPosition=new Map(), noImageExercises=new Map(), detailByTicket=new Map();
 const byTicket=new Map();
 for(const q of rows){
  const k=ticketKey(q), id=duplicateKey(q,answers), stem=exerciseKey(q);
  byTicket.set(k,q);
  detailByTicket.set(k,JSON.stringify([exact(q.q),q.a.map(exact),q.c,
   canonicalDiagram(q.i),exactList(q.t),exactList(q.r),exact(answers[k])]));
  const position=q.b+'/'+q.n+'/'+stem+'/'+Boolean(q.i);
  const local=atPosition.get(position)||[];
  local.push(q);atPosition.set(position,local);
  if(!q.i){const off=noImageExercises.get(stem)||[];off.push(q);noImageExercises.set(stem,off);}
  if(!exactGroups.has(id))exactGroups.set(id,new Set());
 }
 function combine(pair){
  if(pair.length!==2||pair[0].k===pair[1].k||pair.some(q=>groupByTicket.has(ticketKey(q))))return;
  const ids=pair.map(q=>duplicateKey(q,answers)).sort();
  const group='variants:'+JSON.stringify(ids);
  for(const q of pair){
   groupByTicket.set(ticketKey(q),group);
   exactGroups.get(duplicateKey(q,answers)).add(group);
  }
 }
 for(const pair of atPosition.values())combine(pair);
 for(const [location,abmFingerprint,cdFingerprint] of reviewedPositions){
  const a=byTicket.get('ABM-'+location), b=byTicket.get('CD-'+location);
  if(a&&b&&reviewedFingerprint(a)===abmFingerprint&&reviewedFingerprint(b)===cdFingerprint)combine([a,b]);
 }
 // For a unique text-only exercise across categories, an alternate location
 // is accepted only with the same topics and matching rule context.
 for(const pair of noImageExercises.values()){
  if(pair.length!==2)continue;
  const [a,b]=pair, topics=exactList(a.t), rules=exactList(a.r), otherRules=exactList(b.r);
  if(!topics.length||JSON.stringify(topics)!==JSON.stringify(exactList(b.t)))continue;
  if((!rules.length&&!otherRules.length)||rules.some(n=>otherRules.includes(n)))combine(pair);
 }
 for(const q of rows){
  const k=ticketKey(q), id=duplicateKey(q,answers), targets=exactGroups.get(id);
  // An exact copy can join a single established pair, but must never bridge
  // two groups of variants at different ticket positions.
  const group=groupByTicket.get(k)||(targets.size===1?[...targets][0]:'exact:'+id);
  groupByTicket.set(k,group);
  if(!catalogueGroups.has(group))catalogueGroups.set(group,[]);
  catalogueGroups.get(group).push(q);
 }
 function unique(results,pack,numbered=false){
  const found=new Map();
  for(const d of results){
   const k=groupByTicket.get(ticketKey(d.q));
   const previous=found.get(k);
   if(previous){if(numbered)previous.tickets.push(d.q);continue;}
   const tickets=numbered?[d.q]:catalogueGroups.get(k).filter(q=>!pack||q.k===pack);
   found.set(k,{...d,tickets});
  }
  for(const item of found.values()){
   const variants=new Map();
   for(const q of [item.q,...item.tickets]){
    const id=detailByTicket.get(ticketKey(q));
    if(!variants.has(id))variants.set(id,q);
   }
   item.variants=[...variants.values()].sort((a,b)=>a.k.localeCompare(b.k)||a.b-b.b||a.n-b.n);
  }
  return [...found.values()];
 }
 const docs=rows.map(q=>{
  const qt=clean(q.q);
  const topic=(q.t||[]).join(' ');
  const toks=s=>new Set(terms(s).map(stem));
  return {q,qt,qw:toks(q.q),aw:toks(q.a.join(' ')),tw:toks(topic),h:q.h?hexBits(q.h):null};
 });
 function find(value,pack,hashes=[],ocr=''){
  const norm=clean(value), refs=norm.match(/(?:билет|билета) (\d{1,2})(?: (?:вопрос )?(\d{1,2}))?/u)||norm.match(/^(\d{1,2}) вопрос (\d{1,2})$/u);
  const numberOnly=norm.match(/^вопрос (\d{1,2})$/u);
  const typed=terms(norm), extended=typed.slice();
  for(const [pattern,extra] of synonyms)if(pattern.test(norm))extended.push(...terms(extra));
  const rightOfWay=/помех(?:а|у|и) справа/.test(norm);
  const keys=[...new Set(extended.map(stem))], typedKeys=[...new Set(typed.map(stem))];
  const ot=clean(ocr);const ow=[...new Set(terms(ot).map(stem))].slice(0,95);
  const variants=hashes.map(hexBits).filter(a=>a.length===32);
  const limited=docs.filter(d=>!pack||pack===d.q.k);
  if(refs||numberOnly)return unique(limited.filter(d=>refs?d.q.b===Number(refs[1])&&(!refs[2]||d.q.n===Number(refs[2])):d.q.n===Number(numberOnly[1])).map(d=>({q:d.q,mode:'number'})),pack,true);
  if(!norm&&!variants.length&&!ot)return unique(limited.map(d=>({q:d.q,mode:''})),pack);
  if(norm&&!keys.length)return unique(limited.filter(d=>d.qt.includes(norm)).map(d=>({q:d.q,mode:'text'})),pack);
  const scored=limited.map(d=>{
   let ts=0,tmatch=0,ocrScore=0,om=0;
   if(norm){
    for(const w of keys){
     const strong=typedKeys.includes(w);
     if(d.qw.has(w)){ts+=strong?7:3;if(strong)tmatch++;}
     else if(d.aw.has(w)){ts+=strong?2.5:1;if(strong)tmatch++;}
     else if(d.tw.has(w)){ts+=strong?2:1;if(strong)tmatch++;}
    }
    if(rightOfWay&&d.q.r?.some(n=>n==='13.11'||n==='8.9'))ts+=25;
    if(d.qt.includes(norm)&&norm.length>=3)ts+=norm===d.qt?150:80;
    else if(tmatch<Math.min(typedKeys.length,Math.max(1,Math.ceil(typedKeys.length*.48)))&&ts<8)ts=0;
    else if(typedKeys.length>=3&&tmatch<Math.ceil(typedKeys.length*.4)&&extended.length===typed.length)ts=0;
   }
   if(ow.length){
    for(const w of d.qw)if(ow.includes(w))om++;
    if(d.qt.length>=18&&ot.includes(d.qt))ocrScore=120;
    else if(om>=2&&om>=d.qw.size*.5)ocrScore=(om/d.qw.size)*22+om*4;
   }
   const distance=variants.length&&d.h?Math.min(...variants.map(v=>dist(d.h,v))):128;
   const image=distance<=17?Math.max(0,46-distance*2.2):0;
   return {q:d.q,score:ts+ocrScore+image+(image&&ocrScore?20:0),ts,ocrScore,image,distance,
    mode:ts?'text':image&&ocrScore?'both':image?'image':ocrScore?'ocr':''};
  }).filter(d=>norm?d.ts>0:(d.ocrScore>=21||d.image>0));
  scored.sort((a,b)=>b.score-a.score||a.distance-b.distance);
  if(!norm&&scored.length&&scored[0].score>=110)return unique(scored.filter(d=>d.score>=Math.max(21,scored[0].score*.30)),pack).slice(0,50);
  const merged=unique(scored,pack);
  return norm?merged:merged.slice(0,50);
 }
 return {find};
}
root.PddSearch={create,clean};
})(typeof globalThis==='object'?globalThis:this);
