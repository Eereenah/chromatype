import books from './books.js'
const f=n=>n>216/24389?Math.cbrt(n):(24389/27*n+16)/116
const lut=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
export function lab(r,g,b){
  r=lut[r];g=lut[g];b=lut[b]
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047)
  const y=f(.2126729*r+.7151522*g+.072175*b)
  const z=f((.0193339*r+.119192*g+.9503041*b)/1.08883)
  return [116*y-16,500*(x-y),200*(y-z)]
}
export const fromHex=h=>lab(...h.replace('#','').match(/../g).map(s=>parseInt(s,16)))
export const [coated,tcx]=books.map(rows=>rows.map(([code,hex,name])=>({code,hex,name,v:fromHex(hex)})))
const sq=x=>x*x, dist=(x,y)=>sq(x[0]-y[0])+sq(x[1]-y[1])+sq(x[2]-y[2])
const deg=Math.PI/180, ratio=c=>Math.sqrt(c**7/(c**7+25**7)), hue=(a,b)=>(Math.atan2(b,a)/deg+360)%360
// CIEDE2000 with default weights
export function delta([l,a,b],[L,A,B]){
  const scale=1+.5*(1-ratio((Math.hypot(a,b)+Math.hypot(A,B))/2))
  a*=scale; A*=scale
  const c=Math.hypot(a,b),C=Math.hypot(A,B),h=hue(a,b),H=hue(A,B)
  const mid=(c+C)/2, light=sq((l+L)/2-50), diff=H-h,sum=H+h
  const dh=!c||!C?0:Math.abs(diff)<=180?diff:diff>180?diff-360:diff+360
  const avg=!c||!C?sum:Math.abs(diff)<=180?sum/2:(sum+(sum<360?360:-360))/2
  const t=1-.17*Math.cos((avg-30)*deg)+.24*Math.cos(2*avg*deg)+.32*Math.cos((3*avg+6)*deg)-.20*Math.cos((4*avg-63)*deg)
  const dl=(L-l)/(1+.015*light/Math.sqrt(20+light)),dc=(C-c)/(1+.045*mid)
  const dH=2*Math.sqrt(c*C)*Math.sin(dh*deg/2)/(1+.015*mid*t)
  return Math.sqrt(dl*dl+dc*dc+dH*dH-2*ratio(mid)*Math.sin(60*deg*Math.exp(-sq((avg-275)/25)))*dc*dH)
}
export function nearest(point){
  let best=Infinity,match
  for(const item of coated){
    const d=delta(point,item.v)
    if(d<best){best=d;match=item}
  }
  return match
}
// Group similar pixels then use population-weighted k-means in CIELAB.
export function extract(data){
  const bins=new Map()
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]<100) continue
    const r=data[i],g=data[i+1],b=data[i+2],k=(r>>3)*1024+(g>>3)*32+(b>>3)
    if(!bins.has(k))bins.set(k,[0,0,0,0])
    const s=bins.get(k)
    s[0]+=r;s[1]+=g;s[2]+=b;s[3]++
  }
  const pts=[...bins.values()].map(([r,g,b,n])=>({v:lab(Math.round(r/n),Math.round(g/n),Math.round(b/n)),n,d:Infinity}))
  if(!pts.length)return [nearest([100,0,0])]
  const centers=[pts.reduce((a,b)=>a.n>=b.n?a:b).v]
  while(centers.length<Math.min(18,pts.length)){
    let max=0,add
    for(const p of pts){
      p.d=Math.min(p.d,dist(p.v,centers.at(-1)))
      const rank=p.d*Math.sqrt(p.n)
      if(rank>max){max=rank;add=p.v}
    }
    if(!add)break
    centers.push(add)
  }
  let totals
  for(let i=0;i<12;i++){
    totals=centers.map(()=>[0,0,0,0])
    for(const {v,n} of pts){
      let index=0,best=Infinity
      for(let j=0;j<centers.length;j++){
        const d=dist(v,centers[j])
        if(d<best){index=j;best=d}
      }
      const t=totals[index]
      for(let j=0;j<3;j++)t[j]+=v[j]*n
      t[3]+=n
    }
    totals.forEach(([l,a,b,n],j)=>{if(n)centers[j]=[l/n,a/n,b/n]})
  }
  const count=totals.reduce((s,t)=>s+t[3],0)
  const candidates=centers.map((v,i)=>({v,n:totals[i][3],chroma:Math.hypot(v[1],v[2])})).filter(c=>c.n>0).sort((a,b)=>b.n-a.n)
  const selected=[]
  while(selected.length<6&&candidates.length){
    let best=-1,index=-1
    candidates.forEach(({v,n,chroma},i)=>{
      const diff=Math.min(40,...selected.map(p=>delta(v,p.v)))
      if(diff<6||(selected.length&&n<count*.002))return
      const score=n**.62*(1+chroma/110)*diff**1.45
      if(score>best){best=score;index=i}
    })
    if(index<0)break
    selected.push(candidates.splice(index,1)[0])
  }
  return [...new Set(selected.map(p=>nearest(p.v)))]
}
