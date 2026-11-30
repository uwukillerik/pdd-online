'use strict';
const $=id=>document.getElementById(id), el=(tag,cls,msg)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(msg!==undefined)n.textContent=msg;return n;};
const RULE='https://www.consultant.ru/document/cons_doc_LAW_2709/';
const topicUrls={
 'Дорожные знаки':'https://www.consultant.ru/document/cons_doc_LAW_2709/ac7f7c6628d9b362a288243ce7da1c04b5d73fd2/',
 'Дорожная разметка':'https://www.consultant.ru/document/cons_doc_LAW_2709/b941a8cf2e70f7f4abf80e08f8ea8f598ea2a19a/'
};
const key=q=>q.k+'-'+q.b+'-'+q.n;
let mode='', engine, matches=[], shown=0, query='', ocr='', hashes=[], imageURL='', token=0, ruleText={}, custom={}, workerLib;
const results=$('result'), input=$('query');
const handheld=matchMedia('(max-width:680px)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const themeToggle=$('themeToggle');
function applyTheme(theme,save=false){
 document.documentElement.dataset.theme=theme;
 themeToggle.setAttribute('aria-pressed',String(theme==='dark'));
 document.querySelector('meta[name="theme-color"]').content=theme==='dark'?'#0d1514':'#101c1b';
 if(save)try{localStorage.setItem('pdd-poisk-theme',theme);}catch{}
}
applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light');
themeToggle.addEventListener('click',()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true));
let searchTimer=0,composing=false;
function cancelLiveSearch(){clearTimeout(searchTimer);searchTimer=0;}
function readQuery(){
 const value=input.value.trim();
 if(value&&imageURL)clearPhoto();
 query=value;
}
function liveSearch(){
 cancelLiveSearch();readQuery();
 searchTimer=setTimeout(()=>{searchTimer=0;render();},165);
}

function jump(id){
 const box=$(id);box.scrollIntoView({block:'start',behavior:reduced.matches?'auto':'smooth'});
 if(id==='resultsPanel')box.focus({preventScroll:true});
}
function searchText(){
 cancelLiveSearch();readQuery();render();
 if(handheld.matches&&query){input.blur();requestAnimationFrame(()=>jump('resultsPanel'));}
}

