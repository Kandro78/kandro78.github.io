function statistics(history){
  const days=Object.entries(history).sort().slice(-30)
  const total=d=>d.downloads+d.githubDownloads
  const current=days.at(-1)[1], count=total(current), step=count<100000?10000:50000
  const next=(Math.floor(count/step)+1)*step
  const low=Math.min(...days.map(([,d])=>total(d)))
  const high=Math.max(...days.map(([,d])=>total(d)))
  const points=days.map(([day,d],i)=>[days.length===1?150:5+290*i/(days.length-1),73-62*(total(d)-low)/Math.max(1,high-low),day,total(d)])
  $('#stats').innerHTML=`<h2>Download history</h2><a class="btn red" href="stats.html">Explore all stats ↗</a><p>Daily readings through ${checked}. Downloads include repeat installs and updates.</p>
    <div class="numbers">${['Total downloads','Nexus downloads','GitHub downloads','Steam subscriptions'].map((s,i)=>'<div><strong>'+fmt([count,current.downloads,current.githubDownloads,current.subs][i])+'</strong>'+s+'</div>').join('')}</div>
    <div class="plot"><svg viewBox="0 0 300 88" aria-label="Combined downloads by reading" role="img"><path stroke="#333842" d="M0 10H300M0 41H300M0 73H300" />
    <polyline fill="none" stroke="var(--complement)" stroke-width="1.5" points="${points.map(p=>p.slice(0,2).join(',')).join(' ')}"/>
    ${points.map(([x,y,date,n])=>`<circle cx="${x}" cy="${y}" r="2.6" fill="var(--complement)"><title>${date} · ${fmt(n)}</title></circle>`).join('')}</svg>
    <div><h3>${fmt(next-count)} to reach ${fmt(next)}</h3><progress value="${count}" max="${next}"></progress><p>${points.length===1?'First reading recorded. Growth appears after the next daily reading.':'Change since '+points[0][2]+' · '+fmt(count-points[0][3])}</p></div></div>
    <details><summary>Daily counts and growth</summary>${points.map(([, ,date,n],i)=>'<p>'+date+' · '+fmt(n)+(i?' ('+Intl.NumberFormat('en-US',{signDisplay:'always'}).format(n-points[i-1][3])+' since previous reading)':'')+'</p>').reverse().join('')}</details>`
}
