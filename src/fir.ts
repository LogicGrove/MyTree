import * as T from 'three'

const up = new T.Vector3(0,1,0)
const tau = Math.PI*2
const radial = (azimuth: number) => new T.Vector3(Math.sin(azimuth),0,Math.cos(azimuth))
const crown = (i: number) => 2.08*Math.pow(1-i/12.35,.86)
const tier = (i: number) => 1.08 + i*.395
// Index within the radial whorl of branches at each height.
const hooks = [[8,0],[5,7],[4,1],[2,0],[0,8],[1,2],[7,4],[5,3],[3,6],[1,4],[0,6],[3,4]]
const phases = [-.12,-.06,.04,.18,.12,-.04,.22,-.1,0,.4,0,.3]

export function makeFir(compact = false) {
  const group = new T.Group()
  const anchors: T.Vector3[] = []
  let seed = 431
  const rand = () => (seed = seed*16807%2147483647)/2147483647
  const stems: T.Matrix4[] = []
  const wood = (start: T.Vector3, tip: T.Vector3, radius: number) => {
    const axis = tip.clone().sub(start)
    const length = axis.length()
    stems.push(new T.Matrix4().compose(start.clone().lerp(tip,.5),
      new T.Quaternion().setFromUnitVectors(up,axis.normalize()), new T.Vector3(radius,length,radius)))
  }
  const barkMaterial = new T.MeshLambertMaterial({color:0x684326})
  const trunk = new T.Mesh(new T.CylinderGeometry(.012,.139,5.91,12),barkMaterial)
  trunk.position.y=5.91/2
  group.add(trunk)

  // Batch individual, tapered needles into a single draw. Darker roots and
  // brighter new growth approximate the light lost inside the crown.
  // Write into typed buffers directly. Keep only the used range on the GPU.
  let positions = new Float32Array((compact ? 80000 : 160000)*9)
  let colors = new Float32Array(positions.length)
  let cursor = 0
  const p = new T.Vector3(), side = new T.Vector3(), tip = new T.Vector3()
  function grow(source:Float32Array) {
    const target = new Float32Array(source.length*2)
    target.set(source)
    return target
  }
  function brush(start: T.Vector3, end: T.Vector3, light: number, size: number) {
    const axis = end.clone().sub(start)
    const length = axis.length()
    axis.normalize()
    const u = new T.Vector3(-axis.z,0,axis.x).normalize()
    const v = axis.clone().cross(u)
    const count = Math.ceil((compact ? 47 : 96)*length)
    if (cursor+count*9>positions.length) {
      positions = grow(positions)
      colors = grow(colors)
    }
    const twist = rand()*tau
    for (let k=0;k<count;k++) {
      const t = (k+rand())/count
      const a = twist + k*2.39996
      const c = Math.cos(a), s = Math.sin(a)
      const reach = size*(.72+.55*rand())*(1-.35*t*t*t)
      const bias = .37 + .37*rand() + t*t*.32
      const half = (compact ? .016 : .0098)*(.7+rand()*.65)
      p.copy(start).lerp(end,t)
      side.copy(u).multiplyScalar(-s).addScaledVector(v,c).multiplyScalar(half)
      tip.copy(p).addScaledVector(axis,bias*reach)
        .addScaledVector(u,c*reach).addScaledVector(v,s*.75*reach)
      tip.y += reach*.19
      positions.set([p.x-side.x,p.y-side.y,p.z-side.z, p.x+side.x,p.y+side.y,p.z+side.z, tip.x,tip.y,tip.z],cursor)
      const value = light*(.26+rand()*.48+.48*t*t)*(1+.48*s)
      colors.set([value*.16,value*.21,value*.19, value*.27,value*.39,value*.33,
        value*(.82+rand()*.61+.39*t),value*1.37,value*(1.12-.24*t)],cursor)
      cursor+=9
    }
  }

  for (let level=0;level<12;level++) {
    const branches = [11,10,10,9,9,8,8,7,7,6,6,5][level]
    const radius = crown(level)
    for (let index=0;index<branches;index++) {
      const slot = hooks.findIndex(([i,j])=>i===level && j===index)
      const angle = tau*index/branches + phases[level]+(slot<0 ? (rand()-.5)*.24 : 0)
      const dir = radial(angle)
      const span = radius*(slot<0 ? .81+rand()*.24 : 1.05)+ (slot<0 ? 0 : .16)
      const base = tier(level)+rand()*.12
      const droop = .14+span*(.12+rand()*.14)
      function branch(t: number) {
        const pos = dir.clone().multiplyScalar(t*span)
        pos.y = base+.23-droop*Math.sin(t*2.26)+t*t*(.18+level*.009)
        return pos
      }
      const tip = branch(1)
      if (slot>=0) anchors[slot] = tip
      const brightness = .68 + Math.cos(angle+.87)*.22 + rand()*.25
      let last = branch(0)
      const parts = Math.max(4,Math.ceil(span*4))
      for (let k=1;k<=parts;k++) {
        const t = k/parts
        const next = branch(t)
        wood(last,next,.009+.019*(1-t))
        brush(last,next,(.19+.76*t*t)*brightness,.12)
        last = next
      }

      // Each bough has two staggered rows of side shoots with smaller forks.
      const pairs = Math.ceil(span*4.2)
      for (let k=0;k<pairs*2;k++) {
        const t = .1+.81*(k+rand())/(2*pairs)
        const side = k%2 ? 1 : -1
        const origin = branch(t)
        const bearing = angle+side*(.66+rand()*.48)
        const length = (.25+span*.31)*(1-.65*t)*(.84+.35*rand())
        const end = origin.clone().addScaledVector(radial(bearing),length)
        end.y += length*(-.05+rand()*.55)-.042
        wood(origin,end,.009)
        const light = (.18+.82*t*t)*brightness*(1.05+.28*Math.cos(bearing+1))
        brush(origin,end,light,.122)
        for (let j=0;j<3;j++) {
          const root = origin.clone().lerp(end,.23+.24*j)
          const axis = radial(bearing + (j%2 ? -1 : 1)*side*(.5+rand()*.39))
          const bud = root.clone().addScaledVector(axis,length*(.55-.08*j))
          bud.y += .045+rand()*.11
          brush(root,bud,light*(.86+.69*rand()),.106)
        }
      }
      const shoot = tip.clone().addScaledVector(dir,.11)
      shoot.y += .09+rand()*.13
      brush(tip,shoot,brightness*1.48,.105)
    }
  }
  for (let i=0;i<16;i++) {
    const y = 4.12+i*.104
    const end = radial(i*2.39).multiplyScalar((5.95-y)*.22)
    end.y = y+.16
    brush(new T.Vector3(0,y,0),end,.59,.117)
  }
  brush(new T.Vector3(0,5.37,0),new T.Vector3(.01,5.9,0),1,.1)
  const bark = new T.InstancedMesh(new T.CylinderGeometry(.49,1,1,5,1,true),
    barkMaterial,stems.length)
  stems.forEach((m,i)=>bark.setMatrixAt(i,m))
  const foliage = new T.BufferGeometry()
  foliage.setAttribute('position',new T.BufferAttribute(positions.subarray(0,cursor),3))
  foliage.setAttribute('color',new T.BufferAttribute(colors.subarray(0,cursor),3))
  foliage.computeVertexNormals()
  const needles = new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:.88, metalness:0})
  const leaves = new T.Mesh(foliage,needles)
  group.add(bark,leaves)
  const palette = ['#4fa87a','#b592eb','#95d2ed','#ef9fba'].map(c=>new T.Color(c))
  return { group, anchors, tint(index:number, night:boolean) {
    needles.color.copy(palette[index]).multiplyScalar(night ? .72 : 1.16)
  } }
}

