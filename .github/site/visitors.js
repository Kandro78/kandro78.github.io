// Omitted from HTML unless an analytics site is explicitly configured.
if(location.origin==='https://kandro78.github.io' && !navigator.globalPrivacyControl && navigator.doNotTrack!=='1'){
  const counter=document.createElement('script')
  counter.dataset.goatcounter='https://SITE_CODE.goatcounter.com/count'
  counter.src='https://gc.zgo.at/count.js'
  counter.async=true
  window.goatcounter={path:location.pathname,referrer:document.referrer?new URL(document.referrer).origin:''}
  document.head.append(counter)
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]')
    if(!a)return
    const platform={'github.com':'github','www.nexusmods.com':'nexus','steamcommunity.com':'steam'}[a.hostname]
    if(platform)window.goatcounter?.count?.({path:'out-'+platform+location.pathname,event:true,title:platform,no_session:true})
  },true)
}
