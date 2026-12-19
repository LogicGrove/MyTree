import { randomBytes } from 'node:crypto'
import { promisify } from 'node:util'
import { crc32, deflate } from 'node:zlib'
import deployment from '../deployment.json' with { type: 'json' }

const width = 1200, height = 630
const tones = ['menta', 'lila', 'azul hielo', 'rosa']
const tips = ['una estrella', 'una luna', 'un corazón']
const lamps = ['cálidas', 'frías', 'multicolor']
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;')

export async function preview(req, res, code, tree, image, production) {
  if (image) {
    const bytes = req.method === 'HEAD' ? undefined : await treeImage(tree)
    res.setHeader('Content-Type', 'image/png')
    if (bytes) res.setHeader('Content-Length', bytes.length)
    return res.end(bytes)
  }
  const url = deployment.apiOrigin + '/a/' + code
  const destination = (production ? 'https://logicgrove.github.io/MyTree/' : '/') + '#a/' + code
  const title = 'El árbol de ' + escape(tree.name) + ' · MyTree'
  const description = 'Personaliza una bola y deja un mensaje secreto para Navidad.'
  const d = tree.design
  const alt = 'Árbol de ' + escape(tree.name) + ' de color ' + tones[d%4] + ' con ' +
    tips[Math.floor(d/4)%3] + ' y luces ' + lamps[Math.floor(d/12)]
  const nonce = randomBytes(16).toString('base64')
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'`)
  // A 30x would send crawlers to the static page and strip the tree-specific card.
  res.end(req.method === 'HEAD' ? undefined : `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="es_ES">
<meta property="og:site_name" content="MyTree">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${url}.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${width}">
<meta property="og:image:height" content="${height}">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${url}.png">
<meta name="twitter:image:alt" content="${alt}">
<script nonce="${nonce}">location.replace("${destination}")</script></head>
<body><main><h1>${title}</h1><p>${description}</p>
<a href="${destination}">Abrir el árbol</a>
<noscript><img src="/a/${code}.png" width="300" alt="${alt}"></noscript>
</main></body></html>`)
}

// Rasterize a small deterministic illustration without any browser or native libraries.
// Each RGB scanline includes the leading PNG filter byte.
const stride = width*3+1
const compress = promisify(deflate)
function chunk(name, bytes) {
  const block = Buffer.alloc(bytes.length+12)
  block.writeUInt32BE(bytes.length)
  block.write(name,4)
  bytes.copy(block,8)
  block.writeUInt32BE(crc32(block.subarray(4,-4)),block.length-4)
  return block
}

async function png(pixels) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height,4)
  header[8] = 8
  header[9] = 2
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'), chunk('IHDR',header),
    chunk('IDAT',await compress(pixels,{level:4})),chunk('IEND',Buffer.alloc(0))])
}

function brush(pixels) {
  return (x,y,r,color,alpha=1,ry=r) => {
    const red = color>>16, green = color>>8&255, blue = color&255
    for (let j=Math.max(0,Math.ceil(y-ry));j<=Math.min(height-1,y+ry);j++) {
      const dx = r*Math.sqrt(Math.max(0,1-((j-y)/ry)**2))
      const end = Math.min(width-1,Math.floor(x+dx))
      for (let i=Math.max(0,Math.ceil(x-dx)), k=j*stride+i*3+1;i<=end;i++,k+=3) {
        pixels[k] += (red-pixels[k])*alpha
        pixels[k+1] += (green-pixels[k+1])*alpha
        pixels[k+2] += (blue-pixels[k+2])*alpha
      }
    }
  }
}

function starscape() {
  const pixels = Buffer.alloc(stride*height)
  const dot = brush(pixels)
  for (let y=0;y<height;y++) {
    for (let x=0,k=y*stride+1;x<width;x++,k+=3) {
      const light = Math.max(0, 1-((x-600)/800)**2-((y-450)/490)**2)
      pixels[k]=10+light*69
      pixels[k+1]=15+light*83
      pixels[k+2]=36+light*111
    }
  }
  let seed = 113
  const rand = () => (seed=seed*16807%2147483647)/2147483647
  for (let i=0;i<860;i++) {
    const x=rand()*width,y=rand()*height
    dot(x,y,.5+rand()*1.7,0xffffff,.25+rand()*.65)
    if(i%21===0) {
      dot(x,y,4,0xffddb4,.85,.85)
      dot(x,y,.85,0xffeed2,.85,6)
      dot(x,y,10,0xffdda2,.09)
    }
  }
  for (let row=0;row<3;row++) {
    for(let i=0;i<125;i++) {
      const x=rand()*width,y=530+row*34+Math.cos(x/73)*18
      const h=12+rand()*(40+Math.abs(x-600)*.33)
      const shadow=[0x304469,0x243257,0x121e3a][row]
      for(let j=0;j<h;j+=2) dot(x,y-h+j,(j% (h/4))*.42+j*.18,shadow,1,1.8)
      dot(x,y+47,95,shadow,1,59)
    }
  }
  dot(600,680,850,0x7e8eb9,1,143)
  dot(770,713,950,0xabbad5,1,156)
  dot(600,566,245,0x283753,.55,24)
  for (let i=0;i<100;i++) dot(rand()*width,570+rand()*60,1+rand()*4,0xf5fbff,.45,1)
  return pixels
}

