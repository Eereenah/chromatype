import {lab,fromHex,coated,tcx,nearest,extract,delta} from './colors.js'
const $=id=>document.getElementById(id)
const paths={
 upload:'M12 16V3m-5 5 5-5 5 5M3 14v6h18v-6',
 download:'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
 shuffle:'M3 6h2c6.5 0 7.5 12 14 12h2m-3-3 3 3-3 3M3 18h2c2.4 0 3.9-1.4 5.1-3M14 9c1.3-1.7 2.8-3 5-3h2m-3-3 3 3-3 3',
 pick:'m14 6 4-4a2.9 2.9 0 0 1 4 4l-4 4m-6-5 7 7M13 7 3 17l-.9 4.9L7 21l10-10',
 copy:'M8 8h12v13H8zM15.5 5V3H4v13h1',down:'m6 9 6 6 6-6',check:'m4 12 5 5L20 6',
 undo:'M4 9h11a5.5 5.5 0 1 1 0 11H9M9 4 4 9l5 5',
 reset:'M3.5 10a8.5 8.5 0 1 1 1.3 7M3 4v6h6',
 move:'M2 12h20M12 2v20M9 5l3-3 3 3M5 9l-3 3 3 3m14 0 3-3-3-3m-4 10-3 3-3-3',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',close:'M5 5l14 14M19 5 5 19',
 edit:'m4 16 13-13 4 4L8 20l-5 1 1-5Zm10-10 4 4'
}
const icon=k=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon))
const canvas=$('canvas'),sample=document.createElement('canvas'),sampleCtx=sample.getContext('2d',{willReadFrequently:true})
let photo,palette,original,state,filename,drag,card,session=0
let picking=false,timeline=[],index=0,writing=false,noticeTimer
const clamp=(n,l,h)=>Math.min(h,Math.max(n,l))
function notice(text){
  clearTimeout(noticeTimer)
  $('message').hidden=false
  $('message').textContent=text
  noticeTimer=setTimeout(()=>$('message').hidden=true,2600)
}
const backgrounds=tcx.filter(c=>['Lemon Icing','Pink Dogwood','Blue Glass','Vanilla Custard','Honeydew','Tender Yellow','Bellini','Lemon Meringue','Orchid Ice','Pastel Yellow','Cloud Pink','Almond Oil','Barely Blue','Lavender Fog','Banana Cream','Lemonade','Pale Lime Yellow','Butterfly','Pastel Blue'].includes(c.name))
function shuffle(){
  const options=backgrounds.filter(c=>c.name!==$('bgname').textContent)
  const color=options[Math.floor(Math.random()*options.length)]
  document.documentElement.style.setProperty('--paper',color.hex)
  $('bgcode').textContent=color.code.split(' ')[0]
  $('bgname').textContent=color.name
  $('back').setAttribute('aria-label','Shuffle background, currently Pantone '+color.code+' '+color.name)
}
const font='"Helvetica Neue",Helvetica,Arial,sans-serif'
function drawLabel(c,x,y,w,h){
  c.save()
  c.translate(x,y)
  c.fillStyle='#fff'
  c.fillRect(0,0,w,h)
  c.fillStyle='#0b0b0b'
  c.textBaseline='alphabetic'
  const left=w*.055
  c.font='bold '+w*.132+'px '+font
  c.letterSpacing=(-w*.006)+'px'
  c.fillText('PANTONE',left,w*.155)
  const end=c.measureText('PANTONE').width
  c.font='bold '+w*.049+'px '+font
  c.letterSpacing='0px'
  c.fillText('®',left+end+w*.009,w*.1)
  const name=state.label.trim()||state.color.name||''
  const code=state.color.code
  c.fillStyle='#212121'
  c.font=w*.081+'px '+font
  const fits=t=>c.measureText(t).width<=w*.89
  const text=(s,k)=>c.fillText(s,left,k*w,w*.89)
  if(fits((name+' '+code).trim()))text((name+' '+code).trim(),.258)
  else if(fits(name)){text(name,.258);text(code,.353)}
  else{
    c.font=w*.064+'px '+font
    let split=1
    const letters=Array.from(name)
    while(split<letters.length && fits(letters.slice(0,split+1).join('')))split++
    const last=letters.slice(0,split).lastIndexOf(' ')
    if(last>split*.6)split=last
    text(letters.slice(0,split).join(''),.245)
    text(letters.slice(split).join('').trim(),.325)
    text(code,.41)
  }
  c.restore()
}
function geometry(){
  const w=photo.naturalWidth,h=photo.naturalHeight,m=Math.min(w,h)
  const layout=state.layout,ratio=state[layout]/100
  const border=layout==='frame'?m*ratio:0
  const strip=['left','right'].includes(layout)?w*ratio/(1-ratio):0
  const label=m*.39
  const foot=layout==='frame'?Math.max(label*.48,border):0
  const W=w+2*border+strip,H=h+border+foot
  const scale=Math.min(1,8192/Math.max(W,H),Math.sqrt(16000000/(W*H)))
  return {w,h,m,border,strip,label,foot,W,H,scale}
}
function render(target=canvas,exporting=false){
  const {w,h,m,border,strip,label,foot,W,H,scale}=geometry()
  const k=exporting?scale:Math.min(Math.max(1,1300/Math.max(W,H)),1920/Math.max(W,H))
  const width=Math.max(1,Math.round(W*k)),height=Math.max(1,Math.round(H*k))
  if(target.width!==width)target.width=width
  if(target.height!==height)target.height=height
  const c=target.getContext('2d')
  c.setTransform(width/W,0,0,height/H,0,0)
  c.imageSmoothingQuality='high'
  c.fillStyle=state.color.hex
  c.fillRect(0,0,W,H)
  const imageX=border+(state.layout==='left'?strip:0)
  c.fillStyle='#fff'
  c.fillRect(imageX,border,w,h)
  c.drawImage(photo,imageX,border,w,h)
  if(!exporting&&picking)return
  if(state.layout==='overlay'){
    const sw=m*state.overlay/100,sh=sw*1.47
    const x=clamp(state.x*w-sw/2,0,w-sw),y=clamp(state.y*h-sh/2,0,h-sh)
    if(!exporting)card={x:x/w,y:y/h,w:sw/w,h:sh/h}
    c.fillStyle=state.color.hex
    c.fillRect(x,y,sw,sh)
    drawLabel(c,x,y+sw,sw,sh-sw)
  }else if(strip){
    const lw=Math.min(strip,h*.92), start=state.layout==='left'?0:w
    c.fillRect(start,h-lw*.47,strip,lw*.47)
    drawLabel(c,start,h-lw*.47,lw,lw*.47)
  }else drawLabel(c,border,H-foot,label,foot)
}
function controls(){
  const s=$('size'),frame=state.layout==='frame',overlay=state.layout==='overlay'
  s.min=frame?3:overlay?16:20
  s.max=frame?22:overlay?64:50
  s.value=state[state.layout]
  $('sizeTitle').textContent=frame?'Frame width':overlay?'Swatch size':'Split width'
  $('amount').value=s.value+'%'
  s.style.setProperty('--fill',(s.value-s.min)/(s.max-s.min)*100+'%')
  $('hint').innerHTML=picking?icon('pick')+'Tap a color in the photo':icon('move')+'Drag swatch to move'
  $('hint').style.visibility=overlay||picking?'visible':'hidden'
  $('pick').lastElementChild.textContent=picking?'Cancel':'Pick color'
  $('pick').setAttribute('aria-pressed',picking)
  canvas.classList.toggle('movable',overlay&&!picking)
  canvas.style.cursor=picking?'crosshair':''
  $('code').textContent=state.color.code
  $('hex').firstElementChild.textContent=state.color.hex
  $('label').placeholder=state.color.name||'Add a name or location'
  if($('label').value!==state.label)$('label').value=state.label
  document.querySelectorAll('[data-layout]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.layout===state.layout))
  Array.from($('palette').children).forEach((b,i)=>{
    const selected=state.color===palette[i]
    b.setAttribute('aria-pressed',selected)
    b.innerHTML=selected?icon('check'):''
  })
  $('undo').disabled=index===0
  $('redo').disabled=index===timeline.length-1
}
function redraw(){controls();render()}
function remember(merge=false){
  if(JSON.stringify(timeline[index])!==JSON.stringify(state)){
    timeline.length=index+1
    if(merge&&timeline.length>1)timeline.pop()
    timeline.push({...state})
    if(timeline.length>90)timeline.shift()
    index=timeline.length-1
  }
  controls()
}
function change(patch,merge=false){
  picking=false
  state={...state,...patch}
  remember(merge)
  render()
}
function restore(offset){
  picking=false
  index=clamp(index+offset,0,timeline.length-1)
  state={...timeline[index]}
  redraw()
}
async function openPhoto(file){
  const current=++session
  const url=file?URL.createObjectURL(file):'riviera.jpg'
  const img=new Image()
  try{
    img.src=url
    await img.decode()
    if(current!==session)return
    const k=Math.min(1,240/Math.max(img.naturalWidth,img.naturalHeight))
    sample.width=Math.max(1,Math.round(img.naturalWidth*k))
    sample.height=Math.max(1,Math.round(img.naturalHeight*k))
    sampleCtx.drawImage(img,0,0,sample.width,sample.height)
    palette=extract(sampleCtx.getImageData(0,0,sample.width,sample.height).data)
    if(!file)palette.sort((a,b)=>b.v[1]-a.v[1])
    photo=img
    picking=false;drag=null;writing=false
    filename=file?file.name.replace(/\.[^.]+$/,''):'Riviera'
    original={layout:'overlay',x:.5,y:.5,overlay:32,left:36,right:36,frame:9,label:file?'':'Riviera',color:palette[0]}
    state={...original}
    index=0;timeline=[{...state}]
    $('palette').replaceChildren(...palette.map(c=>{
      const b=document.createElement('button')
      b.title='Pantone '+c.code+' · '+c.hex
      b.setAttribute('aria-label',b.title)
      b.style.background=c.hex
      b.style.color=c.v[0]<58?'#fff':'#121212'
      b.onclick=()=>change({color:c})
      return b
    }))
    $('settings').inert=false
    $('export').disabled=$('expand').disabled=false
    redraw()
  }catch(e){
    notice(file?'Couldn’t read this photo. Try a JPEG, PNG or WebP.':'Choose a photo to start.')
    console.error(e)
  }finally{if(file)URL.revokeObjectURL(url)}
}
function locate(e){
  const rect=canvas.getBoundingClientRect()
  return [(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height]
}
function overCard(x,y){return state.layout==='overlay'&&x>=card.x&&x<=card.x+card.w&&y>=card.y&&y<=card.y+card.h}
function position(x,y){
  state.x=clamp(x,card.w/2,1-card.w/2)
  state.y=clamp(y,card.h/2,1-card.h/2)
  render()
}
canvas.onpointerdown=e=>{
  if(!state||e.button!==0||!e.isPrimary)return
  const [x,y]=locate(e)
  if(picking){
    const {w,h,W,H,border,strip}=geometry()
    const sx=x*W-border-(state.layout==='left'?strip:0),sy=y*H-border
    if(sx<0||sx>=w||sy<0||sy>=h){notice('Pick a point inside the photo.');return}
    const pixel=document.createElement('canvas')
    pixel.width=pixel.height=1
    const pc=pixel.getContext('2d')
    pc.fillStyle='white';pc.fillRect(0,0,1,1)
    pc.drawImage(photo,Math.floor(sx),Math.floor(sy),1,1,0,0,1,1)
    change({color:nearest(lab(...pc.getImageData(0,0,1,1).data))})
    return
  }
  if(!overCard(x,y))return
  canvas.setPointerCapture(e.pointerId)
  drag={x:x-card.x-card.w/2,y:y-card.y-card.h/2}
  canvas.style.cursor='grabbing'
}
canvas.onpointermove=e=>{
  if(!state||picking||!e.isPrimary)return
  const [x,y]=locate(e)
  if(drag)position(x-drag.x,y-drag.y)
  else canvas.style.cursor=overCard(x,y)?'grab':'default'
}
canvas.onlostpointercapture=()=>{if(drag){drag=null;remember();canvas.style.cursor='grab'}}
canvas.onkeydown=e=>{
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
  if(!dir||!state||state.layout!=='overlay'||picking)return
  e.preventDefault()
  const step=e.shiftKey?.05:.005
  position(card.x+card.w/2+dir[0]*step,card.y+card.h/2+dir[1]*step)
  remember()
}
$('pick').onclick=()=>{
  picking=!picking
  redraw()
  if(picking)canvas.scrollIntoView({block:'nearest'})
}
$('undo').onclick=()=>restore(-1)
$('redo').onclick=()=>restore(1)
$('reset').onclick=()=>change(original)
$('size').oninput=e=>{state[state.layout]=Number(e.target.value);picking=false;redraw()}
$('size').onchange=()=>remember()
$('label').oninput=e=>{change({label:e.target.value},writing);writing=true}
$('label').onblur=()=>{writing=false}
document.querySelectorAll('[data-layout]').forEach(b=>b.onclick=()=>change({layout:b.dataset.layout}))
$('back').onclick=shuffle
$('add').onclick=()=>$('file').click()
$('file').onchange=e=>{if(e.target.files[0])openPhoto(e.target.files[0]);e.target.value=''}
document.addEventListener('keydown',e=>{
  if(!state||document.querySelector('dialog[open]')||e.target.tagName==='INPUT')return
  if(e.key==='Escape'&&picking){picking=false;redraw()}
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();restore(e.shiftKey?1:-1)}
})
window.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return
  e.preventDefault()
  $('drop').hidden=false
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true})
window.addEventListener('drop',e=>{
  e.preventDefault()
  $('drop').hidden=true
  if(e.dataTransfer.files.length&&!document.querySelector('dialog[open]'))openPhoto(e.dataTransfer.files[0])
})
window.addEventListener('paste',e=>{
  const f=e.clipboardData.files[0]
  if(f?.type.startsWith('image/')&&!document.querySelector('dialog[open]'))openPhoto(f)
})
$('hex').onclick=async()=>{
  try{await navigator.clipboard.writeText(state.color.hex);notice('Copied '+state.color.hex)}
  catch{
    window.getSelection().selectAllChildren($('hex').firstElementChild)
    notice(document.execCommand('copy')?'Copied '+state.color.hex:'Copy the highlighted hex value.')
  }
}
function search(){
  const term=$('query').value.trim().toLowerCase().replace(/^pantone\s*/,'')
  let list
  if(!term||/^#?[0-9a-f]{6}$/.test(term)){
    const point=term?fromHex(term):state.color.v
    list=[...coated,...tcx].map(c=>[delta(point,c.v),c]).sort((a,b)=>a[0]-b[0]).slice(0,48).map(p=>p[1])
  }else list=[...coated,...tcx].filter(c=>(c.code+' '+(c.name||'')+' '+c.hex).toLowerCase().includes(term))
  const results=$('results')
  results.replaceChildren()
  if(!list.length)results.textContent='No matching colors.'
  for(const c of list.slice(0,120)){
    const b=document.createElement('button'),chip=document.createElement('span'),txt=document.createElement('div'),small=document.createElement('small')
    chip.style.background=c.hex
    txt.textContent='PANTONE® '+c.code
    small.textContent=(c.name?c.name+' · ':'')+c.hex
    txt.append(small);b.append(chip,txt)
    b.onclick=()=>{change({color:c});$('colors').close()}
    results.appendChild(b)
  }
  results.scrollTop=0
}
$('browse').onclick=()=>{
  $('query').value='';search();$('colors').showModal();$('query').focus()
}
$('query').oninput=search
document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close()
  d.onclick=e=>{if(e.target===d&&(d.id==='large'||!d.matches(':hover')))d.close()}
})
function finishPick(){if(picking){picking=false;redraw()}}
$('expand').onclick=()=>{
  finishPick()
  $('large').querySelector('img').src=canvas.toDataURL('image/jpeg',.97)
  $('large').showModal()
}
$('format').onchange=()=>$('save').querySelector('span').textContent='Download '+$('format').value.toUpperCase()
$('export').onclick=()=>{
  finishPick()
  const {W,H,scale}=geometry()
  $('dimensions').textContent=Math.max(1,Math.round(W*scale))+' × '+Math.max(1,Math.round(H*scale))+' px'
  $('smallPreview').src=canvas.toDataURL('image/jpeg',.94)
  $('exportBox').showModal()
}
$('save').onclick=async()=>{
  const target=document.createElement('canvas'),type=$('format').value
  $('save').disabled=true
  try{
    render(target,true)
    const blob=await new Promise(resolve=>target.toBlob(resolve,'image/'+type,.97))
    if(!blob)throw Error('Empty export')
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download=filename+'-'+state.color.code.replaceAll(' ','-')+'.'+(type==='jpeg'?'jpg':type)
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    $('exportBox').close()
  }catch{$('exportBox').close();notice('Couldn’t export. Try a smaller photo.')}
  finally{target.width=target.height=1;$('save').disabled=false}
}
$('settings').inert=true
$('export').disabled=$('expand').disabled=true
shuffle()
openPhoto()
