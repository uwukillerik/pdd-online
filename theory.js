'use strict';
(function(){
  const data=window.PDD_THEORY, labels=window.PddStudyTopics, main=document.getElementById('theory'), theme=document.getElementById('theme');
  const el=(tag,cls,text)=>{const n=document.createElement(tag); if(cls)n.className=cls; if(text!=null)n.textContent=text; return n;};
  const link=(href,text,cls)=>{const a=el('a',cls,text); a.href=href;return a;};
  const syncTheme=()=>theme.setAttribute('aria-pressed',String(document.documentElement.dataset.theme==='dark'));
  syncTheme();
  theme.addEventListener('click',()=>{
    const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem('pdd-poisk-theme',next);}catch{}
    syncTheme();
  });
  if(!data){document.getElementById('status').textContent='Не удалось загрузить уроки. Попробуйте открыть страницу ещё раз.';main.removeAttribute('aria-busy');return;}
  const search=new URLSearchParams(location.search);
  const arg=search.get('topic');
  const topic=data.topics.find(x=>x.id===arg);
  const selectedPack=['ABM','CD'].includes(search.get('category'))?search.get('category'):'';
  const studyHref=(topic,pack)=>'practice.html?'+new URLSearchParams({topic:topic.label,...(pack?{category:pack}:{})});
  const theorHref=topic=>'theory.html?'+new URLSearchParams({topic:topic.id,...(selectedPack?{category:selectedPack}:{})});
  const group=(title,body)=>{const section=el('section','th-box');section.append(el('h2','',title),body);return section;};

  const groups=labels?.groups || [];
  const groupByLabel=new Map(groups.flatMap(g=>g.labels.map(label=>[label,g])));
  const sorted=(labels?.topics||data.topics).map(x=>data.topicForLabel(x.label)).filter(Boolean);
  const numberOf=t=>String(sorted.indexOf(t)+1).padStart(2,'0');
  const indexHref='theory.html'+(selectedPack?'?category='+selectedPack:'');
  const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е');
  function catalogue(){
    const hero=el('div','th-hero');hero.append(el('p','th-eyebrow','ПДД РФ · 26 уроков'),el('h1','','Теория по темам'),el('p','','Выберите тему: короткое объяснение, дорожная ситуация из билета, где есть подходящая схема, и переход к задачам.'));
    if(arg)hero.append(el('p','th-note','Такой темы нет. Выберите тему из списка.'));
    const filters=el('div','th-filter');const label=el('label','','Найти тему');label.htmlFor='find-topic';
    const input=el('input');input.type='search';input.id='find-topic';input.placeholder='Например, 05 или дорожные знаки';
    const info=el('output','th-count');info.setAttribute('aria-live','polite');filters.append(label,input,info);
    const cards=el('ul','th-catalogue');
    const empty=el('p','th-note','Ничего не найдено. Попробуйте другое слово или номер темы.');
    const render=q=>{
      const fragment=document.createDocumentFragment(), query=norm(q.trim());
      let count=0;
      for(const x of sorted){
        const number=numberOf(x), g=groupByLabel.get(x.label);
        const itemText=norm([g?.title,x.title,x.label,x.summary].filter(Boolean).join(' '));
        if(query && (/^\d{1,2}$/.test(query) ? Number(query)!==Number(number) : !itemText.includes(query)))continue;
        count++;
        const li=el('li'), a=link(theorHref(x),'','th-card'), description=el('span','th-card-text');
        const arrow=el('span','th-open','→');arrow.setAttribute('aria-hidden','true');
        description.append(el('strong','',x.title),el('span','th-card-summary',x.summary));
        a.append(el('span','th-topic-num',number),description,arrow);li.append(a);fragment.append(li);
      }
      cards.replaceChildren(fragment);
      info.textContent='Тем: '+count;
      empty.hidden=count!==0;
    };
    input.addEventListener('input',()=>render(input.value));render('');
    main.replaceChildren(hero,filters,cards,empty,el('p','th-note',data.datasetNote));
  }

  function drawing(t){
    const sample=data.examples?.[t.id];
    if(!sample || !/^diagrams\/[0-9]+\.webp$/.test(sample.image))return null;
    const figure=el('figure','th-example');
    const image=el('img');
    image.src=sample.image;image.alt='';image.loading='lazy';image.decoding='async';
    const caption=el('figcaption','',sample.caption);
    figure.append(image,caption);
    const question=el('p','th-example-question',sample.prompt);
    const answer=el('details','th-example-answer');
    answer.append(el('summary','','Показать ответ и объяснение'),
      el('p','th-example-correct',sample.answer),el('p','',sample.explanation));
    const label='Учебная база · '+sample.pack+' · Билет '+sample.ticket+', вопрос '+sample.question;
    const section=el('section','th-box th-example-box');
    section.append(el('h2','','Пример из билета'),el('p','th-note',label),figure,question,answer);
    return section;
  }

  function lesson(t){
    document.title=t.title+' · Теория ПДД';
    const hero=el('div','th-hero');hero.append(link(indexHref,'← Все темы','th-back'),el('p','th-eyebrow','Тема '+numberOf(t)),el('h1','',t.title),el('p','',t.summary));
    const steps=el('ol','th-steps');
    for(const s of t.steps){
      let step=el('li','th-step');step.append(el('h3','',s.title),el('p','',s.text),el('small','',s.refs));steps.append(step);
    }
    const trap=group('Частая ошибка',el('p','',t.pitfall));trap.classList.add('th-pitfall');
    const options=el('div','th-actions');
    const pack=selectedPack||'ABM', other=pack==='ABM'?'CD':'ABM';
    options.append(link(studyHref(t,pack),'Решать эту тему','th-primary'));
    const alternate=link(studyHref(t,other),'Комплект '+other,'th-secondary');
    alternate.setAttribute('aria-label','Решать эту тему: комплект '+other);
    options.append(alternate);
    const practice=group('Закрепите тему',options);
    practice.classList.add('th-practice');
    practice.insertBefore(el('p','th-note','Вопросы только по этой теме · комплект '+pack),options);
    const legal=el('details','th-box th-sources');legal.append(el('summary','','Правила и источники'));
    const checked=el('p','th-note',data.edition+' · Проверено '+data.checkedOn.split('-').reverse().join('.')+'.');
    if(t.id==='liability'||t.id==='first-aid')checked.textContent='Источники проверены '+data.checkedOn.split('-').reverse().join('.')+'.';
    legal.append(checked);
    const ul=el('ul');
    for(const id of t.sourceIds){const s=data.sources[id];const a=link(s.url,s.title);a.target='_blank';a.rel='noopener noreferrer';const li=el('li');li.append(a);ul.append(li);}
    legal.append(ul,el('p','th-note',data.datasetNote));
    const example=drawing(t);
    main.replaceChildren(hero,group('Что запомнить',steps),...(example?[example]:[]),trap,legal,practice);
  }
  if(topic)lesson(topic);else catalogue();
  main.removeAttribute('aria-busy');
}());
