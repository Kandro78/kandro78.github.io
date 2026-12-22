const games = ["Cyberpunk 2077","Dark Souls II: Scholar of the First Sin","Dark Souls III","Dragon Age: Origins - Ultimate Edition","Enderal Special Edition","Europa Universalis IV","Fallout 3","Fallout 4","Fallout: New Vegas","Gothic 1 Remake","Graveyard Keeper 2","Hades","Hades II","Kenshi","Kingdom Come: Deliverance","Kingdom Come: Deliverance II","Lords of the Fallen (2023)","Magicraft","Mount & Blade II: Bannerlord","Project Zomboid","Skyrim Special Edition","Slay the Spire 2","Tainted Grail: The Fall of Avalon","Terraria","The Binding of Isaac: Repentance+","The Elder Scrolls IV: Oblivion Remastered","The Settlers 4: History Edition","The Witcher 3","Total War: WARHAMMER III","Underrail","Vampire Crawlers","Vampire Survivors"]
const $ = s => document.querySelector(s)
const [hub,...mods] = catalog
const dialog = $('dialog'), query = $('#query'), sort = $('#sort')
const paths = {
  github:'M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.68 1.14 1.68 1.14.98 1.68 2.57 1.2 3.2.92.1-.71.39-1.2.7-1.47-2.44-.28-5-1.22-5-5.44 0-1.2.43-2.19 1.13-2.96-.11-.28-.49-1.4.11-2.92 0 0 .92-.3 3.02 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.52.22 2.64.11 2.92a4.25 4.25 0 0 1 1.13 2.96c0 4.23-2.57 5.16-5.02 5.43.4.34.75 1 .75 2.04v3c0 .29.2.64.76.53A11 11 0 0 0 12 1Z',
  heart:'M12 21 3 12C-2 5 7 0 12 6 17 0 26 5 21 12Z',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  game:'M7 5h10q4 0 5 12 0 5-6-1H8q-6 6-6 1Q3 5 7 5ZM6 10.5h4M8 8.5v4M16 12h.2M18 9h.2',
  win:'M2 4l9-1v8H2zm10-1.2 10-1.3V11H12zM2 12h9v9l-9-1zm10 0h10v10.5l-10-1.3z',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  sort:'M8 20V4L4 8M16 4v16l4-4',down:'m7 10 5 5 5-5',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',arrow:'M5 12h14m-6-6 6 6-6 6'
}
function svg(key){
  const solid=['github','win','heart'].includes(key)
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="'+(solid?'none':'currentColor')+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
}
document.querySelectorAll('i').forEach(el=>el.innerHTML=svg(el.dataset.icon))
const featured = ['kcd2','cp2077','skyrimse','ds3','g1r','bannerlord','witcher3','fo4','hades2','kcd1','vampiresurvivors','da2']
const rank=m=>{const i=featured.indexOf(m.key.split('-')[0]);return (i<0?100:i)+(m.category==='Cheat menus'?0:200)}
const newest=(a,b)=>b.date.localeCompare(a.date)
const fmt=n=>n.toLocaleString('en-US')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const repo=m=>'https://github.com/Kandro78/'+m.repo
const categories=['All mods','Cheat menus','Gameplay','Patches','Utilities','Favorites']
const favorites=new Set()
try{JSON.parse(localStorage.getItem('k78-stars')||'[]').forEach(k=>favorites.add(k))}catch{}
let filter=categories[0]
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
const fields=['game','platform','state','age'].map(k=>$('#'+k))
fields[0].add(new Option('All games',''))
for(const game of [...new Set(mods.map(m=>m.game))].sort())fields[0].add(new Option(game,game))
for(const el of fields)el.onchange=()=>render()
$('#clearAll').onclick=()=>$('#reset').click()
$('#random').onclick=()=>{
 const cards=[...document.querySelectorAll('#list .card')]
 if(cards.length)location.href=cards[Math.floor(Math.random()*cards.length)].href
}
function render(){
  const [game,platform,state,age]=fields.map(el=>el.value)
  const data=mods.filter(m=>(!game||m.game===game)&&(!platform||m[platform])&&(!state||directory[m.key]?.status===state)&&(!age||Date.now()-Date.parse(m.date)<=age*86400000)&&(filter===categories[0]||m.category===filter||filter==='Favorites'&&favorites.has(m.key))&&query.value.trim().split(/\s+/).every(t=>clean([m.game,m.title,m.key,m.category,...(directory[m.key]?.words||[]),m.steam?'steam workshop':'',m.nexus?'nexus':'',m.repo].join(' ')).includes(clean(t))))
  data.sort([(a,b)=>rank(a)-rank(b),(a,b)=>b.downloads-a.downloads,newest,(a,b)=>a.game.localeCompare(b.game)][sort.selectedIndex])
  $('#total').textContent=data.length+' '+(data.length===1?'mod':'mods')+' · '+new Set(data.map(m=>m.game)).size+' '+(new Set(data.map(m=>m.game)).size===1?'game':'games')
  $('#random').disabled=!data.length
  $('#empty').hidden=!!data.length
  $('#list').innerHTML=data.map((m,i)=>`<div class="tile"><a href="${m.key}.html" class="card">
   <div class="cover"><img loading="${i<4?'eager':'lazy'}" src="assets/${m.art}.webp" alt=""><span class="version">${m.version==='Workshop'?'Steam':'v'+esc(m.version)}</span></div>
   <div class="copy"><strong>${esc(m.game)}</strong><small>${esc(m.title)}</small>
   <div class="info">${m.downloads!=null?svg('download')+fmt(m.downloads)+' Nexus downloads':m.repo?'GitHub':m.steam?'Steam Workshop':'Nexus Mods'}<i>${svg('arrow')}</i></div></div></a><button class="star" data-key="${m.key}" aria-pressed="${favorites.has(m.key)}" aria-label="Favorite ${esc(m.game)} ${esc(m.title)}">★</button></div>`).join('')
  document.querySelectorAll('.tile').forEach((tile,i)=>{
    const m=data[i],b=tile.querySelector('button'),img=tile.querySelector('img')
    b.onclick=()=>{
      if(favorites.has(m.key))favorites.delete(m.key)
      else favorites.add(m.key)
      b.setAttribute('aria-pressed',favorites.has(m.key))
      try{localStorage.setItem('k78-stars',JSON.stringify([...favorites]))}catch{b.title='Saved for this visit only'}
      if(filter==='Favorites')render()
    }
    let timer
    function preview(){
      if(!m.shots.length||!matchMedia('(hover:hover)').matches)return
      let n=0
      function show(){img.src='assets/'+m.shots[n++%m.shots.length]+'.webp'}
      clearInterval(timer);show()
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&m.shots.length>1)timer=setInterval(()=>tile.isConnected?show():clearInterval(timer),2100)
    }
    tile.onmouseenter=preview
    tile.onmouseleave=()=>{clearInterval(timer);img.src='assets/'+m.art+'.webp'}
  })
  document.querySelectorAll('#filters button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===filter))
}
for(const name of categories){
  const b=document.createElement('button')
  b.textContent=name
  b.onclick=()=>{filter=name;render()}
  $('#filters').append(b)
}
query.oninput=sort.onchange=render
$('#reset').onclick=()=>{fields.forEach(el=>el.selectedIndex=0);sort.selectedIndex=0;query.value='';filter=categories[0];render();query.focus()}
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!dialog.open&&document.activeElement!==query&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();query.focus();query.scrollIntoView({block:'center'})
  }
})
const updates=()=>'<h2 id="heading">Recently updated</h2>'+[...catalog].sort(newest).map(m=>`<a class="update" href="${m.key}.html"><small>${m.date}</small><div>${m===hub?m.title:esc(m.game+' · '+m.title)}<p>${esc((m.changes?.[0]||'View release details').slice(0,200))}</p></div><span>${esc(m.version)}</span></a>`).join('')
const about=`<h2 id="heading">Kandro78</h2><p>I make free mods for PC games, from in-game cheat menus to camera tweaks and community patches. K78 Cheat Hub brings controls for 32 games into one Windows app.</p>
<h3>${fmt(catalog.reduce((a,m)=>a+m.downloads,0))} Nexus downloads</h3><p>Nexus counts and versions were checked on ${checked}. Shared pages count once. Workshop subscriptions are separate. GitHub counts include release ZIPs across versions.</p>
<p>Game artwork belongs to the respective publishers. Cthulhu illustration generated with AI. This site is independent of the game studios.</p>
<div class="links"><a class="btn" href="https://ko-fi.com/kandro78">Support on Ko-fi</a><a class="btn" href="https://www.nexusmods.com/profile/Kandro78/mods">Nexus profile</a></div>`
let origin='home'
function route(){
  const page=location.hash.slice(1)||'home'
  const m=catalog.find(a=>a.key===page)
  if(m){location.replace(m.key+'.html');return}
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+(m?origin:page)))
  if(!m&&!['about','updates'].includes(page)){
    origin=['mods','stats'].includes(page)?page:'home'
    dialog.close()
    return
  }
  $('article').innerHTML=page==='updates'?updates():about
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function closePanel(){dialog.close();history.replaceState(null,'','#'+origin);route()}
dialog.oncancel=e=>{e.preventDefault();closePanel()}
dialog.onclick=e=>{if(e.target===dialog||e.target.closest('.close'))closePanel()}
window.onhashchange=route
$('#release').textContent='v'+hub.version
render();route()
