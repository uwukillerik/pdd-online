(function(){
'use strict';
const $=id=>document.getElementById(id);
const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,cls='practice-secondary')=>{const b=e('button',cls,text);b.type='button';return b;};
const mount=$('practiceRoot'),dialog=$('practiceLightbox'),theme=$('practiceTheme');
const params=new URLSearchParams(location.search);
const requestedLabels=new Set(params.getAll('topic'));
const ticketMode=document.body.dataset.practiceMode==='tickets';
let picker,run,rules={},answers={};
let pack=['ABM','CD'].includes(params.get('category'))?params.get('category'):ticketMode?'ABM':'';
let position=['first','second'].includes(params.get('position'))?params.get('position'):'', activeTicket, runStart=1;
let soloTopic='', topicItem=0, questionPage=1;
let ticketGroup=1;
let tracked=null;
const storagePrefix='pdd-marathon-v1:';
const scopedTrack=(labels)=>JSON.stringify([pack,[...labels].sort(),position]);
const loadLocal=key=>{try{return localStorage.getItem(storagePrefix+key);}catch{return null;}};
const saveLocal=(key,value)=>{try{localStorage.setItem(storagePrefix+key,value);return true;}catch{return false;}};
const changeHistory=key=>{try{history.replaceState({...history.state,pddMarathon:key},'');}catch{}};
const signature=(questions)=>{
 // Include answer order and correctness so an updated bank cannot attach old answers to new options.
 let h=2166136261;
 for(const q of questions){
  const row=JSON.stringify([PddPractice.key(q),q.q,q.a,q.c,q.i||'']);
  for(let i=0;i<row.length;i++)h=Math.imul(h^row.charCodeAt(i),16777619);
 }
 return h>>>0;
};
function recover(key,questions){
 const raw=loadLocal(key);
 if(!raw||raw.length>10000)return null;
 try{
  const saved=JSON.parse(raw);
  if(!saved||!Number.isInteger(saved.index)||saved.index<0||saved.index>questions.length||
     !Array.isArray(saved.chosen)||saved.chosen.length>questions.length||
     saved.chosen.length<saved.index||saved.chosen.length>saved.index+1||
     saved.total!==questions.length||saved.signature!==signature(questions))return null;
  const resumed=PddPractice.session(questions);
  for(const [index,answer] of saved.chosen.entries()){
   if(!resumed.choose(answer))return null;
   if(index<saved.index)resumed.next();
  }
  return {run:resumed,record:{key,raw,index:saved.index,chosen:saved.chosen,
   total:saved.total,signature:saved.signature,available:true}};
 }catch{return null;}
}
function persistTrack(){
 if(!tracked||!tracked.available)return;
 // Do not overwrite another tab's newer attempt for the same topic scope.
 if(loadLocal(tracked.key)!==tracked.raw){tracked.available=false;return;}
 const {key,index,chosen,total,signature}=tracked;
 const raw=JSON.stringify({index,chosen,total,signature});
 tracked.available=saveLocal(key,raw);
 if(tracked.available)tracked.raw=raw;
}
function startTrack(key,questions,resumed,move=true){
 if(resumed){run=resumed.run;tracked=resumed.record;}
 else{
  run=PddPractice.session(questions);
  tracked={key,raw:loadLocal(key),index:0,chosen:[],total:questions.length,
   signature:signature(questions),available:true};
  persistTrack();
 }
 if(tracked.available){
  saveLocal('last',key);
  changeHistory(key);
 }
 topicItem=0;runStart=1;
 renderQuestion(move);
}
function restoreScope(key){
 if(typeof key!=='string'||key.length>3000)return false;
 try{
  const [category,labels,slot]=JSON.parse(key);
  if(!['','ABM','CD'].includes(category)||!['','first','second'].includes(slot)||!Array.isArray(labels))return false;
  const known=new Set(picker.topics(category).map(t=>t.label));
  if(labels.length>known.size||new Set(labels).size!==labels.length||!labels.every(label=>known.has(label)))return false;
  pack=category;position=slot;selected.clear();labels.forEach(label=>selected.add(label));return true;
 }catch{return false;}
}

const selected=new Set();
function focus(heading,move=true){
 heading.tabIndex=-1;
 heading.focus({preventScroll:true});
 if(move)mount.scrollIntoView({block:'start',behavior:'instant'});
}
function syncTheme(save=false){
 const setting=document.documentElement.dataset.theme==='dark'?'dark':'light';
 theme.setAttribute('aria-pressed',String(setting==='dark'));
 document.querySelector('meta[name=theme-color]').content=setting==='dark'?'#0d1514':'#101c1b';
 if(save)try{localStorage.setItem('pdd-poisk-theme',setting);}catch{}
}
syncTheme();
theme.addEventListener('click',()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';syncTheme(true);});
dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});

