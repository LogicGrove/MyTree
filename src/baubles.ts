import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { Ornament } from './api'

const tau = 2 * Math.PI
const colors = { ruby: 0xe51335, gold: 0xf6a328, ice: 0x37b5f6, rose: 0xf453a6 }
const brass = new MeshStandardMaterial({ color: 0xffdc86, metalness: .74, roughness: .25 })
const lacquer = new Map<string, MeshStandardMaterial>()
const finishes = [
  { metalness: .38, roughness: .17 },
  { metalness: .25, roughness: .42 },
  { metalness: .035, roughness: .88 },
]
const designs = new Map<number, [BufferGeometry, BufferGeometry]>()

// All the relief, cap and hanging wire share a single indexed mesh.
class Surface {
  private positions: number[] = []
  private faces: number[] = []

  rings(rows: number, sides: number, point: (angle: number, row: number) => Vector3, closed = false) {
    const start = this.positions.length / 3
    for (let j = 0; j < rows; j++) {
      const row = start + sides * j
      const next = start + sides * ((j + 1) % rows)
      for (let i = 0; i < sides; i++) {
        const p = point(tau * i / sides, j)
        this.positions.push(p.x, p.y, p.z)
        if (!closed && j === rows - 1) continue
        const k = (i + 1) % sides
        this.faces.push(row+i, row+k, next+i, row+k, next+k, next+i)
      }
    }
  }

  // Sweep a wire along a curve. Its frame follows the normal of the bauble.
  wire(points: Vector3[], radius: number, closed = false, axis?: Vector3) {
    const n = points.length
    const frames = points.map((p, i) => {
      const before = closed ? (i+n-1)%n : Math.max(0, i-1)
      const after = closed ? (i+1)%n : Math.min(n-1, i+1)
      const tangent = points[after].clone().sub(points[before]).normalize()
      const a = tangent.clone().cross(axis ?? p).normalize()
      return [a, tangent.cross(a)]
    })
    this.rings(n, 5, (angle, j) => points[j].clone()
      .addScaledVector(frames[j][0], radius * Math.cos(angle))
      .addScaledVector(frames[j][1], radius * Math.sin(angle)), closed)
    if (!closed && !axis) {
      // The free ends of the snowflake branches have small chamfered tips.
      const tip = points[n-1].clone().sub(points[n-2]).setLength(radius*.65).add(points[n-1])
      const end = this.positions.length/3
      this.positions.push(tip.x, tip.y, tip.z)
      for (let k=0; k<5; k++) this.faces.push(end-5+k, end-5+(k+1)%5, end)
    }
  }

  get offset() { return this.positions.length }