const foliage = [[0x07372f,0x188560,0x7bf4bc],[0x362355,0x9062bb,0xeccaff],
  [0x143965,0x479cce,0xc0f4ff],[0x612255,0xc3508a,0xffc7cf]]
const bulbs = [[0xffb443],[0x8bddff],[0xff4864,0x55ffe1,0x9b85ff,0xffcb43]]
const colors = {ruby:0xe51335,gold:0xffae28,ice:0x37b5f6,rose:0xf453a6}
let backdrop
const images = new Map()
function treeImage({design, items}) {
  const ornaments = items.slice(0,12).map(({color,ornament})=>[color,ornament])
  const key = JSON.stringify([design,ornaments])
  // Always check the live public tree first. Share only identical artwork.
  if (!images.has(key)) {
    if (images.size >= 24) images.delete(images.keys().next().value)
    images.set(key, draw(design, ornaments).catch(error=>{ images.delete(key); throw error }))
  }
  return images.get(key)
}

const backgrounds = new Map()
function branches(tone) {
  if (backgrounds.has(tone)) return backgrounds.get(tone)
  const pixels=Buffer.from(backdrop ??= starscape())
  const dot=brush(pixels)
  const [shade,mid,tip]=foliage[tone]
  let seed=127
  const random=()=>(seed=seed*16807%2147483647)/2147483647
  for(let i=500;i<=567;i++) dot(600,i,20,0x623c2b,1,3)
  for(let tier=9;tier>=0;tier--) {
    const r=31+tier*18, y=86+tier*40
    for(let j=0;j<68;j++) {
      const end=(random()-.5)*2*r, len=70+random()*32-22*(end/r)**2
      for(let i=0;i<45;i++) {
        const t=i/44, x=600+end*(.35*t+.65*t*t), h=y+len*t
        dot(x,h,12-9*t,shade)
        dot(x,h-3,10-8*t,mid,.58)
        dot(x+random()*18-9,h,random()*2+1,tip,.45,random()*6+1)
      }
    }
  }
  backgrounds.set(tone,pixels)
  return pixels
}

async function draw(design, ornaments) {
  const pixels=Buffer.from(branches(design%4))
  const dot=brush(pixels)
  const lights=bulbs[Math.floor(design/12)]
  function glow(x,y,r,c) {
    for(let i=24;i>0;i--) dot(x,y,r*i/24,c,.014+(24-i)*.002)
  }
  for(let row=0;row<7;row++) {
    const n=5+row*2
    for(let i=0;i<=n;i++) {
      const t=2*i/n-1,x=600+(20+26*row)*t,y=120+row*62+22*(1-t*t)
      const color=lights[i%lights.length]
      glow(x,y,19,color)
      dot(x,y,4.4,color)
      dot(x,y,2.7,0xfff9dd)
    }
  }
  const topper=Math.floor(design/4)%3
  glow(600,65,68,0xffbb4a)
  const gold=0xffdb77
  if(topper===0) {
    for(let i=0;i<5;i++) {
      const a=i*Math.PI*.4
      for(let j=0;j<39;j++) dot(600+j*Math.sin(a),65-j*Math.cos(a),15-j*.38,gold)
    }
    glow(600,65,18,0xffffff)
  } else if(topper===1) {
    for(let y=-32;y<=32;y++) for(let x=-32;x<=32;x++) {
      if(x*x+y*y<=32**2 && (x-15)**2+(y+11)**2>29**2) dot(600+x,65+y,.6,gold)
    }
  } else {
    for(let i=0;i<=60;i++) {
      const t=i/60
      for(const sign of [-1,1]) dot(600+sign*(1-t)*15,54+t*43,20*(1-t)+.3,gold)
    }
  }
  const spots=[[0,178],[-44,230],[44,242],[-86,299],[0,307],[79,294],[-54,365],[56,367],
    [-113,431],[-39,457],[48,419],[117,470]]
  ornaments.forEach(([color,style],i)=>{
    const x=600+spots[i][0],y=spots[i][1]
    const shape=(style??0)%3, finish=Math.floor((style??0)/9)
    const h=shape===0?17:23
    dot(x,y-h,5,gold,1,6)
    for(let j=-h;j<=h;j++) {
      const t=j/h
      const r=Math.sqrt(1-t*t)*(shape===0?17:shape===1?13:13+7*t)
      dot(x,y+j,r,0x28162f,1,.6)
      if(r>2 && j<h-2) dot(x-1,y+j,r-1,colors[color],1,.6)
    }
    const pattern=Math.floor((style??(i%3)*3)/3)%3
    for(let k=-8;k<=8;k++) {
      if(pattern===0) {
        for(let a=0;a<3;a++) dot(x+Math.sin(a*Math.PI/3)*k,y+2+Math.cos(a*Math.PI/3)*k,1.1,gold,.8)
      } else {
        dot(x+k,y+3+(pattern===1?k*.8:3*Math.sin(k*.5)),1.6,gold,.9)
      }
    }
    dot(x-3,y-6,7,0xffffff,[.24,.15,.07][finish])
    dot(x-5,y-8,3,0xffffff,[.87,.48,.15][finish])
  })
  return png(pixels)
}