function labelText(name,field){
 const label=e('label','',name);label.append(field);return label;
}
function option(text,value){
 const n=e('option','',text);n.value=value;return n;
}
function mainPicker(move=false){
 tracked=null;changeHistory(null);
 return ticketMode?tickets(move):setups(move);
}
function topicUrl(label){
 const next=new URLSearchParams();
 if(label)next.set('topic',label);
 if(pack)next.set('category',pack);
 if(position)next.set('position',position);
 return 'practice.html'+(next.size?'?'+next:'');
}
function openTopicQuestion(number,move=true){
 const set=picker.candidates(pack,[soloTopic],position);
 if(!set[number-1])return;
 topicItem=number;
 questionPage=Math.floor((number-1)/10)*10+1;
 tracked=null;changeHistory(null);
 run=PddPractice.session([set[number-1]]);
 runStart=number;
 renderQuestion(move);
}
function setups(move=false){
 topicItem=0;
 const manifest=window.PddStudyTopics;
 const displayNumber=label=>{const index=manifest?.topics?.findIndex(t=>t.label===label)??-1;return index<0?'':String(index+1).padStart(2,'0');};
 const soloNumber=displayNumber(soloTopic);
 const title=e('h2','',soloTopic?(soloNumber?soloNumber+' · ':'')+soloTopic:'Выбери темы');
 const form=e('form');
 const controls=e('div','practice-controls study-marathon-controls');
 const category=e('select','pr-input');
 category.name='category';
 category.append(option('Все категории',''),option('ABM','ABM'),option('CD','CD'));
 category.value=pack;
 controls.append(labelText('Категория билетов',category));
 form.append(controls);
 const countLine=e('p','practice-summary');countLine.id='practiceCount';countLine.setAttribute('role','status');
 const error=e('p','practice-error');error.setAttribute('role','alert');error.hidden=true;
 const start=button('Начать','primary practice-start');start.type='submit';start.setAttribute('aria-describedby',countLine.id);
 const resume=button('Продолжить','primary practice-start'),restart=button('Начать заново');
 const saved=e('p','practice-summary study-marathon-resume');
 const settings=e('div','study-marathon-actions');
 settings.append(start,resume,restart);
 const actionBar=e('div','practice-topic-actions');actionBar.append(countLine,saved,error,settings);
 const scopeTitle=e('a','practice-topic-back','← Все темы');scopeTitle.href=topicUrl('');
 const topicList=e('ul','practice-topics practice-topics--flat');topicList.setAttribute('aria-label','Список тем');
 const filter=e('input','pr-input');
 filter.type='search';filter.placeholder='Например, знаки';filter.setAttribute('aria-label','Найти тему');
 const group=e('select','pr-input');group.name='topic-group';
 group.append(option('Все разделы',''));
 for(const item of manifest?.groups||[])group.append(option(item.number+'. '+item.title,item.id));
 const selectAll=button('Выбрать все темы','practice-secondary practice-select-all'),reset=button('Снять выбор');
 const multiActions=e('div','practice-topic-buttons');multiActions.append(selectAll,reset);
 const topicTools=e('div','practice-topic-tools practice-topic-tools--flat');
 topicTools.append(labelText('Поиск темы',filter),labelText('Раздел',group));
 const empty=e('p','practice-summary','Нет тем по этому запросу.');
 empty.hidden=true;
 const numberList=e('div','practice-topic-numbers');
 const rows=new Map();
 let allLabels=[];
 const allSelected=()=>allLabels.length>0&&allLabels.every(label=>selected.has(label));
 const scope=()=>soloTopic?[soloTopic]:allSelected()?[]:[...selected];
 if(soloTopic){
  form.append(actionBar,numberList);
  mount.replaceChildren(scopeTitle,title,form);
 }else{
  form.append(topicTools,multiActions,actionBar,topicList,empty);
  mount.replaceChildren(title,form);
 }
 function showQuestionNumbers(max){
  numberList.replaceChildren();
  if(!max)return;
  const subtitle=e('h3','','Вопросы темы');
  const pages=e('select','pr-input');pages.name='question-page';
  const ranges=PddPractice.ranges(max);
  if(!ranges.some(p=>p.from===questionPage))questionPage=1;
  for(const p of ranges)pages.append(option(p.from+'–'+p.to,String(p.from)));
  pages.value=String(questionPage);
  const grid=e('div','practice-topic-number-grid');
  grid.setAttribute('role','group');grid.setAttribute('aria-label','Номера вопросов темы');
  const numbers=()=>{
   grid.replaceChildren();
   const segment=ranges.find(x=>x.from===questionPage);
   if(!segment)return;
   for(let n=segment.from;n<=segment.to;n++){
    const choice=button(String(n));choice.setAttribute('aria-label','Вопрос '+n);
    choice.addEventListener('click',()=>openTopicQuestion(n));
    grid.append(choice);
   }
  };
  pages.addEventListener('change',()=>{questionPage=Number(pages.value);numbers();});
  numberList.append(subtitle,e('p','practice-summary','Открой любой вопрос и разберись с ответом.'),labelText('Показать номера',pages),grid);
  numbers();
 }
 function currentTrack(){const labels=scope();return {key:scopedTrack(labels),questions:picker.candidates(pack,labels,position)};}
 function refreshCount(){
  const {key,questions}=currentTrack(),max=questions.length;
  countLine.textContent=(soloTopic?'':selected.size&&!allSelected()?'Тем выбрано: '+selected.size+' · ':'Все темы · ')+
   'Вопросов: '+max+(position?' · Только № '+(position==='first'?'1–10':'11–20')+' в билетах':'');
  reset.disabled=!selected.size;
  selectAll.setAttribute('aria-pressed',String(allSelected()));
  start.disabled=!max;
  error.hidden=true;
  const previous=max?recover(key,questions):null,completed=previous?.run.view().done;
  start.hidden=Boolean(previous);
  resume.hidden=restart.hidden=saved.hidden=!previous;
  resume.textContent=completed?'Открыть результат':'Продолжить';
  saved.textContent=previous?(completed?'Марафон завершён':'Отвечено: '+previous.record.chosen.length+' из '+max):'';
  scopeTitle.href=topicUrl('');
  if(soloTopic)showQuestionNumbers(max);
 }
 function filterTopics(){
  const query=PddSearch.clean(filter.value);
  for(const [name,{row,meta}] of rows){
   row.hidden=Boolean(group.value&&meta?.groupId!==group.value)||Boolean(query&&!PddSearch.clean(displayNumber(name)+' '+name).includes(query));
  }
  empty.hidden=[...rows.values()].some(({row})=>!row.hidden);
 }
 function reloadTopics(){
  rows.clear();topicList.replaceChildren();
  const totals=new Map(picker.topics(pack,position).map(({label,count:total})=>[label,total]));
  allLabels=[...(manifest?.topics||[]).map(t=>t.label),...[...totals.keys()].filter(name=>!manifest?.byLabel(name))];
  if(!soloTopic)for(const label of allLabels){
   const total=totals.get(label)||0,meta=manifest?.byLabel(label);
   const row=e('li'), toggle=e('input');
   toggle.type='checkbox';toggle.checked=selected.has(label);toggle.disabled=!total&&!toggle.checked;
   toggle.setAttribute('aria-label','Выбрать тему: '+label);
   const check=e('label','practice-topic-toggle'),mark=e('span','practice-check-mark');
   mark.setAttribute('aria-hidden','true');check.append(toggle,mark);
   const topic=e('a','practice-topic-link');topic.href=topicUrl(label);
   const text=e('span','practice-topic-label');
   const number=displayNumber(label);
   if(number)text.append(e('small','practice-topic-subnumber',number));
   text.append(e('span','',label));
   const size=e('small','practice-topic-count',String(total));size.setAttribute('aria-label','Вопросов: '+total);
   topic.append(text,size);
   toggle.addEventListener('change',()=>{
    if(toggle.checked)selected.add(label);else selected.delete(label);
    toggle.disabled=!total&&!toggle.checked;
    refreshCount();
   });
   row.append(check,topic);topicList.append(row);rows.set(label,{row,meta,toggle});
  }
  refreshCount();filterTopics();
 }
 category.addEventListener('change',()=>{pack=category.value;questionPage=1;reloadTopics();});
 filter.addEventListener('input',filterTopics);
 group.addEventListener('change',filterTopics);
 selectAll.addEventListener('click',()=>{
  allLabels.forEach(label=>selected.add(label));
  for(const {toggle} of rows.values()){toggle.checked=true;toggle.disabled=false;}
  refreshCount();
 });
 reset.addEventListener('click',()=>{selected.clear();reloadTopics();});
 function begin(restartRun=false){
  try{
   const {key,questions}=currentTrack();
   const previous=recover(key,questions);
   if(restartRun&&previous&&!window.confirm('Начать заново? Ответы в этой подборке будут удалены.'))return;
   startTrack(key,questions,restartRun?null:previous);
  }catch(err){
   error.textContent=err.message;error.hidden=false;
  }
 }
 resume.addEventListener('click',()=>begin());
 restart.addEventListener('click',()=>begin(true));
 form.addEventListener('submit',event=>{event.preventDefault();begin();});
 reloadTopics();if(move)focus(title);
}
function tickets(move=false){
 const title=e('h2','','Выбери билет');
 const controls=e('div','practice-ticket-controls');
 const category=e('select','pr-input');category.name='category';
 category.append(option('ABM','ABM'),option('CD','CD'));category.value=pack;
 controls.append(labelText('Категория билетов',category));
 const slices=e('div','practice-ticket-groups');slices.setAttribute('role','group');slices.setAttribute('aria-label','Группы билетов');
 const grid=e('div','practice-tickets-grid');grid.setAttribute('role','group');grid.setAttribute('aria-label','Номера билетов');
 const error=e('p','practice-error');error.setAttribute('role','alert');error.hidden=true;
 for(const {from,to} of PddPractice.ranges(40)){
  const choice=button(from+'–'+to,'practice-secondary practice-ticket-group');choice.dataset.from=from;
  choice.addEventListener('click',()=>{ticketGroup=from;showGroup();});
  slices.append(choice);
 }
 function showGroup(){
  for(const choice of slices.children)choice.setAttribute('aria-pressed',String(Number(choice.dataset.from)===ticketGroup));
  grid.replaceChildren();
  for(let n=ticketGroup;n<ticketGroup+10;n++){
   const choice=button(String(n),'practice-secondary practice-ticket');choice.setAttribute('aria-label','Билет '+n);
   choice.addEventListener('click',()=>{
    try{run=PddPractice.session(picker.ticket(pack,n));activeTicket=n;runStart=1;renderQuestion(true);}
    catch(err){error.textContent=err.message;error.hidden=false;}
   });
   grid.append(choice);
  }
 }
 category.addEventListener('change',()=>{pack=category.value;error.hidden=true;showGroup();});
 mount.replaceChildren(title,controls,slices,grid,error);
 showGroup();if(move)focus(title);
}
function link(text,href){
 const a=e('a','',text);
 if(!/^https:\/\//.test(href))href='https://www.consultant.ru/document/cons_doc_LAW_2709/';
 a.href=href;a.target='_blank';a.rel='noopener noreferrer';
 return a;
}
function ruleText(q){
 const box=e('div','practice-breakdown');
 const explanation=answers[PddPractice.key(q)];
 const refs=q.r||[];
 const available=refs.filter(n=>Array.isArray(rules[n]?.body)&&rules[n].body.length);
 box.append(e('h3','',explanation?'Почему так':available.length?'Что говорят правила':'Где разобрать вопрос'));
 if(explanation)box.append(e('p','',explanation));
 else if(available.length){
  const first=rules[available[0]].body;
  if(first.length===1&&first[0].length<=500)box.append(e('p','',first[0]));
  else{
   const detail=e('details');
   detail.append(e('summary','','Читать пункт '+available[0]));
   for(const line of first)detail.append(e('p','',line));
   box.append(detail);
  }
 }else{
  box.append(e('p','','В базе нет отдельного объяснения именно для этой задачи. '+(q.t?.length?'Тема: '+q.t.join(' · ')+'.':'')));
 }
 for(const ref of refs)box.append(link('ПДД, п. '+ref,rules[ref]?.url||'https://www.consultant.ru/document/cons_doc_LAW_2709/'));
 if(!refs.length&&!explanation)box.append(link('Сверить с источником','https://github.com/etspring/pdd_russia/tree/fa37933b2ea686db47c64401773e53f6775b8df0/questions'));
 return box;
}
function diagram(q){
 if(!/^diagrams\/\d+\.webp$/.test(q.i||''))return null;
 const b=button('','diagram'),img=e('img');img.src=q.i;img.alt='Дорожная схема к заданию';img.decoding='async';b.setAttribute('aria-label','Увеличить дорожную схему');b.append(img);
 b.addEventListener('click',()=>{dialog.querySelector('img').src=img.src;if(!dialog.open)dialog.showModal();});
 return b;
}
function renderQuestion(move=false){
 const {question:q,index,total,answer}=run.view();
 if(!q){renderResult();return;}
 const top=e('div','practice-topbar');
 const soloTotal=topicItem?picker.candidates(pack,[soloTopic],position).length:0;
 top.append(e('strong','',topicItem?'Вопрос №'+topicItem+' из '+soloTotal:runStart===1?'Вопрос '+(index+1)+' из '+total:'Вопрос №'+(runStart+index)+' · '+(index+1)+' из '+total));
 const back=button(topicItem?'К вопросам темы':ticketMode?'К билетам':tracked?'К выбору тем':'Настроить заново');
 back.addEventListener('click',()=>{
  if(topicItem||tracked?.available||(index===0&&!run.view().answer)||window.confirm('Выйти из решения? Текущий результат не сохранится.'))mainPicker(true);
 });
 top.append(back);
 const bar=e('progress','practice-progress');bar.max=total;bar.value=index;bar.setAttribute('aria-label','Отвечено вопросов');
 const title=e('h2','',q.q),meta=e('p','practice-meta',q.k+' · билет '+q.b+' · вопрос '+q.n);
 const options=e('div','practice-options');options.setAttribute('role','group');options.setAttribute('aria-label','Варианты ответа');
 const feedback=e('div');feedback.hidden=true;
 mount.replaceChildren(top);
 const storageWarning=e('p','practice-error','Не удалось сохранить прогресс в этом браузере. Продолжить можно, но не закрывай страницу.');
 storageWarning.setAttribute('role','status');storageWarning.hidden=!tracked||tracked.available;
 mount.append(storageWarning);
 if(topicItem){
  const nav=e('div','practice-topic-question-nav');
  const prev=button('← Предыдущий'),next=button('Следующий →');
  prev.disabled=topicItem<=1;next.disabled=topicItem>=soloTotal;
  prev.addEventListener('click',()=>openTopicQuestion(topicItem-1));
  next.addEventListener('click',()=>openTopicQuestion(topicItem+1));
  nav.append(prev,next);mount.append(nav);
 }else mount.append(bar);
 mount.append(meta,title);
 const picture=diagram(q);if(picture)mount.append(picture);
 mount.append(options,feedback);
 const buttons=q.a.map((text,i)=>{
  const b=button('','');b.append(e('span','practice-choice-num',String(i+1)),e('span','',text));
  b.addEventListener('click',()=>{
   const result=run.choose(i);if(!result)return;
   if(tracked){tracked.chosen.push(i);persistTrack();storageWarning.hidden=tracked.available;}
   reveal(result,true);
  });
  options.append(b);return b;
 });
 function reveal(result,moveToFeedback){
  const i=result.option;
  for(const [j,choice] of buttons.entries()){
   choice.disabled=true;
   if(j===q.c){
    choice.classList.add('is-right');
    choice.lastElementChild.append(e('span','practice-choice-mark',j===i?'Твой ответ · верно':'Правильный ответ'));
   }else if(j===i){
    choice.classList.add('is-wrong');
    choice.lastElementChild.append(e('span','practice-choice-mark','Твой ответ · неверно'));
   }
  }
  bar.value=index+1;
  const box=e('div','practice-feedback'+(result.correct?'':' is-wrong'));
  const state=e('h3','',result.correct?'Верно':'Неверно');
  box.append(state);
  if(!result.correct)box.append(e('p','','Правильный ответ: '+q.a[q.c]));
  const next=button(topicItem?(topicItem===soloTotal?'К вопросам темы':'Следующий вопрос'):index+1===total?'Посмотреть результат':'Следующий вопрос','primary practice-next');
  next.addEventListener('click',()=>{
   if(topicItem){if(topicItem<soloTotal)openTopicQuestion(topicItem+1);else mainPicker(true);}
   else if(run.next()){
    if(tracked){tracked.index++;persistTrack();}
    renderQuestion(true);
   }
  });
  feedback.replaceChildren(box,ruleText(q),next);feedback.hidden=false;
  if(moveToFeedback){
   state.tabIndex=-1;state.focus({preventScroll:true});
   feedback.scrollIntoView({block:matchMedia('(max-width:680px)').matches?'start':'nearest'});
  }
 }
 if(answer)reveal(answer,false);
 if(move)focus(title);
}
function renderResult(){
 const {correct,total}=run.view();
 const misses=run.mistakes();
 const title=e('h2','',tracked?'Марафон завершён':'Тренировка завершена');
 const score=e('p','practice-score',correct+' / '+total);
 const outcomes=e('p','practice-summary',misses.length?'Правильных ответов: '+correct+' · ошибок: '+misses.length:'Все ответы верные');
 const controls=e('div','practice-bottom');
 const again=button(ticketMode?'Выбрать билет':tracked?'К выбору тем':'Новая тренировка','primary');again.addEventListener('click',()=>mainPicker(true));controls.append(again);
 if(ticketMode&&activeTicket){
  const same=button('Решить билет заново');same.addEventListener('click',()=>{run=PddPractice.session(picker.ticket(pack,activeTicket));runStart=1;renderQuestion(true);});controls.append(same);
 }
 if(misses.length){
  const repeat=button('Повторить ошибки');repeat.addEventListener('click',()=>{tracked=null;changeHistory(null);run=PddPractice.session(misses.map(r=>r.q));runStart=1;renderQuestion(true);});controls.append(repeat);
 }
 mount.replaceChildren(title,score,outcomes,controls);
 if(misses.length){
  const list=e('ol','practice-review');
  if(tracked)mount.append(e('h3','study-marathon-review-title','Разбор ошибок'));
  for(const {q,option} of misses){
   const item=e('li'), detail=e('details');detail.append(e('summary','',q.q),e('p','practice-meta',q.k+' · билет '+q.b+' · вопрос '+q.n));
   const pic=diagram(q);if(pic){pic.querySelector('img').loading='lazy';detail.append(pic);}
   detail.append(e('p','','Твой ответ: '+q.a[option]),e('p','','Правильный ответ: '+q.a[q.c]),ruleText(q));
   const source=new URLSearchParams({category:q.k,ticket:String(q.b),question:String(q.n)});
   if(!ticketMode&&soloTopic)source.set('topic',soloTopic);
   if(position)source.set('position',position);
   const origin=e('a','study-marathon-source','Билет '+q.b+' · вопрос '+q.n+' ↗');
   origin.href='practice.html?'+source;origin.target='_blank';origin.rel='noopener';
   detail.append(origin);item.append(detail);list.append(item);
  }
  mount.append(list);
 }
 focus(title);
}
Promise.all([
 fetch('tickets.json').then(r=>{if(!r.ok)throw Error('tickets');return r.json();}),
 fetch('rules.json').then(r=>r.ok?r.json():{}).catch(()=>({}))
]).then(([rows,data])=>{
 rules=data.rules||{};answers=data.answers||{};
 picker=PddPractice.picker(PddSearch.create(rows,answers),rows);
 for(const {label} of picker.topics(pack)){
  const theoryId=window.PDD_THEORY?.topicForLabel?.(label)?.id;
  if(requestedLabels.has(label)||requestedLabels.has(theoryId))selected.add(label);
 }
 if(!ticketMode&&requestedLabels.size===1&&selected.size===1)soloTopic=[...selected][0];
 if(!ticketMode){
  const ticket=Number(params.get('ticket')),question=Number(params.get('question'));
  if(pack&&ticket>=1&&ticket<=40&&question>=1&&question<=20&&Number.isInteger(ticket)&&Number.isInteger(question)){
   const exact=picker.ticket(pack,ticket)[question-1];
   const list=picker.candidates(pack,soloTopic?[soloTopic]:[],position);
   const at=list.findIndex(q=>PddPractice.key(q)===PddPractice.key(exact));
   if(at>=0){
    // Source links are independent of saved training sessions and never change their answers.
    if(!soloTopic)soloTopic=exact.t?.find(label=>picker.candidates(pack,[label],position)
       .some(q=>PddPractice.key(q)===PddPractice.key(exact)))||'';
    const inScope=picker.candidates(pack,soloTopic?[soloTopic]:[],position).findIndex(q=>PddPractice.key(q)===PddPractice.key(exact));
    if(inScope>=0){openTopicQuestion(inScope+1,false);return;}
   }
  }
  const active=history.state?.pddMarathon;
  if(active){
   const initial={pack,position,labels:[...selected]};
   if(restoreScope(active)){
    const [category,labels,slot]=JSON.parse(active);
    if((!params.has('category')||initial.pack===category)&&(!soloTopic||labels.length===1&&labels[0]===soloTopic)&&
       (!params.has('position')||initial.position===slot)){
     const questions=picker.candidates(pack,labels,position),previous=recover(active,questions);
     if(previous){startTrack(active,questions,previous,false);return;}
    }
   }
   pack=initial.pack;position=initial.position;selected.clear();initial.labels.forEach(label=>selected.add(label));
  }
  if(!params.size)restoreScope(loadLocal('last'));
 }
 mainPicker();
}).catch(()=>{
 const msg=e('p','','Не удалось загрузить билеты. Проверь подключение и повтори.');
 msg.setAttribute('role','alert');
 const retry=button('Загрузить ещё раз');retry.addEventListener('click',()=>location.reload());
 mount.replaceChildren(msg,retry);
});
})();
