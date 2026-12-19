import type { Tree } from './api'

type Design = Pick<Tree, 'name' | 'design' | 'items'>
const palettes = [['#0c5147','#31bc91','#b4ffe1'],['#33245d','#9e69d4','#e9c9ff'],['#184367','#4fa7e5','#d1f6ff'],['#682c56','#e075a1','#ffe0e8']]
const lamps = [['#ffd682'],['#bdeeff'],['#ff7ab6','#73dfff','#ffdb77']]
export function storyFile(tree: Design, invite: string): Promise<File> {
  const c = document.createElement('canvas')
  c.width=1080; c.height=1920
  const x = c.getContext('2d')!
  const [dark,mid,light] = palettes[tree.design%4]
  const colors=lamps[Math.floor(tree.design/12)]
  const bg=x.createLinearGradient(0,0,1080,1920)
  bg.addColorStop(0,'#0c142b');bg.addColorStop(.64,'#262247');bg.addColorStop(1,'#0f1524')
  x.fillStyle=bg;x.fillRect(0,0,1080,1920)
  let seed=873
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<165;i++){
    x.fillStyle='rgba(255,244,215,'+(random()*.6+.1)+')'
    x.beginPath();x.arc(random()*1080,random()*1510,random()*2.5+.7,0,Math.PI*2);x.fill()
  }
  x.textAlign='center';x.fillStyle='#ffdf98';x.font='600 42px sans-serif';x.fillText('MYTREE',540,140)
  x.fillStyle='#fff9eb';x.font='600 65px Georgia, serif';x.fillText('El árbol de',540,252)
  x.font='italic 76px Georgia, serif';x.fillText(tree.name,540,355,930)
  // Layered conifer, with custom foliage, topper and light palette.
  x.save();x.translate(540,480)
  for(let i=11;i>=0;i--){
    const top=30+i*65, radius=36+i*35, length=188
    const g=x.createLinearGradient(-radius,top,radius,top+length)
    g.addColorStop(0,dark);g.addColorStop(.5,mid);g.addColorStop(1,light)
    x.fillStyle=g;x.beginPath();x.moveTo(0,top-66)
    x.bezierCurveTo(-radius*.52,top+46,-radius,top+104,-radius,top+length-10)
    x.quadraticCurveTo(0,top+length+68,radius,top+length-10)
    x.bezierCurveTo(radius,top+104,radius*.52,top+46,0,top-66);x.fill()
    for(let j=0;j<20;j++){
      const a=-radius+radius*2*j/19
      x.strokeStyle=j%3===0?light:mid;x.globalAlpha=.35;x.lineWidth=2
      x.beginPath();x.moveTo(a*.24,top+23);x.lineTo(a,top+length-12-Math.abs(a/radius)*22);x.stroke()
    }
    x.globalAlpha=1
    for(let j=0;j<Math.ceil(radius/29);j++){
      const n=Math.ceil(radius/29), a=(j/(n-1||1)-.5)*radius*1.7,y=top+length+12-38*(a/radius)**2
      x.shadowColor=colors[j%colors.length];x.shadowBlur=23;x.fillStyle=colors[j%colors.length]
      x.beginPath();x.arc(a,y,5,0,Math.PI*2);x.fill()
    }
    x.shadowBlur=0
  }
  x.fillStyle='#ffdf80';x.shadowColor='#ffbf4a';x.shadowBlur=32;x.beginPath()
  const t=Math.floor(tree.design/4)%3
  if(t===0){for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?24:56;x.lineTo(Math.cos(a)*r,Math.sin(a)*r-55)}}
  else if(t===1){x.arc(0,-55,48,-1.2,3.8);x.bezierCurveTo(-4,-117,-21,-35,17,-100)}
  else{x.moveTo(0,-10);x.bezierCurveTo(-110,-90,-24,-138,0,-85);x.bezierCurveTo(24,-138,110,-90,0,-10)}
  x.closePath();x.fill();x.shadowBlur=0
  const shades={ruby:'#e85061',gold:'#ffd36d',ice:'#8dd9ff',rose:'#ff9ec5'}
  tree.items.slice(0,12).forEach((item,i)=>{const level=3+Math.floor(i/3)*2,r=(36+level*35)*.7,a=((i%3)-1)*r,y=105+level*65;const g=x.createRadialGradient(a-7,y-7,1,a,y,20);g.addColorStop(0,'#fff');g.addColorStop(.3,shades[item.color]);g.addColorStop(1,'#43233b');x.fillStyle=g;x.beginPath();x.arc(a,y,20,0,Math.PI*2);x.fill()})
  x.restore()
  x.fillStyle='#ffe2a1';x.font='600 45px Georgia, serif';x.fillText('Déjame un deseo',540,1575)
  x.fillStyle='#fff';x.font='36px sans-serif';x.fillText('para abrirlo en Navidad',540,1635)
  x.fillStyle='#fff';x.font='26px sans-serif';x.fillText('Abre el enlace de mi historia o usa el código:',540,1730)
  x.font='bold 43px monospace';x.fillText(invite.split('#a/')[1]||'',540,1800)
  x.fillStyle='#e3d4c6';x.font='25px sans-serif';x.fillText('logicgrove.github.io/MyTree/',540,1853)
  return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(new File([blob],'MyTree-historia.png',{type:'image/png'})):reject(new Error('No se pudo crear la imagen.')),'image/png'))
}
export function downloadStory(file: File){
  const url=URL.createObjectURL(file)
  const a=document.createElement('a');a.href=url;a.download=file.name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
