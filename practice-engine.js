(function(root){
'use strict';
const packs=new Set(['','ABM','CD']);
const asTopics=q=>Array.isArray(q.t)?q.t:[];
const key=q=>q.k+'-'+q.b+'-'+q.n;
function positions(value=''){
 if(value==='')return ()=>true;
 if(value==='first')return q=>q.n>=1&&q.n<=10;
 if(value==='second')return q=>q.n>=11&&q.n<=20;
 throw new RangeError('Неизвестный диапазон номеров в билетах');
}
function variantRows(item,position=''){
 return position&&item.tickets?.length?item.tickets:item.variants?.length?item.variants:[item.q];
}
function pool(groups,topics=[],position=''){
 const selected=new Set(topics), eligible=positions(position);
 return groups.map(item=>{
  const variants=variantRows(item,position);
  return selected.size||position?variants.find(q=>eligible(q)&&(!selected.size||asTopics(q).some(t=>selected.has(t)))):item.q;
 }).filter(Boolean);
}
const byAddress=(a,b)=>a.k.localeCompare(b.k)||a.b-b.b||a.n-b.n;
function ranges(count,size=10){
 if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(size)||size<=0)throw new RangeError('Неверный диапазон');
 return Array.from({length:Math.ceil(count/size)},(_,i)=>({from:i*size+1,to:Math.min(count,(i+1)*size)}));
}
function picker(search,rows){
 const cache=new Map();
 const topicOrder=[...new Set(rows.flatMap(asTopics))].sort((a,b)=>a.localeCompare(b,'ru'));
 const ordered=rows.slice().sort(byAddress);
 function official(pack){
  if(pack!=='ABM'&&pack!=='CD')throw new RangeError('Выбери категорию билетов ABM или CD');
  if(!cache.has('official:'+pack))cache.set('official:'+pack,ordered.filter(q=>q.k===pack));
  return cache.get('official:'+pack);
 }
 function groups(){
  if(!cache.has('mixed'))cache.set('mixed',search.find('',''));
  return cache.get('mixed');
 }
 function topics(pack='',position=''){
  const eligible=positions(position);
  const count=new Map(topicOrder.map(topic=>[topic,0]));
  const labels=pack?official(pack).filter(eligible).map(asTopics):groups().map(item=>variantRows(item,position).filter(eligible).flatMap(asTopics));
  for(const list of labels)for(const topic of new Set(list))count.set(topic,(count.get(topic)||0)+1);
  return topicOrder.map(label=>({label,count:count.get(label)||0}));
 }
 function candidates(pack,topics=[],position=''){
  if(!packs.has(pack))throw new RangeError('Неизвестная категория билетов');
  if(!pack)return pool(groups(),topics,position).sort(byAddress);
  const eligible=positions(position);
  const selected=new Set(topics);
  return official(pack).filter(q=>eligible(q)&&(!selected.size||asTopics(q).some(t=>selected.has(t))));
 }
 function range(pack,selected,from,to,position=''){
  const all=candidates(pack,selected,position);
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from<1||to<from||to>all.length)throw new RangeError('Нет такого диапазона');
  return all.slice(from-1,to);
 }
 function draw(pack,selected,count,random=Math.random,position=''){
  const available=candidates(pack,selected,position);
  if(!Number.isSafeInteger(count)||count<1||count>available.length)throw new RangeError('Выбери число вопросов от 1 до '+available.length);
  for(let i=0;i<count;i++){
   const j=i+Math.floor(random()*(available.length-i));
   [available[i],available[j]]=[available[j],available[i]];
  }
  return available.slice(0,count);
 }
 function ticket(pack,number){
  if(!Number.isInteger(number)||number<1||number>40)throw new RangeError('Номер билета от 1 до 40');
  const list=official(pack).filter(q=>q.b===number);
  if(list.length!==20||list.some((q,i)=>q.n!==i+1))throw new RangeError('Не все вопросы этого билета доступны');
  return list;
 }
 return {topics,candidates,draw,range,ticket};
}
function session(questions){
 if(!questions.length)throw new RangeError('Нет вопросов для тренировки');
 let index=0,answer=null;
 const responses=[];
 return {
  view:()=>({question:questions[index]||null,index,total:questions.length,answer,done:index===questions.length,correct:responses.filter(r=>r.correct).length}),
  choose(option){
   const q=questions[index];
   if(!q||answer||!Number.isInteger(option)||option<0||option>=q.a.length)return null;
   answer={q,option,correct:option===q.c};
   responses.push(answer);return answer;
  },
  next(){
   if(!answer)return false;
   index++;answer=null;return true;
  },
  mistakes:()=>responses.filter(r=>!r.correct)
 };
}
const api={picker,session,key,ranges};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PddPractice=api;
})(typeof globalThis==='object'?globalThis:this);