function card(d){
 const q=d.q,c=el('article','card'),m=el('div','meta');
 const tickets=d.tickets||[q];
 const packs=[...new Set(tickets.map(t=>t.k))];
 if(tickets.length===1)m.append(el('b','',q.k),el('span','','Билет '+q.b+' · вопрос '+q.n));
 else for(const pack of packs){
  const numbers=tickets.filter(t=>t.k===pack).map(t=>t.b+'/'+t.n).join(', ');
  m.append(el('b','',pack),el('span','','Билет / вопрос: '+numbers));
 }
 if(d.mode==='image')m.append(el('span','','· Похожая схема'));
 if(d.mode==='ocr'||d.mode==='both')m.append(el('span','','· Найдено по фото'));
 c.append(m);
 const content=el('div','card-content');
 const variants=d.variants||[q];
 if(variants.length>1){
  const choices=el('div','variant-choice');
  choices.setAttribute('role','group');choices.setAttribute('aria-label','Вариант задачи');
  choices.append(el('span','','Вариант:'));
  const buttons=variants.map(variant=>{
   const label=variants.filter(t=>t.k===variant.k).length===1?variant.k:variant.k+' · '+variant.b+'/'+variant.n;
   const b=el('button','',label);b.type='button';
   b.setAttribute('aria-pressed',String(variant===q));
   b.addEventListener('click',()=>{
    for(const next of buttons)next.setAttribute('aria-pressed',String(next===b));
    fillCard(content,variant);
   });
   choices.append(b);return b;
  });
  c.append(choices);
 }
 c.append(content);fillCard(content,q);return c;
}
function fillCard(c,q){
 c.replaceChildren(el('h3','',q.q));
 if(q.i){
  const b=el('button','diagram'), i=el('img'); b.type='button';b.setAttribute('aria-label','Увеличить дорожную схему');
  i.src=q.i;i.alt='Схема к вопросу';i.loading='lazy';i.decoding='async';b.append(i);
  b.addEventListener('click',()=>{const dl=$('lightbox');dl.querySelector('img').src=i.src;if(!dl.open)dl.showModal();});
  c.append(b);
 }
 const answer=el('div','answer');answer.append(el('b','','Правильный ответ · '+(q.c+1)),el('p','',q.a[q.c]));c.append(answer);
 const why=el('div','why'),exp=custom[key(q)];
 const refs=q.r||[], actual=refs.flatMap(n=>ruleText[n]?.body?.length?[{...ruleText[n],n}]:[]);
 why.append(el('b','',exp?'Почему так':actual.length?'Что говорят правила':'Тема вопроса'));
 if(exp)why.append(el('p','',exp));
 if(!exp&&actual.length){
  const p=actual[0], intro=p.body[0], short=intro.length>490?intro.slice(0,485).replace(/\s+\S*$/,'')+'…':intro;
  if(p.body.length!==1||short!==intro){
   const more=el('details'), lines=el('div','rule-body');
   more.append(el('summary','','Читать пункт '+p.n));for(const line of p.body)lines.append(el('p','',line));more.append(lines);why.append(more);
  }else why.append(el('p','',short));
 } else if(!exp&&q.t?.length)why.append(el('p','',q.t.join(' · ')));
 for(const ref of refs){
  const a=el('a','','ПДД, п. '+ref);a.href=ruleText[ref]?.url||RULE;a.target='_blank';a.rel='noopener noreferrer';why.append(a);
 }
 if(!refs.length&&!exp){
  const a=el('a','','Сверить с источником');a.href=(q.t||[]).map(t=>topicUrls[t]).find(Boolean)||'https://github.com/etspring/pdd_russia/tree/fa37933b2ea686db47c64401773e53f6775b8df0/questions';a.target='_blank';a.rel='noopener noreferrer';why.append(a);
 }
 c.append(why);
 const opts=el('details'), sum=el('summary','','Все варианты ответа'), ol=el('ol');for(let i=0;i<q.a.length;i++)ol.append(el('li',i===q.c?'right':'',q.a[i]));opts.append(sum,ol);c.append(opts);
}
function append(){
 const page=handheld.matches?8:12,f=document.createDocumentFragment();for(const d of matches.slice(shown,shown+page))f.append(card(d));
 results.append(f);shown=Math.min(shown+page,matches.length);$('more').hidden=shown>=matches.length;
}
function render(){
 if(!engine)return;
 matches=engine.find(query,mode,hashes,ocr);shown=0;results.replaceChildren();
 const active=query||imageURL;$('resultTitle').textContent=active?'Результаты поиска':'Все задачи';$('count').textContent=matches.length?(active?'Найдено: ':'')+matches.length+(matches.length%10===1&&matches.length%100!==11?' задача':matches.length%10>=2&&matches.length%10<=4&&!(matches.length%100>=12&&matches.length%100<=14)?' задачи':' задач'):'';
 if(!matches.length)results.append(el('div','state',imageURL?'Нет уверенного совпадения. Введи часть условия вручную или загрузи фото, где видны текст либо только схема.':'Ничего не нашлось. Попробуй меньше слов, другую форму слова или номер билета.'));
 append();
}
$('form').addEventListener('submit',e=>{e.preventDefault();searchText();});
input.addEventListener('compositionstart',()=>{composing=true;cancelLiveSearch();});
input.addEventListener('compositionend',()=>{composing=false;liveSearch();});
input.addEventListener('input',e=>{if(!composing&&!e.isComposing)liveSearch();});
document.querySelectorAll('[data-pack]').forEach(b=>b.addEventListener('click',()=>{cancelLiveSearch();readQuery();mode=b.dataset.pack;document.querySelectorAll('[data-pack]').forEach(t=>t.setAttribute('aria-pressed',t===b));render();}));
document.querySelectorAll('[data-example]').forEach(b=>b.addEventListener('click',()=>{input.value=b.dataset.example;searchText();}));
$('more').addEventListener('click',append);
$('upload').addEventListener('click',()=>$('imageFile').click());
$('takePhoto').addEventListener('click',()=>$('cameraFile').click());
$('returnSearch').addEventListener('click',()=>jump('searchPanel'));
$('photoResults').addEventListener('click',()=>jump('resultsPanel'));

