'use strict'
const page=document.body.dataset.page
const en=(new URLSearchParams(location.search).get('lang')||navigator.language.slice(0,2))!=='ru'
const t=(ru,eng)=>en?eng:ru
const repo='https://github.com/kuzmi4/tablo'
const chromeZip=repo+'/releases/latest/download/tablo-chrome.zip'
const firefoxZip=repo+'/releases/latest/download/tablo-firefox.zip'
const url=name=>(page?'../':'./')+(name?name+'/':'')+'?lang='+t('ru','en')
const paths={
 down:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 open:'M5 19 19 5M6 5h13v13',
 focus:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM12 10v7m-3.5-3.5h7',
 moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 close:'M6 6l12 12M6 18 18 6',
 play:'M6 4v16l13-8Z'
}
const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const pages={demo:t('Демо','Demo'),install:t('Установка','Install'),releases:t('Версии','Releases'),privacy:t('Конфиденциальность','Privacy')}
const link=k=>'<a href="'+url(k)+'" '+(k===page?'aria-current="page"':'')+'>'+pages[k]+'</a>'
const download='<a class="btn primary" href="'+chromeZip+'">'+icon('down')+t('Скачать для Chrome','Download for Chrome')+'</a>'+
 '<a class="btn" href="'+firefoxZip+'">'+icon('down')+t('Скачать для Firefox','Download for Firefox')+'</a>'
