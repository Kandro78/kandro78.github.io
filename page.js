document.querySelectorAll('.gallery button').forEach(b=>b.onclick=()=>{
  document.querySelector('.gallery a').href=document.querySelector('.gallery a img').src=b.firstChild.src
  document.querySelectorAll('.gallery button').forEach(el=>el.setAttribute('aria-pressed',el===b))
})
if(document.querySelector('.console')){
  const $=s=>document.querySelector(s)
  const games=[['God Mode','Unlimited Health','Unlimited Magicka','Unlimited Stamina','Unlimited Carry Weight','Water Breathing','Water Walking','No Fall Damage'],['Unlimited health','Unlimited rerolls etc.','Pull pickups from anywhere','Level up']]
  const buttons=document.querySelectorAll('#pick button')
  let index=0,connected=false,profiles,level
  function reset(){
    profiles=games.map(list=>list.map(name=>({name,on:false,pin:false})))
    connected=false;level=1;$('#find').value='';render()
  }
  function render(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
    $('#game').textContent=buttons[index].textContent
    $('#connect').textContent=connected?'Disconnect':'Play'
    $('#status').textContent=connected?'Demo connected · '+profiles[index].filter(x=>x.on).length+' active'+(index?' · Level '+level:''):'Select Play to connect the simulated game.'
    const box=$('#cheats')
    box.replaceChildren()
    const rows=profiles[index].filter(x=>x.name.toLowerCase().includes($('#find').value.toLowerCase())).sort((a,b)=>b.pin-a.pin)
    if(!rows.length)box.textContent='No matching cheats.'
    for(const x of rows){
      const row=document.createElement('div')
      row.className='cheat'
      const pin=document.createElement('button')
      pin.textContent=x.pin?'★':'☆';pin.setAttribute('aria-label','Pin '+x.name)
      pin.setAttribute('aria-pressed',x.pin)
      pin.onclick=()=>{x.pin=!x.pin;render()}
      const b=document.createElement('button')
      b.disabled=!connected
      if(x.name==='Level up')b.textContent='+1 level'
      else{
        b.setAttribute('role','switch')
        b.setAttribute('aria-checked',x.on)
        b.setAttribute('aria-label',x.name)
      }
      b.onclick=()=>{if(x.name==='Level up')level++;else x.on=!x.on;render()}
      row.append(pin,x.name,b);box.append(row)
    }
  }
  buttons.forEach((b,i)=>b.onclick=()=>{if(i!==index){index=i;connected=false;$('#find').value='';render()}})
  $('#find').oninput=render
  $('#connect').onclick=()=>{connected=!connected;render()}
  $('#restart').onclick=reset
  reset()
}
