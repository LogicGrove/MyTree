import * as T from 'three'

const tau = Math.PI*2
const gold = new T.MeshStandardMaterial({ color:0xffcc66, metalness:.76, roughness:.24, emissive:0x9a4105, emissiveIntensity:.42 })

function star() {
  const pos: number[] = []
  function point(i: number) {
    const radius = i%2 ? .212 : .445
    return [Math.sin(tau*i/10)*radius,Math.cos(tau*i/10)*radius,0]
  }
  for (let i=0;i<10;i++) {
    pos.push(0,0,.142,...point(i+1),...point(i), 0,0,-.142,...point(i),...point(i+1))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.computeVertexNormals()
  return new T.Mesh(geo,gold)
}

function emblem(heart: boolean) {
  const shape = new T.Shape()
  if (heart) {
    shape.moveTo(0,.18)
    shape.bezierCurveTo(-.22,.55,-.72,.14,0,-.35)
    shape.bezierCurveTo(.72,.14,.22,.55,0,.18)
  } else {
    shape.moveTo(.12,.35)
    shape.bezierCurveTo(-.5,.51,-.49,-.48,.1,-.35)
    shape.quadraticCurveTo(.29,-.31,.35,-.12)
    shape.bezierCurveTo(-.03,-.21,-.16,.19,.12,.35)
  }
  const geo = new T.ExtrudeGeometry(shape,{depth:.075,bevelThickness:.045,bevelSize:.034,bevelSegments:4,curveSegments:22})
  geo.center()
  return new T.Mesh(geo,gold)
}

function glowMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'white')
  gradient.addColorStop(.15,'#ffffffaa')
  gradient.addColorStop(.42,'#ffffff44')
  gradient.addColorStop(1,'#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,64,64)
  return new T.CanvasTexture(canvas)
}