function clearPhoto(){token++;ocr='';hashes=[];if(imageURL)URL.revokeObjectURL(imageURL);imageURL='';$('uploaded').removeAttribute('src');$('imagePanel').hidden=true;}
$('removeImage').addEventListener('click',()=>{clearPhoto();render();});
function localOCR(){
 if(workerLib)return workerLib;
 workerLib=new Promise((resolve,reject)=>{
  if(window.Tesseract){resolve(window.Tesseract);return;}
  const s=el('script');s.src='ocr/tesseract.min.js';s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('ocr'));s.onerror=()=>{s.remove();reject(Error('ocr'));};document.head.append(s);
 }).catch(e=>{workerLib=null;throw e;});return workerLib;
}
function photoHashes(img){
 const c=el('canvas');c.width=17;c.height=8;const ctx=c.getContext('2d',{willReadFrequently:true});
 const w=img.naturalWidth,h=img.naturalHeight;
 const regions=[[0,0,1,1],[.025,.025,.95,.95],[.05,.05,.90,.90],[.1,.1,.8,.8]];
 if(h>w*1.14)regions.push([0,.27,1,.44],[.05,.20,.9,.36],[.05,.34,.9,.32]);
 const out=[];
 for(const [x,y,rw,rh] of regions){
  ctx.fillStyle='#fff';ctx.fillRect(0,0,17,8);ctx.drawImage(img,x*w,y*h,rw*w,rh*h,0,0,17,8);
  const data=ctx.getImageData(0,0,17,8).data;
  const l=i=>data[i]*.299+data[i+1]*.587+data[i+2]*.114;
  let bits='';
  for(let y=0;y<8;y++)for(let x=0;x<16;x++){const i=(y*17+x)*4;bits+=l(i)>l(i+4)?'1':'0';}
  if(bits.replace(/0/g,'').length<15||bits.replace(/1/g,'').length<15)continue;
  out.push(bits.match(/.{4}/g).map(k=>parseInt(k,2).toString(16)).join(''));
 }
 return [...new Set(out)];
}
function resized(img){
 const w=img.naturalWidth,h=img.naturalHeight,s=Math.min(1,2000/Math.max(w,h)),c=el('canvas');
 c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);cx.drawImage(img,0,0,c.width,c.height);return c;
}
async function take(file){
 cancelLiveSearch();clearPhoto();input.value=query='';const seq=token;const status=$('ocrStatus'),progress=$('ocrProgress');
 progress.hidden=true;progress.removeAttribute('value');$('photoResults').hidden=true;
 if(!file)return;
 $('imagePanel').hidden=false;$('imageTitle').textContent='Фото для поиска';
 if(file.size>24*1024*1024||(file.type&&!file.type.startsWith('image/'))){status.textContent='Выбери фото до 24 МБ в формате JPG, PNG или WebP.';render();return;}
 imageURL=URL.createObjectURL(file);const img=$('uploaded');img.src=imageURL;status.textContent='Готовим изображение…';
 let worker;
 try {
  await img.decode();if(seq!==token)return;
  hashes=photoHashes(img);query=input.value.trim();render();
  status.textContent='Загружаем распознавание. Фото остаётся на устройстве.';progress.hidden=false;
  const ts=await localOCR();if(seq!==token)return;
  const origin=new URL('ocr/',location.href);
  worker=await ts.createWorker('rus',1,{workerPath:new URL('worker.min.js',origin).href,corePath:origin.href.replace(/\/$/,''),langPath:origin.href.replace(/\/$/,''),workerBlobURL:false,logger:m=>{
    if(seq===token&&m.status==='recognizing text'){
     progress.value=m.progress;
     if(status.textContent!=='Читаем текст…')status.textContent='Читаем текст…';
    }
  }});
  if(seq!==token)return;
  await worker.setParameters({tessedit_pageseg_mode:'11'});
  const r=await worker.recognize(resized(img));if(seq!==token)return;
  ocr=r.data.text;
  const n=PddSearch.clean(ocr).split(' ').filter(w=>/[а-я]{3}/.test(w)).length;
  status.textContent=n>=3?'Текст распознан. Сверь условие и схему с оригиналом.':'Текст не прочитался. Показываем совпадения по схеме, если они есть.';
  render();
 }catch(e){if(seq!==token)return;status.textContent=img.naturalWidth?'Не удалось прочитать текст. Можно искать по схеме или ввести условие вручную.':'Не удалось открыть фото. Попробуй JPG, PNG или WebP.';render();}
 finally{if(seq===token){progress.hidden=true;$('photoResults').hidden=!matches.length||(!hashes.length&&!ocr);}if(worker)await worker.terminate().catch(()=>{});}
}
$('demoPhoto').addEventListener('click',async()=>{try{
 const r=await fetch('ocr/example.png');if(!r.ok)throw Error('demo');
 await take(await r.blob());
 }catch(e){$('imagePanel').hidden=false;$('ocrStatus').textContent='Не получилось открыть пробное фото.';}});
for(const id of ['imageFile','cameraFile'])$(id).addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)take(f);});
document.addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].find(x=>x.type.startsWith('image/'));if(f){e.preventDefault();take(f);}});
$('lightbox').addEventListener('click',e=>{if(e.target===$('lightbox'))e.target.close();});
Promise.all([fetch('tickets.json').then(r=>{if(!r.ok)throw Error('catalogue');return r.json();}),fetch('rules.json').then(r=>r.ok?r.json():{}).catch(()=>({}))])
.then(([data,r])=>{ruleText=r.rules||{};custom=r.answers||{};engine=PddSearch.create(data,custom);render();})
.catch(()=>{$('resultTitle').textContent='База не загрузилась';results.append(el('div','state','Обнови страницу, чтобы повторить загрузку.'));});
