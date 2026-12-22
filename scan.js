// Compare selected files locally. Persist only opted-in folder handles and opaque cache keys.
function k78Scanner({list,installs,write,refresh,t,read,readable,safe}){
 const host=document.getElementById('detect')
 const native=typeof window.showDirectoryPicker==='function'
 const persistent=native&&'indexedDB' in window
 const mods=new Map(list.map(m=>[m.key,m]))
 const workshop=new Map(list.filter(m=>m.steam).map(m=>[m.steam.split('=').at(-1),m]))
 const $=s=>host.querySelector(s)
 host.innerHTML=`<h2>${t('Find installed mods','Installierte Mods finden')}</h2>
 <p>${t('Choose a game, Workshop or mod manager folder. Files and paths stay in your browser.','Spiel-, Workshop- oder Modmanager-Ordner auswählen. Dateien und Pfade bleiben im Browser.')}</p>
 <div id="dropZone"><button id="pickFolder">${t('Scan folder','Ordner prüfen')}</button></div>
 <input hidden type="file" id="folderInput" webkitdirectory multiple>
 <div id="saved"></div>
 <div class="scanButtons"><button id="again" hidden>${t('Rescan saved folders','Ordner erneut prüfen')}</button><button id="forget" hidden>${t('Forget all','Alle vergessen')}</button><button id="halt" hidden>${t('Stop','Stopp')}</button></div>
 ${persistent?`<label class="opt"><input id="remember" type="checkbox"> ${t('Remember this folder and recheck when I open My library','Diesen Ordner merken und beim Öffnen der Bibliothek erneut prüfen')}</label>`:''}
 <label class="opt"><input type="checkbox" id="scan-backup"> ${t('Back up my library before applying changes','Bibliothek vor Änderungen sichern')}</label>
 <label class="opt"><input type="checkbox" id="deep"> ${t('Recheck files even when size and date match','Auch bei gleicher Größe und gleichem Datum erneut prüfen')}</label>
 <progress id="scanProgress" hidden aria-label="${t('Scan progress','Fortschritt')}"></progress>
 <p id="scanNote" role="status"></p><div id="findings"></div>
 <button id="scan-restore" hidden>${t('Restore pre-scan backup','Letzte Sicherung wiederherstellen')}</button>
 <details id="scanHistory"></details>
 <details><summary>${t('How detection works','So funktioniert die Erkennung')}</summary><p>${t('For Steam choose steamapps/workshop. For MO2 choose the folder containing mods and profiles. Vortex deployment records are read in the game folder. Profile status does not verify what runs in game.','Für Steam steamapps/workshop wählen. Für MO2 den Ordner mit mods und profiles wählen. Vortex-Daten werden im Spielordner gelesen. Der Profilstatus bestätigt keine Aktivierung im Spiel.')}</p>
 <p>${t('Saved folders cache fingerprints by file size and modification date. Rescan all saved folders to spot removals. Each indexed release has a file list. Scan the full mod folder to check it. Settings and shared files are listed separately. Steam revision records alone cannot verify files. The last 12 scans stay here.','Gespeicherte Ordner nutzen Größe und Änderungsdatum für den Cache. Alle Ordner erneut prüfen, um entfernte Mods zu finden. Jede erfasste Version hat eine Dateiliste. Den ganzen Mod-Ordner prüfen. Einstellungen und gemeinsame Dateien werden separat angezeigt. Steam-Daten allein bestätigen keine Dateien. Die letzten 12 Prüfungen bleiben hier.')}</p><p>${t('The browser compares file fingerprints with published versions. An exact match means the identifying file is present. It cannot confirm that a mod is enabled or complete. Steam records show a Workshop revision date. Modified files and older versions may be missed. Scan the actual installation folder, not backups or downloads.','Der Browser vergleicht Datei-Prüfsummen mit veröffentlichten Versionen. Ein Treffer bestätigt die Erkennungsdatei, aber nicht, dass die Mod aktiv oder vollständig ist. Steam meldet das Workshop-Datum. Geänderte Dateien und ältere Versionen können fehlen. Nur den eigentlichen Installationsordner auswählen.')}</p>
 <p>${t('New exact matches are added automatically. Saved versions from other sources and missing mods are kept. Forgetting a folder stops automatic scans. You can also revoke access in browser settings.','Neue eindeutige Treffer werden automatisch hinzugefügt. Andere gespeicherte Versionen und fehlende Mods bleiben erhalten. Ordner vergessen beendet automatische Prüfungen. Zugriffsrechte lassen sich im Browser widerrufen.')}</p></details>`
 const node=(tag,parent,text,cls)=>{
   const el=document.createElement(tag)
   if(text!=null)el.textContent=text
   if(cls)el.className=cls
   parent.append(el)
   return el
 }
 const button=(parent,label,fn)=>{const b=node('button',parent,label);b.onclick=fn;return b}
 const link=(parent,label,url)=>{const a=node('a',parent,label);a.href=url;return a}
 const title=k=>mods.get(k).game+' · '+mods.get(k).title
 const say=msg=>$('#scanNote').textContent=msg
 let folders=[],working=false,cancel=false,lookup
 const drop=$('#dropZone')
 const nativeDrop='DataTransferItem' in window&&'getAsFileSystemHandle' in DataTransferItem.prototype
 if(nativeDrop)node('span',drop,t('or drop folders here','oder Ordner hier ablegen'))
 if(!native&&!('webkitdirectory' in $('#folderInput'))){
   $('#pickFolder').hidden=true
   say(t('Use a desktop browser or add versions manually.','Desktop-Browser verwenden oder Versionen manuell eintragen.'))
 }
 const progress=$('#scanProgress')
 function buttons(){
   $('#again').hidden=$('#forget').hidden=!folders.length
   $('#halt').hidden=!working
   progress.hidden=!working
   for(const e of host.querySelectorAll('button:not(#halt),input'))e.disabled=working
   const box=$('#saved')
   box.replaceChildren()
   for(const folder of folders){
     const line=node('div',box,null,'savedLine')
     node('span',line,folder.handle.name)
     const b=button(line,t('Forget','Vergessen'),()=>forget(folder))
     b.disabled=working
   }
 }
 const labels={
    current:t('Up to date','Aktuell'),update:t('Updates','Updates'),missing:t('Missing','Fehlend'),
    conflict:t('Conflicts','Konflikte'),review:t('Review','Prüfen')
 }
 const historyBox=$('#scanHistory')
 function history(){
   const logs=read('scan-log',[])
   historyBox.replaceChildren()
   node('summary',historyBox,t('Scan history','Scanverlauf')+' · '+logs.length)
   for(const log of logs){
     const entry=node('details',historyBox)
     node('summary',entry,new Date(log.time).toLocaleString()+' · '+log.count+' '+t('results','Ergebnisse'))
     for(const [k,msg] of log.changes)if(mods.has(k))node('p',entry,title(k)+' · '+msg)
     if(!log.changes.length)node('p',entry,t('No changes','Keine Änderungen'))
   }
   if(logs.length)button(historyBox,t('Clear history','Verlauf löschen'),()=>{write('scan-log',[]);write('scan-last',{});history()})
 }
 history()
 const backup=$('#scan-backup')
 backup.checked=read('scan-backup-enabled',true)
 backup.onchange=()=>write('scan-backup-enabled',backup.checked)
 const restore=$('#scan-restore')
 restore.hidden=!read('scan-backup',null)
 restore.onclick=()=>{
   const saved=read('scan-backup',null)
   if(!saved||!confirm(t('Replace installed versions and favorites with the last backup?','Installierte Versionen und Favoriten aus der letzten Sicherung wiederherstellen?')))return
   if(write('installed',saved.installed)&&write('detected',saved.detected)&&write('stars',saved.stars))location.reload()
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
 const secondary=new Set()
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
       for(const [name,size,hash,extras=[],format] of files){
        const variants=format==="packages"?extras:[["",extras]]
        for(const [,rows] of variants)for(const [rel] of rows)secondary.add(rel.split("/").at(-1))
        if(!names.has(name))names.set(name,new Map())
        const sizes=names.get(name)
        if(!sizes.has(size))sizes.set(size,new Map())
        const hashes=sizes.get(size)
        if(!hashes.has(hash))hashes.set(hash,[])
        hashes.get(hash).push({k,v,variants})
       }
     }
   }
   lookup=names
   return names
 }
 async function forget(folder){
   if(working)return
   const keep=folders.filter(f=>folder&&f!==folder)
   try{
     await remember(keep.length?keep:null)
     folders=keep
     buttons()
     $('#findings').replaceChildren()
     say(t('Folder access removed from the scanner.','Ordner aus dem Scanner entfernt.'))
   }catch{say(t('Clear site data to forget folders.','Zum Entfernen der Ordner Websitedaten löschen.'))}
 }
 const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')
 const restricted=name=>!name||skip.test(name)||/^(?:program files(?: \(x86\))?|desktop|documents|[a-z]:\\?)$/i.test(name)
 async function scan(roots,auto=false){
   if(working||!roots.length)return
   working=true;cancel=false;buttons()
   const box=$('#findings')
   box.replaceChildren()
   progress.removeAttribute('value')
   const hits=new Map(),unmatched=[],nextCache=new Map(),checks=[],namesSeen=new Map()
   let seen=0,start=0,total=0,cached=0,bytes=0,skipped=0,denied=0
   function tick(){
     if(cancel)return false
     if(++seen-start>max)throw Error('limit')
     if(seen%250===0)say(t('Searching folders · ','Ordner durchsuchen · ')+seen.toLocaleString())
     return true
   }
   async function hash(f,root,path){
     const id=root.handle?await digest(new TextEncoder().encode(path)):null
     const stamp=f.size+':'+f.lastModified
     const reuse=id&&nextCache.get(root)[id]
     if(reuse?.stamp===stamp)return reuse.hash
     let value=root.cache?.[id]
     if(id&&f.lastModified&&value?.stamp===stamp&&!$('#deep').checked)cached++
     else{
       if(f.size>134217728||(bytes+=f.size)>1073741824)throw Error('size')
       value={stamp,hash:await digest(await f.arrayBuffer())}

     }
     if(id)nextCache.get(root)[id]=value
     return value.hash
   }
   function add(k,record){
      if(!hits.has(k))hits.set(k,[])
      hits.get(k).push(record)
   }
   function manager(root,path){
     const notes=[]
     const parts=path.split('/')
     for(const profile of root.profiles){
       const mod=parts[profile.level]
       if(!mod||parts.slice(0,profile.level).join('/').toLowerCase()!==profile.prefix)continue
       const enabled=profile.state.get(mod.toLowerCase())
       if(enabled!=null)notes.push('MO2 · '+profile.name+' · '+(enabled?t('Enabled','Aktiv'):t('Disabled','Deaktiviert')))
     }
     if(root.deployed.has(path.toLowerCase()))notes.push(t('Vortex · Deployed','Vortex · Bereitgestellt'))
     return notes
   }
   async function inspect(root,{item,path,n,meta}){
     const f=item.getFile?await item.getFile():item
     if(meta){
       if(f.size>16000000)throw Error('large manifest')
       const text=await f.text(),base=path.slice(0,-n.length)
       if(n==='modlist.txt'){
         const parts=base.split('/'),prefix=parts.slice(0,-3).join('/')+'/mods'
         const state=new Map()
         for(const line of text.split(/\r?\n/))if(/^[+-]/.test(line))state.set(line.slice(1).trim().toLowerCase(),line[0]==='+')
         root.profiles.push({prefix:prefix.toLowerCase(),level:prefix.split('/').length,name:parts.at(-2),state})
       }else if(n.startsWith('vortex.deployment')){
         for(const file of JSON.parse(text).files){
           if(typeof file.relPath==='string')root.deployed.add((base+file.relPath.replaceAll('\\','/')).toLowerCase())
         }
       }else{
         const block=text.split(/"WorkshopItemsInstalled"\s*\{/i)[1]?.split(/"WorkshopItemDetails"/i)[0]
         if(!block)return
         for(const [,id,props] of block.matchAll(/"(\d+)"\s*\{([^{}]*)\}/g)){
           const m=workshop.get(id),stamp=Number(/"timeupdated"\s*"(\d{9,10})"/i.exec(props)?.[1])
           if(m&&stamp>0&&stamp<=Date.now()/1000+3600)add(m.key,{root,path,n,steam:true,versions:['Workshop '+stamp]})
         }
       }
       return
     }
     const sizes=lookup.get(n),byHash=sizes.get(f.size)
     const entries=byHash?byHash.get(await hash(f,root,path))||[]:[]
     const keys=new Set(entries.map(o=>o.k))
     if(!entries.length){
       const id=root.cache&&await digest(new TextEncoder().encode(path))
       const previous=root.cache?.[id]?.key
       if(previous&&mods.has(previous)){
         unmatched.push({k:previous,root,path,n,versions:[],modified:true})
         nextCache.get(root)[id]={key:previous}
         return
       }
       const possible=namesSeen.get(n)
       if(possible.size===1&&!/^(main\.lua|mod\.manifest|gothicmod\.json|readme\.txt|manifest\.json|version\.dll|dinput8\.dll|metadata\.xml|descriptor\.mod|mod\.info|cheatmenu\.dll)$/.test(n)){
         unmatched.push({k:[...possible][0],root,path,n,versions:[],modified:true})
       }
       return
     }
     const record={root,path,n,versions:entries.map(o=>o.v),entries}
     if(['sprintjump.dll','sprint jump mcm.esp','enderal - sprint jump mcm.esp'].includes(n)){
       const folder=path.toLowerCase().split('/').slice(0,-1).join('/').replace(/\/skse\/plugins$/,'')
       if(!root.sprint.has(folder))root.sprint.set(folder,{games:new Set(),dll:[]})
       const group=root.sprint.get(folder)
       if(n==='sprintjump.dll')group.dll.push(record)
       else {for(const k of keys)group.games.add(k);record.versions=[];group.esp=record}
     }else if(keys.size===1){
       if(root.handle){
         const id=await digest(new TextEncoder().encode(path))
         nextCache.get(root)[id].key=entries[0].k
       }
       add(entries[0].k,record)
     }
   }
   function collect(root,item,path){
     total++
     const n=item.name.toLowerCase()
     const meta=/^(appworkshop_\d+\.acf|vortex\.deployment(?:\.[^/]+)?\.json)$/.test(n)||n==='modlist.txt'&&/\/profiles\/[^/]+\/modlist\.txt$/i.test(path)
     if(secondary.has(n))root.files.set(path.toLowerCase(),{item,path})
     if(!meta&&!lookup.has(n))return
     if(n==='readme.txt'&&!/da2 (community patch|restored content)\/readme.txt$/i.test(path))return
     checks.push([root,{item,path,n,meta}])
   }
   async function walk(root,folder,path,depth){
     if(depth>14){skipped++;return}
     try{
       for await(const entry of folder.values()){
         if(!tick())return
         const full=path+'/'+entry.name
         if(entry.kind==='file')collect(root,entry,full)
         else if(!skip.test(entry.name))await walk(root,entry,full,depth+1)
       }
     }catch(e){if(e.message==='limit')throw e;skipped++}
   }
   try{
     say(t('Searching folders…','Ordner durchsuchen…'))
     await database()
     for(const [n,sizes] of lookup){
       const owners=new Set()
       for(const hashes of sizes.values())for(const entries of hashes.values())for(const e of entries)owners.add(e.k)
       namesSeen.set(n,owners)
     }
     for(const root of roots){
       nextCache.set(root,{})
       root.files=new Map();root.profiles=[];root.deployed=new Set();root.sprint=new Map()
       start=seen
       if(root.handle){
         if(root.handle.queryPermission&&await root.handle.queryPermission({mode:'read'})!=='granted'){denied++;continue}
         await walk(root,root.handle,root.handle.name,0)
       }else for(const f of root.input){
         if(!tick())break
         const path=f.webkitRelativePath||f.name,parts=path.split('/').slice(0,-1)
         if(!restricted(parts[0])&&!parts.some(p=>skip.test(p)))collect(root,f,path)
         if(seen%500===0)await new Promise(ok=>setTimeout(ok,0))
       }

     }
     if(denied===roots.length){say(t('Rescan to allow access to saved folders.','Erneut prüfen, um Zugriff zu erlauben.'));return}
     progress.max=checks.length||1;progress.value=0
     for(const [root,file] of checks){
       if(cancel)break
       say(total.toLocaleString()+t(' files · Checking ',' Dateien · Prüfe ')+(progress.value+1)+' / '+checks.length)
       try{await inspect(root,file)}catch{skipped++}
       progress.value++
     }
     for(const root of roots)for(const {games,dll,esp} of root.sprint.values()){
       for(const k of games){
         const versions=dll.flatMap(r=>r.entries.filter(o=>o.k===k).map(o=>o.v))
         add(k,{...esp,versions:games.size===1?versions:[],paired:dll.map(r=>r.path)})
       }
     }
     for(const record of unmatched)add(record.k,record)
     // A shared marker can be resolved by a second marker from the same package.
     const checkedPackages=new Set()
     const requests=new Map()
     function resolve(rec,base,rel){
       const folder=rec.path.split('/').slice(0,-1)
       const expected=base.split('/')
       const parts=rel.split('/')
       while(parts[0]==='..'){
         if(folder.length<2||folder.pop().toLowerCase()!==expected.pop())return null
         parts.shift()
       }
       if(parts.includes('..'))return null
       return folder.concat(parts).join('/')
     }
     async function compare(rec,base,files){
       const result={checked:[],missing:[],edited:[],other:[],unknown:[],total:files.length+1}
       for(const [rel,size,expected,optional] of files){
         if(cancel)break
         const full=resolve(rec,base,rel)
         if(!full){result.unknown.push(rel);continue}
         const file=rec.root.files.get(full.toLowerCase())
         if(!file){
           if(skipped)result.unknown.push(full)
           else if(optional)result.other.push(t('Absent · ','Nicht vorhanden · ')+full)
           else result.missing.push(full)
           continue
         }
         try{
           const f=file.item.getFile?await file.item.getFile():file.item
           if(f.size===size&&size>134217728){result.unknown.push(file.path);continue}
           if(f.size===size&&!requests.has(file))requests.set(file,hash(f,rec.root,file.path))
           if(f.size===size&&await requests.get(file)===expected)result.checked.push(file.path)
           else if(optional)result.other.push(t('Changed · ','Geändert · ')+file.path)
           else result.edited.push(file.path)
         }catch{skipped++;result.unknown.push(file.path)}
       }
       return result
     }
     progress.removeAttribute('value')
     for(const [key,records] of hits){
       const matches=records.filter(r=>!r.steam&&!r.modified)
       const versions=matches[0]?.versions.filter(v=>matches.every(r=>r.versions.includes(v)))||[]
       for(const rec of records){
         if(cancel)break
         rec.notes=manager(rec.root,rec.path)
         rec.missing=[];rec.edited=[];rec.checked=[];rec.other=[];rec.unknown=[]
         if(!rec.entries)continue
         const entries=rec.entries.filter(e=>e.k===key&&(versions.length===1?versions:rec.versions).includes(e.v))
         if(entries.length!==1)continue
         const {variants,v}=entries[0]
         const id=roots.indexOf(rec.root)+'/'+key+'/'+v+'/'+rec.path.toLowerCase()
         if(checkedPackages.has(id))continue
         say(t('Checking package · ','Paket prüfen · ')+title(key))
         const candidates=[]
         for(const [base,files] of variants){
           if(cancel)break
           const result=await compare(rec,base,files)
           candidates.push(result)
           if(result.checked.length===files.length)break
         }
         if(!candidates.length)continue
         // Prefer the layout with the most verified files, then the fewest differences.
         candidates.sort((a,b)=>b.checked.length-a.checked.length||a.total-b.total)
         Object.assign(rec,candidates[0])
         for(const path of rec.checked)checkedPackages.add(roots.indexOf(rec.root)+'/'+key+'/'+v+'/'+path.toLowerCase())
       }
     }
     if(cancel){say(t('Stopped. No changes saved.','Gestoppt. Nichts gespeichert.'));return}
     const complete=!skipped&&!denied
     const allSaved=folders.length&&folders.every(f=>roots.includes(f))
     const missing=new Set()
     if(complete&&allSaved)for(const folder of folders)for(const k of folder.known||[]){
       if(!hits.has(k)&&mods.has(k)&&installs[k]&&read('detected',{})[k]===installs[k])missing.add(k)
     }
     const tracked=read('detected',{})
     let changed=0,backed=false
     function save(k,v){
       const now=read('detected',{})
       if(installs[k]!==read('installed',{})[k])return false
       if(!backed&&backup.checked){
         if(!write('scan-backup',{installed:{...installs},detected:now,stars:read('stars',[])}))return false
         backed=true;restore.hidden=false
       }
       const next={...installs},autoSaved={...now}
       if(v){next[k]=v;autoSaved[k]=v}else{delete next[k];delete autoSaved[k]}
       if(!write('installed',next)||!write('detected',autoSaved))return false
       if(v){installs[k]=v;tracked[k]=v}else{delete installs[k];delete tracked[k]}
       refresh()
       return true
     }
     const totals=Object.fromEntries(Object.keys(labels).map(k=>[k,0]))
     const summary=node('div',box,null,'scanTotals')
     const report=['K78 · '+total+(total===1?' file · ':' files · ')+skipped+' skipped · '+denied+' inaccessible folders']
     const last=read('scan-last',{}),changes=[]
     const rememberResult=(k,value)=>{
       if(last[k]!==value)changes.push([k,(last[k]?last[k]+' → ':'')+value])
       last[k]=value
     }
     for(const k of new Set([...hits.keys(),...missing])){
       const m=mods.get(k),records=hits.get(k)||[]
       const steam=records.filter(r=>r.steam),local=records.filter(r=>!r.steam&&!r.modified)
       const use=steam.length&&(!local.length||(!m.nexus&&!m.repo))?steam:local
       const common=use.length?[...new Set(use[0].versions)].filter(v=>use.every(r=>r.versions.includes(v))):[]
       const v=common.length===1?common[0]:null
       const duplicate=records.some((r,i)=>records.slice(0,i).some(other=>other.n===r.n||other.steam&&r.steam))
       const modified=records.some(r=>r.modified||r.edited.length)
       const incomplete=records.some(r=>r.missing.length)
       const partial=records.some(r=>r.unknown.length)
       const packages=records.filter(r=>r.total)
       const latest=v?.startsWith('Workshop ')?(m.steamUpdated?'Workshop '+m.steamUpdated:null):m.version
       const outdated=v&&latest&&latest!=='Workshop'&&latest.localeCompare(v,'en',{numeric:true})>0
       let category='review'
       if(missing.has(k)||incomplete)category='missing'
       else if(duplicate||(!v&&!modified))category='conflict'
       else if(partial)category='review'
       else if(!modified&&outdated)category='update'
       else if(!modified&&v&&latest===v)category='current'
       totals[category]++
       const issues=[]
       if(missing.has(k))issues.push(t('No longer found','Nicht mehr gefunden'))
       if(partial)issues.push(t('Partial check','Teilprüfung'))
       if(incomplete)issues.push(t('Missing package files','Paketdateien fehlen'))
       if(duplicate)issues.push(t('Multiple copies','Mehrere Kopien'))
       if(modified)issues.push(t('Modified or unknown build','Verändert oder unbekannte Version'))
       if(!v&&use.length)issues.push(t('Conflicting or shared files. Review manually.','Mehrdeutige Dateien. Bitte manuell prüfen.'))
       const desc=[v?readable(v):'',...issues,outdated||!issues.length?labels[category]:''].filter(Boolean).join(' · ')
       rememberResult(k,desc)
       const stats=packages.map(r=>(r.checked.length+1)+'/'+r.total).join(', ')
       report.push(k+' | '+desc+' | '+(stats||'unverified'))
       const row=node('details',box,null,'healthRow scan-'+category)
       const head=node('summary',row)
       node('span',head,title(k))
       node('span',head,desc)
       const body=node('div',row,null,'evidence')
       if(!packages.length)node('p',body,t('No package verified. Scan the installed files to check this release.','Kein Paket geprüft. Installierte Dateien auswählen.'))
       for(const rec of records){
         if(rec.total)node('p',body,(rec.checked.length+1)+' / '+rec.total+t(' package files match SHA-256',' Paketdateien stimmen mit SHA-256 überein'))
         node('code',body,rec.path)
         if(rec.versions.length)node('small',body,[...new Set(rec.versions)].map(readable).join(' / '))
         for(const msg of rec.notes)node('p',body,msg)
         function paths(label,items){
           if(!items.length)return
           const section=node('details',body)
           node('summary',section,label+' · '+items.length)
           for(const path of items)node('code',section,path)
         }
         paths(t('Matching files','Übereinstimmende Dateien'),rec.checked)
         paths(t('Settings, documentation or shared files differ','Abweichende Einstellungen, Dokumentation oder gemeinsame Dateien'),rec.other)
         paths(t('Outside folder or unreadable','Außerhalb des Ordners oder nicht lesbar'),rec.unknown)
         for(const path of rec.missing)node('code',body,t('Missing · ','Fehlt · ')+path,'problem')
         for(const path of rec.edited)node('code',body,t('Changed · ','Geändert · ')+path,'problem')
       }
       if(partial)node('p',body,t('Scan the parent mod folder. Files above 128 MiB or beyond the 1 GiB scan limit remain unverified.','Übergeordneten Mod-Ordner prüfen. Dateien über 128 MiB oder jenseits der Prüfgrenze von 1 GiB bleiben ungeprüft.'))
       if(incomplete)node('p',body,t('Reinstall the matching release with its folder structure intact. Check the missing paths above.','Die passende Version mit vollständiger Ordnerstruktur installieren. Fehlende Pfade oben prüfen.'))
       if(duplicate||!v&&use.length)node('p',body,t('Check which copy your profile loads. Keep one version active and rescan its folder.','Prüfe, welche Kopie das Profil lädt. Nur eine Version aktiv lassen und deren Ordner prüfen.'))
       if(modified)node('p',body,t('Back up your edits. Compare with the original download before replacing files.','Eigene Änderungen sichern. Vor dem Ersetzen mit dem Original vergleichen.'))
       if(missing.has(k))node('p',body,t('Check whether the mod moved. Removing the library entry leaves your files untouched.','Wurde die Mod verschoben? Das Entfernen aus der Bibliothek ändert keine Dateien.'))
       const actions=node('div',body,null,'scanButtons')
       link(actions,t('Mod details','Mod-Details'),k+'.html')
       const url=v?.startsWith('Workshop ')?m.steam:(m.nexus&&m.nexus+'?tab=files')||m.steam||(m.repo&&'https://github.com/Kandro78/'+m.repo+'/releases/latest')
       if(url&&(outdated||incomplete||modified)){
         const action=link(head,outdated?t('Update','Update')+' '+readable(latest):t('Download','Download'),url)
         action.target='_blank';action.rel='noopener noreferrer'
       }
       if(missing.has(k)){
         const b=button(actions,t('Remove from library','Aus Bibliothek entfernen'),()=>{
           if(installs[k]&&installs[k]===read('detected',{})[k]&&confirm(t('Remove this entry from your library?','Eintrag aus der Bibliothek entfernen?'))&&save(k,null))b.remove()
         })
       }else if(v&&installs[k]!==v){
         if(duplicate||modified||installs[k]&&installs[k]!==tracked[k]||!complete){
           const b=button(actions,t('Use detected version','Erkannte Version übernehmen'),()=>{if(save(k,v))b.remove()})
         }else if(save(k,v))changed++
       }
     }
     for(const [k,count] of Object.entries(totals)){
       const cell=node('div',summary,null,'scan-'+k)
       node('strong',cell,count);node('span',cell,labels[k])
     }
     const copy=button(box,t('Copy diagnostic report','Diagnose kopieren'),async()=>{
       const text=report.join('\n')
       try{await navigator.clipboard.writeText(text);copy.textContent=t('Copied','Kopiert')}
       catch{const out=node('textarea',box);out.readOnly=true;out.value=text;out.select()}
     })
     node('small',box,t(' Only mod IDs, versions, results and counts.',' Nur Mod-IDs, Versionen, Ergebnisse und Zahlen.'))
     const count=hits.size+missing.size
     write('scan-last',last)
     write('scan-log',[{time:Date.now(),count,changes},...read('scan-log',[])].slice(0,12))
     history()
     let warning=''
     if(complete&&roots.some(r=>folders.includes(r))){
       for(const root of roots)if(folders.includes(root)){
         root.cache=nextCache.get(root)
         const keys=[...hits].filter(([,rs])=>rs.some(r=>r.root===root&&(!r.modified||root.known?.includes(k)))).map(([k])=>k)
         root.known=[...new Set([...keys,...(root.known||[]).filter(k=>installs[k]&&!hits.has(k))])]
       }
       try{await remember(folders.map(({handle,cache,known})=>({handle,cache,known})))}catch{warning=t(' · Could not save scan cache',' · Cache nicht gespeichert')}
     }
     say((hits.size?t('Matches: ','Treffer: ')+hits.size:t('No exact match.','Kein eindeutiger Treffer.'))+t(' · Saved: ',' · Gespeichert: ')+changed+
       ' · '+total.toLocaleString()+(total===1?t(' file',' Datei'):t(' files',' Dateien'))+' · '+cached+t(' cached',' aus Cache')+
       (skipped||denied?t(' · Partial scan. Check folder permissions.',' · Unvollständig. Ordnerrechte prüfen.'):'')+
       (auto?t(' · Automatic rescan',' · Automatische Prüfung'):'')+warning)
   }catch(e){say(e.message==='limit'?t('Folder too large. Choose a smaller mod folder.','Ordner zu groß. Bitte kleineren Ordner auswählen.'):t('Could not scan. Check folder permissions and reload.','Prüfung fehlgeschlagen. Berechtigungen prüfen und neu laden.'))}
   finally{
     for(const root of roots)for(const key of ['files','profiles','deployed','sprint'])delete root[key]
     working=false;buttons()
   }
 }
 $('#halt').onclick=()=>{cancel=true}
 async function select(handles){
   if(working)return
   if(!handles.length||handles.some(h=>h.kind!=='directory'||restricted(h.name))){
     say(t('Select game or mod folders only.','Nur Spiel- oder Mod-Ordner auswählen.'));return
   }
   const selected=[]
   for(const handle of handles){
     let match
     for(const root of [...folders,...selected])if(await handle.isSameEntry(root.handle)){match=root;break}
     if(!selected.includes(match))selected.push(match||{handle})
   }
   if($('#remember')?.checked){
     const next=[...new Set([...folders,...selected])]
     try{await remember(next);folders=next}
     catch{say(t('Could not remember folders. Uncheck Remember and try again.','Speichern fehlgeschlagen. Ohne Speichern erneut versuchen.'));return}
   }
   await scan(selected.every(r=>folders.includes(r))?folders:selected)
 }
 $('#pickFolder').onclick=async()=>{
   if(!native){$('#folderInput').click();return}
   try{await select([await window.showDirectoryPicker({mode:'read',id:'k78mods'})])}
   catch(e){if(e.name!=='AbortError')say(t('Folder access declined.','Kein Zugriff.'))}
 }
 if(nativeDrop){
   drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')}
   drop.ondragleave=()=>drop.classList.remove('over')
   drop.ondrop=async e=>{
     e.preventDefault();drop.classList.remove('over')
     try{await select(await Promise.all([...e.dataTransfer.items].filter(i=>i.kind==='file').map(i=>i.getAsFileSystemHandle())))}
     catch{say(t('Use Scan folder to select a directory.','Bitte Ordner über die Schaltfläche auswählen.'))}
   }
 }
 $('#folderInput').onchange=async e=>{if(e.target.files.length)await scan([{input:e.target.files}]);e.target.value=''}
 $('#forget').onclick=()=>forget()
 $('#again').onclick=async()=>{
   await Promise.allSettled(folders.map(r=>r.handle.requestPermission({mode:'read'})))
   await scan(folders)
 }
 buttons()
 if(persistent)remember().then(async saved=>{
   if(!saved||working)return
   folders=Array.isArray(saved)?saved:[{handle:saved}]
   buttons()
   await scan(folders,true)
 }).catch(()=>{})
}
