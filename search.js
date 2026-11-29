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
function create(rows){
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
  if(refs||numberOnly)return limited.filter(d=>refs?d.q.b===Number(refs[1])&&(!refs[2]||d.q.n===Number(refs[2])):d.q.n===Number(numberOnly[1])).map(d=>({q:d.q,mode:'number'}));
  if(!norm&&!variants.length&&!ot)return limited.map(d=>({q:d.q,mode:''}));
  if(norm&&!keys.length)return limited.filter(d=>d.qt.includes(norm)).map(d=>({q:d.q,mode:'text'}));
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
  if(!norm&&scored.length&&scored[0].score>=110)return scored.filter(d=>d.score>=Math.max(21,scored[0].score*.30)).slice(0,50);
  return norm?scored:scored.slice(0,50);
 }
 return {find};
}
root.PddSearch={create,clean};
})(typeof globalThis==='object'?globalThis:this);
