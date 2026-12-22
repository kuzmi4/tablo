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
 play:'M6 4v16l13-8Z'
}
const icon=k=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
const pages={demo:t('Демо','Demo'),install:t('Установка','Install'),releases:t('Версии','Releases'),privacy:t('Конфиденциальность','Privacy')}
const link=k=>'<a href="'+url(k)+'" '+(k===page?'aria-current="page"':'')+'>'+pages[k]+'</a>'
const download='<a class="btn primary" href="'+chromeZip+'">'+icon('down')+t('Скачать для Chrome','Download for Chrome')+'</a>'+
 '<a class="btn" href="'+firefoxZip+'">'+icon('down')+t('Скачать для Firefox','Download for Firefox')+'</a>'
const board=`<div class="scene"><iframe src="${url('demo')}" title="${t('Интерактивное демо Tablo','Tablo live demo')}" loading="lazy"></iframe></div>
<div class="hint"><span>${t('В демо работает настоящее расширение с временным хранилищем. Перезагрузка сбрасывает изменения.','The demo runs the real extension with temporary storage. Reloading resets changes.')}</span><a href="${url('demo')}">${t('Открыть демо','Open demo')} ${icon('open')}</a></div>`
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
const privacy=t('<p>Демо работает на коде расширения с временным хранилищем в памяти страницы. Перезагрузка сбрасывает изменения. Демо не читает историю и закладки браузера.</p><h2>Сайт</h2><p>Сайт размещён на GitHub Pages. Страница версий получает данные через GitHub API. GitHub видит технические данные соединения. Мы не добавляем аналитику или рекламу.</p><h2>Расширение</h2><p>Карточки, папки, настройки и превью хранятся в профиле браузера. Поиск использует поисковую систему браузера. Доступ к истории, вкладкам и закладкам включается по желанию. Для поиска значков возможны запросы к сайтам и серверам изображений. В Chrome обычные значки берутся из API значков Chrome; в Firefox Табло показывает сохранённые значки или инициалы сайта.</p>',
'<p>The demo runs the extension code with temporary in-memory storage. Reloading resets changes. It cannot read your history or bookmarks.</p><h2>Website</h2><p>GitHub Pages hosts the site. The releases page requests public data from the GitHub API. GitHub receives technical connection data. We add no analytics or ads.</p><h2>Extension</h2><p>Cards, folders, settings and page previews are stored in the browser profile. Web search uses the browser search engine. Access to history, tabs and bookmarks is optional. Icon discovery can contact websites and image servers. In Chrome ordinary icons come from the Chrome favicon API; in Firefox Tablo shows saved icons or site initials.</p><p>Tablo does not send personal data to its developer. A toolbar click can capture visible page content. Permitted sites may be checked automatically for logo metadata. Revoke permissions in Chrome or Firefox. Removing the extension removes local extension data. Delete exported JSON backups separately.</p>')+
'<a href="'+repo+'/blob/main/PRIVACY.md">'+t('Полная политика расширения','Full extension policy (Russian)')+'</a>'
const releases='<div id="versions"><h2>v5.4.1</h2>'+download+'</div><p><a href="'+repo+'/releases">'+t('Все версии на GitHub','All releases on GitHub')+' ↗</a></p>'
document.documentElement.lang=t('ru','en')
document.title='Tablo — '+(pages[page]||t('Новая вкладка для Chrome и Firefox','New tab for Chrome and Firefox'))
document.body.innerHTML=`<header><a class="brand" href="${url('')}"><img src="${page?'../':''}icon.png" alt="">Tablo</a><nav>${link('demo')}${link('install')}${link('releases')}</nav><aside><a href="?lang=${t('en','ru')}">${t('EN','RU')}</a><a href="${repo}">GitHub ${icon('open')}</a></aside></header>
<main>${!page?home:'<section class="text"><h1>'+pages[page]+'</h1>'+({install,privacy,releases}[page])+'</section>'}</main>
<footer><span>© Tablo</span>${link('privacy')}<a href="${repo}/issues">${t('Обратная связь','Feedback')} ↗</a></footer>`
const $=s=>document.querySelector(s)
if(page==='releases') loadReleases()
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