const tool=(id,title,svg=id)=>'<button id="'+id+'" title="'+title+'" aria-label="'+title+'">'+icon(svg)+'</button>'
const landscape=`<svg class="landscape" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="none">
<g class="mist"><path d="M0 580 180 632 440 563 860 686 1190 534 1440 602V900H0Z"/><path d="M0 630 350 752 650 690 1030 756 1440 640V900H0Z"/><path d="M0 768 400 807 970 772 1230 803 1440 732V900H0Z"/></g>
<g class="sage"><path d="M0 450Q210 420 535 640T1110 654Q1290 540 1440 572V900H0Z"/><path d="M0 722C420 848 932 361 1440 505V900H0Z"/><path d="M0 609C400 585 813 995 1440 652V900H0Z"/></g>
<g class="sea"><path d="M0 562C480 958 788 328 1440 586V900H0Z"/><path d="M0 611C420 952 910 423 1440 661V900H0Z"/><path d="M0 700C570 1010 984 536 1440 739V900H0Z"/></g>
<g class="dune"><path d="M0 700Q680 752 1080 506Q1220 522 1440 642V900H0Z"/><path d="M1080 506Q910 728 341 900H1440V642Q1220 522 1080 506"/><path d="M0 580Q334 622 570 759T1440 760V900H0Z"/></g>
</svg>`
const board=`<div class="scene">${landscape}
<div class="tools">${tool('folder',t('Создать папку','New folder'))}${tool('moon',t('Сменить тему','Switch theme'))}${tool('focus',t('Фокус','Focus'))}${tool('reset',t('Сбросить демо','Reset demo'))}</div>
<div class="swatches">${t(['Рассвет','Холмы','Прибой','Дюны'],['Dawn','Hills','Sea','Dunes']).map((s,i)=>'<button title="'+s+'" aria-label="'+s+'" data-wall="'+i+'"></button>').join('')}</div>
<time></time><div id="date"></div>
<div class="space"><label>${icon('search')}<input type="search" placeholder="${t('Найти сайт в демо','Find a demo site')}" aria-label="${t('Поиск','Search')}"></label><div id="grid"></div></div>
<dialog><form method="dialog"><strong></strong>${tool('close',t('Закрыть','Close'))}</form><div id="details"></div></dialog>
</div>
<div class="hint"><span>${t('Перетаскивайте карточки. Потяните за угол папки, чтобы изменить размер.','Drag tiles. Pull a folder corner to resize it.')}</span><a href="${url(page?'':'demo')}">${page?t('На главную','Home'):t('Открыть демо','Full demo')} ${icon('open')}</a></div>`
const hero=`<section class="hero"><h1>${t('Ваш интернет.<br><em>Ваш порядок.</em>','Your web.<br><em>Your way.</em>')}</h1>
<p>${t('Соберите любимые сайты и папки в новой вкладке Chrome или Firefox.','Arrange your favorite sites and folders on a new tab in Chrome or Firefox.')}</p>
<div class="actions">${download}<a class="btn" href="${url('demo')}">${icon('play')}${t('Попробовать онлайн','Try online')}</a></div></section>`
const features=t([
 ['Свободная сетка','Разместите сайты там, где привыкли их искать. Меняйте размер карточек и папок, оставляйте свободные ячейки между группами.'],
 ['Папки под рукой','Расширьте папку за край. Открывайте сайты из папки, создавайте новые перетаскиванием и распускайте ненужные.'],
 ['Выбор и порядок','Выделяйте сайты рамкой или Shift + клик, переносите их вместе, собирайте в папки и сортируйте по названию, частоте или дате.'],
 ['Быстрый старт','Выберите сайты из истории за 30 дней. Табло пропустит домены, которые уже есть в коллекции.'],
 ['Свой стиль','Выберите один из фонов, тему и часы. Включите режим фокусировки, чтобы скрыть карточки.'],
 ['Данные в браузере','Без регистрации и телеметрии. Сохраните настройки, ссылки и изображения в JSON и восстановите их в другом профиле.']
],[
 ['Free placement','Put sites where you expect to find them. Resize cards and folders and leave open cells between groups.'],
 ['Folders within reach','Resize a folder in either direction, open sites from it, drag sites together to create one and dissolve unneeded folders.'],
 ['Select and arrange','Select sites with a marquee or Shift + click, move them together, group them and sort by name, visits or date.'],
 ['Quick start','Pick frequent sites from the last 30 days. Tablo skips domains already on your board.'],
 ['Make it yours','Choose a background, theme and clock. Focus mode hides your tiles.'],
 ['Stored in your browser','No account or telemetry. Back up settings, links and images to JSON and restore them in another profile.']
])
const home=hero+board+'<section class="features">'+features.map(([h,p],i)=>'<article><small>0'+(i+1)+'</small><h2>'+h+'</h2><p>'+p+'</p></article>').join('')+'</section><div class="actions">'+download+link('install')+'</div>'
const install=`<div class="actions installs">${download}</div>
<h2>Chrome</h2><ol>${t([
 'Распакуйте <b>tablo-chrome.zip</b> в отдельную постоянную папку. Оставьте её на компьютере после установки.',
 'Введите <code>chrome://extensions/</code> в адресную строку Chrome и включите «Режим разработчика».',
 'Нажмите «Загрузить распакованное расширение» и выберите папку с <b>manifest.json</b>.',
 'Откройте новую вкладку. Если Chrome попросит подтвердить замену страницы, выберите «Сохранить изменения».'
],['Extract <b>tablo-chrome.zip</b> into a permanent folder. Keep the folder after installation.',
'Enter <code>chrome://extensions/</code> in Chrome and enable Developer mode.',
'Choose Load unpacked and select the folder containing <b>manifest.json</b>.',
'Open a new tab. If Chrome asks, choose Keep changes.']).map(s=>'<li>'+s+'</li>').join('')}</ol>
<h2>Firefox 140+</h2><ol>${t([
 'Распакуйте <b>tablo-firefox.zip</b> в постоянную папку.',
 'Откройте <code>about:debugging#/runtime/this-firefox</code> и нажмите «Загрузить временное дополнение…».',
 'Выберите <b>manifest.json</b> из этой папки. Временное дополнение работает до перезапуска Firefox.',
 'Для постоянной установки нужна подпись Mozilla (addons.mozilla.org). Обычные значки сайтов Tablo в Firefox показывает инициалами или после «Улучшить значки сайтов».'
],['Extract <b>tablo-firefox.zip</b> into a permanent folder.',
'Open <code>about:debugging#/runtime/this-firefox</code> and choose Load Temporary Add-on.',
'Select <b>manifest.json</b> in that folder. The temporary add-on works until Firefox restarts.',
'Permanent installation requires a Mozilla signature (addons.mozilla.org). For ordinary site icons Firefox shows Tablo initials or saved icons after Improve site icons.']).map(s=>'<li>'+s+'</li>').join('')}</ol>
<h2>${t('Обновление вручную','Manual updates')}</h2><p>${t('Скачайте резервную копию JSON в настройках Табло. Замените файлы в той же папке и нажмите ↻ на карточке расширения в Chrome. В Firefox заново загрузите временное дополнение. Удалять расширение не нужно.','Download a JSON backup in Tablo settings. Replace the files in the same folder and click ↻ on the extension card in Chrome. In Firefox, load the temporary add-on again. Keep the extension installed.')}</p>${link('releases')}`
const privacy=t('<p>Демо работает с примерами в памяти страницы. Перезагрузка сбрасывает изменения. Демо не читает историю и закладки браузера.</p><h2>Сайт</h2><p>Сайт размещён на GitHub Pages. Страница версий получает данные через GitHub API. GitHub видит технические данные соединения. Мы не добавляем аналитику или рекламу.</p><h2>Расширение</h2><p>Карточки, папки, настройки и превью хранятся в профиле браузера. Поиск использует поисковую систему браузера. Доступ к истории, вкладкам и закладкам включается по желанию. Для поиска значков возможны запросы к сайтам и серверам изображений. В Chrome обычные значки берутся из API значков Chrome; в Firefox Табло показывает сохранённые значки или инициалы сайта.</p>',
'<p>Reloading resets the demo. It cannot read your history or bookmarks.</p><h2>Website</h2><p>GitHub Pages hosts the site. The releases page requests public data from the GitHub API. GitHub receives technical connection data. We add no analytics or ads.</p><h2>Extension</h2><p>Cards, folders, settings and page previews are stored in the browser profile. Web search uses the browser search engine. Access to history, tabs and bookmarks is optional. Icon discovery can contact websites and image servers. In Chrome ordinary icons come from the Chrome favicon API; in Firefox Tablo shows saved icons or site initials.</p><p>Tablo does not send personal data to its developer. A toolbar click can capture visible page content. Permitted sites may be checked automatically for logo metadata. Revoke permissions in Chrome or Firefox. Removing the extension removes local extension data. Delete exported JSON backups separately.</p>')+
'<a href="'+repo+'/blob/main/PRIVACY.md">'+t('Полная политика расширения','Full extension policy (Russian)')+'</a>'
const releases='<div id="versions"><h2>v5.4.0</h2>'+download+'</div><p><a href="'+repo+'/releases">'+t('Все версии на GitHub','All releases on GitHub')+' ↗</a></p>'
document.documentElement.lang=t('ru','en')
document.title='Tablo — '+(pages[page]||t('Новая вкладка для Chrome и Firefox','New tab for Chrome and Firefox'))
document.body.innerHTML=`<header><a class="brand" href="${url('')}"><img src="${page?'../':''}icon.png" alt="">Tablo</a><nav>${link('demo')}${link('install')}${link('releases')}</nav><aside><a href="?lang=${t('en','ru')}">${t('EN','RU')}</a><a href="${repo}">GitHub ${icon('open')}</a></aside></header>
<main>${!page?home:page==='demo'?board+'<p class="note">'+t('Демо сбрасывается при перезагрузке. Интерфейс расширения на русском языке.','Reload to reset the demo. The extension interface is in Russian.')+'</p><div class="actions">'+download+link('install')+'</div>':'<section class="text"><h1>'+pages[page]+'</h1>'+({install,privacy,releases})[page]+'</section>'}</main>
<footer><span>© Tablo</span>${link('privacy')}<a href="${repo}/issues">${t('Обратная связь','Feedback')} ↗</a></footer>`
const $=s=>document.querySelector(s)
if(page==='releases') loadReleases()
if(!page||page==='demo') initDemo()
async function loadReleases(){
 try{
  const res=await fetch('https://api.github.com/repos/kuzmi4/tablo/releases?per_page=20',{credentials:'omit'})
  if(!res.ok)return
  const list=document.createDocumentFragment()
  for(const r of await res.json()){
   if(r.draft||r.prerelease)continue
   const item=document.createElement('article'),title=document.createElement('a'),date=document.createElement('small')
   title.textContent=r.name||r.tag_name
   title.href=repo+'/releases/tag/'+encodeURIComponent(r.tag_name)
   date.textContent=new Date(r.published_at).toLocaleDateString(document.documentElement.lang,{dateStyle:'long'})
   item.append(date,title)
   for(const [name,label] of [['tablo-chrome.zip','Chrome ZIP ↓'],['tablo-firefox.zip','Firefox ZIP ↓']]){
    if(!r.assets.some(a=>a.name===name))continue
    const file=document.createElement('a')
    file.href=repo+'/releases/download/'+encodeURIComponent(r.tag_name)+'/'+name
    file.textContent=label
    item.append(file)
   }
   list.append(item)
  }
  if(list.childElementCount)$('#versions').replaceChildren(list)
 }catch{}
}
function initDemo(){
 const scene=$('.scene'),grid=$('#grid'),dialog=$('dialog'),input=$('input')
 const sites=[
 ['YouTube','youtube.com','white','<rect x="3" y="12" width="54" height="36" rx="10" fill="#ff0033"/><path fill="white" d="M25 21v18l15-9Z"/>'],
 ['Notion','notion.so','white','N'],
 ['Spotify','open.spotify.com','#191b19','<circle cx="30" cy="30" r="26" fill="#1ed760"/><path d="M12 22q20-6 37 2M14 30q17-5 32 2M17 38q14-4 26 2" fill="none" stroke="#151515" stroke-width="4" stroke-linecap="round"/>'],
 ['Figma','figma.com','#202024','<path fill="#f64" d="M30 3H21a9 9 0 0 0 0 18h9Z"/><path fill="#f89" d="M30 3h9a9 9 0 0 1 0 18h-9Z"/><circle fill="#28bcff" cx="39" cy="30" r="9"/><path fill="#a261ff" d="M30 21H21a9 9 0 0 0 0 18h9Z"/><path fill="#0c9" d="M30 39H21a9 9 0 1 0 9 9Z"/>'],
 ['Dribbble','dribbble.com','#ea4c89','D'],
 ['Behance','behance.net','#1963ff','Bē'],
 ['Unsplash','unsplash.com','#151515','<path fill="white" d="M23 7h14v14H23ZM8 28h14v12h16V28h14v24H8Z"/>'],
 ['Wikipedia','wikipedia.org','white','W'],
 ['Telegram','web.telegram.org','#2ca9ed','<path fill="white" d="M6 28 51 9 43 51 26 38 41 20 19 34Z"/>'],
 ['Pinterest','pinterest.com','#e60023','P'],
 ['Medium','medium.com','white','M'],
 ['Vimeo','vimeo.com','#10ade4','v']
 ]
 let items,pins,state,cols,drag,seq
 function reset(){
  items=sites.map((_,id)=>({id,w:1,h:1})).filter(i=>i.id<3||i.id>6)
  items.splice(3,0,{id:'design',name:t('Дизайн','Design'),members:[3,4,5,6],w:2,h:1})
  pins=[];seq=0;input.value='';scene.className='scene';wall(0);render()
 }
 function wall(i){
  scene.dataset.bg=i
  document.querySelectorAll('[data-wall]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.wall===i)))
 }
 function tile(id){
  const [name,host,bg,mark]=sites[id],a=document.createElement('a')
  a.href='https://'+host;a.target='_blank';a.rel='noopener noreferrer';a.title=name;a.setAttribute('aria-label',name)
  a.style.background=bg;a.className='tile';a.draggable=false
  if(bg==='white')a.style.color='#161818'
  if(mark.startsWith('<'))a.innerHTML='<svg viewBox="0 0 60 60">'+mark+'</svg>'
  else a.textContent=mark
  return a
 }
 function popup(name){
  $('dialog strong').textContent=name
  $('#details').replaceChildren()
  dialog.showModal()
 }
 function openFolder(item){
  popup(item.name)
  const row=document.createElement('div');row.className='inside'
  item.members.forEach(id=>row.append(tile(id)))
  $('#details').append(row)
 }
 function create(){
  popup(t('Новая папка','New folder'))
  const form=document.createElement('form')
  form.innerHTML='<input required maxlength="32" placeholder="'+t('Название папки','Folder name')+'"><p>'+t('Выберите сайты','Choose sites')+'</p>'
  const field=form.querySelector('input')
  const choices=document.createElement('div');choices.className='choices'
  sites.forEach(([name],i)=>{
   const label=document.createElement('label')
   label.innerHTML='<input type="checkbox" value="'+i+'">'+name
   choices.append(label)
  })
  const save=document.createElement('button');save.className='btn primary';save.textContent=t('Создать','Create')
  form.append(choices,save);$('#details').append(form);field.focus()
  form.onsubmit=e=>{
   e.preventDefault()
   const members=[...form.querySelectorAll(':checked')].map(b=>+b.value)
   if(!members.length||!field.value.trim()){field.value=field.value.trim();choices.style.outline=members.length?'':'1px solid coral';return}
   for(const i of items)if(i.members)i.members=i.members.filter(id=>!members.includes(id))
   items=items.filter(i=>i.members?i.members.length:!members.includes(i.id))
   const [w,h]=shape(members.length,'auto',cols,false)
   items.unshift({id:'group'+seq++,members,w,h,name:field.value.trim()})
   pins=[];dialog.close();input.value='';render()
  }
 }

 function render(){
  const q=input.value.trim().toLowerCase()
  cols=Math.max(2,Math.min(10,Math.floor((grid.clientWidth+12)/82)))
  const unit=(grid.clientWidth+12)/cols-12
  grid.style.setProperty('--cols',cols)
  grid.style.setProperty('--unit',unit+'px')
  state=packCells(items.map(i=>({...i,w:Math.min(cols,i.w)})),cols,pins)
  state.limit=cols
  grid.replaceChildren()
  if(q){
   sites.forEach(([name,host],id)=>{if((name+' '+host).toLowerCase().includes(q))grid.append(tile(id))})
   if(!grid.children.length)grid.textContent=t('Нет совпадений','No matches')
   return
  }
  for(const i of items){
   const p=state.placed.get(i.id)
   const el=i.members?document.createElement('div'):tile(i.id)
   el.style.gridColumn=(p.x+1)+' / span '+p.w;el.style.gridRow=(p.y+1)+' / span '+p.h
   if(i.members){
    el.className='group'
    const title=document.createElement('button');title.textContent=i.name;title.title=i.name
    el.append(title)
    el.onclick=e=>{if(!e.target.closest('a,.grip'))openFolder(i)}
    const row=document.createElement('div');row.className='mini'
    const n=Math.min(i.members.length,p.w*p.h*2)
    row.style.gridTemplateColumns='repeat('+Math.ceil(n/p.h)+',minmax(0,1fr))'
    row.style.setProperty('--mini',Math.min(unit,(unit+8)-(42/p.h))+'px')
    i.members.slice(0,n).forEach(id=>row.append(tile(id)))
    const grip=document.createElement('button');grip.className='grip';grip.title=t('Изменить размер','Resize')
    grip.onclick=()=>{i.w=i.w>=Math.min(4,cols)?1:i.w+1;i.h=i.h>=3?1:i.h+1;render()}
    el.append(row,grip)
   }
   el.onpointerdown=e=>{
    if(e.button!==0||drag)return
    drag={el,i,p,resize:!!e.target.closest('.grip'),x:e.clientX,y:e.clientY,step:unit+12,active:false}
   }
   grid.append(el)
  }
 }
 const ghost=document.createElement('div');ghost.className='ghost'
 window.addEventListener('pointermove',e=>{
  if(!drag)return
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y
  if(!d.active&&Math.hypot(dx,dy)<6)return
  d.active=true
  d.el.style.opacity='.45'
  const x=Math.round(dx/d.step),y=Math.round(dy/d.step),p=d.p
  d.to=d.resize?{...p,w:clampCell(p.w+x,1,Math.min(4,cols-p.x)),h:clampCell(p.h+y,1,4)}:
   {...p,x:clampCell(p.x+x,0,cols-p.w),y:clampCell(p.y+y,0,state.height+1)}
  ghost.style.gridColumn=(d.to.x+1)+' / span '+d.to.w
  ghost.style.gridRow=(d.to.y+1)+' / span '+d.to.h
  grid.append(ghost)
 })
 function end(commit){
  const d=drag;drag=null
  if(!d?.active)return
  if(commit){
   const {x,y,w,h}=d.to
   if(d.resize){
    Object.assign(d.i,{w,h})
    pins=[[d.i.id,x,y],...positionsOf(state).filter(([id])=>id!==d.i.id)]
   }else pins=moveOnGrid(state,d.i.id,x,y)
   const block=e=>{e.preventDefault();e.stopImmediatePropagation()}
   window.addEventListener('click',block,true)
   setTimeout(()=>window.removeEventListener('click',block,true),0)
  }
  render()
 }
 window.addEventListener('pointerup',()=>end(true))
 window.addEventListener('pointercancel',()=>end(false))
 window.addEventListener('blur',()=>end(false))
 window.addEventListener('keydown',e=>{if(e.key==='Escape')end(false)})
 document.querySelectorAll('[data-wall]').forEach(b=>b.onclick=()=>wall(+b.dataset.wall))
 $('#folder').onclick=create
 $('#moon').onclick=()=>scene.classList.toggle('night')
 $('#focus').onclick=()=>scene.classList.toggle('quiet')
 $('#reset').onclick=reset
 input.oninput=render
 function tick(){
  const now=new Date(),lang=t('ru-RU','en-GB')
  $('time').textContent=now.toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit'})
  $('#date').textContent=now.toLocaleDateString(lang,{weekday:'long',day:'numeric',month:'long'})
 }
 tick();setInterval(tick,10000);reset()
 let width=grid.clientWidth
 new ResizeObserver(()=>{if(width!==grid.clientWidth&&grid.clientWidth){width=grid.clientWidth;render()}}).observe(grid)
}
