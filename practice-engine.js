(function(root){
'use strict';
const packs=new Set(['','ABM','CD']);
const asTopics=q=>Array.isArray(q.t)?q.t:[];
const key=q=>q.k+'-'+q.b+'-'+q.n;
function pool(groups,topics=[]){
 const selected=new Set(topics);
 return groups.map(item=>{
  const variants=item.variants?.length?item.variants:[item.q];
  return selected.size?variants.find(q=>asTopics(q).some(t=>selected.has(t))):item.q;
 }).filter(Boolean);
}
function picker(search,rows){
 const cache=new Map();
 const topicOrder=[...new Set(rows.flatMap(asTopics))].sort((a,b)=>a.localeCompare(b,'ru'));
 function groups(pack=''){
  if(!packs.has(pack))throw new RangeError('Неизвестная категория билетов');
  if(!cache.has(pack))cache.set(pack,search.find('',pack));
  return cache.get(pack);
 }
 function topics(pack=''){
  const count=new Map(topicOrder.map(topic=>[topic,0]));
  for(const item of groups(pack)){
   const labels=new Set((item.variants||[item.q]).flatMap(asTopics));
   for(const topic of labels)count.set(topic,(count.get(topic)||0)+1);
  }
  return topicOrder.map(label=>({label,count:count.get(label)||0}));
 }
 function candidates(pack,selected){return pool(groups(pack),selected);}
 function draw(pack,selected,count,random=Math.random){
  const available=candidates(pack,selected);
  if(!Number.isSafeInteger(count)||count<1||count>available.length)throw new RangeError('Выбери число вопросов от 1 до '+available.length);
  for(let i=0;i<count;i++){
   const j=i+Math.floor(random()*(available.length-i));
   [available[i],available[j]]=[available[j],available[i]];
  }
  return available.slice(0,count);
 }
 return {topics,candidates,draw};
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
const api={picker,session,key};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.PddPractice=api;
})(typeof globalThis==='object'?globalThis:this);