  build(shape: number, start = 0) {
    // Warp the enamel and the embossed gold together. Leave the cap, hook
    // and suspension point untouched so every silhouette fits the same tree.
    if (shape) for (let i=start; i<this.positions.length; i+=3) {
      const y = this.positions[i+1]
      const width = shape === 1 ? .74 : .79 - .36*y
      this.positions[i] *= width
      this.positions[i+1] = shape === 1 ? y*1.12-.10 : y*1.2-.10
      this.positions[i+2] *= width
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setIndex(this.faces)
    geometry.computeVertexNormals()
    return geometry
  }
}

function polar(angle: number, y: number, radius: number) {
  return new Vector3(Math.sin(angle)*radius, y, Math.cos(angle)*radius)
}

function sphere(angle: number, latitude: number, radius = 1) {
  return polar(angle, Math.sin(latitude)*radius, Math.cos(latitude)*radius)
}

function circle(n: number, point: (angle: number) => Vector3) {
  return Array.from({ length: n }, (_, i) => point(tau*i/n))
}

function hanger(metal: Surface) {
  // Scalloped skirt, rolled rims and a small recessed crown.
  const profile = [[.19,.96], [.23,.98], [.23,1.005], [.21,1.012], [.19,1.114],
    [.212,1.125], [.212,1.145], [.18,1.158], [.15,1.14], [0,1.14]]
  metal.rings(profile.length, 48, (angle, j) => {
    const [r, y] = profile[j]
    const flute = Math.cos(12*angle)
    return polar(angle, y + (j < 2 ? .017*flute : 0), r + (j === 3 || j === 4 ? .018*flute : 0))
  })
  metal.wire(circle(20, a => new Vector3(.105*Math.sin(a), 1.22+.105*Math.cos(a), 0)),
    .022, true, new Vector3(0,0,1))
  const top = new Vector3(0,1.9,0)
  for (const sign of [-1,1]) {
    metal.wire([new Vector3(0,1.31,sign*.014), top], .012, false, new Vector3(1,0,0))
  }
}

function snowflakes(metal: Surface) {
  for (let i = 0; i < 6; i++) {
    const center = i*tau/6
    const stud = sphere(center, 0, 1.016)
    metal.rings(5, 8, (a,j) => sphere(a, (j/4-.5)*Math.PI, .056).add(stud))
    for (let k = 0; k < 6; k++) {
      const ray = k*tau/6
      const at = (d: number, offset = 0) => sphere(
        center + d*Math.sin(ray) + offset*Math.cos(ray),
        d*Math.cos(ray) - offset*Math.sin(ray), 1.012)
      metal.wire([at(0), at(.19), at(.38)], .031)
      for (const side of [-1,1]) metal.wire([at(.17), at(.28,.11*side)], .023)
    }
  }
  for (const sign of [-1,1]) metal.wire(circle(48, a => sphere(a,sign*.48,1.01)), .015, true)
}

function design(shape: number, style: number): [BufferGeometry, BufferGeometry] {
  const shell = new Surface()
  const metal = new Surface()
  hanger(metal)
  const relief = metal.offset
  const twist = style === 1
  const rows = 24
  shell.rings(rows+1, 48, (angle,j) => {
    const lat = (j/rows - .5) * Math.PI
    if (!twist) return sphere(angle, lat)
    const groove = .035*(1-Math.cos(12*angle))*Math.cos(lat)**2
    return sphere(angle + lat, lat, 1-groove)
  })

  if (style === 0) snowflakes(metal)
  if (twist) {
    // Follow every second raised rib from pole to pole.
    for (let i = 0; i < 6; i++) {
      metal.wire(Array.from({ length: rows+1 }, (_,j) => {
        const lat = (j/rows - .5)*Math.PI
        return sphere(i*tau/6+lat, lat, 1.008)
      }), .022)
    }
  }
  if (style === 2) {
    for (const sign of [-1,1]) {
      metal.wire(circle(96, a => sphere(a,sign*.24*Math.cos(6*a),1.012)), .032, true)
      metal.wire(circle(48, a => sphere(a,sign*.36,1.009)), .018, true)
    }
    for (let i = 0; i < 12; i++) {
      const bead = sphere(i*tau/12, 0, 1.012)
      metal.rings(5, 8, (a,j) => sphere(a, (j/4-.5)*Math.PI, .072).add(bead))
    }
  }
  return [shell.build(shape), metal.build(shape, relief)]
}

// Units are sphere radii. Branch attachment is at (0, 1.9, 0).
export function makeBauble(color: Ornament['color'], variant: number, ornament?: number): Group {
  const code = ornament !== undefined && Number.isInteger(ornament) && ornament >= 0 && ornament < 27
    ? ornament : (Math.abs(Math.trunc(variant)) % 3) * 3
  const profile = code % 9
  const finish = Math.floor(code / 9)
  const meshes = designs.get(profile) ?? design(profile % 3, Math.floor(profile / 3))
  designs.set(profile, meshes)
  const key = color + finish
  const enamel = lacquer.get(key) ?? new MeshStandardMaterial({
    color: colors[color], ...finishes[finish],
    emissive: colors[color], emissiveIntensity: .065,
  })
  lacquer.set(key, enamel)
  const group = new Group()
  group.add(new Mesh(meshes[0], enamel), new Mesh(meshes[1], brass))
  return group
}

