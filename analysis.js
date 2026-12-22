function k78Analysis(catalog,archive){
 const day=86400,iso=t=>new Date(t*1000).toISOString(),date=t=>iso(t).slice(0,10)
 const sum=a=>a.some(Number.isFinite)?a.reduce((s,n)=>s+(n??0),0):null
 const mods=new Map(catalog.map(m=>[m.key,m]))
 let state={}
 const rows=archive.samples.map(([t,source,changes])=>{
   state={...state,...changes}
   return {t,state,source}
 }).filter(r=>!r.source.startsWith('local:'))
 const last=rows.at(-1),now=last.t
 const val=(r,k,i=0)=>{
   const a=r?.state[k]
   if(!a)return null
   if(i===7)return a[5]>0&&a[3]!=null?100*a[3]/a[5]:null
   return i?a[i-1]??null:sum(a.slice(0,2))
 }
 const delta=(a,b,k,i=0)=>{
   const x=val(a,k,i),y=val(b,k,i)
   if(x==null||y==null)return null
   if(i===0&&[1,2].some(j=>(val(a,k,j)==null)!==(val(b,k,j)==null)))return null
   return y-x
 }
 const keys=[...mods.keys()]
 const gain=(a,b,k,i=0)=>k?delta(a,b,k,i):sum(keys.map(id=>delta(a,b,id,i)))
 const total=(r,k,i=0)=>k?val(r,k,i):sum(keys.map(id=>val(r,id,i)))
 const first=(n,end=now)=>rows.find(r=>r.t>=end-n*day&&r.t<=end)
 const events=archive.events.filter(e=>mods.has(e[1])).map(e=>({d:e[0],k:e[1],v:e[2],p:e[3],t:archive.times?.[e.join('|')]}))
 const nearby=t=>{
   const r=rows.findLast(r=>r.t<=t)
   return r&&t-r.t<=3600?r:null
 }
 const impact=events.map(e=>{
   const i={Nexus:1,GitHub:2,Steam:3}[e.p],a=nearby(e.t)
   const after=[1,7,30].map(n=>archive.windows?.[[e.d,e.k,e.v,e.p].join('|')]?.[n]??(e.t+n*day>now?null:delta(a,nearby(e.t+n*day),e.k,i)))
   const before=archive.windows?.[[e.d,e.k,e.v,e.p].join('|')]?.[-1]??delta(nearby(e.t-day),a,e.k,i)
   return {...e,before,after,lift:before!=null&&after[0]!=null?after[0]-before:null}
 }).reverse()
 function activity(k,i=0){
   const bins=Array.from({length:168},()=>({n:0,seconds:0,count:0}))
   for(let j=1;j<rows.length;j++){
     const a=rows[j-1],b=rows[j],dt=b.t-a.t
     if(dt>4200||dt<=0||b.t<now-30*day)continue
     const change=gain(a,b,k,i)
     if(change==null||change<0)continue
     const mid=new Date((a.t+b.t)*500)
     const bin=bins[((mid.getUTCDay()+6)%7)*24+mid.getUTCHours()]
     bin.n+=change;bin.seconds+=dt;bin.count++
   }
   return bins.map((b,h)=>({...b,h,rate:b.seconds?3600*b.n/b.seconds:null}))
 }
 function period(k,start,end,i=0){
   const group=rows.filter(r=>r.t>=start&&r.t<end)
   const baseline=rows.findLast(r=>r.t<start&&start-r.t<=5400)
   const a=baseline||group[0],b=group.at(-1)
   return {a,b,n:a&&b&&b.t>a.t?gain(a,b,k,i):null,complete:!!baseline&&!!b&&end-b.t<=5400&&end<=now}
 }
 function records(k,i=0){
   const groups=[new Map(),new Map(),new Map()]
   for(let j=1;j<rows.length;j++){
     const a=rows[j-1],b=rows[j],end=Date.parse(date(b.t))/1000
     if(end===Date.parse(date(a.t))/1000)continue
     const t=end-day,d=new Date(t*1000),m=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1))/1000
     const start=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/1000
     const w=t-((d.getUTCDay()+6)%7)*day
     for(const [idx,x,y] of [[0,t,end],[1,w,w+7*day],[2,start,m]]){
       if(y>now||groups[idx].has(x))continue
       const result=period(k,x,y,i)
       if(result.complete&&result.n!=null)groups[idx].set(x,result.n)
     }
   }
   return groups.map(g=>[...g].sort((a,b)=>b[1]-a[1])[0])
 }
 const ranked=(r,i=0)=>keys.filter(k=>val(r,k,i)!=null).sort((a,b)=>val(r,b,i)-val(r,a,i))
 const age=k=>(now-Date.parse(mods.get(k).date)/1000)/day
 return {rows,day,iso,date,now,last,keys,mods,sum,val,delta,gain,total,first,events,activity,impact,period,records,ranked,age}
}
