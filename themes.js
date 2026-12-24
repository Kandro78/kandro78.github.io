// Name, background, panel, primary, highlight, artwork hue, particle motion.
(()=>{
const palettes=[
  ["R'lyeh","070e12","112123","72ae99","d9e8a4",153,"sea"],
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
 name,id:name.toLowerCase().replace("'",'').replaceAll(' ','-'),bg:'#'+bg,panel:'#'+panel,primary:'#'+primary,accent:'#'+accent,hue,motion
}))
// R'lyeh uses the hero's existing animation clock and pause control.
const sigils=['M-6 7L0 -9L6 7M-5 2L5 2M0 2V10','M0 -10V10M-6 -6L0 0L6 -6M-5 6L0 2L5 6','M0 -9L6 0L0 9L-6 0ZM0 -9V9','M-5 -8V8L5 -2L-5 -6M5 8L0 3'].map(d=>new Path2D(d))
const bolt=new Path2D('M0 0L-9 12L-7 14L-19 25L-14 24L-28 43M-9 12L-15 13L-23 20')
function sea(ctx,w,h,t){
 if(!w||!h)return
 ctx.save()
 ctx.globalCompositeOperation='screen'
 function mist(x,y,rx,ry,c){
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,c);g.addColorStop(1,'transparent')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 for(let i=0;i<14;i++){
  const u=(i*.382+t*(i%2?.009:.015))%1
  const x=w*(1.6*u-.3),y=h*(.81+.08*Math.sin(t*.26+9*i))
  mist(x,y,w*(.17+.05*Math.sin(i)),h*(.09+.055*Math.cos(t*.2+i)),i%2?'#9783ba33':'#87b6aa2b')
 }
 const cx=w*(w<730?.5:.68),cy=h*.47,r=Math.min(h*.45,w*.29)
 ctx.strokeStyle='#d9e8a4';ctx.lineWidth=1.15
 for(let i=0;i<17;i++){
  const a=i*.185-1.48
  ctx.save();ctx.translate(cx+r*Math.sin(a),cy-r*Math.cos(a));ctx.rotate(a)
  ctx.globalAlpha=.2+.1*Math.sin(t*.65+i*1.7)
  const scale=Math.min(1,r/155);ctx.scale(scale,scale)
  ctx.stroke(sigils[i%4]);ctx.restore()
 }
 for(let i=0;i<48;i++){
  const u=(i*.618+t*(.011+(i%5)*.003))%1
  const x=w*(.5+.48*Math.sin(16*i+.02*t)) + 8*Math.sin(t*.4+i),y=h*(1-u)
  ctx.globalAlpha=Math.sin(u*Math.PI)*(.48+.26*Math.sin(i+t))
  const s=2+i%4
  mist(x,y,s*1.7,s*1.7,'#77f1cb99')
  ctx.fillStyle='#e2f8bd';ctx.beginPath();ctx.arc(x,y,s*.28,0,Math.PI*2);ctx.fill()
 }
 const f=(t+12)%23
 if(f<1.1){
  ctx.globalAlpha=.55*Math.sin(f*Math.PI/1.1)
  mist(w*.89,0,w*.22,h*.58,'#b3c9ff70')
  ctx.translate(w*.94,0);ctx.scale(h/175,h/175)
  ctx.strokeStyle='#d5efffbb';ctx.lineWidth=.55;ctx.stroke(bolt)
 }
 ctx.restore()
}
// Artwork coordinates come from the hero or the dashboard header.
function atmosphere(ctx,w,h,t){
 if(!w||!h)return
 if(active.motion==='sea')return sea(ctx,w,h,t)
 const {id,primary,accent}=active
 const {sin,cos,PI}=Math,tau=2*PI
 const scale=Math.min(1,h/300,w/550),cx=w*(w<730&&h>w*.5?.5:.68),cy=h*.39
 const cycle=x=>x-Math.floor(x)
 const X=i=>w*cycle(.137+i*.618034),phase=(i,s)=>cycle(i*.38197+t*s)
 const fade=u=>sin(PI*u)
 const n=h<200?22:47
 ctx.save()
 ctx.globalCompositeOperation='screen'
 function ellipse(x,y,a,b,angle,color,opacity,outline=false){
  ctx.globalAlpha=opacity;ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,tau)
  if(outline){ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke()}
  else{ctx.fillStyle=color;ctx.fill()}
 }
 function glow(x,y,a,b,color,opacity){
  ctx.save();ctx.translate(x,y);ctx.scale(a,b)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(1,color+'00')
  ctx.globalAlpha=opacity;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 function path(points,color,opacity,width=0){
  ctx.beginPath();ctx.moveTo(points[0],points[1])
  for(let j=2;j<points.length;j+=2)ctx.lineTo(points[j],points[j+1])
  ctx.globalAlpha=opacity
  if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
  else{ctx.fillStyle=color;ctx.fill()}
 }
 function star(x,y,r,c,a){
  path([x-r,y,x-r*.17,y-r*.17,x,y-r*1.35,x+r*.17,y-r*.17,x+r,y,x+r*.17,y+r*.17,x,y+r*1.35,x-r*.17,y+r*.17],c,a)
 }
 const r=Math.min(w*.26,h*.57)
 switch(id){
 case 'violet':
  glow(cx,cy,r*1.4,r,primary,.16)
  for(const k of [-1,1]){
   const tilt=.29*k
   ellipse(cx,cy,r,r*.49,tilt,accent,.24,true)
   for(let i=0;i<10;i++){
    const a=i*tau/10+t*.105*k,x=r*cos(a),y=.49*r*sin(a)
    const px=cx+x*cos(tilt)-y*sin(tilt),py=cy+x*sin(tilt)+y*cos(tilt)
    glow(px,py,15*scale,15*scale,primary,.72)
    star(px,py,(5+2*cos(t+i))*scale,accent,.84)
   }
  }
  break
 case 'ember':
  for(let i=0;i<8;i++){
   const u=phase(i,.05)
   glow(X(i)+42*sin(u*4+i),h*(1-u),w*.14,h*.2,'#ac6456',.18*fade(u))
  }
  for(let i=0;i<n;i++){
   const u=phase(i,.07+i%4*.017),x=X(i)+22*sin(t+i*4),y=h*(1-u)
   glow(x,y,10,10,'#ff4014',.7*fade(u))
   ellipse(x,y,1,1+i%4,t+i,'#ffbf6a',.95*fade(u))
  }
  break
 case 'abyss':
  for(let i=0;i<8;i++){
   const x=w*(.3+i*.105+.025*sin(i+t*.31))
   path([x,0,x+w*.018,0,x-w*.09,h,x-w*.22,h],'#72eaff',.045+.023*sin(i+t*.45))
  }
  for(let i=0;i<n;i++){
   const u=phase(i,.04+i%4*.008),x=X(i)+9*sin(i+t),y=h*(1-u),s=(2+i%8)*scale
   ellipse(x,y,s,s,0,'#83ecff',fade(u)*.46,true)
   ellipse(x-s*.32,y-s*.56,s*.26,s*.14,-.4,'#dbfbff',fade(u)*.8)
  }
  break
 case 'venom':
  for(let i=0;i<17;i++){
   const x=X(i),u=phase(i,.075),y=h*Math.min(1,u/.8)**1.6
   glow(x,h,55,50,primary,.31)
   if(u<.8)ellipse(x,y,3*scale,(5+u*7)*scale,0,'#c4ff50',.8*fade(u))
   if(u>.76)ellipse(x,h*.94,(u-.76)*170*scale,(u-.76)*30*scale,0,accent,(1-u)*2,true)
  }
  break
 case 'frost':
  for(let i=0;i<20;i++)glow(i*w/19,h*(.12+.09*sin(i*.36+t*.35)),w*.085,h*.33,i<10?'#90bdff':'#83ffe8',.072)
  for(let i=0;i<n;i++){
   const u=phase(i,.038+i%3*.012),x=X(i)+28*sin(i+t*.46),y=h*u,s=(4+i%8)*scale
   for(let j=0;j<6;j++){
    const a=j*PI/3+i+t*.25,dx=s*cos(a),dy=s*sin(a)
    path([x,y,x+dx,y+dy],'#d2f6ff',fade(u)*.56,1)
    if(i%3===0)path([x+dx*.79-dy*.22,y+dy*.79+dx*.22,x+dx*.56,y+dy*.56,x+dx*.79+dy*.22,y+dy*.79-dx*.22],'#d2f6ff',fade(u)*.56,1)
   }
  }
  break
 case 'inferno':
  for(let i=0;i<27;i++){
   const x=X(i),u=phase(i,.19),top=h*(1-(.12+.32*fade(u))*(.8+.2*sin(i)))
   glow(x,h,w*.075,1.35*(h-top),primary,.42)
   const flame=[]
   for(let j=0;j<=32;j++){
    const v=1-Math.abs(j-16)/16
    const sway=scale*v*(24*sin(5*u+i+3*v)+11*sin(i+t*2+v*6))
    const breadth=(j<16?-1:1)*scale*20*(1-v)*(.8+.3*sin(v*9+i+t))
    flame.push(x+sway+breadth,h-v*(h-top))
   }
   const tip=flame[32]
   path(flame,'#ff912a',.42*fade(u))
   ellipse(tip,top-u*h*.17,1.5,4,.4,'#ffdf84',fade(u))
  }
  break
 case 'sakura':
  for(let i=0;i<n;i++){
   const u=phase(i,.046+i%4*.01),x=X(i)+50*sin(i+t*.49)+u*50,y=h*u,s=scale*(4+i%5)
   const a=t*.9+i,l=s*(.18+.48*Math.abs(cos(a)))
   ellipse(x,y,s,l,a,'#ffd3e6',.84*fade(u))
   ellipse(x,y+s*.23,s*.8,l*.55,a,'#f975ab',.59*fade(u))
  }
  break
 case 'midas':
  for(let i=0;i<n;i++){
   const u=phase(i,.044),x=X(i),y=h*(1-u),s=scale*(5+i%6),b=s*(.12+.65*Math.abs(sin(i+t)))
   path([x-b,y,x,y-s,x+b,y,x,y+s],primary,fade(u)*.67)
   path([x-b,y,x,y-s,x,y+s],'#fff4ad',fade(u)*.68)
   star(x+b,y,12*scale,'#fffada',fade(u)*Math.abs(sin(t+i))**12)
  }
  break
 case 'blood-moon':
  for(let j=0;j<3;j++){
   const u=phase(j,.078),s=r*(.34+.67*u)
   ellipse(cx,h*.19,s,s,0,'#ff4157',.47*fade(u),true)
  }
  glow(cx,0,r,r,'#e4113b',.25+.13*sin(t*1.6))
  for(let i=0;i<23;i++){
   const u=phase(i,.11+i%3*.018),x=X(i),y=h*u
   path([x,y,x+3,y-h*.09],'#ff425b',.64*fade(u),1.5)
  }
  break
 case 'eldritch':
  for(let i=0;i<8;i++){
   ctx.globalCompositeOperation="source-over"
   const x=X(i),pts=[]
   for(let j=0;j<=32;j++){
    const u=j/32
    pts.push(x+scale*(32*sin(u*6+i+t*.5)+17*sin(u*11-t*.75)),h*(1-u*(.42+.26*cos(i+t*.34))))
   }
   path(pts,primary,.52,1.4)
   const ex=pts[64],ey=pts[65]
   glow(ex,ey,16,12,primary,.58)
   ellipse(ex,ey,7*scale,scale*(.2+3*Math.abs(sin(t*.64+i))),0,accent,.72)
   ellipse(ex,ey,1,3*scale,0,'#041512',.95)
  }
  break
 case 'monochrome':
  for(let i=0;i<n*2;i++){
   const u=phase(i,.39+.1*(i%3)),x=X(i)-u*72,y=h*u
   path([x,y,x+5,y-26],'#dfebff',(.14+i%4*.07)*fade(u),1)
   if(u>.82)ellipse(x,h*.95,120*(u-.82),17*(u-.82),0,accent,(1-u)*1.8,true)
  }
  break
 case 'nebula':
  glow(cx+r*.7*sin(t*.17),cy,r*1.35,r*.52,'#b061ff',.23)
  for(let i=0;i<6;i++){
   const pts=[]
   for(let j=0;j<6;j++){
    const x=X(i)+j*w*.032,y=h*(.34+.26*sin(i*7)+.09*sin(j*12.98+i+t*.15))
    pts.push(x,y);star(x,y,4*scale,'#eff0ff',.6+.32*sin(t+i+j))
   }
   path(pts,'#c3d6ff',.32,1)
  }
  for(let i=0;i<3;i++){
   const u=phase(i,.13),x=w*(1-u),y=h*(.05+i*.13+u*.44)
   path([x,y,x+w*.09,y-h*.04],accent,.85*fade(u)**6,1.5)
   glow(x,y,10,10,'#d6eeff',fade(u)**6)
  }
  break
 case 'obsidian':
  for(let i=0;i<14;i++){
   const u=phase(i,.022),x=X(i)+21*sin(t*.24+i),y=h*(1-u),s=(16+i%5*7)*scale
   const pts=[x-s*.31,y,x+s*.47,y-s,x+s*.21,y+s*.64,x-s*.31,y]
   path(pts,'#747585',.12*fade(u))
   path(pts,accent,(.1+.45*Math.abs(sin(t*.7+i))**10)*fade(u),1)
  }
  break
 case 'halloween':
  ctx.globalCompositeOperation='source-over'
  for(let i=0;i<12;i++){
   const u=phase(i,.051+i%3*.011),x=w*(1.12-1.24*u),y=h*(.22+.16*sin(i*3+u*9)+.25*(i%2)),s=scale*(9+i%5*3)
   const flap=s*.67*sin(t*7+i)
   glow(x,y,s*2,s*2,primary,.25)
   for(const k of [-1,1])path([x,y-s*.2,x+k*s*.12,y-s*.39,x+k*s*.14,y-s*.12,x+k*s*.55,y-flap*.87-s*.23,x+k*s,y-flap,x+k*s*.77,y-flap*.72,x+k*s*.62,y-flap*.4+s*.14,x+k*s*.34,y+s*.04,x+k*s*.21,y+s*.24,x,y+s*.39],'#130921',.97)
  }
  break
 case 'christmas':
  for(let i=0;i<25;i++){
   const x=w*(i+.5)/25,y=h*(.05+.087*Math.abs(sin(i*PI/8)))
   const c=['#ff5949','#ffde79','#79ffbb'][i%3]
   glow(x,y,21,21,c,.45+.25*sin(i+t*2));ellipse(x,y,2.4,3.8,0,c,.9)
  }
  for(let i=0;i<n;i++){
   const u=phase(i,.04+i%3*.03)
   ellipse(X(i)+13*sin(t+i),u*h,1+i%3,1+i%3,0,'#ffffff',fade(u)*.8)
  }
  break
 case 'new-year':
  for(let i=0;i<4;i++){
   const u=phase(i,.17),x=w*(.19+i*.22),y=h*(.23+.14*(i%2)),c=[accent,'#a5eaff','#f8a6ef','#ffbe69'][i]
   for(let j=0;j<23;j++){
    const a=j*tau/23,dist=r*(.42+.17*sin(j*7))*(1-(1-u)**3)
    const dx=cos(a)*dist,dy=sin(a)*dist,g=h*.22*u*u
    path([x+.88*dx,y+.88*dy+g*.8,x+dx,y+dy+g],c,.89*fade(u),1.4)
   }
   glow(x,y,45*scale,45*scale,c,.28*(1-u))
  }
  break
 }
 ctx.restore()
}
window.k78Atmosphere=atmosphere
function pageAtmosphere(trigger){
 const header=document.querySelector('.metrics .mast,main .banner')||document.querySelector('body>header')
 if(!header)return
 const layer=document.createElement('canvas')
 layer.setAttribute('aria-hidden','true')
 layer.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:-1;width:100%;height:100%'
 layer.className='page-atmosphere'
 header.append(layer)
 const ctx=layer.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let frame,visible=true,last=0,paused=reduce.matches
 const dock=trigger.closest('.dock')
 const toggle=document.createElement('button')
 function label(){toggle.textContent=paused?t('Play effects','Effekte starten'):t('Pause effects','Effekte pausieren')}
 if(dock){trigger.after(toggle);label();toggle.onclick=()=>{paused=!paused;label();reset()}}
 function paint(ms){
  if(!paused)frame=requestAnimationFrame(paint)
  if(ms&&ms-last<65)return
  last=ms
  ctx.clearRect(0,0,layer.width,layer.height)
  atmosphere(ctx,layer.width,layer.height,ms/1000)
 }
 function reset(){
  cancelAnimationFrame(frame)
  if(!visible||document.hidden)return
  layer.width=header.clientWidth;layer.height=header.clientHeight;paint(0)
 }
 new ResizeObserver(reset).observe(header)
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reset()}).observe(header)
 window.addEventListener('k78palette',reset)
 document.addEventListener('visibilitychange',reset)
 reduce.addEventListener('change',()=>{paused=reduce.matches;label();reset()})
 reset()
}
const root=document.documentElement
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('k78-'+key))??fallback}catch{return fallback}}
const save=(key,value)=>{try{localStorage.setItem('k78-'+key,JSON.stringify(value))}catch{if(note)note.textContent=t('Storage unavailable','Speicher nicht verfügbar')}}
const t=(en,de)=>read('language','en')==='de'?de:en
const find=id=>palettes.find(p=>p.id===id)
const saved=read('theme-favorites',[])
const favorites=new Set(Array.isArray(saved)?saved.filter(find):[])
let chosen=find(read('theme','rlyeh'))||palettes[0]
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
 root.dataset.motion=p.id
 const vars={'--bg':p.bg,'--surface':p.panel,'--red':p.primary,'--complement':p.accent,
 '--complement-hover':p.id==='violet'?'#ffe3a1':'color-mix(in srgb,'+p.accent+' 68%,white)',
 '--art':p.id==='monochrome'?'grayscale(1)':p.id==='obsidian'?'grayscale(1) brightness(.53)':'hue-rotate('+p.hue+'deg)',
 '--light':p.primary,'--eye':p.accent}
 if(p.id==='rlyeh'){
  Object.assign(vars,{'--accent':'#90bcaa','--edge':'#2e4641','--light':'#76ac96','--art':'hue-rotate(153deg) saturate(.47) brightness(.92)','--complement-hover':'#ebf3c6'})
 }else if(!['violet','ember','abyss'].includes(p.id)){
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
 if(!document.querySelector('.hero .scene'))pageAtmosphere(trigger)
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
 function syncTheme(){
  const next=read('theme-mode','manual')
  mode=['manual','random','clock','season'].includes(next)?next:'manual'
  chosen=find(read('theme','rlyeh'))||palettes[0]
  const stars=read('theme-favorites',[])
  favorites.clear()
  if(Array.isArray(stars))for(const id of stars)if(find(id))favorites.add(id)
  apply(current(false))
  if(picker.open)render()
 }
 window.addEventListener('storage',e=>{
  if(e.key===null||['k78-theme','k78-theme-mode','k78-theme-favorites'].includes(e.key))syncTheme()
 })
 window.addEventListener('pageshow',e=>{if(e.persisted)syncTheme()})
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

