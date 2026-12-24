// Name, background, panel, primary, highlight, artwork hue, particle motion.
(()=>{
const palettes=[
  ["Violet","140e20","271936","ab62f3","ffd166",286,"rise"],
  ["Ember","0b0d12","181c25","ff364a","62e8d5",0,"rise"],
  ["Abyss","061621","0c2634","20aac3","ff9678",188,"bubble"],
  ["Venom","091407","142811","65d94a","f472d0",107,"bubble"],
  ["Frost","081621","112b40","8edfff","ffb878",202,"snow"],
  ["Inferno","190d06","341a0e","ff7518","55bfff",35,"rise"],
  ["Sakura","1b0e19","371e30","f58db8","72e8c1",329,"petal"],
  ["Midas","181207","302510","e9b949","b598ff",52,"spark"],
  ["Blood Moon","150408","310a16","b51236","d8e1ed",349,"rise"],
  ["Eldritch","041512","0c2b25","19b88a","f19a91",157,"bubble"],
  ["Monochrome","101012","252528","d4d4d8","ffffff",0,"snow"],
  ["Nebula","090b22","191f46","5364ff","ffb38a",246,"spark"],
  ["Obsidian","000000","101010","55545a","e6cea0",0,"spark"],
  ["Halloween","130921","30183d","ff862e","adf77b",25,"rise"],
  ["Christmas","051810","103324","45bb83","ff958c",150,"snow"],
  ["New Year","090e29","1a244b","85acff","ffda76",223,"spark"]
].map(([name,bg,panel,primary,accent,hue,motion])=>({
 name,id:name.toLowerCase().replaceAll(' ','-'),bg:'#'+bg,panel:'#'+panel,primary:'#'+primary,accent:'#'+accent,hue,motion
}))
const root=document.documentElement
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('k78-'+key))??fallback}catch{return fallback}}
const save=(key,value)=>{try{localStorage.setItem('k78-'+key,JSON.stringify(value))}catch{if(note)note.textContent=t('Storage unavailable','Speicher nicht verfügbar')}}
const t=(en,de)=>read('language','en')==='de'?de:en
const find=id=>palettes.find(p=>p.id===id)
const saved=read('theme-favorites',[])
const favorites=new Set(Array.isArray(saved)?saved.filter(find):[])
let chosen=find(read('theme','violet'))||palettes[0]
let mode=read('theme-mode','manual')
if(!['manual','random','clock','season'].includes(mode))mode='manual'
let active,note,picker,select,trigger,grid,showFavorites=false
function randomPick(fresh){
 const pool=palettes.filter(p=>!favorites.size||favorites.has(p.id))
 let cached
 try{cached=sessionStorage.getItem('k78-visit-theme')}catch{}
 if(!fresh&&pool.some(p=>p.id===cached))return find(cached)
 const options=pool.filter(p=>p!==active)
 const p=options.length?options[Math.floor(Math.random()*options.length)]:pool[0]
 try{sessionStorage.setItem('k78-visit-theme',p.id)}catch{}
 return p
}
function current(fresh){
 const d=new Date(),date=(d.getMonth()+1)*100+d.getDate(),hour=d.getHours()
 if(mode==='random')return randomPick(fresh)
 if(mode==='clock')return find(hour<6?'nebula':hour<12?'frost':hour<18?'abyss':hour<22?'ember':'violet')
 if(mode==='season'){
  if(date>=1020&&date<=1031)return find('halloween')
  if(date>=1215&&date<=1226)return find('christmas')
  if(date>=1227||date<=103)return find('new-year')
 }
 return chosen
}
function apply(p){
 active=p
 root.dataset.theme=p.id
 root.dataset.motion=p.motion
 const vars={'--bg':p.bg,'--surface':p.panel,'--red':p.primary,'--complement':p.accent,
 '--complement-hover':p.id==='violet'?'#ffe3a1':'color-mix(in srgb,'+p.accent+' 68%,white)',
 '--art':p.id==='monochrome'?'grayscale(1)':p.id==='obsidian'?'grayscale(1) brightness(.53)':'hue-rotate('+p.hue+'deg)',
 '--light':p.primary,'--eye':p.accent}
 if(palettes.indexOf(p)>2){
  vars['--accent']='color-mix(in srgb,'+p.primary+' 60%,white)'
  vars['--edge']='color-mix(in srgb,'+p.primary+' 30%,'+p.panel+')'
 }
 for(const key of ['--accent','--edge'])root.style.removeProperty(key)
 for(const [key,value] of Object.entries(vars))root.style.setProperty(key,value)
 const meta=document.querySelector('meta[name=theme-color]')
 if(meta)meta.content=p.bg
 window.dispatchEvent(new CustomEvent('k78palette',{detail:p}))
 if(trigger){
  trigger.textContent=t('Theme','Design')+' · '+p.name
  trigger.setAttribute('aria-haspopup','dialog')
  select.value=mode
  note.textContent=({manual:t('Pick a theme or star your favorites.','Design wählen oder Favoriten markieren.'),
   random:t('Each new tab picks from starred themes, or all if none are starred.','Jeder neue Tab wählt aus den Favoriten oder allen Designs.'),
   clock:'00 Nebula · 06 Frost · 12 Abyss · 18 Ember · 22 Violet',
   season:t('Oct 20-31 · Dec 15-26 · Dec 27-Jan 3. Otherwise ','20.-31. Okt. · 15.-26. Dez. · 27. Dez.-3. Jan. Sonst ')+chosen.name})[mode]
  for(const b of grid.querySelectorAll('[data-palette]'))b.setAttribute('aria-pressed',String(b.dataset.palette===p.id))
 }
}
apply(current(false))
function update(){if(mode==='clock'||mode==='season'){const p=current(false);if(p!==active)apply(p)}}
setInterval(update,30000)
document.addEventListener('visibilitychange',update)
document.addEventListener('DOMContentLoaded',()=>{
 trigger=document.querySelector('#theme,#privateTheme')
 if(!trigger)return
 const style=document.createElement('style')
 style.textContent=`
 html[data-theme] .scene{filter:var(--art)}
 #privateTheme{color:var(--complement)}
 #palettePicker{width:min(720px,94vw);max-width:94vw;max-height:88dvh;box-sizing:border-box;padding:18px;border:1px solid var(--edge);border-radius:16px;background:radial-gradient(ellipse at 90% 0%,color-mix(in srgb,var(--light) 17%,transparent),transparent 60%),var(--bg);color:#fafafa;font:14px/1.35 Manrope,system-ui,sans-serif;overflow:auto;margin:auto;box-shadow:0 20px 70px #000b}
 #palettePicker[open]{display:flex;flex-direction:column}
 #palettePicker select{margin:0;height:auto;appearance:auto;field-sizing:fixed;max-width:100%;min-width:0}
 #palettePicker .pbar,#palettePicker p{flex:none}
 #palettePicker::backdrop{background:#04040ac9;backdrop-filter:blur(5px)}
 #palettePicker .pbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
 #palettePicker h2{font:400 30px Anton,system-ui;margin:0;text-transform:uppercase}
 #palettePicker :is(button,select){font:inherit;color:inherit;cursor:pointer;background:var(--surface);border:1px solid var(--edge);border-radius:8px;min-height:38px;padding:6px 10px}
 #palettePicker :is(button,select):focus-visible{outline:2px solid var(--complement);outline-offset:1px}
 #palettePicker p{font-size:13px;color:#ccc;margin:10px 0 15px}
 #palettePicker .pgrid{display:grid;overflow-y:auto;overscroll-behavior:contain;min-height:110px;padding:3px;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
 #palettePicker .psample{position:relative;min-width:0}
 #palettePicker [data-palette]{display:flex;align-items:end;width:100%;height:90px;padding:10px;font-weight:bold;font-size:14px;text-align:left;background:radial-gradient(ellipse at 27% -20%,var(--tone),transparent 68%),linear-gradient(130deg,var(--panel),var(--base));color:white;border-color:#ffffff30;box-shadow:inset 0 -35px 20px -20px #0009}
 #palettePicker [data-palette]::before{content:'';position:absolute;top:15px;left:13px;width:22px;height:7px;border-radius:4px;background:var(--chip);box-shadow:0 0 12px var(--chip)}
 #palettePicker [aria-pressed=true],#palettePicker button:hover{border-color:var(--complement);color:var(--complement)}
 #palettePicker [data-palette][aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--complement)}
 #palettePicker button.pstar{position:absolute;right:3px;top:3px;width:38px;height:38px;padding:0;border:0;background:#08081385;color:white;font:22px system-ui}
 #palettePicker button.pstar[aria-pressed=true]{color:var(--chip)}
 @media(max-width:620px){#palettePicker .pgrid{grid-template-columns:repeat(2,minmax(0,1fr))}#palettePicker{padding:12px}#palettePicker [data-palette]{height:78px}}
 @media(prefers-reduced-motion:no-preference){html[data-theme] :is(body,header,footer,.scene,.btn,.tile,.graph,#refresh,#reload,#palettePicker){transition:background-color .32s,color .24s,border-color .24s,filter .45s}}
 `
 document.head.append(style)
 picker=document.createElement('dialog')
 picker.id='palettePicker'
 picker.setAttribute('aria-labelledby','paletteTitle')
 picker.innerHTML='<div class="pbar"><h2 id="paletteTitle">'+t('Themes','Designs')+'</h2><button type="button" class="pclose">'+t('Done','Fertig')+'</button></div><div class="pbar" style="margin-top:12px"><select aria-label="'+t('Theme mode','Designmodus')+'"></select><button type="button" class="pfav" aria-pressed="false">★ '+t('Favorites','Favoriten')+'</button></div><p></p><div class="pgrid"></div>'
 document.body.append(picker)
 note=picker.querySelector('p');grid=picker.querySelector('.pgrid');select=picker.querySelector('select')
 for(const [id,label] of [['manual',t('Manual','Manuell')],['random',t('Random per visit','Zufällig pro Besuch')],['clock',t('Time of day','Tageszeit')],['season',t('Seasonal','Saisonal')]])select.add(new Option(label,id))
 select.onchange=()=>{mode=select.value;save('theme-mode',mode);apply(current(true))}
 const fav=picker.querySelector('.pfav')
 function render(){
  grid.replaceChildren()
  fav.setAttribute('aria-pressed',String(showFavorites))
  for(const p of palettes){
   if(showFavorites&&!favorites.has(p.id))continue
   const card=document.createElement('div'),b=document.createElement('button'),star=document.createElement('button')
   card.className='psample'
   card.style.cssText='--tone:'+p.primary+';--chip:'+p.accent+';--base:'+p.bg+';--panel:'+p.panel
   b.dataset.palette=p.id;b.textContent=p.name;b.setAttribute('aria-pressed',String(active===p))
   b.onclick=()=>{chosen=p;mode='manual';apply(p);save('theme',p.id);save('theme-mode',mode)}
   star.className='pstar'
   star.setAttribute('aria-label',t('Favorite ','Favorit ')+p.name)
   function mark(){star.textContent=favorites.has(p.id)?'★':'☆';star.setAttribute('aria-pressed',String(favorites.has(p.id)))}
   mark()
   star.onclick=()=>{
    if(!favorites.delete(p.id))favorites.add(p.id)
    save('theme-favorites',[...favorites]);mark()
    if(showFavorites)render()
    if(mode==='random'&&favorites.size&&!favorites.has(active.id))apply(randomPick(true))
   }
   card.append(b,star);grid.append(card)
  }
  if(!grid.children.length)grid.textContent=t('Star a theme in the full list.','Markiere ein Design in der Gesamtliste.')
 }
 fav.onclick=()=>{showFavorites=!showFavorites;render()}
 picker.querySelector('.pclose').onclick=()=>picker.close()
 picker.addEventListener('click',e=>{
  const r=picker.getBoundingClientRect()
  if(e.target===picker&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))picker.close()
 })
 trigger.onclick=()=>{const dock=trigger.closest('details');if(dock)dock.open=false;showFavorites=false;render();picker.showModal();picker.scrollTop=grid.scrollTop=0}
 apply(active)
})
})()

