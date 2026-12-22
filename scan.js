// Read only files with a known release name and size, plus Steam's installed item records.
function k78Scanner({list,installs,write,refresh,t,esc,safe}){
 const host=document.getElementById('detect')
 const native=typeof window.showDirectoryPicker==='function'
 const persistent=native&&'indexedDB' in window
 const mods=new Map(list.map(m=>[m.key,m]))
 const workshop=new Map(list.filter(m=>m.steam).map(m=>[m.steam.split('=').at(-1),m]))
 const $=s=>host.querySelector(s)
 host.innerHTML=`<h2>${t('Find installed mods','Installierte Mods finden')}</h2>
 <p>${t('Select a game, Mods, Workshop or mod manager folder. K78 checks known files here in your browser. No files or paths are sent to the website.','Spiel-, Mods-, Workshop- oder Modmanager-Ordner auswählen. K78 prüft bekannte Dateien lokal im Browser. Dateien und Pfade werden nicht an die Website gesendet.')}</p>
 <p>${t('For Steam versions, select the steamapps/workshop folder containing the appworkshop files.','Für Steam-Versionen den Ordner steamapps/workshop mit den appworkshop-Dateien auswählen.')}</p>
 <div class="scanButtons"><button id="pickFolder">${t('Scan folder','Ordner prüfen')}</button><button id="again" hidden>${t('Rescan saved folder','Gespeicherten Ordner prüfen')}</button><button id="forget" hidden>${t('Forget folder','Ordner vergessen')}</button><button id="halt" hidden>${t('Stop','Stopp')}</button></div>
 <input hidden type="file" id="folderInput" webkitdirectory multiple>
 ${persistent?`<label class="opt"><input id="remember" type="checkbox"> ${t('Remember this folder and recheck when I open My library','Diesen Ordner merken und beim Öffnen der Bibliothek erneut prüfen')}</label>`:''}
 <p id="scanNote" role="status"></p><div id="findings"></div>
 <details><summary>${t('How detection works','So funktioniert die Erkennung')}</summary><p>${t('The browser compares file fingerprints with published versions. An exact match means the identifying file is present. It cannot confirm that a mod is enabled or complete. Steam records show a Workshop revision date. Modified files and older versions may be missed. Scan the actual installation folder, not backups or downloads.','Der Browser vergleicht Datei-Prüfsummen mit veröffentlichten Versionen. Ein Treffer bestätigt die Erkennungsdatei, aber nicht, dass die Mod aktiv oder vollständig ist. Steam meldet das Workshop-Datum. Geänderte Dateien und ältere Versionen können fehlen. Nur den eigentlichen Installationsordner auswählen.')}</p>
 <p>${t('New exact matches are added automatically. Saved versions from other sources and missing mods are kept. Forgetting a folder stops automatic scans. You can also revoke access in browser settings.','Neue eindeutige Treffer werden automatisch hinzugefügt. Andere gespeicherte Versionen und fehlende Mods bleiben erhalten. Ordner vergessen beendet automatische Prüfungen. Zugriffsrechte lassen sich im Browser widerrufen.')}</p></details>`
 const say=msg=>{$('#scanNote').textContent=msg}
 let handle=null,working=false,cancel=false,lookup
 if(!native&&!('webkitdirectory' in $('#folderInput'))){
   $('#pickFolder').hidden=true
   say(t('This browser does not support folder access. Use a desktop browser or add versions manually.','Dieser Browser unterstützt keine Ordnerauswahl. Bitte einen Desktop-Browser verwenden oder Versionen manuell eintragen.'))
 }
 const buttons=()=>{
   $('#again').hidden=$('#forget').hidden=!handle
   $('#halt').hidden=!working
   for(const e of host.querySelectorAll('button:not(#halt),#remember'))e.disabled=working
 }
 // A handle stays in this browser only when explicitly selected for future checks.
 async function remember(value){
   const db=await new Promise((ok,fail)=>{
     const req=indexedDB.open('k78-folder',1)
     req.onupgradeneeded=()=>req.result.createObjectStore('permission')
     req.onsuccess=()=>ok(req.result)
     req.onerror=()=>fail(req.error)
   })
   try{
    return await new Promise((ok,fail)=>{
     const tx=db.transaction('permission',value===undefined?'readonly':'readwrite'),store=tx.objectStore('permission')
     const req=value===undefined?store.get('folder'):value===null?store.delete('folder'):store.put(value,'folder')
     tx.oncomplete=()=>ok(req.result)
     tx.onabort=()=>fail(tx.error)
    })
   }finally{db.close()}
 }
 const skip=/^(?:\.git|\.svn|node_modules|windows|programdata|appdata|users|saves?|savegames?|screenshots?|backups?|downloads?|temp|cache|trash|recycle\.bin|\$recycle\.bin|system volume information|crashdumps|logs?|__pycache__|.*[._ -]backup(?:s|[._ -].*)?)$/i
 const max=120000
 async function database(){
   if(lookup)return lookup
   const response=await fetch('signatures.json',{credentials:'omit'})
   if(!response.ok)throw Error('catalog')
   const db=await response.json(),names=new Map()
   for(const [k,versions] of Object.entries(db)){
     if(!mods.has(k))continue
     for(const [v,files] of Object.entries(versions)){
       if(!safe(v))continue
       for(const [name,size,hash] of files){
        if(!names.has(name))names.set(name,new Map())
        const sizes=names.get(name)
        if(!sizes.has(size))sizes.set(size,new Map())
        const hashes=sizes.get(size)
        if(!hashes.has(hash))hashes.set(hash,[])
        hashes.get(hash).push({k,v})
       }
     }
   }
   lookup=names
   return names
 }
 async function scan(dir,files,auto=false){
  if(working)return
  working=true;cancel=false;buttons()
  $('#findings').replaceChildren()
  say(t('Checking local files…','Lokale Dateien werden geprüft…'))
  let seen=0,skipped=0,bytes=0
  const hits=new Map(),steam=new Map(),sprint=new Map()
  try{
   const names=await database()
   const found=(k,versions)=>{
    if(!hits.has(k))hits.set(k,[])
    hits.get(k).push(new Set(versions))
   }
   function acf(text){
    const block=text.split(/"WorkshopItemsInstalled"\s*\{/i)[1]?.split(/"WorkshopItemDetails"/i)[0]
    if(!block)return
    for(const [,id,props] of block.matchAll(/"(\d+)"\s*\{([^{}]*)\}/g)){
     const m=workshop.get(id)
     const stamp=Number(/"timeupdated"\s*"(\d{9,10})"/i.exec(props)?.[1])
     if(m&&stamp>0&&stamp<=Date.now()/1000+3600)steam.set(m.key,'Workshop '+stamp)
    }
   }
   async function file(item,path){
     const n=item.name.toLowerCase(),isSteam=/^appworkshop_\d+\.acf$/.test(n)
     if(!names.has(n)&&!isSteam)return
     if(n==='readme.txt'&&!/da2 (community patch|restored content)$/i.test(path))return
     try{
      const f=item.getFile?await item.getFile():item
      if(isSteam){if(f.size<=5000000)acf(await f.text());return}
      const byHash=names.get(n).get(f.size)
      if(!byHash)return
      bytes+=f.size
      if(bytes>536870912||f.size>67108864){skipped++;return}
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')
      const entries=byHash.get(hash)||[],unique=new Set(entries.map(o=>o.k))
      if(entries.length&&['sprintjump.dll','sprint jump mcm.esp','enderal - sprint jump mcm.esp'].includes(n)){
       const folder=path.toLowerCase().replace(/\/skse\/plugins$/,'')
       if(!sprint.has(folder))sprint.set(folder,{games:new Set(),dll:[]})
       const group=sprint.get(folder)
       if(n==='sprintjump.dll')group.dll=entries
       else for(const entry of entries)group.games.add(entry.k)
      }else if(unique.size===1)found(entries[0].k,entries.map(o=>o.v))
     }catch{skipped++}
   }
   const tick=()=>{
     if(++seen%500===0)say(t('Checking entries: ','Geprüfte Einträge: ')+seen.toLocaleString())
     return !cancel&&seen<=max
   }
   async function walk(folder,path,depth){
    if(depth>14){skipped++;return}
    try{
      for await(const entry of folder.values()){
       if(!tick())return
       if(entry.kind==='file')await file(entry,path)
       else if(!skip.test(entry.name))await walk(entry,path+'/'+entry.name,depth+1)
      }
    }catch{skipped++}
   }
   if(dir)await walk(dir,dir.name,0)
   else for(const f of files){
     if(!tick())break
     const parts=f.webkitRelativePath.split('/').slice(0,-1)
     if(!parts.some(p=>skip.test(p)))await file(f,parts.join('/'))
     if(seen%500===0)await new Promise(ok=>setTimeout(ok,0))
   }
   if(cancel){say(t('Stopped. No changes saved.','Gestoppt. Nichts gespeichert.'));return}
   if(seen>max){say(t('Folder too large. Choose a smaller mod folder.','Ordner zu groß. Bitte einen kleineren Mod-Ordner wählen.'));return}
   for(const {games,dll} of sprint.values()){
    // Both editions can ship byte-identical DLLs. Only pair within the same Data folder.
    for(const k of games)found(k,games.size===1?dll.filter(o=>o.k===k).map(o=>o.v):[])
   }
   const tracked=JSON.parse(localStorage.getItem('k78-detected')||'{}')
   let changed=0
   function apply(k,v){
     installs[k]=v;tracked[k]=v
     if(write('installed',installs)){write('detected',tracked);refresh();return true}
     return false
   }
   for(const k of new Set([...hits.keys(),...steam.keys()])){
     const m=mods.get(k),matches=hits.get(k)||[]
     // Prefer the installed revision over a potentially outdated ZIP match for Workshop-only mods.
     const workshopOnly=steam.has(k)&&!m.nexus&&!m.repo
     const common=!workshopOnly&&matches.length?[...matches[0]].filter(v=>matches.every(group=>group.has(v))):[steam.get(k)]
     const v=common.length===1?common[0]:null
     const item=document.createElement('div')
     item.className='matchRow'
     const a=document.createElement('a');a.href=k+'.html';a.textContent=m.game+' · '+m.title
     const note=document.createElement('span')
     item.append(a,note)
     if(!v)note.textContent=t('Conflicting or shared files. Review manually.','Mehrdeutige Dateien. Bitte manuell prüfen.')
     else{
      const label=v.startsWith('Workshop ')?'Workshop '+new Date(Number(v.split(' ')[1])*1000).toISOString().slice(0,10):v
      note.textContent=label
      const old=installs[k],manual=old&&old!==tracked[k]
      if(old!==v&&manual){
       const b=document.createElement('button')
       b.textContent=t('Use detected version','Erkannte Version übernehmen')
       b.onclick=()=>{if(apply(k,v))b.remove()}
       item.append(b)
      }else if(old!==v&&apply(k,v))changed++
     }
     $('#findings').append(item)
   }
   const count=$('#findings').childElementCount
   say((count?t('Matches: ','Treffer: ')+count+t(' · Saved: ',' · Gespeichert: ')+changed:t('No exact match. Try a specific mod folder or add the version manually.','Kein eindeutiger Treffer. Mod-Ordner wählen oder Version manuell eintragen.'))+(skipped?t(' · Some entries could not be read.',' · Einige Einträge waren nicht lesbar.'):'')+(auto?t(' · Automatic rescan',' · Automatische Prüfung'):''))
  }catch{say(t('Could not scan. Check browser permissions and refresh the page.','Prüfung fehlgeschlagen. Berechtigungen prüfen und Seite neu laden.'))}
  finally{working=false;buttons()}
 }
 $('#halt').onclick=()=>{cancel=true}
 $('#pickFolder').onclick=async()=>{
  if(!native){$('#folderInput').click();return}
  try{
    const selected=await window.showDirectoryPicker({mode:'read',id:'k78mods'})
    if(!selected.name||skip.test(selected.name)||/^(?:program files(?: \(x86\))?|desktop|documents|[a-z]:\\?)$/i.test(selected.name)){
     say(t('Select a game folder, not a whole drive or personal folder.','Bitte einen Spielordner auswählen.'));return
    }
    let failed=false
    if($('#remember')?.checked){
      try{await remember(selected);handle=selected}catch{failed=true}
    }
    await scan(selected)
    if(failed)say($('#scanNote').textContent+t(' · Folder not saved.',' · Ordner nicht gespeichert.'))
  }catch(e){if(e.name!=='AbortError')say(t('Folder access declined. Try a different folder.','Kein Zugriff. Anderen Ordner auswählen.'))}
 }
 $('#folderInput').onchange=async e=>{if(e.target.files.length)await scan(null,e.target.files);e.target.value=''}
 $('#forget').onclick=async()=>{
   try{await remember(null);handle=null;buttons();say(t('Saved folder forgotten.','Gespeicherter Ordner gelöscht.'))}
   catch{say(t('Clear site data in your browser to forget the folder.','Zum Entfernen die Websitedaten im Browser löschen.'))}
 }
 $('#again').onclick=async()=>{
   try{if(await handle.requestPermission({mode:'read'})==='granted'){await scan(handle);return}}catch{}
   say(t('Re-select the folder to grant access.','Ordner erneut auswählen, um Zugriff zu erlauben.'))
 }
 if(persistent)remember().then(async saved=>{
   if(!saved||working)return
   handle=saved;buttons()
   if(await handle.queryPermission({mode:'read'})==='granted')await scan(handle,null,true)
   else say(t('Rescan to allow access to the remembered folder.','Für den Zugriff erneut prüfen.'))
 }).catch(()=>{})
}
