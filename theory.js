'use strict';
(function(){
  const data=window.PDD_THEORY, main=document.getElementById('theory'), theme=document.getElementById('theme');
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

  function catalogue(){
    const hero=el('div','th-hero');hero.append(el('p','th-eyebrow','ПДД РФ · ABM и CD'),el('h1','','Теория по темам'),el('p','','Короткие уроки: правило, частая ошибка и вопросы для закрепления.'));
    if(arg)hero.append(el('p','th-note','Такой темы нет. Выберите тему из списка.'));
    const filters=el('div','th-filter');const label=el('label','','Найти тему');label.htmlFor='find-topic';
    const input=el('input');input.type='search';input.id='find-topic';input.placeholder='Например, перекрёстки';
    const info=el('output','th-count');info.setAttribute('aria-live','polite');filters.append(label,input,info);
    const cards=el('div','th-cards');
    const render=q=>{
      const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е');
      const list=data.topics.filter(x=>norm(x.title+' '+x.label+' '+x.summary).includes(norm(q.trim())));
      const fragment=document.createDocumentFragment();
      for(const x of list){
        const a=link(theorHref(x),'','th-card');a.append(el('strong','',x.title),el('span','',x.summary),el('span','th-open','Открыть урок →'));fragment.append(a);
      }
      cards.replaceChildren(fragment);
      info.textContent='Тем: '+list.length;
      if(!list.length)cards.append(el('p','th-note','Ничего не найдено. Попробуйте другое слово.'));
    };
    input.addEventListener('input',()=>render(input.value));render('');
    main.replaceChildren(hero,filters,cards,el('p','th-note',data.datasetNote));
  }

  function lesson(t){
    document.title=t.title+' · Теория ПДД';
    const hero=el('div','th-hero');hero.append(link('theory.html','← Все темы','th-back'),el('p','th-eyebrow','ПДД РФ · короткий урок'),el('h1','',t.title),el('p','',t.summary));
    const steps=el('ol','th-steps');
    for(const s of t.steps){
      let step=el('li','th-step');step.append(el('h3','',s.title),el('p','',s.text),el('small','',s.refs));steps.append(step);
    }
    const trap=group('Частая ошибка',el('p','',t.pitfall));trap.classList.add('th-pitfall');
    const options=el('div','th-actions');
    options.append(link(studyHref(t,selectedPack),selectedPack?'Тренироваться · '+selectedPack:'Тренироваться','th-primary'));
    for(const pack of ['ABM','CD']){
      const a=link(studyHref(t,pack),pack,'th-secondary');a.setAttribute('aria-label','Тренироваться по комплекту '+pack);options.append(a);
    }
    const practice=group('Проверить себя',options);
    const legal=el('details','th-box th-sources');legal.append(el('summary','','Правила и источники'));
    const checked=el('p','th-note',data.edition+' · Проверено '+data.checkedOn.split('-').reverse().join('.')+'.');
    if(t.id==='liability'||t.id==='first-aid')checked.textContent='Источники проверены '+data.checkedOn.split('-').reverse().join('.')+'.';
    legal.append(checked);
    const ul=el('ul');
    for(const id of t.sourceIds){const s=data.sources[id];const a=link(s.url,s.title);a.target='_blank';a.rel='noopener noreferrer';const li=el('li');li.append(a);ul.append(li);}
    legal.append(ul,el('p','th-note',data.datasetNote));
    main.replaceChildren(hero,group('Что запомнить',steps),trap,practice,legal);
  }
  if(topic)lesson(topic);else catalogue();
  main.removeAttribute('aria-busy');
}());
