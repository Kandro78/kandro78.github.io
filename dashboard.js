(()=>{
'use strict'
const root=document.querySelector('.metrics'),key=root.dataset.key,day=86400
const mods=new Map(catalog.map(m=>[m.key,m])),mod=mods.get(key)
const fmt=n=>n==null?'N/A':n.toLocaleString('en-US')
const sign=n=>(n>0?'+':'')+fmt(n)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const iso=t=>new Date(t*1000).toISOString(),date=t=>iso(t).slice(0,10)
const stamp=t=>iso(t).slice(0,16).replace('T',' ')+' UTC'
const names=['Downloads','Nexus downloads','GitHub downloads','Steam subscriptions','Nexus endorsements','Steam favorites','Nexus unique downloads']
const colors=['var(--chart)','var(--series)','var(--third)',
 'color-mix(in srgb,var(--series) 55%,#64cafa)','color-mix(in srgb,var(--chart) 72%,white)',
 'color-mix(in srgb,var(--series) 45%,#55d7ae)','color-mix(in srgb,var(--chart) 42%,#f3abdc)']
const sum=a=>a.some(Number.isFinite)?a.reduce((s,n)=>s+(n??0),0):null
const value=(v,i)=>!v?null:i?v[i-1]:sum(v.slice(0,2))
let state={}
const samples=readings.samples.map(([t,source,changes])=>{
  state={...state,...changes}
  const keys=key?[key]:Object.keys(state)
  const totals=names.map((_,i)=>sum(keys.map(k=>value(state[k],i))))
  // The pre-launch snapshot contains only Nexus data.
  if(source.startsWith('local:')&&(!key||mod.repo))totals[0]=null
  return {t,source,state,totals}
})
const last=samples.at(-1),now=last.t,events=readings.events.filter(x=>mods.has(x[1])&&(!key||x[1]===key))
const $=s=>root.querySelector(s)
const title=m=>esc(m===catalog[0]?m.title:m.game+' · '+m.title)
const link=m=>`<a href="${m.key}.html">${title(m)}</a>`
const options=a=>a.map((v,i)=>`<option value="${i}">${v}</option>`).join('')
let metric=last.totals.findIndex(Number.isFinite),period=1
if(metric<0)metric=0
const periods=['24 hours','7 days','30 days','All time']
const span=[1,7,30,Infinity]
root.innerHTML=(key?'<h2>History</h2><a href="stats.html">All K78 stats ↗</a>':
`<div class="mast"><div><h1>Mod stats</h1><p>${catalog.length-1} mods + Cheat Hub · ${stamp(now)}</p></div></div>`)+
`<div class="counters"></div><div class="graph">
<div class="lineup"><strong id="measure"></strong><div class="periods">${periods.map((v,i)=>`<button data-period="${i}">${v}</button>`).join('')}</div></div>
<div class="scope"></div><div class="curve"></div><p class="cursor" aria-live="polite"></p>
</div>`+(key?'':`<p>Downloads include updates and repeat installs. Unique downloads are summed across Nexus listings, so one person can count on multiple mods. Steam subscriptions are counted separately. Select a counter to change the chart.</p>
<div class="duo"><div><h2>Trending</h2><div class="lineup"><select aria-label="Trending metric" id="trendType">${options(['Downloads','Subscriptions'])}</select><select id="trendPeriod" aria-label="Trending period">${options(periods.slice(0,3))}</select></div><div class="trends"></div></div>
<div><h2>Leaderboards</h2><div class="lineup"><select aria-label="Leaderboard group" id="group">${options(['Mods','Games'])}</select><select aria-label="Leaderboard metric" id="rankType">${options(names)}</select></div><div class="leaders"></div></div></div>
<div class="duo"><div><h2>Next milestones</h2><div class="goals"></div></div><div><h2>Records</h2><div class="records"></div></div></div>`)+
`<h2>Release activity</h2><div class="calendar"></div><div class="daylist"></div>
<h2>Update impact</h2><div class="impact"></div>
<details><summary>About these numbers</summary><p>Checks target 30-minute intervals. Gaps reflect missing readings. Early counts come from saved catalogs, using commit times. The oldest local reading covers Nexus only. Charts use daily closing readings after 32 days. Missing counters are excluded. The optional tweaks share their parent’s Nexus listing.</p><p>Activity counts known platform releases and updates separately. A version on two platforms can appear twice. Historical coverage varies. All dates use UTC.</p></details>`
function chart(){
  root.style.setProperty('--ink',colors[metric])
  $('.counters').innerHTML=names.map((name,i)=>last.totals[i]==null?'':`<button data-metric="${i}" aria-pressed="${metric===i}" style="--c:${colors[i]}"><b>${fmt(last.totals[i])}</b>${name}</button>`).join('')||'<p>No public counters available.</p>'
  root.querySelectorAll('[data-period]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.period===period))
  $('#measure').textContent=names[metric]
  let pts=samples.filter(s=>s.t>=now-day*span[period]&&s.totals[metric]!=null)
  if(!pts.length){$('.curve').textContent='No readings available.';return}
  if(pts.length>360){
    const step=Math.ceil(pts.length/320)
    pts=pts.filter((s,i)=>i%step===0||i===pts.length-1)
  }
  const a=pts[0].t,b=pts.at(-1).t,vals=pts.map(s=>s.totals[metric])
  const low=Math.min(...vals),high=Math.max(...vals),range=high-low
  const xy=pts.map(({t},i)=>[b===a?500:1000*(t-a)/(b-a),range?175-155*(vals[i]-low)/range:100])
  const line=xy.map(pair=>pair.join(',')).join(' ')
  $('.scope').innerHTML=`<b>${sign(vals.at(-1)-vals[0])}</b> since ${stamp(a)}`
  $('.curve').innerHTML=`<div class="canvas"><div>${fmt(high)}</div><svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label="${names[metric]} from ${vals[0]} to ${vals.at(-1)}">
  <defs><linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="var(--ink)" stop-opacity=".35"/><stop offset="1" stop-color="var(--ink)" stop-opacity="0"/></linearGradient></defs>
  <path d="M0 20H1000 M0 98H1000 M0 175H1000" stroke="var(--rim)" stroke-dasharray="4 5"/>
  <polygon points="0,200 ${line} 1000,200" fill="url(#wash)"/>
  <polyline points="${line}" fill="none" stroke="var(--ink)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
  <i></i><div>${range?fmt(low):''}</div></div><input aria-label="Inspect reading" type="range" min="0" max="${pts.length-1}" value="${pts.length-1}">`
  const slider=$('.curve input'),canvas=$('.canvas')
  function inspect(i){
    const p=pts[i],dot=$('.canvas i')
    dot.style.left=xy[i][0]/10+'%';dot.style.top=xy[i][1]/2+'%'
    $('.cursor').textContent=stamp(p.t)+' · '+fmt(vals[i])+' '+names[metric].toLowerCase()+(p.source.includes(':')?' · recovered':'')
    slider.value=i
    slider.setAttribute('aria-valuetext',$('.cursor').textContent)
  }
  inspect(pts.length-1)
  slider.oninput=()=>inspect(+slider.value)
  canvas.onpointermove=canvas.onpointerdown=e=>{
    const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*1000/box.width
    inspect(xy.reduce((best,p,i)=>Math.abs(p[0]-x)<Math.abs(xy[best][0]-x)?i:best,0))
  }
}
root.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b)return
  if('metric' in b.dataset)metric=+b.dataset.metric
  else if('period' in b.dataset)period=+b.dataset.period
  else return
  chart()
  if(b.hasAttribute('data-metric'))root.querySelector('[data-metric="'+metric+'"]').focus({preventScroll:true})
})
chart()
function ranks(rows,delta){
  rows=rows.filter(r=>r.n!=null&&(!delta||r.n>0)).sort((a,b)=>b.n-a.n)
  if(!rows.length)return '<p>No matching data for this period.</p>'
  const html=rows.map(({m,label,url,n},i)=>`<a class="rank" href="${url||m.key+'.html'}"><small>${String(i+1).padStart(2,'0')}</small><img alt="" loading="lazy" src="assets/${m===catalog[0]?'cthulhu':m.art}.webp"><span>${label||title(m)}<i style="width:${100*n/(rows[0].n||1)}%"></i></span><b>${delta?sign(n):fmt(n)}</b></a>`)
  return html.slice(0,5).join('')+(html.length>5?`<details><summary>Show ${html.length-5} more</summary>${html.slice(5).join('')}</details>`:'')
}
function trends(){
  const i=+$('#trendType').value?3:0,d=span[+$('#trendPeriod').value]
  const start=samples.find(s=>s.t>=now-d*day&&!s.source.startsWith('local:'))
  const rows=catalog.map(m=>{
    const x=start.state[m.key],y=last.state[m.key]
    const ok=i===0?[0,1].every(j=>(x?.[j]==null)===(y?.[j]==null)):true
    return {m,n:ok&&value(x,i)!=null&&value(y,i)!=null?value(y,i)-value(x,i):null}
  })
  $('.trends').innerHTML='<p>Gains since '+stamp(start.t)+'</p>'+ranks(rows,true)
}
function leaders(){
  const i=+$('#rankType').value,game=+$('#group').value
  let rows=catalog.map(m=>({m,n:value(last.state[m.key],i)}))
  if(game){
    const groups=new Map()
    for(const {m,n} of rows.slice(1)){
      if(n==null)continue
      if(!groups.has(m.game))groups.set(m.game,{m,n:0,label:esc(m.game),url:'game-'+m.key.split('-')[0]+'.html'})
      groups.get(m.game).n+=n
    }
    rows=[...groups.values()]
  }
  $('.leaders').innerHTML='<p>Lifetime totals · '+names[i]+'</p>'+ranks(rows,false)
}
const close=new Map()
for(const s of samples)if(!s.source.startsWith('local:'))close.set(date(s.t),s)
const offset=(d,n)=>date(Date.parse(d)/1000+n*day)
function growth(d,m,i){
  const before=close.get(offset(d,-1)),after=close.get(d)
  if(!before||!after||d===date(now))return null
  if([before,after].some(s=>Date.parse(offset(date(s.t),1))/1000-s.t>5400))return null
  const x=before.state[m.key],y=after.state[m.key]
  if(i===0&&[0,1].some(j=>(x?.[j]==null)!==(y?.[j]==null)))return null
  return value(x,i)==null||value(y,i)==null?null:value(y,i)-value(x,i)
}
const impacts=events.map(([d,k,v,platform])=>{
  const m=mods.get(k),i=platform==='Steam'?3:platform==='GitHub'?2:1
  return {d,m,v,platform,i,before:growth(offset(d,-1),m,i),after:growth(offset(d,1),m,i)}
})
if(!key){
  $('#trendType').onchange=$('#trendPeriod').onchange=trends
  $('#group').onchange=$('#rankType').onchange=leaders
  trends();leaders()
  $('.goals').innerHTML=[0,3,4,5].map(i=>{
    const n=last.totals[i]
    if(n==null)return ''
    const step=i===0&&n<100000?100000:i===0?50000:i===3?10000:1000
    const target=(Math.floor(n/step)+1)*step
    return `<div class="goal"><b>${fmt(target)} ${names[i].toLowerCase()}</b><progress value="${n}" max="${target}" style="accent-color:${colors[i]}"></progress>${fmt(target-n)} to go</div>`
  }).join('')
  const daily=[...close.keys()].map(d=>{
    const gains=catalog.map(m=>growth(d,m,0))
    return {d,n:gains.filter(Number.isFinite).length===catalog.filter(m=>value(last.state[m.key],0)!=null).length?sum(gains):null}
  }).filter(x=>x.n!=null).sort((a,b)=>b.n-a.n)[0]
  const best=impacts.filter(r=>r.i!==3&&r.after>0).sort((a,b)=>b.after-a.after)[0]
  $('.records').innerHTML=`<h3>Biggest download day</h3><p>${daily?fmt(daily.n)+' downloads · '+daily.d:'Waiting for a full UTC day with closing readings.'}</p>
  <h3>Strongest release</h3><p>${best?link(best.m)+' '+esc(best.v)+' · '+fmt(best.after)+' '+best.platform+' downloads on the following day.':'Waiting for a complete day after a release.'}</p>`
}
const calendar=$('.calendar'),byDate=new Map()
for(const event of events){
  if(!byDate.has(event[0]))byDate.set(event[0],[])
  byDate.get(event[0]).push(event)
}
const today=date(now),first=offset(today,-364-new Date(today).getUTCDay())
let cells='',months=''
for(let d=first,w=0;d<=today;d=offset(d,1),w++){
  const n=byDate.get(d)?.length||0
  if(w%7===0)months+='<span>'+(+d.slice(8)<=7?new Date(d).toLocaleString('en',{month:'short',timeZone:'UTC'}):'')+'</span>'
  const label=d+' · '+n+' releases or updates'
  cells+=n?`<button data-day="${d}" title="${label}" aria-label="${label}" style="--level:${Math.min(.33+n*.14,1)}"></button>`:'<i></i>'
}
calendar.innerHTML=`<div class="months">${months}</div><div class="heat">${cells}</div>`
calendar.scrollLeft=calendar.scrollWidth
function showDay(d){
  calendar.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.day===d))
  $('.daylist').innerHTML=`<h3>${d}</h3>`+byDate.get(d).map(([,k,v,p])=>`<div>${link(mods.get(k))} · ${p} ${esc(v)}</div>`).join('')
}
calendar.onclick=e=>{if(e.target.dataset.day)showDay(e.target.dataset.day)}
if(events.length)showDay(events.at(-1)[0])
else $('.daylist').textContent='No dated releases recorded.'
const completed=impacts.filter(r=>r.before!=null&&r.after!=null).reverse()
const impactRows=completed.map(r=>`<div class="impactRow">${link(r.m)} · ${esc(r.v)} · ${r.d}<br>${names[r.i]} · ${sign(r.before)} before / ${sign(r.after)} after</div>`)
$('.impact').innerHTML='<p>Net change on the full UTC day before and after each update. Same-day updates share a window. These comparisons do not establish cause.</p>'+(impactRows.length?impactRows.slice(0,4).join('')+(impactRows.length>4?'<details><summary>Older comparisons</summary>'+impactRows.slice(4).join('')+'</details>':''):'<p>No updates have complete readings on both sides yet.</p>')
})()
