(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PDD_EXAM=api;
}(typeof globalThis==='undefined'?window:globalThis,function(){
  'use strict';
  const MAIN_MS=20*60_000, EXTRA_MS=5*60_000, BLOCK=5, TICKETS=40, POSITIONS=20;
  const PACKS=Object.freeze(['ABM','CD']);
  const examSource=Object.freeze({
    url:'https://publication.pravo.gov.ru/document/0001202103230031',
    text:'Приказ МВД России от 20.02.2021 № 80, пп. 123–139',
    consolidatedUrl:'https://www.consultant.ru/document/cons_doc_LAW_380236/',
  });
  const key=q=>q.k+'-'+q.b+'-'+q.n;
  function bank(questions,pack){
    if(!PACKS.includes(pack))throw new Error('Неизвестный комплект');
    const tickets=new Map();
    for(const q of questions){
      if(q.k!==pack)continue;
      if(!Number.isInteger(q.b)||q.b<1||q.b>TICKETS||!Number.isInteger(q.n)||q.n<1||q.n>POSITIONS||
        !Array.isArray(q.a)||q.a.length<2||q.a.length>5||!Number.isInteger(q.c)||q.c<0||q.c>=q.a.length||
        typeof q.q!=='string'||!q.q.trim())throw new Error('В комплекте есть повреждённый вопрос');
      if(!tickets.has(q.b))tickets.set(q.b,new Map());
      const t=tickets.get(q.b);
      if(t.has(q.n))throw new Error('В комплекте дублируется адрес вопроса');
      t.set(q.n,q);
    }
    if(tickets.size!==TICKETS||[...tickets.values()].some(t=>t.size!==POSITIONS))throw new Error('Нет полного комплекта из 40 билетов');
    return tickets;
  }
  function block(tickets,group,used,rng){
    const pool=[...tickets.keys()].sort((a,b)=>a-b).filter(n=>!used.has(n));
    const r=rng();
    if(!(Number.isFinite(r)&&r>=0&&r<1))throw new Error('Ошибка выбора блока');
    const b=pool[Math.floor(r*pool.length)];
    used.add(b);
    const t=tickets.get(b);
    return Array.from({length:BLOCK},(_,i)=>({question:t.get(group*BLOCK+i+1),group,answer:null}));
  }
  function create(questions,pack,{rng=Math.random,at=Date.now()}={}){
    const tickets=bank(questions,pack),used=new Set();
    const main=Array.from({length:4},(_,group)=>block(tickets,group,used,rng)).flat();
    return {pack,tickets,used,rng,main,extra:[],phase:'main',startedAt:at,deadline:at+MAIN_MS,
      finishedAt:null,passed:null,reason:null,missed:new Set()};
  }
  const current=s=>s.phase==='extra'?s.extra:s.phase==='main'?s.main:[];
  const wrong=item=>item.answer!==null&&item.answer!==item.question.c;
  const counts=entries=>({correct:entries.filter(e=>e.answer===e.question.c).length,
    wrong:entries.filter(wrong).length,unanswered:entries.filter(e=>e.answer===null).length});
  function end(s,passed,reason,at){s.phase='done';s.passed=passed;s.reason=reason;s.finishedAt=at;return s;}
  function failedMain(bad){
    if(bad.length>=3)return 'three-errors';
    if(new Set(bad.map(e=>e.group)).size!==bad.length)return 'same-block';
    return null;
  }
  function settleMain(s,at,expired){
    const bad=s.main.filter(e=>wrong(e)||(expired&&e.answer===null));
    if(expired)for(const e of bad)if(e.answer===null)s.missed.add(key(e.question));
    const failure=failedMain(bad);
    if(failure)return end(s,false,failure,at);
    if(!bad.length)return end(s,true,'perfect',at);
    s.extra=[...new Set(bad.map(e=>e.group))].sort((a,b)=>a-b).flatMap(g=>block(s.tickets,g,s.used,s.rng));
    s.phase='extra';s.deadline=at+bad.length*EXTRA_MS;
    return s;
  }
  function tick(s,now=Date.now()){
    // If the tab was asleep, use real deadlines, not the next rendered frame.
    if(s.phase==='main'&&now>=s.deadline)settleMain(s,s.deadline,true);
    if(s.phase==='extra'&&now>=s.deadline){
      for(const e of s.extra)if(e.answer===null)s.missed.add(key(e.question));
      end(s,false,'extra-timeout',s.deadline);
    }
    return s;
  }
  function answer(s,expectedPhase,i,value,now=Date.now()){
    tick(s,now);
    if(s.phase!==expectedPhase||s.phase==='done')return false;
    const rows=current(s);
    const item=Number.isInteger(i)?rows[i]:null;
    if(!item||item.answer!==null||!Number.isInteger(value)||value<0||value>=item.question.a.length)return false;
    item.answer=value;
    if(s.phase==='extra'){
      if(wrong(item))end(s,false,'extra-error',now);
      else if(rows.every(e=>e.answer!==null))end(s,true,'extra-passed',now);
    }else{
      const failure=failedMain(rows.filter(wrong));
      if(failure)end(s,false,failure,now);
      else if(rows.every(e=>e.answer!==null))settleMain(s,now,false);
    }
    return true;
  }
  function stop(s,now=Date.now()){tick(s,now);if(s.phase!=='done')end(s,false,'stopped',now);return s;}
  function summary(s){
    if(s.phase!=='done')return null;
    const report=rows=>rows.map(e=>({question:e.question,answer:e.answer,group:e.group,
      status:e.answer===null?(s.missed.has(key(e.question))?'omitted':'not-answered'):
        (wrong(e)?'wrong':'correct')}));
    const base=report(s.main),extra=report(s.extra);
    return {passed:s.passed,reason:s.reason,elapsedMs:s.finishedAt-s.startedAt,base,extra,
      baseCount:counts(s.main),extraCount:counts(s.extra),omitted:s.missed.size,
      wrong:[...base,...extra].filter(e=>e.status==='wrong'),
      review:[...base,...extra].filter(e=>e.status!=='correct'&&e.status!=='not-answered')};
  }
  return Object.freeze({PACKS,MAIN_MS,EXTRA_MS,examSource,key,bank,create,current,tick,answer,stop,summary});
}));
