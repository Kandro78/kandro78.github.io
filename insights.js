(()=>{
const root=document.querySelector('.metrics'),key=root.dataset.key
const A=k78Analysis(catalog,readings)
const {rows,day,date,now,last,keys,mods,val,gain,total,first,events,activity,impact,period,records,ranked}=A
const $=s=>root.querySelector(s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>n==null?'N/A':n.toLocaleString('en-US',{maximumFractionDigits:2})
const signed=n=>n>0?'+'+num(n):num(n)
const title=k=>esc((mods.get(k)===catalog[0]?'':mods.get(k).game+' · ')+mods.get(k).title)
const link=k=>`<a href="${k}.html">${title(k)}</a>`
const opt=(v,s)=>`<option value="${v}">${s}</option>`
const labels=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const start=first(7),metric=key&&val(last,key)==null?3:0
const what=metric?'net subscriptions':'downloads'
const series=ranked(last,metric)
const id=key||series[0]
const choices=keys.slice().sort((a,b)=>title(a).localeCompare(title(b))).map(k=>opt(k,title(k))).join('')
const months=[...new Set(rows.map(r=>date(r.t).slice(0,7)))].reverse()
const format=t=>A.iso(t).slice(0,16).replace('T',' ')+' UTC'
const engagement=keys.filter(k=>val(last,k,7)!=null&&(!key||key===k)).sort((a,b)=>val(last,b,7)-val(last,a,7))
const section=document.createElement('div')
section.className='insights'
section.innerHTML=`<h2 id="compare">Compare mods</h2>
<div class="pickers">${[1,2,3].map(n=>`<label>Mod ${n}<select class="pick" aria-label="Mod ${n}">${n>1?opt('','None'):''}${choices}</select></label>`).join('')}</div>
<div class="tools2"><select id="measure2" aria-label="Compare by">${['Downloads gained','Subscriptions gained','Download rank','Subscription rank','Endorsements per 100 unique downloads','Unique downloads gained'].map((s,i)=>opt(i,s)).join('')}</select>
<select id="period2" aria-label="Compare period">${[opt(1,'24 hours'),opt(7,'7 days'),opt(30,'30 days'),opt(0,'All history')].join('')}</select></div>
<div id="overlay"></div>
<h2>Download pace & activity</h2><div class="pace"></div>
<p class="axis"></p><div class="hours"></div><p class="explain" aria-live="polite"></p>
<p>Average hourly rate by UTC weekday and hour over the last 30 days. Each interval counts toward its midpoint. Gaps over 70 minutes and drops are excluded. Blank cells have no observations.</p>
<div class="duo"><div><h2>Rising stars</h2><div class="stars"></div></div><div><h2>Staying power</h2><div class="older"></div></div></div>
<h2>Nexus engagement</h2><p>Endorsements per 100 unique downloads on each listing.</p><div class="engagement"></div><h2>Release performance</h2><p>Net change after upload, using the last reading within an hour before each boundary. Steam measures subscriptions. Overlapping releases can share downloads.</p>
<div class="windows"></div>
<h2>Milestone timeline</h2><div class="crossings"></div>
<h2>Personal records</h2><div class="bests"></div>
<h2>Monthly recap</h2><select aria-label="Recap month" id="month">${months.map(m=>opt(m,m)).join('')}</select><div class="month"></div>`
if(key)root.append(section)
else $('.duo').after(section)
const picks=[...section.querySelectorAll('.pick')]
picks[0].value=id;picks[1].value=series.find(k=>k!==id)||'';picks[2].value=''
$('#measure2').value=metric?'1':'0'
$('#period2').value='7'
function compare(){
 const mode=+$('#measure2').value,n=+$('#period2').value,i=[0,3,0,3,7,6][mode],rank=[2,3].includes(mode)
 let range=rows.filter(r=>!n||r.t>=now-day*n)
 const every=Math.max(1,Math.ceil(range.length/320))
 range=range.filter((r,j,a)=>j%every===0||j===a.length-1)
 const colors=['var(--chart)','var(--series)','var(--third)']
 const selected=[...new Set(picks.map(x=>x.value).filter(Boolean))]
 const lists=rank?range.map(r=>ranked(r,i)):[]
 const lines=selected.map(k=>{
   const base=range.find(r=>val(r,k,i)!=null)
   return range.map((r,j)=>rank?(lists[j].indexOf(k)+1||null):i===7?val(r,k,i):gain(base,r,k,i))
 })
 const all=lines.flat().filter(Number.isFinite)
 if(!all.length){$('#overlay').innerHTML='<p>No comparable readings for these selections.</p>';return}
 const hi=Math.max(...all),lo=Math.min(...all),a=range[0].t
 const x=j=>1000*(range[j].t-a)/(now-a||1),y=v=>hi===lo?90:12+156*(rank?v-lo:hi-v)/(hi-lo)
 const paths=lines.map((l,z)=>l.map((v,j)=>v==null?'':`<path stroke-linecap="round" stroke="${colors[z]}" stroke-width="2.5" vector-effect="non-scaling-stroke" d="M${x(j)} ${y(v)} ${l[j-1]==null?'h0.1':'L'+x(j-1)+' '+y(l[j-1])}"/>`).join('')).join('')
 $('#overlay').innerHTML=`<p>${rank?'Rank 1 is highest. ':''}${format(a)} to ${format(now)}</p><div class="lines"><span>${num(rank?lo:hi)}</span><svg role="img" aria-label="Mod comparison" viewBox="0 0 1000 180" preserveAspectRatio="none"><path stroke="var(--rim)" d="M0 12H1000 M0 90H1000 M0 168H1000"/>${paths}<line id="needle" y2="180" stroke="#fff"/></svg><span>${hi===lo?'':num(rank?hi:lo)}</span></div><input aria-label="Compare readings" type="range" min="0" max="${range.length-1}" value="${range.length-1}"><div id="legend"></div>`
 const inspect=j=>{
   $('#needle').setAttribute('x1',x(j));$('#needle').setAttribute('x2',x(j))
   $('#legend').innerHTML='<p>'+format(range[j].t)+'</p>'+selected.map((k,z)=>`<div style="border-color:${colors[z]}">${link(k)} <b>${num(lines[z][j])}</b></div>`).join('')
 }
 $('#overlay input').oninput=e=>inspect(+e.target.value)
 inspect(range.length-1)
}
for(const el of [...picks,$('#measure2'),$('#period2')])el.onchange=compare
compare()
const unit=key?metric:0
$('.pace').innerHTML=[1/24,1,7].map((n,j)=>{
 const a=rows.findLast(r=>r.t<=now-day*n),ok=a&&now-day*n-a.t<=2100
 const amount=ok?gain(a,last,key,unit):null
 return `<div>${['Per hour','Per day','Per week'][j]}<b>${amount!=null?signed(amount*n*day/(now-a.t)):'Pending'}</b></div>`
}).join('')
$('.axis').textContent='Rates normalized to the nearest available interval. '+what+' · '+signed(gain(start,last,key,unit))+' since '+format(start.t)
const bins=activity(key,unit),peak=Math.max(...bins.map(b=>b.rate),.01)
const hour=h=>labels[Math.floor(h/24)]+' '+String(h%24).padStart(2,'0')+':00 UTC'
const tip=b=>hour(b.h)+' · '+num(b.rate)+' '+what+' per hour · '+b.count+' intervals'
$('.hours').innerHTML='<div><span></span>'+Array.from({length:24},(_,j)=>`<span>${j%3?'':j}</span>`).join('')+bins.map(b=>(b.h%24?'':'<span>'+labels[b.h/24]+'</span>')+(b.count?`<button data-bin="${b.h}" aria-label="${tip(b)}" style="--level:${.2+.8*b.rate/peak}"></button>`:'<i></i>')).join('')+'</div>'
$('.explain').textContent='Select a colored cell to inspect the rate.'
for(const b of section.querySelectorAll('[data-bin]'))b.onclick=b.onfocus=b.onmouseenter=()=>$('.explain').textContent=tip(bins[b.dataset.bin])
function list(arr,empty){
 return arr.length?arr.slice(0,5).join('')+(arr.length>5?`<details><summary>Show ${arr.length-5} more</summary>${arr.slice(5).join('')}</details>`:''):'<p>'+empty+'</p>'
}
const growth=keys.map(k=>({k,n:gain(start,last,k,unit),x:val(start,k,unit)})).filter(r=>r.n>0)
const line=(label,n)=>`<div class="result"><span>${label}</span><b>${n}</b></div>`
const since='<p>Up to 7 days of '+what+' since '+format(start.t)+'</p>'
$('.stars').innerHTML=since+list(growth.filter(r=>r.x>0).sort((a,b)=>b.n/b.x-a.n/a.x).map(r=>line(link(r.k),signed(100*r.n/r.x)+'%')),'No positive changes yet.')
const oldest=k=>events.find(e=>e.k===k)?.d||mods.get(k).date
$('.older').innerHTML='<p>First seen at least 30 days ago. '+what+' since '+format(start.t)+'</p>'+list(growth.filter(r=>oldest(r.k)<=date(now-day*30)).sort((a,b)=>b.n-a.n).map(r=>line(link(r.k),signed(r.n))),'No qualifying gains.')
$('.engagement').innerHTML=list(engagement.map(k=>line(link(k)+'<br>'+num(val(last,k,4))+' endorsements · '+num(val(last,k,6))+' unique downloads',num(val(last,k,7))+' per 100')),'No separate Nexus listing with unique downloads.')
const releases=impact.filter(e=>!key||e.k===key)
$('.windows').innerHTML=list(releases.filter(e=>e.after.some(Number.isFinite)||e.t>now-day*30).map(e=>line(link(e.k)+' · '+esc(e.v)+' · '+e.p+'<br>'+e.d,[1,7,30].map((n,j)=>n+'d '+(e.t+n*day>now?'pending':signed(e.after[j]))).join(' / '))),'No releases with enough data for a launch window.')
const marks=[]
for(const k of key?[key]:keys){
 for(const i of [0,3]){
  let high=null
  for(const r of rows){
   const v=val(r,k,i)
   if(v==null)continue
   if(high!=null&&v>high)for(const m of [10,25,50,100,250,500,1000,2000,5000,10000,15000,20000,25000,50000,75000,100000,250000,500000,1000000])
    if(high<m&&v>=m)marks.push([r.t,line(link(k)+'<br>'+format(r.t),num(m)+(i?' subscriptions':' downloads'))])
   high=Math.max(high||0,v)
  }
 }
}
$('.crossings').innerHTML='<p>First observed crossings since tracking began.</p>'+list(marks.sort((a,b)=>b[0]-a[0]).map(m=>m[1]),'No measured crossings yet.')
$('.bests').innerHTML=records(key,unit).map((r,j)=>line(['Day','Week','Month'][j]+(r?' starting '+date(r[0]):''),r?signed(r[1])+' '+what:'Awaiting a full period')).join('')
function summary(prefix){
 const a=Date.parse(prefix+(prefix.length===4?'-01':'')+'-01')/1000,d=new Date(a*1000)
 const end=Date.UTC(d.getUTCFullYear()+(prefix.length===4?1:0),prefix.length===4?0:d.getUTCMonth()+1,1)/1000
 const p=period(key,a,end,unit)
 const top=(key?[key]:keys).map(k=>({k,n:gain(p.a,p.b,k,unit)})).filter(r=>r.n!=null).sort((a,b)=>b.n-a.n)
 return {...p,top,count:events.filter(e=>e.d.startsWith(prefix)&&(!key||e.k===key)).length}
}
function month(){
 const s=summary($('#month').value)
 $('.month').innerHTML='<p>'+s.count+' platform releases and updates · '+signed(s.n)+' '+what+' · '+(s.complete?'Full month':'Partial coverage')+'<br>'+format(s.a.t)+' to '+format(s.b.t)+'</p>'+s.top.slice(0,3).map(r=>line(link(r.k),signed(r.n))).join('')
}
$('#month').onchange=month;month()
if(key)return
const recap=document.createElement('section')
recap.id='year'
recap.innerHTML=`<h2>Year in review</h2><div class="poster"><canvas width="1080" height="1350" aria-label="Annual recap image"></canvas><div><select aria-label="Recap year">${[...new Set(months.map(m=>m.slice(0,4)))].map(y=>opt(y,y)).join('')}</select><div id="recapText"></div><button id="replay">Play recap</button> <button id="png">Save PNG</button><p id="exportStatus" role="status"></p></div></div>`
section.append(recap)
$('.mast>div').insertAdjacentHTML('beforeend','<a class="jump" href="#compare">Compare mods ↓</a> <a class="jump" href="#year">Year in review ↓</a>')
const canvas=$('.poster canvas'),ctx=canvas.getContext('2d'),art=new Image()
let frame,paint
function recapYear(){
 cancelAnimationFrame(frame)
 const y=$('#year select').value,s=summary(y)
 const games=new Map()
 for(const r of s.top)if(r.k!==catalog[0].key){
   const game=mods.get(r.k).game
   games.set(game,(games.get(game)||0)+r.n)
 }
 const champ=[...games.entries()].sort((a,b)=>b[1]-a[1])[0]
 const winner=mods.get(s.top[0]?.k)
 const rise=s.top.filter(r=>val(s.a,r.k)>0&&r.n>0).sort((a,b)=>b.n/val(s.a,b.k)-a.n/val(s.a,a.k))[0]
 const range=date(s.a.t)+' to '+date(s.b.t)
 const lines=[['Top game',champ?champ[0]+'  '+signed(champ[1]):'Pending'],['Most downloads gained',winner?winner.game+' · '+winner.title+'  '+signed(s.top[0].n):'Pending'],['Fastest growth',rise?mods.get(rise.k).game+' · '+mods.get(rise.k).title+'  '+signed(100*rise.n/val(s.a,rise.k))+'%':'Pending'],['Platform releases and updates in '+y,num(s.count)]]
 $('#recapText').innerHTML='<p>'+signed(s.n)+' downloads measured from '+range+'. '+(s.complete?'':'Partial year.')+'</p>'+lines.map(([label,value])=>line(label,esc(value))).join('')
 paint=(step=1)=>{
   const theme=document.documentElement.style
   const base=theme.getPropertyValue('--bg').trim()||'#0b0d12'
   const accent=theme.getPropertyValue('--complement')||'#d9e8a4'
   ctx.fillStyle=base;ctx.fillRect(0,0,1080,1350)
   if(art.naturalWidth){
    const scale=Math.max(1080/art.width,610/art.height)
    ctx.save()
    ctx.filter=theme.getPropertyValue('--art')||'none'
    ctx.drawImage(art,(1080-art.width*scale)/2,(610-art.height*scale)/2,art.width*scale,art.height*scale)
    ctx.restore()
   }
   const bg=ctx.createLinearGradient(0,0,0,610)
   bg.addColorStop(0,base+'55');bg.addColorStop(.52,base+'77');bg.addColorStop(1,base)
   ctx.fillStyle=bg;ctx.fillRect(0,0,1080,620)
   function text(txt,h,size,color='#fff',font='Manrope'){
     ctx.font=(font==='Anton'?'':'bold ')+size+'px '+font
     ctx.fillStyle=color;ctx.fillText(txt,60,h,960)
   }
   text('K78 MODS   /   '+y,107,64,'#fff','Anton')
   text(s.n==null?'Pending':signed(Math.round(s.n*Math.min(1,step*2))),430,152,accent,'Anton')
   text('Downloads gained · '+range,510,37)
   lines.forEach(([label,v],j)=>{
     ctx.globalAlpha=Math.max(0,Math.min(1,step*6-j-1))
     text(label,620+153*j,32,'#b7becc')
     text(v,688+153*j,47)
   })
   ctx.globalAlpha=1
   text('kandro78.github.io',1275,48,accent,'Anton')
   if(!s.complete)text('Partial year',1320,26)
 }
 paint()
}
$('#year select').onchange=recapYear
window.addEventListener('k78palette',()=>paint())
art.onload=recapYear;art.src='assets/cthulhu.webp'
document.fonts.ready.then(recapYear);recapYear()
$('#replay').onclick=()=>{
 cancelAnimationFrame(frame)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){paint();return}
 const begin=performance.now()
 function animate(t){const part=Math.min(1,Math.max(0,t-begin)/2400);paint(part);if(part<1)frame=requestAnimationFrame(animate)}
 frame=requestAnimationFrame(animate)
}
$('#png').onclick=async()=>{
 cancelAnimationFrame(frame)
 try{
   await art.decode();await document.fonts.ready;paint()
   const a=document.createElement('a')
   a.href=canvas.toDataURL('image/png');a.download='K78-'+$('#year select').value+'.png';a.click()
 }catch{$('#exportStatus').textContent='Open the live stats page to save the image.'}
}
})()
