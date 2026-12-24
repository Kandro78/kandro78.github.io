window.addEventListener('DOMContentLoaded',()=>{
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem('k78-'+k))??fallback}catch{return fallback}}
function write(k,v){try{localStorage.setItem('k78-'+k,JSON.stringify(v));return true}catch{alert('Storage unavailable. Please allow local storage.');return false}}
const de=read('language','en')==='de',t=(en,ger)=>de?ger:en
document.documentElement.lang=t('en','de')
function applyTheme(name){
 const colors={violet:'#140e20',ember:'#0b0d12',abyss:'#061621'}
 const theme=Object.hasOwn(colors,name)?name:'violet'
 document.documentElement.dataset.theme=theme
 const meta=$('meta[name="theme-color"]')
 if(meta)meta.content=colors[theme]
}
applyTheme(read('theme','violet'))
const dock=$('.dock')
const copyFeed=$('#copyFeed')
if(copyFeed)copyFeed.onclick=async()=>{
 const status=$('#feedStatus'),url=copyFeed.dataset.url
 try{
  await navigator.clipboard.writeText(url)
  status.textContent=t('RSS link copied. Paste it into your reader.','RSS-Link kopiert. In deinen Reader einfügen.')
 }catch{
  const field=document.createElement('input')
  field.readOnly=true;field.value=url;field.setAttribute('aria-label','RSS URL')
  status.replaceChildren(t('Select and copy this link:','Link auswählen und kopieren:'),field)
  field.focus();field.select()
 }
}
if(dock){
 $('#language').onclick=()=>{write('language',t('de','en'));location.reload()}
 $('#theme').onclick=()=>{
  const html=document.documentElement
  const next=({ember:'abyss',abyss:'violet',violet:'ember'})[html.dataset.theme]||'ember'
  applyTheme(next);write('theme',next)
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape')dock.open=false})
 document.addEventListener('click',e=>{if(!dock.contains(e.target))dock.open=false})
}
if(location.protocol==='https:'||location.hostname==='localhost'){
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 window.addEventListener('beforeinstallprompt',e=>{
   const b=$('#install');if(!b)return
   e.preventDefault();b.hidden=false;b.onclick=async()=>{await e.prompt();b.hidden=true}
 })
}
if(!navigator.onLine)document.body.insertAdjacentHTML('afterbegin','<div class="offline">'+t('Offline copy. Check for updates before installing.','Offline-Kopie. Vor der Installation nach Updates suchen.')+'</div>')
let taps=0
const seal=$('.hero')||$('.banner img')
if(seal)seal.onclick=e=>{
 if(e.target.closest('button,a'))return
 if(++taps===3){
   document.body.classList.toggle('awaken')
   taps=0
   const pop=document.createElement('div')
   pop.className='summon';pop.textContent=t('The deep one stirs.','Der Große Alte erwacht.')
   document.body.append(pop);setTimeout(()=>pop.remove(),3200)
 }
}
const search=$('#hubquery')
if(search)search.oninput=()=>{
 const q=search.value.toLowerCase().trim()
 let count=0
 for(const block of all('.hubgame')){
   const match=block.querySelector('summary').textContent.toLowerCase().includes(q)
   let found=0
   for(const tag of block.querySelectorAll('.pills span')){
      tag.hidden=!match&&!tag.textContent.toLowerCase().includes(q)
      if(!tag.hidden)found++
   }
   block.hidden=!match&&!found
   block.open=!!q&&!block.hidden
   if(!block.hidden)count++
 }
 $('#matches').textContent=count+t(' games',' Spiele')
}
if(search)search.oninput()
const feature=$('.featureBox input')
if(feature)feature.oninput=()=>all('.featureBox .pills span').forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(feature.value.toLowerCase()))
const gal=$('.gallery a')
if(gal){
 const pics=[...new Set(all('.gallery img').map(im=>im.src))]
 const box=document.createElement('dialog');box.className='zoom'
 box.innerHTML='<img alt="Screenshot"><div><button aria-label="Previous">←</button><button aria-label="Fullscreen">⛶</button><button aria-label="Next">→</button><button aria-label="Close">×</button></div>'
 document.body.append(box)
 let index=0
 const show=i=>{index=(i+pics.length)%pics.length;box.querySelector('img').src=pics[index]}
 gal.onclick=e=>{e.preventDefault();show(pics.indexOf(gal.querySelector('img').src));box.showModal()}
 const buttons=box.querySelectorAll('button')
 buttons[0].onclick=()=>show(index-1);buttons[2].onclick=()=>show(index+1)
 buttons[1].onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})}
 buttons[3].onclick=()=>box.close()
 box.onclose=()=>{if(document.fullscreenElement)document.exitFullscreen()}
 box.onkeydown=e=>{if(e.key==='ArrowLeft')show(index-1);if(e.key==='ArrowRight')show(index+1)}
}
const list=typeof catalog==='undefined'?[]:catalog
const map=new Map(list.map(m=>[m.key,m])),known=k=>map.has(k)
const fav=()=>read('stars',[]).filter(known)
const installs=read('installed',{})
const workshopRev=v=>/^Workshop \d{9,10}$/.test(v)
const readable=v=>workshopRev(v)?'Workshop '+new Date(Number(v.split(' ')[1])*1000).toISOString().slice(0,10):v
const clearDetection=k=>{const auto=read('detected',{});delete auto[k];write('detected',auto)}
const rev=m=>workshopRev(installs[m.key])&&m.steamUpdated?'Workshop '+m.steamUpdated:m.version==='Workshop'?(m.steamUpdated?new Date(m.steamUpdated*1000).toISOString().slice(0,10):m.date):m.version
const name=m=>esc(m===list[0]?m.title:m.game+' · '+m.title)
const safe=v=>typeof v==='string'&&/^[\w. +()-]{1,60}$/.test(v)
function status(m){
 const v=installs[m.key],latest=rev(m)
 if(!v)return ''
 if(workshopRev(v)&&!m.steamUpdated)return t('Workshop status unavailable','Workshop-Status unbekannt')
 if(v===latest)return t('Up to date','Aktuell')+(workshopRev(v)?' · '+readable(v):'')
 const cmp=latest.localeCompare(v,'en',{numeric:true})
 return (cmp>0?t('Update available','Update verfügbar'):t('Version differs','Version abweichend'))+' · '+esc(readable(v))+' → '+esc(readable(latest))
}
function manager(m){
 const k=m.key,v=installs[k],saved=fav().includes(k)
 return `<form class="keeper" data-mod="${k}"><label>${t('Installed version','Installierte Version')}<input aria-label="Installed version" required maxlength="60" value="${esc(readable(v||rev(m)))}"></label>
 <button>${v?t('Save version','Version speichern'):t('Mark installed','Installiert')}</button>
 ${v?`<button type="button" data-do="remove">${t('Remove','Entfernen')}</button>`:''}
 <button type="button" data-do="star" aria-pressed="${saved}">${saved?'★':'☆'} ${t('Favorite','Favorit')}</button>
 <a href="library.html">${t('My library','Meine Bibliothek')} ↗</a></form><p class="verdict">${status(m)}</p>`
}
const recent=()=>read('recent',[]).filter(known)
const manage=$('.manage'),shelf=$('#shelf')
function detail(){
 const k=manage.dataset.key,m=map.get(k)
 if(!m)return
 write('recent',[k,...recent().filter(x=>x!==k)].slice(0,12))
 manage.innerHTML=manager(m)
 const v=installs[k]
 if(v&&v!==rev(m)&&!workshopRev(v)){
  const logs=all('#history [data-version]')
  const idx=logs.findIndex(el=>el.dataset.version===v||el.dataset.version==='Workshop '+v)
  const changes=idx>0?logs.slice(0,idx):[]
  const note=document.createElement('details')
  note.innerHTML=`<summary>${t('Changes since','Änderungen seit')} ${esc(v)}</summary>`
  if(changes.length)changes.forEach(el=>note.append(el.cloneNode(true)))
  else note.insertAdjacentHTML('beforeend',`<a href="#history">${t('Exact baseline unavailable. View version history.','Vergleich nicht möglich. Versionsverlauf öffnen.')}</a>`)
  manage.append(note)
 }
}
function cards(ids,edit=false){
 return ids.map(k=>map.get(k)).filter(Boolean).map(m=>`<div class="owned"><a href="${m.key}.html"><img loading="lazy" src="assets/${m===list[0]?'cthulhu':m.art}.webp" alt=""><b>${name(m)}</b> ↗</a>${edit?manager(m):''}</div>`).join('')||'<p>'+t('Nothing saved here yet.','Noch nichts gespeichert.')+'</p>'
}
function library(){
 const installed=Object.keys(installs).filter(known)
 const updates=installed.filter(k=>installs[k]!==rev(map.get(k)))
 const shared=[...new Set(location.hash.slice(1).split(',').filter(known))]
 shelf.innerHTML=`<p>${t('Your library stays in this browser. You can also enter a version manually on any mod page.','Die Bibliothek bleibt in diesem Browser. Versionen lassen sich auch auf der Mod-Seite manuell eintragen.')}</p>
 <div class="subnav"><a href="index.html#mods">${t('Browse mods','Mods entdecken')} ↗</a><button id="backup">${t('Export','Exportieren')}</button><label class="import">${t('Import','Importieren')}<input type="file" id="restore" accept=".json"></label><button id="share">${t('Share favorites','Favoriten teilen')}</button></div>
 <div id="copy" role="status"></div>
 ${shared.length?`<h2>${t('Shared collection','Geteilte Sammlung')}</h2><button class="addAll">${t('Add to favorites','Zu Favoriten hinzufügen')}</button>${cards(shared)}`:''}
 <h2>${t('Version changes','Versionsänderungen')} · ${updates.length}</h2>${updates.map(k=>`<a class="deltaLink" href="${k}.html">${name(map.get(k))} · ${status(map.get(k))} ↗</a>`).join('')}
 <h2>${t('Installed','Installiert')} · ${installed.length}</h2>${cards(installed,true)}
 <h2>${t('Favorites','Favoriten')}</h2>${cards(fav())}
 <h2>${t('Recently viewed','Zuletzt angesehen')}</h2>${cards(recent())}`
 if(shared.length)$('.addAll').onclick=()=>{write('stars',[...new Set([...fav(),...shared])]);history.replaceState(null,'',location.pathname);library()}
 $('#backup').onclick=()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({format:1,favorites:fav(),installed:installs})],{type:'application/json'}))
  a.download='K78-library.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 }
 $('#restore').onchange=async e=>{
  try{
   const f=e.target.files[0];if(!f||f.size>300000)throw Error()
   const d=JSON.parse(await f.text())
   if(d.format!==1||!Array.isArray(d.favorites)||!d.installed||typeof d.installed!=='object'||Array.isArray(d.installed))throw Error()
   const incoming=Object.entries(d.installed).filter(([k])=>known(k))
   if(!incoming.every(([k,v])=>safe(v)))throw Error()
   if(!confirm(t('Merge favorites and replace matching installed versions?','Favoriten zusammenführen und übereinstimmende Versionen ersetzen?')))return
   for(const [k] of incoming)clearDetection(k)
   Object.assign(installs,Object.fromEntries(incoming))
   write('installed',installs);write('stars',[...new Set([...fav(),...d.favorites.filter(known)])]);library()
  }catch{$('#copy').textContent=t('Invalid backup.','Ungültige Sicherung.')}
 }
 $('#share').onclick=()=>{
  if(!fav().length){$('#copy').textContent=t('Favorite a mod first.','Zuerst einen Favoriten auswählen.');return}
  const link='https://kandro78.github.io/library.html#'+fav().join(',')
  $('#copy').innerHTML=`<input aria-label="Collection URL" readonly value="${link}">`
  $('#copy input').select();navigator.clipboard?.writeText(link).catch(()=>{})
 }
}
function refresh(){if(manage)detail();if(shelf)library()}
document.addEventListener('submit',e=>{
 const form=e.target.closest('.keeper');if(!form)return
 e.preventDefault()
 const v=form.querySelector('input').value.trim().replace(/^v(?=\d)/,'')
 if(!safe(v)){alert(t('Check the version number.','Versionsnummer prüfen.'));return}
 if(workshopRev(installs[form.dataset.mod])&&v===readable(installs[form.dataset.mod]))return
 clearDetection(form.dataset.mod);installs[form.dataset.mod]=v;write('installed',installs);refresh()
})
document.addEventListener('click',e=>{
 const b=e.target.closest('.keeper [data-do]');if(!b)return
 const k=b.closest('form').dataset.mod
 if(b.dataset.do==='remove'){clearDetection(k);delete installs[k];write('installed',installs)}
 else write('stars',fav().includes(k)?fav().filter(x=>x!==k):[...fav(),k])
 refresh()
})
refresh()
if(shelf&&typeof k78Scanner==='function')k78Scanner({list,installs,write,refresh,t,read,readable,safe})
if(shelf)window.addEventListener('hashchange',library)
if(shelf||manage){
 window.addEventListener('storage',e=>{if(['k78-installed','k78-stars'].includes(e.key))location.reload()})
 async function check(){
  if(document.hidden||location.protocol!=='https:')return
  try{
   const r=await fetch('catalog.js',{cache:'no-store'})
   if(!r.ok)return
   const latest=JSON.parse((await r.text()).split(';\nconst checked')[0].replace(/^const catalog = /,''))
   if(latest.some(m=>installs[m.key]&&map.has(m.key)&&rev(map.get(m.key))!==rev(m))&&!$('.keeper input:focus'))location.reload()
  }catch{}
 }
 setInterval(check,1800000);document.addEventListener('visibilitychange',check)
}
if(de){
 const labels={'Home':'Start','Mod library':'Mod-Bibliothek','My library':'Meine Bibliothek','Help & FAQ':'Hilfe & FAQ','Hub directory ↗':'Hub-Katalog ↗','My library ↗':'Meine Bibliothek ↗','Updates':'Updates','About':'Über K78','Stats':'Statistik','Random mod ↗':'Zufällige Mod ↗','All mods':'Alle Mods','Favorites':'Favoriten','All games':'Alle Spiele','All platforms':'Alle Plattformen','Review':'Prüfen','Newer game patch':'Neuer Spielpatch','No newer patch observed':'Kein neuer Patch bekannt','Check requirements':'Anforderungen prüfen','Check availability':'Verfügbarkeit prüfen','No build data':'Keine Build-Daten','Any update date':'Aktualisiert','Last 7 days':'Letzte 7 Tage','Last 30 days':'Letzte 30 Tage','Last 90 days':'Letzte 90 Tage','Reset':'Zurücksetzen','Featured':'Empfohlen','Most downloaded':'Meiste Downloads','Recently updated':'Kürzlich aktualisiert','Game A-Z':'Spiel A-Z','Cheat menus':'Cheat-Menüs','Utilities':'Werkzeuge','Release notes':'Versionshinweise','Before updating':'Vor dem Update','Having trouble?':'Probleme?','Compatibility':'Kompatibilität','More for this game':'Mehr für dieses Spiel','Featured trainer':'Vorgestellter Trainer','Explore Cheat Hub':'Cheat Hub entdecken','Try demo':'Demo testen','Free':'Kostenlos','Browse by game':'Nach Spiel durchsuchen','Download history':'Downloadverlauf','Mod stats':'Mod-Statistik','Total downloads':'Downloads insgesamt','Steam subscriptions':'Steam-Abonnements','Nexus unique downloads':'Eindeutige Nexus-Downloads','Monthly recap':'Monatsrückblick','Year in review':'Jahresrückblick','Release activity':'Veröffentlichungen','History':'Verlauf','Personal records':'Persönliche Rekorde','Compare mods':'Mods vergleichen','Rising stars':'Aufsteiger','Leaderboards':'Bestenlisten','Update impact':'Auswirkungen von Updates','Community':'Community','Cheat Hub directory':'Cheat Hub-Verzeichnis','Game library':'Spielebibliothek','One Windows trainer for 32 games. Toggle cheats, set your own hotkeys and back up your saves.':'Ein Windows-Trainer für 32 Spiele. Cheats umschalten, eigene Tastenkürzel festlegen und Spielstände sichern.','Back to top ↑':'Nach oben ↑','Save PNG':'PNG speichern','Play recap':'Rückblick starten','Back up your saves and settings. Read the release notes for changes to dependencies or save compatibility.':'Spielstände und Einstellungen sichern. Hinweise zu Abhängigkeiten und Spielständen lesen.'}
 function translate(node){
  if(node.nodeType===3){
   const key=node.data.trim()
   if(Object.hasOwn(labels,key))node.data=node.data.replace(key,labels[key])
  }else if(node.nodeType===1&&!node.matches('script,style,[lang],.notes'))node.childNodes.forEach(translate)
 }
 translate(document.body)
 new MutationObserver(changes=>{for(const r of changes)for(const n of r.addedNodes)translate(n)}).observe(document.body,{subtree:true,childList:true})
 for(const [id,str] of [['query','Spiele, Mods, Funktionen'],['hubquery','Spiele und Cheats suchen']])if($('#'+id))$('#'+id).placeholder=str
 if(feature)feature.placeholder='Funktionen filtern'
}
})
