const hero=document.querySelector('.hero'), scene=hero.querySelector('.scene')
const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d')
canvas.setAttribute('aria-hidden','true')
hero.append(canvas)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const toggle=document.querySelector('#motion')
let paused=reduce.matches, visible=true, frame, last=0, width,height,eyes=[]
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
    glow(x+dx,y+dy,17+3*Math.sin(t*2),'#ff1300aa')
    glow(x+dx,y+dy,4,'#ffdea5')
  }
  ctx.save()
  ctx.scale(1,.23)
  for(let i=0;i<5;i++)glow(width*(.2+i*.18+.08*Math.sin(t*.25+i)),height*3.23+50*Math.cos(i+t*.33),width*.2,'#83d8e51a')
  ctx.restore()
  for(const [a,b,size] of sparks){
    const y=(b+t*.023*size)%1
    ctx.globalAlpha=Math.sin(y*Math.PI)*.82
    const x=a*width+18*Math.sin(t*.8+a*90)+y*45
    glow(x,height*(1-y),size*2,'#ff5525')
    ctx.fillStyle='#ffbb80';ctx.fillRect(x,height*(1-y),size*.6,size)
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
