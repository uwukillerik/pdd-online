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
let count=10, runType='ordered', rangeValue='', position=['first','second'].includes(params.get('position'))?params.get('position'):'', activeTicket, runStart=1;
let soloTopic='', topicItem=0, questionPage=1;
let ticketGroup=1;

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
 run=PddPractice.session([set[number-1]]);
 runStart=number;
 renderQuestion(move);
}
function setups(move=false){
 topicItem=0;
 const manifest=window.PddStudyTopics;
 const soloMeta=manifest?.byLabel(soloTopic);
 const title=e('h2','',soloTopic?(soloMeta?.number?soloMeta.number+' · ':'')+soloTopic:'Выбери темы');
 const form=e('form');
 const controls=e('div','practice-controls');
 const category=e('select','pr-input'), order=e('select','pr-input');
 category.name='category';order.name='order';
 category.append(option('Все категории',''),option('ABM','ABM'),option('CD','CD'));
 category.value=pack;
 order.append(option('По порядку','ordered'),option('Случайно','random'));order.value=runType;
 controls.append(labelText('Категория билетов',category),labelText('Порядок вопросов',order));
 const extra=e('details','practice-position');
 const positionName=e('summary','','Номера в билетах');
 const positionField=e('select','pr-input');positionField.name='position';
 positionField.append(option('Любые номера',''),option('Только № 1–10','first'),option('Только № 11–20','second'));
 positionField.value=position;
 extra.append(positionName,labelText('Отбор по исходным номерам',positionField),e('p','practice-summary','Например, № 11–20 из каждого билета. Это не диапазон в подборке.'));
 form.append(controls,extra);
 const countLine=e('p','practice-summary');countLine.id='practiceCount';countLine.setAttribute('role','status');
 const howMany=e('input','pr-input');
 howMany.name='count';howMany.type='number';howMany.inputMode='numeric';howMany.min='1';howMany.step='1';howMany.required=true;howMany.value=String(count);
 const howManyLabel=labelText('Вопросов',howMany);howManyLabel.className='practice-run-setting';
 const range=e('select','pr-input');range.name='range';range.required=true;
 const rangeLabel=labelText('Диапазон в подборке',range);rangeLabel.className='practice-run-setting';
 howMany.setAttribute('aria-describedby',countLine.id);range.setAttribute('aria-describedby',countLine.id);
 const error=e('p','practice-error');error.setAttribute('role','alert');error.hidden=true;
 const start=button('Начать тренировку','primary practice-start');start.type='submit';
 const settings=e('div','practice-run-controls');
 settings.append(rangeLabel,howManyLabel,start);
 const actionBar=e('div','practice-topic-actions');actionBar.append(countLine,error,settings);
 const scopeTitle=e('a','practice-topic-back','← Все темы');scopeTitle.href=topicUrl('');
 const topicList=e('ul','practice-topics practice-topics--flat');topicList.setAttribute('aria-label','Список тем');
 const filter=e('input','pr-input');
 filter.type='search';filter.placeholder='Например, знаки';filter.setAttribute('aria-label','Найти тему');
 const group=e('select','pr-input');group.name='topic-group';
 group.append(option('Все разделы',''));
 for(const item of manifest?.groups||[])group.append(option(item.number+'. '+item.title,item.id));
 const selectAll=button('Выбрать все темы'),reset=button('Снять выбор');
 const multiActions=e('div','practice-topic-buttons');multiActions.append(selectAll,reset);
 const topicTools=e('div','practice-topic-tools practice-topic-tools--flat');
 topicTools.append(filter,labelText('Раздел',group));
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
 function refreshCount(resetRange=false){
  const max=picker.candidates(pack,scope(),position).length;
  positionName.textContent='Номера в билетах · '+(position==='first'?'1–10':position==='second'?'11–20':'все');
  howMany.max=String(max);
  if(max&&Number(howMany.value)>max)howMany.value=String(max);
  countLine.textContent=(soloTopic?'':selected.size?'Тем выбрано: '+selected.size+' · ':'Все темы · ')+'Доступно вопросов: '+max;
  reset.disabled=!selected.size;
  selectAll.setAttribute('aria-pressed',String(allSelected()));
  start.disabled=!max;
  error.hidden=true;
  const segments=PddPractice.ranges(max).map(({from,to})=>option(from+'–'+to,from+':'+to));
  if(max)segments.splice(1,0,option('Все · '+max,'all'));
  range.replaceChildren(...segments);
  const old=resetRange?'':rangeValue;
  range.value=segments.some(s=>s.value===old)?old:segments[0]?.value||'';
  rangeValue=range.value;
  const random=runType==='random';
  rangeLabel.hidden=random;range.disabled=random||!max;
  howManyLabel.hidden=!random;howMany.disabled=!random||!max;
  scopeTitle.href=topicUrl('');
  if(soloTopic)showQuestionNumbers(max);
 }
 function filterTopics(){
  const query=PddSearch.clean(filter.value);
  for(const [name,{row,meta}] of rows){
   row.hidden=Boolean(group.value&&meta?.groupId!==group.value)||Boolean(query&&!PddSearch.clean((meta?.number||'')+' '+name).includes(query));
  }
  empty.hidden=[...rows.values()].some(({row})=>!row.hidden);
 }
 function reloadTopics(resetRange=false){
  rows.clear();topicList.replaceChildren();
  const totals=new Map(picker.topics(pack,position).map(({label,count:total})=>[label,total]));
  allLabels=[...(manifest?.topics||[]).map(t=>t.label),...[...totals.keys()].filter(name=>!manifest?.byLabel(name))];
  if(!soloTopic)for(const label of allLabels){
   const total=totals.get(label)||0,meta=manifest?.byLabel(label);
   const row=e('li'), toggle=e('input');
   toggle.type='checkbox';toggle.checked=selected.has(label);toggle.disabled=!total&&!toggle.checked;
   toggle.setAttribute('aria-label','Выбрать тему: '+label);
   const check=e('label','practice-topic-toggle');check.append(toggle);
   const topic=e('a','practice-topic-link');topic.href=topicUrl(label);
   const text=e('span','practice-topic-label');
   if(meta?.number)text.append(e('small','practice-topic-subnumber',meta.number));
   text.append(e('span','',label));
   const size=e('small','practice-topic-count',String(total));size.setAttribute('aria-label','Вопросов: '+total);
   topic.append(text,size);
   toggle.addEventListener('change',()=>{
    if(toggle.checked)selected.add(label);else selected.delete(label);
    toggle.disabled=!total&&!toggle.checked;
    refreshCount(true);
   });
   row.append(check,topic);topicList.append(row);rows.set(label,{row,meta,toggle});
  }
  refreshCount(resetRange);filterTopics();
 }
 category.addEventListener('change',()=>{pack=category.value;questionPage=1;reloadTopics(rangeValue!=='all');});
 order.addEventListener('change',()=>{runType=order.value;refreshCount();});
 positionField.addEventListener('change',()=>{position=positionField.value;questionPage=1;reloadTopics(rangeValue!=='all');});
 range.addEventListener('change',()=>{rangeValue=range.value;});
 filter.addEventListener('input',filterTopics);
 group.addEventListener('change',filterTopics);
 selectAll.addEventListener('click',()=>{
  allLabels.forEach(label=>selected.add(label));
  for(const {toggle} of rows.values()){toggle.checked=true;toggle.disabled=false;}
  runType='ordered';order.value=runType;rangeValue='all';
  refreshCount();
 });
 reset.addEventListener('click',()=>{selected.clear();reloadTopics(true);});
 howMany.addEventListener('input',()=>{error.hidden=true;});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try {
   const chosen=scope();topicItem=0;runStart=1;
   if(runType==='random'){
    count=Number(howMany.value);
    run=PddPractice.session(picker.draw(pack,chosen,count,undefined,position));
   }else if(rangeValue==='all'){
    run=PddPractice.session(picker.candidates(pack,chosen,position));
   }else{
    const [from,to]=rangeValue.split(':').map(Number);
    run=PddPractice.session(picker.range(pack,chosen,from,to,position));runStart=from;
   }
   renderQuestion(true);
  } catch(err){
   error.textContent=err.message;error.hidden=false;
  }
 });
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
 const {question:q,index,total}=run.view();
 if(!q){renderResult();return;}
 const top=e('div','practice-topbar');
 const soloTotal=topicItem?picker.candidates(pack,[soloTopic],position).length:0;
 top.append(e('strong','',topicItem?'Вопрос №'+topicItem+' из '+soloTotal:runStart===1?'Вопрос '+(index+1)+' из '+total:'Вопрос №'+(runStart+index)+' · '+(index+1)+' из '+total));
 const back=button(topicItem?'К вопросам темы':ticketMode?'К билетам':'Настроить заново');
 back.addEventListener('click',()=>{
  if(topicItem||(index===0&&!run.view().answer)||window.confirm('Выйти из решения? Текущий результат не сохранится.'))mainPicker(true);
 });
 top.append(back);
 const bar=e('progress','practice-progress');bar.max=total;bar.value=index;bar.setAttribute('aria-label','Отвечено вопросов');
 const title=e('h2','',q.q),meta=e('p','practice-meta',q.k+' · билет '+q.b+' · вопрос '+q.n);
 const options=e('div','practice-options');options.setAttribute('role','group');options.setAttribute('aria-label','Варианты ответа');
 const feedback=e('div');feedback.hidden=true;
 mount.replaceChildren(top);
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
   box.append(state,e('p','',result.correct?'':'Правильный ответ: '+q.a[q.c]));
   const next=button(topicItem?(topicItem===soloTotal?'К вопросам темы':'Следующий вопрос'):index+1===total?'Посмотреть результат':'Следующий вопрос','primary practice-next');
   next.addEventListener('click',()=>{
    if(topicItem){if(topicItem<soloTotal)openTopicQuestion(topicItem+1);else mainPicker(true);}
    else if(run.next())renderQuestion(true);
   });
   feedback.replaceChildren(box,ruleText(q),next);feedback.hidden=false;
   state.tabIndex=-1;state.focus({preventScroll:true});
   feedback.scrollIntoView({block:matchMedia('(max-width:680px)').matches?'start':'nearest'});
  });
  options.append(b);return b;
 });
 if(move)focus(title);
}
function renderResult(){
 const {correct,total}=run.view();
 const misses=run.mistakes();
 const title=e('h2','','Тренировка завершена');
 const score=e('p','practice-score',correct+' / '+total);
 const outcomes=e('p','practice-summary',misses.length?'Правильных ответов: '+correct+' · ошибок: '+misses.length:'Все ответы верные');
 const controls=e('div','practice-bottom');
 const again=button(ticketMode?'Выбрать билет':'Новая тренировка','primary');again.addEventListener('click',()=>mainPicker(true));controls.append(again);
 if(ticketMode&&activeTicket){
  const same=button('Решить билет заново');same.addEventListener('click',()=>{run=PddPractice.session(picker.ticket(pack,activeTicket));runStart=1;renderQuestion(true);});controls.append(same);
 }
 if(misses.length){
  const repeat=button('Повторить ошибки');repeat.addEventListener('click',()=>{run=PddPractice.session(misses.map(r=>r.q));runStart=1;renderQuestion(true);});controls.append(repeat);
 }
 mount.replaceChildren(title,score,outcomes,controls);
 if(misses.length){
  const list=e('ol','practice-review');
  for(const {q,option} of misses){
   const item=e('li'), detail=e('details');detail.append(e('summary','',q.q),e('p','practice-meta',q.k+' · билет '+q.b+' · вопрос '+q.n));
   const pic=diagram(q);if(pic)detail.append(pic);
   detail.append(e('p','','Твой ответ: '+q.a[option]),e('p','','Правильный ответ: '+q.a[q.c]),ruleText(q));item.append(detail);list.append(item);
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
 mainPicker();
}).catch(()=>{
 const msg=e('p','','Не удалось загрузить билеты. Проверь подключение и повтори.');
 msg.setAttribute('role','alert');
 const retry=button('Загрузить ещё раз');retry.addEventListener('click',()=>location.reload());
 mount.replaceChildren(msg,retry);
});
})();
