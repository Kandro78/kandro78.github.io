const hero=document.querySelector('.hero'), scene=hero.querySelector('.scene')
const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d')
canvas.setAttribute('aria-hidden','true')
hero.append(canvas)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const toggle=document.querySelector('#motion')
let paused=reduce.matches, visible=true, frame, last=0, width,height,eyes=[]
let palette
function updatePalette(){
 const style=getComputedStyle(document.documentElement)
 palette={accent:style.getPropertyValue('--eye').trim()||'#ffd166',primary:style.getPropertyValue('--light').trim()||'#ab62f3',effect:document.documentElement.dataset.motion}
}
updatePalette()
window.addEventListener('k78palette',updatePalette)
let dx=0,dy=0
const sparks=Array.from({length:62},()=>[Math.random(),Math.random(),Math.random()*1.7+.5])
function resize(){
  width=canvas.width=hero.clientWidth
  height=canvas.height=hero.clientHeight
  const w=scene.clientWidth,h=scene.clientHeight,s=Math.max(w/3,h)
  const offset=(w-3*s)*parseFloat(getComputedStyle(scene).objectPosition)/100
  eyes=[.649,.704].map(x=>[offset+3*s*x,(h-s)/2+s*.414])
}
new ResizeObserver(resize).observe(hero)
hero.addEventListener('pointermove',e=>{
  const r=hero.getBoundingClientRect()
  dx=Math.tanh((e.clientX-r.left-eyes[0][0])/160)*4
  dy=Math.tanh((e.clientY-r.top-eyes[0][1])/100)*2
})
function glow(x,y,r,c){
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,c);g.addColorStop(1,'transparent')
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function draw(ms){
  frame=requestAnimationFrame(draw)
  if(ms-last<38)return
  last=ms
  let t=ms/1000
  ctx.clearRect(0,0,width,height)
  ctx.globalCompositeOperation='lighter'
  for(const [x,y] of eyes){
    glow(x+dx,y+dy,17+3*Math.sin(t*2),palette.accent+'bb')
    glow(x+dx,y+dy,4,palette.accent)
  }
  ctx.save()
  ctx.globalCompositeOperation='source-over'
  ctx.lineCap='round'
  for(let n=0;n<4;n++){
    const side=n%2?1:-1,base=eyes[n%2][0]+side*height*(.13+.09*Math.floor(n/2))
    let x=base,y=height*.84
    for(let j=1;j<=48;j++){
      const u=j/48,phase=t*.54+n*1.7-u*4
      const nextX=base+side*height*(u*.15+.082*Math.sin(u*6)+.036*u*Math.sin(phase))
      const nextY=height*(.84-u*(.26+.034*n)+.044*u*Math.cos(phase))
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nextX,nextY)
      ctx.globalAlpha=Math.min(.76,u*3)
      ctx.lineWidth=height*.038*(1-u)**1.25+1.4
      ctx.strokeStyle='#07121a';ctx.stroke()
      ctx.lineWidth=Math.max(.6,ctx.lineWidth*.32)
      ctx.strokeStyle='#29505a66';ctx.stroke()
      x=nextX;y=nextY
    }
  }
  ctx.restore()
  ctx.save()
  ctx.scale(1,.23)
  for(let i=0;i<5;i++)glow(width*(.2+i*.18+.08*Math.sin(t*.25+i)),height*3.23+50*Math.cos(i+t*.33),width*.2,'#83d8e51a')
  ctx.restore()
  const {effect,accent,primary}=palette
  if(effect==='sea'){
    ctx.globalAlpha=1
    window.k78Sea(ctx,width,scene.clientHeight,t)
    return
  }
  for(const [a,b,size] of sparks){
    const y=(b+t*.023*size)%1
    ctx.globalAlpha=Math.sin(y*Math.PI)*.82
    const x=a*width+18*Math.sin(t*.8+a*90)+y*45
    const py=height*(['snow','petal'].includes(effect)?y:1-y)
    if(effect==='spark')ctx.globalAlpha*=Math.sin(t*1.6+a*60)**4
    glow(x,py,size*2.6,primary)
    ctx.fillStyle=accent
    if(effect==='bubble'){
      ctx.beginPath();ctx.arc(x,py,size*1.6,0,Math.PI*2);ctx.strokeStyle=accent+'88';ctx.stroke()
    }else if(effect==='petal'){
      ctx.beginPath();ctx.ellipse(x,py,3*size,size,t+a*20,0,Math.PI*2);ctx.fill()
    }else ctx.fillRect(x,py,effect==='rise'?size*.6:size,size)
  }
  ctx.globalAlpha=1
  const pulse=t%18
  if(pulse>12&&pulse<12.7){
    ctx.globalAlpha=Math.sin((pulse-12)*Math.PI/.7)
    glow(width*.88,0,width*.3,'#b3c9ff36')
    ctx.beginPath()
    for(let i=0;i<34;i++){
      const x=.94-.002*i+.008*Math.sin(i*3.5)+.011*Math.sin(i*.62)
      ctx.lineTo(x*width,i*height*.008)
    }
    ctx.strokeStyle='#c5d6ff96'
    ctx.stroke()
  }
}
function play(){
  cancelAnimationFrame(frame)
  ctx.clearRect(0,0,width,height)
  toggle.textContent=paused?'▶':'Ⅱ'
  toggle.setAttribute('aria-label',paused?'Play artwork':'Pause artwork')
  if(!paused&&visible&&!document.hidden)frame=requestAnimationFrame(draw)
}
toggle.onclick=()=>{paused=!paused;play()}
reduce.onchange=()=>{paused=reduce.matches;play()}
document.addEventListener('visibilitychange',play)
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;play()}).observe(hero)
resize();play()