export function decorations(compact = false) {
  const group = new T.Group()
  // Turned walnut base with brass inlay.
  const profile = [[0,0],[.8,0],[.87,.05],[.87,.15],[.81,.20],[.59,.22],[.47,.36],[.48,.45],[.43,.47],[0,.47]]
  const stone = document.createElement('canvas')
  stone.width=stone.height=512
  const ctx=stone.getContext('2d')!
  const image=ctx.createImageData(512,512)
  for(let y=0;y<512;y++) for(let x=0;x<512;x++){
    const wave=x*.014+y*.008+Math.sin(y*.014)*.94+Math.sin(x*.018+y*.031)*.41+
      Math.sin(x*.043-y*.023)*.13+Math.sin(x*.1+y*.15)*.042+Math.sin(y*.21-x*.19)*.013
    const vein=Math.pow(Math.abs(Math.cos(wave)),270)
    const v=200-vein*50+Math.sin(x*.17+y*.13)*2+Math.sin(x*.055-y*.031)*6
    const i=(y*512+x)*4
    image.data[i]=v; image.data[i+1]=v-3; image.data[i+2]=v-9; image.data[i+3]=255
  }
  ctx.putImageData(image,0,0)
  const marble=new T.CanvasTexture(stone)
  marble.colorSpace=T.SRGBColorSpace
  marble.wrapS=marble.wrapT=T.RepeatWrapping
  marble.anisotropy=compact ? 2 : 4
  const floor=new T.Mesh(new T.CircleGeometry(2.12,80),new T.MeshStandardMaterial({map:marble,roughness:.27,metalness:.08}))
  floor.rotation.x=-Math.PI/2;floor.position.y=-.035;group.add(floor)
  const lip=new T.Mesh(new T.CylinderGeometry(2.12,2.1,.063,80),gold)
  lip.position.y=-.07
  group.add(lip)
  const pot = new T.Mesh(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),
    new T.MeshStandardMaterial({color:0x713921,roughness:.48}))
  group.add(pot)
  for (const [radius,height] of [[.865,.12],[.47,.42],[.78,.208]]) {
    const trim = new T.Mesh(new T.TorusGeometry(radius,.016,6,56),gold)
    trim.rotation.x = Math.PI/2
    trim.position.y = height
    group.add(trim)
  }
  const map = glowMap()
  const shadow = new T.Mesh(new T.PlaneGeometry(5.4,4),
    new T.MeshBasicMaterial({map,transparent:true,color:0x100c27,depthWrite:false,opacity:.94}))
  shadow.rotation.x = -Math.PI/2
  shadow.position.y = -.018
  group.add(shadow)
  const tops = [star(),emblem(false),emblem(true)]
  for (const top of tops) {
    top.position.y = 6.14
    group.add(top)
  }
  const halo = new T.Sprite(new T.SpriteMaterial({map,color:0xffad48,depthWrite:false,blending:T.AdditiveBlending}))
  halo.position.y = 6.14
  halo.scale.setScalar(1.53)
  group.add(halo)
  // Follow the branches in a continuous spiral, sagging between supports.
  const points = Array.from({length:161},(_,i)=>{
    const t = i/160
    const a = t*tau*5.53+3.1
    const radius = 2.01*Math.pow(1-t,.89)+.16
    return new T.Vector3(radius*Math.sin(a),1.32+4.33*t+.095*Math.cos(a*4),radius*Math.cos(a))
  })
  const line = new T.CatmullRomCurve3(points)
  const cable = new T.Mesh(new T.TubeGeometry(line,264,.009,4),
    new T.MeshStandardMaterial({color:0xad8041,roughness:.48,metalness:.48}))
  group.add(cable)
  const coords = line.getSpacedPoints(104)
  const bulbs = new T.InstancedMesh(new T.IcosahedronGeometry(.043,1),new T.MeshBasicMaterial(),coords.length)
  const geometry = new T.BufferGeometry().setFromPoints(coords)
  const colors = new T.Float32BufferAttribute(new Float32Array(coords.length*3),3)
  geometry.setAttribute('color',colors)
  const sparks = new T.Points(geometry,new T.PointsMaterial({map,transparent:true,vertexColors:true,
    depthWrite:false,blending:T.AdditiveBlending}))
  coords.forEach((v,i)=>bulbs.setMatrixAt(i,new T.Matrix4().setPosition(v)))
  group.add(bulbs,sparks)
  const palettes = [[0xffb443],[0x8bddff],[0xff4864,0x55ffe1,0x9b85ff,0xffcb43]].map(row=>row.map(c=>new T.Color(c)))
  const glowLights = (compact ? [12,60] : [12,35,60,85,100]).map(i=>{const l=new T.PointLight(0xffc66b,0,2.4,2);l.position.copy(coords[i]);group.add(l);return l})
  return { group, update(design:number, night:boolean) {
    tops.forEach((top,i)=>top.visible = Math.floor(design/4)%3===i)
    const lights = palettes[Math.floor(design/12)]
    const white = new T.Color(0xfffcf4)
    coords.forEach((_,i)=>{
      const tint = lights[i%lights.length]
      bulbs.setColorAt(i,night ? tint.clone().lerp(white,.84) : tint.clone().multiplyScalar(.69))
      colors.setXYZ(i,tint.r,tint.g,tint.b)
    })
    colors.needsUpdate = true
    bulbs.instanceColor!.needsUpdate = true
    glowLights.forEach((lamp,i)=>{lamp.color.copy(lights[i%lights.length]);lamp.intensity=night ? 3.2 : 0})
    sparks.visible = night
    sparks.material.size = 1.3
    halo.material.opacity = night ? .95 : .56
  } }
}

// A small studio panorama adds distinct softbox reflections to lacquer and brass.
export function studio(scene:T.Scene) {
  const canvas = document.createElement('canvas')
  canvas.width=256
  canvas.height=128
  const ctx=canvas.getContext('2d')!
  const sky=ctx.createLinearGradient(0,0,0,128)
  for(const [offset,color] of [[0,'#dfecff'],[.47,'#64688d'],[.53,'#242039'],[1,'#b77960']] as const) sky.addColorStop(offset,color)
  ctx.fillStyle=sky
  ctx.fillRect(0,0,256,128)
  ctx.fillStyle='#fffbf6'
  ctx.fillRect(201,29,25,24)
  ctx.fillRect(154,30,7,36)
  ctx.fillRect(20,25,28,30)
  const env = new T.CanvasTexture(canvas)
  env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment=env
  scene.environmentIntensity=.78
  scene.add(new T.HemisphereLight(0xfff7f0,0xb5b6e1,.86))
  for (const [x,y,z,color,intensity] of [[-4,8,6,0xffe6c4,2.1],[4,2,2,0xa4caff,1.08],[1,4,-5,0xffe3af,2.8]]) {
    const light=new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
}

