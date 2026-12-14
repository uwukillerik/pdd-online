(function(){
'use strict';
const $=id=>document.getElementById(id);
const e=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const button=(text,cls='practice-secondary')=>{const b=e('button',cls,text);b.type='button';return b;};
const mount=$('practiceRoot'),dialog=$('practiceLightbox'),theme=$('practiceTheme');
const params=new URLSearchParams(location.search);
const requestedLabels=new Set(params.getAll('topic'));
let picker,run,rules={},answers={};
let pack=['','ABM','CD'].includes(params.get('category'))?params.get('category'):'';
let count=10;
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
function setups(move=false){
 const title=e('h2','','Настрой тренировку');
 const form=e('form');
 const controls=e('div','practice-controls');
 const category=e('select','pr-input');
 category.append(option('Все категории',''),option('ABM','ABM'),option('CD','CD'));
 category.value=pack;
 const howMany=e('input','pr-input');
 howMany.name='count';howMany.type='number';howMany.inputMode='numeric';howMany.min='1';howMany.step='1';howMany.required=true;howMany.value=String(count);
 controls.append(labelText('Категория билетов',category),labelText('Вопросов',howMany));
 form.append(controls);
 const field=e('fieldset'),hint=e('p','practice-summary','Можно выбрать несколько тем. Без выбора будут доступны все темы.');
 hint.id='practiceTopicHelp';
 field.setAttribute('aria-describedby',hint.id);
 field.append(e('legend','','Темы'),hint);
 const topicTools=e('div','practice-topic-tools'), filter=e('input','pr-input');
 filter.type='search';filter.placeholder='Например, знаки';filter.setAttribute('aria-label','Найти тему');
 const reset=button('Снять выбор');
 topicTools.append(filter,reset);
 const topicList=e('ul','practice-topics');topicList.setAttribute('aria-label','Список тем');
 const empty=e('p','practice-summary','Нет тем по этому запросу.');
 empty.hidden=true;
 field.append(topicTools,topicList,empty);
 form.append(field);
 const countLine=e('p','practice-summary');countLine.id='practiceCount';countLine.setAttribute('role','status');
 howMany.setAttribute('aria-describedby',countLine.id);
 const error=e('p','practice-error');error.setAttribute('role','alert');error.hidden=true;
 const start=button('Начать тренировку','primary practice-start');start.type='submit';
 form.append(countLine,error,start);
 mount.replaceChildren(title,form);
 const rows=new Map();
 function refreshCount(trimCount=false){
  const max=picker.candidates(pack,[...selected]).length;
  howMany.max=String(max);
  if(trimCount&&max&&Number(howMany.value)>max)howMany.value=String(max);
  countLine.textContent=(selected.size?'Тем выбрано: '+selected.size+' · ':'Все темы · ')+'Доступно вопросов: '+max;
  reset.disabled=!selected.size;
  start.disabled=!max;
  error.hidden=true;
 }
 function filterTopics(){
  const query=PddSearch.clean(filter.value);
  for(const [name,row] of rows)row.hidden=Boolean(query&&!PddSearch.clean(name).includes(query));
  empty.hidden=[...rows.values()].some(row=>!row.hidden);
 }
 function reloadTopics(){
  rows.clear();topicList.replaceChildren();
  for(const {label,count:total} of picker.topics(pack)){
   if(!total)selected.delete(label);
   const item=e('li'), toggle=e('input');
   toggle.type='checkbox';toggle.disabled=!total;toggle.checked=selected.has(label);
   const caption=e('label');caption.append(toggle,e('span','',label),e('small','',String(total)));
   toggle.addEventListener('change',()=>{
    if(toggle.checked)selected.add(label);else selected.delete(label);
    refreshCount(true);
   });
   item.append(caption);topicList.append(item);rows.set(label,item);
  }
  refreshCount(true);filterTopics();
 }
 category.addEventListener('change',()=>{pack=category.value;reloadTopics();});
 filter.addEventListener('input',filterTopics);
 reset.addEventListener('click',()=>{selected.clear();for(const row of rows.values())row.querySelector('input').checked=false;refreshCount(false);});
 howMany.addEventListener('input',()=>{error.hidden=true;});
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try {
   count=Number(howMany.value);
   run=PddPractice.session(picker.draw(pack,[...selected],count));
   renderQuestion(true);
  } catch(err){
   error.textContent=err.message;error.hidden=false;
  }
 });
 reloadTopics();if(move)focus(title);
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
 top.append(e('strong','','Вопрос '+(index+1)+' из '+total));
 const back=button('Настроить заново');
 back.addEventListener('click',()=>{
  if(index===0&&!run.view().answer||window.confirm('Начать новую тренировку? Текущий результат не сохранится.'))setups(true);
 });
 top.append(back);
 const bar=e('progress','practice-progress');bar.max=total;bar.value=index;bar.setAttribute('aria-label','Отвечено вопросов');
 const title=e('h2','',q.q),meta=e('p','practice-meta',q.k+' · билет '+q.b+' · вопрос '+q.n);
 const options=e('div','practice-options');options.setAttribute('role','group');options.setAttribute('aria-label','Варианты ответа');
 const feedback=e('div');feedback.hidden=true;
 mount.replaceChildren(top,bar,meta,title);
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
   const next=button(index+1===total?'Посмотреть результат':'Следующий вопрос','primary practice-next');
   next.addEventListener('click',()=>{if(run.next())renderQuestion(true);});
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
 const again=button('Новая тренировка','primary');again.addEventListener('click',()=>setups(true));controls.append(again);
 if(misses.length){
  const repeat=button('Повторить ошибки');repeat.addEventListener('click',()=>{run=PddPractice.session(misses.map(r=>r.q));renderQuestion(true);});controls.append(repeat);
 }
 mount.replaceChildren(title,score,outcomes,controls);
 if(misses.length){
  const list=e('ol','practice-review');
  for(const {q,option} of misses){
   const item=e('li'), detail=e('details');detail.append(e('summary','',q.q));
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
 for(const {label,count:total} of picker.topics(pack)){
  const theoryId=window.PDD_THEORY?.topicForLabel?.(label)?.id;
  if(total&&(requestedLabels.has(label)||requestedLabels.has(theoryId)))selected.add(label);
 }
 setups();
}).catch(()=>{
 const msg=e('p','','Не удалось загрузить билеты. Проверь подключение и повтори.');
 msg.setAttribute('role','alert');
 const retry=button('Загрузить ещё раз');retry.addEventListener('click',()=>location.reload());
 mount.replaceChildren(msg,retry);
});
})();
