'use strict';
(function(){
  const X=window.PDD_EXAM, root=document.getElementById('exam'), theme=document.getElementById('theme');
  const diagram=document.getElementById('diagram'),finish=document.getElementById('finish');
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  const link=(href,text,cls)=>{const a=el('a',cls,text);a.href=href;return a;};
  const button=(text,cls,callback)=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',callback);return b;};
  const outLink=(href,text)=>{const a=link(href,text);a.target='_blank';a.rel='noopener noreferrer';return a;};
  const safeLinks=/^https:\/\/(?:[a-z0-9-]+\.)*(?:consultant\.ru|pravo\.gov\.ru)\//i;
  const syncTheme=()=>theme.setAttribute('aria-pressed',String(document.documentElement.dataset.theme==='dark'));
  theme.addEventListener('click',()=>{
    const v=document.documentElement.dataset.theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=v;try{localStorage.setItem('pdd-poisk-theme',v);}catch{}
    syncTheme();
  });syncTheme();
  let questions=null, official={}, notes={}, attempt=null, idx=0, choice=null, timerNode=null, clock=null, resultRendered=false;
  const category=new URLSearchParams(location.search).get('category');
  let pack=X?.PACKS.includes(category)?category:'ABM';
  const labels={ABM:'A, B, M и подкатегории',CD:'C, D и подкатегории'};
  const reasons={
    perfect:'Все 20 вопросов основного этапа решены верно.',
    'extra-passed':'На все дополнительные вопросы даны правильные ответы.',
    'three-errors':'Три ошибки или больше на основном этапе.',
    'same-block':'Две ошибки в одном тематическом блоке. Дополнительных вопросов не будет: начните новый экзамен.',
    'extra-error':'Допущена ошибка в дополнительном блоке.',
    'extra-timeout':'Время дополнительного этапа истекло. Остались вопросы без ответа.',
    stopped:'Попытка завершена досрочно.'
  };
  const timeStr=ms=>{const secs=Math.ceil(Math.max(0,ms)/1000);return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');};
  function headingFocus(){const h=root.querySelector('h1,h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}window.scrollTo(0,0);}
  function ruleUrl(ref){const u=official[ref]?.url;return typeof u==='string'&&safeLinks.test(u)?u:'https://pravo.gov.ru/proxy/ips/?docbody=&nd=102026836';}
  function pic(q){
    if(!q.i||!/^diagrams\/[\w.-]+\.(?:png|webp|jpe?g|gif)$/i.test(q.i))return null;
    const b=button('','ex-image',()=>{
      diagram.querySelector('img').src=q.i;diagram.showModal();
    });b.setAttribute('aria-label','Увеличить дорожную схему');const img=el('img');img.src=q.i;img.alt='Схема к вопросу';img.decoding='async';b.append(img);return b;
  }
  diagram.querySelector('[data-close]').addEventListener('click',()=>diagram.close());
  function pageIntro(error){
    const hero=el('div','ex-hero');
    hero.append(el('p','ex-label','ПДД РФ · самопроверка'),el('h1','','Тренировочный экзамен'),
      el('p','','20 вопросов на время. Ответы и объяснения появятся только после завершения.'));
    const box=el('section','ex-box');
    const info=el('ul','ex-rules');
    for(const [lead,detail] of [
      ['Основной этап:','20 минут на 4 блока по 5 вопросов.'],
      ['Одна ошибка:','+5 вопросов и +5 минут по теме ошибочного блока.'],
      ['Две ошибки в разных блоках:','+10 вопросов и +10 минут суммарно, по 5 вопросов на каждый блок.'],
      ['Две ошибки в одном блоке:','попытка сразу заканчивается, нужно начать заново. Три ошибки на основном этапе или одна в дополнительных вопросах тоже завершают попытку.'],
      ['Пропуск:','к вопросу можно вернуться, пока идёт время. По таймеру вопросы без ответа засчитываются как ошибки.']
    ]){
      const item=el('li');item.append(el('strong','',lead),document.createTextNode(' '+detail));info.append(item);
    }
    box.append(el('h2','','Как проходит попытка'),info,el('p','ex-note','Формат основан на регламенте МВД; используется учебная база этого сайта, не официальная система экзамена.'));
    if(X)box.append(outLink(X.examSource.url,X.examSource.text));root.replaceChildren(hero,box);
    if(error){const e=el('p','ex-alarm',error);e.setAttribute('role','alert');root.append(e,button('Перезагрузить страницу','ex-quiet',()=>location.reload()));return;}
    const starter=el('section','ex-box');
    const opts=el('fieldset','ex-packs');opts.append(el('legend','','Комплект билетов'));
    for(const k of X.PACKS){
      const l=el('label','ex-pack');const r=el('input');r.type='radio';r.name='pack';r.value=k;r.checked=pack===k;
      r.addEventListener('change',()=>{pack=k;});l.append(r,el('strong','',k),el('span','',labels[k]));opts.append(l);
    }
    const start=button('Начать экзамен','ex-primary',startExam);
    start.disabled=!questions;
    starter.append(opts,start,el('p','ex-note','Таймер начнётся после запуска и продолжит идти в фоне.'));
    root.append(starter);
  }
  function startExam(){
    try{attempt=X.create(questions,pack);}catch(e){pageIntro(e.message);return;}
    idx=0;choice=null;resultRendered=false;renderActive();headingFocus();
    clearInterval(clock);clock=setInterval(refresh,200);
  }
  function refresh(){
    if(!attempt||attempt.phase==='done')return;
    const prior=attempt.phase;X.tick(attempt);
    if(attempt.phase==='done'){renderResult();return;}
    if(prior!==attempt.phase){idx=0;choice=null;renderActive();headingFocus();return;}
    updateTimer();
  }
  function updateTimer(){
    if(!timerNode)return;
    const remaining=attempt.deadline-Date.now(),text=timeStr(remaining);
    if(timerNode.textContent!==text)timerNode.textContent=text;
    timerNode.classList.toggle('ex-time-low',remaining<60_000);
  }
  function select(index){
    const phase=attempt.phase;refresh();
    if(attempt.phase==='done'||attempt.phase!==phase||!X.current(attempt)[index])return;
    idx=index;choice=null;renderActive();headingFocus();
  }
  function nextIndex(){
    const a=X.current(attempt);
    for(let i=1;i<=a.length;i++)if(a[(idx+i)%a.length].answer===null)return (idx+i)%a.length;
    return (idx+1)%a.length;
  }
  function confirmAnswer(){
    if(choice===null)return;
    const before=attempt.phase,j=idx,selected=choice;
    if(!X.answer(attempt,before,j,selected)){
      if(attempt.phase==='done')renderResult();
      else if(before!==attempt.phase){idx=0;choice=null;renderActive();headingFocus();}
      return;
    }
    if(attempt.phase==='done'){renderResult();return;}
    idx=before===attempt.phase?nextIndex():0;choice=null;renderActive();headingFocus();
  }
  function renderActive(){
    const a=X.current(attempt),item=a[idx];
    if(!item){renderResult();return;}
    const ex=attempt.phase==='extra',q=item.question;
    const nav=el('div','ex-run');
    const phase=el('div');phase.append(el('p','ex-label',ex?'Дополнительные вопросы':'Основной этап'),
      el('span','ex-note',pack+' · '+a.filter(x=>x.answer!==null).length+' из '+a.length+' подтверждено'));
    timerNode=el('span','ex-time','');timerNode.setAttribute('role','timer');timerNode.setAttribute('aria-label','Оставшееся время');
    nav.append(phase,timerNode);
    const itemBlock=el('section','ex-box ex-question');
    itemBlock.append(el('p','ex-label','Вопрос '+(idx+1)+' из '+a.length),el('h1','',q.q));
    const image=pic(q);if(image)itemBlock.append(image);
    const opts=el('fieldset','ex-options');opts.append(el('legend','','Выберите вариант, затем подтвердите'));
    const ok=button(item.answer===null?'Подтвердить ответ':'Ответ сохранён','ex-primary',confirmAnswer);
    ok.disabled=item.answer!==null||choice===null;
    q.a.forEach((value,i)=>{
      const l=el('label','ex-option'),r=el('input');r.type='radio';r.name='answer';r.value=String(i);
      r.checked=(item.answer??choice)===i;r.disabled=item.answer!==null;
      r.addEventListener('change',()=>{choice=i;ok.disabled=false;});l.append(r,el('span','',value));opts.append(l);
    });
    itemBlock.append(opts);
    const actions=el('div','ex-actions');actions.append(ok,button(item.answer===null?'Пропустить':'К следующему','ex-quiet',()=>select(nextIndex())));
    itemBlock.append(actions);
    const palette=el('nav','ex-palette');palette.setAttribute('aria-label','Вопросы');
    a.forEach((q,i)=>{
      const b=button(String(i+1),'ex-num',()=>select(i));
      if(i===idx)b.setAttribute('aria-current','step');
      if(q.answer!==null)b.classList.add('ex-answered');
      b.setAttribute('aria-label','Вопрос '+(i+1)+(q.answer!==null?', отвечен':', без ответа'));palette.append(b);
    });
    const panel=el('section','ex-box ex-grid');panel.append(el('h2','','Все вопросы'),palette,
      button('Завершить попытку','ex-quiet ex-stop',()=>{finish.returnValue='cancel';finish.showModal();}));
    const holder=el('div','ex-layout');holder.append(itemBlock,panel);root.replaceChildren(nav,holder);
    updateTimer();
  }
  finish.addEventListener('close',()=>{if(finish.returnValue==='stop'&&attempt&&attempt.phase!=='done'){X.stop(attempt);renderResult();}});
  function renderResult(){
    const s=X.summary(attempt);if(!s||resultRendered)return;
    resultRendered=true;clearInterval(clock);timerNode=null;if(finish.open)finish.close();if(diagram.open)diagram.close();
    const hero=el('div','ex-hero ex-result');
    hero.append(el('p','ex-label','Итог тренировочной попытки · '+pack),el('h1',s.passed?'ex-pass':'ex-alarm',s.passed?'Сдал':'Не сдал'),el('p','',reasons[s.reason]));
    const lines=el('ul','ex-stats');
    lines.append(el('li','',s.baseCount.correct+' из 20 верно на основном этапе'));
    if(s.extra.length)lines.append(el('li','',s.extraCount.correct+' из '+s.extra.length+' верно в дополнительных вопросах · добавлено '+s.extra.length+' мин'));
    lines.append(el('li','',s.wrong.length+' неверно · '+s.omitted+' без ответа по таймеру'));
    lines.append(el('li','','Время: '+timeStr(s.elapsedMs)));
    const recap=el('section','ex-box');recap.append(el('h2','','Результат'),lines);
    const actions=el('div','ex-actions');actions.append(button(s.reason==='same-block'?'Начать заново':'Новый экзамен','ex-primary',()=>{attempt=null;pageIntro();headingFocus();}),link('practice.html','К тренировке','ex-quiet'));
    root.replaceChildren(hero,recap,actions);
    if(s.review.length){
      const rev=el('section','ex-review');rev.append(el('h2','','Разбор ошибок и пропусков'));
      for(const row of s.review){
        const q=row.question,card=el('article','ex-box'),img=pic(q);
        card.append(el('p','ex-label',q.k+' · Билет '+q.b+', вопрос '+q.n),el('h3','',q.q));
        if(img)card.append(img);
        card.append(el('p','ex-wrong',row.status==='omitted'?'Без ответа: время вышло.':'Ваш ответ: '+q.a[row.answer]),
          el('p','ex-good','Правильно: '+q.a[q.c]));
        const exp=notes[X.key(q)]||(q.r||[]).flatMap(ref=>official[ref]?.body||[])[0];
        if(exp)card.append(el('p','ex-explanation',exp));
        for(const ref of q.r||[])card.append(outLink(ruleUrl(ref),'ПДД, п. '+ref),document.createTextNode(' '));
        const first=(q.t||[])[0];if(first)card.append(link('practice.html?'+new URLSearchParams({topic:first,category:q.k}),'Тренировать тему','ex-study'));
        rev.append(card);
      }
      root.append(rev);
    }
    headingFocus();
  }
  document.addEventListener('visibilitychange',refresh);
  function json(path){return fetch(path).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();});}
  if(!X){pageIntro('Не удалось загрузить тренажёр.');root.removeAttribute('aria-busy');return;}
  pageIntro();
  (async()=>{
    try{
      questions=await json('tickets.json');if(!Array.isArray(questions))throw Error('shape');
      const rules=await json('rules.json').catch(()=>({}));notes=rules.answers||{};official=rules.rules||{};
      pageIntro();
    }catch{pageIntro('Не удалось загрузить билеты. Проверьте подключение и повторите.');}
    finally{root.removeAttribute('aria-busy');}
  })();
}());
