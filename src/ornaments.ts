import type { Ornament } from './api'

const glass = {
  ruby: ['#ffaca0','#ff4752','#c40829','#52031b','#ff4b32'],
  gold: ['#fff8cd','#ffca50','#d37b11','#612508','#ffcd57'],
  ice:  ['#efffff','#79ddff','#1989d1','#092f6e','#42ddff'],
  rose: ['#ffedf8','#ff89be','#d5307c','#6a1045','#ff829e'],
}

const silhouettes = [
  'M0-90A90 90 0 1 1 0 90A90 90 0 1 1 0-90',
  'M0-92A67 101 0 1 1 0 110A67 101 0 1 1 0-92',
  'M0-98C-31-98-78-11-78 45C-78 139 78 139 78 45C78-11 31-98 0-98',
]
const times = (count:number, draw:(i:number)=>string) =>
  Array.from({length:count}, (_,i)=>draw(i)).join('')

function filigree(pattern:number) {
  if (pattern === 1) return times(6,i =>
    `<path d="M${-310+i*93} -112q-5 60 105 112t105 112" stroke-width="4"/>`)
  if (pattern === 2) return `
    <path d="M-96 0q16 43 32 0t32 0t32 0t32 0t32 0t32 0 M-96 0q16-43 32 0t32 0t32 0t32 0t32 0t32 0" stroke-width="3.3"/>
    <path d="M-96-34Q0-26 96-34M-96 34Q0 42 96 34" stroke-width="2"/>
    ${times(6,i=>`<circle cx="${i*32-80}" r="4" stroke-width="2.8" fill="#fff7cc"/>`)}`
  const flake = times(6,i=>
    `<path transform="rotate(${i*60})" d="M0 0V-33 M-9-24L0-15 9-24"/>`)
  return `<path d="M-96-46Q0-38 96-46 M-96 40Q0 48 96 40" stroke-width="2"/>
    <g stroke-width="4.5">${flake}
      ${[-1,1].map(side=>`<g transform="translate(${side*76} -2) scale(.5 .9)">${flake}</g>`).join('')}
    </g>`
}

// Namespaced paint and clip references let the editor and multiple tree
// ornaments share the same document without inheriting each other's colour.
export function ornamentArt(color: Ornament['color'], ornament: number, uid: string): string {
  const shape = ornament % 3
  const pattern = Math.floor(ornament / 3) % 3
  const finish = Math.floor(ornament / 9)
  const [light,mid,base,shade,rim] = glass[color] ?? glass.ruby
  const edge = silhouettes[shape] ?? silhouettes[0]
  const id = 'bauble-' + uid.replace(/[^\w-]/g,'') + '-'
  const gold = `url(#${id}gold)`
  const shine = [1,.44,.08][finish] ?? 1
  const bottom = [90,110,116][shape] ?? 90
  const x = [1,.74,.79][shape] ?? 1
  const y = [0,9,13][shape] ?? 0
  return `<svg xmlns="http://www.w3.org/2000/svg" class="ornament-art" aria-hidden="true" viewBox="-94 -126 188 ${bottom+130}">
    <defs>
      <linearGradient id="${id}gold" x1="0%" x2="100%">
        <stop stop-color="#9d510e"/><stop offset=".14" stop-color="#ffe29a"/>
        <stop offset=".29" stop-color="#fffadf"/><stop offset=".47" stop-color="#edac42"/>
        <stop offset=".62" stop-color="#c77518"/><stop offset=".82" stop-color="#fff0ae"/>
        <stop offset="1" stop-color="#88430a"/>
      </linearGradient>
      <radialGradient id="${id}glass" cx="33%" cy="24%" r="80%">
        <stop stop-color="${light}"/><stop offset=".3" stop-color="${mid}"/>
        <stop offset=".61" stop-color="${base}"/><stop offset=".9" stop-color="${shade}"/>
        <stop offset="1" stop-color="${rim}"/>
      </radialGradient>
      <radialGradient id="${id}rim" cx="50%" cy="48%" r="53%">
        <stop offset=".68" stop-color="${base}" stop-opacity="0"/>
        <stop offset=".91" stop-color="${shade}" stop-opacity=".46"/>
        <stop offset="1" stop-color="${light}" stop-opacity=".7"/>
      </radialGradient>
      <linearGradient id="${id}light" x2="0" y2="100%">
        <stop stop-color="white" stop-opacity=".93"/>
        <stop offset="1" stop-color="white" stop-opacity=".05"/>
      </linearGradient>
      <clipPath id="${id}edge"><path d="${edge}"/></clipPath>
    </defs>
    <g stroke="none" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${edge}" fill="url(#${id}glass)"/>
      <g clip-path="url(#${id}edge)">
        <path d="${edge}" fill="url(#${id}rim)" opacity="${.22+.78*shine}"/>
        <g transform="translate(0 ${y}) scale(${x} ${shape ? 1.1 : 1})">
          <g stroke="${gold}">${filigree(pattern)}</g>
          <g opacity="${shine}">
            <path d="M-80-17Q-64-78-4-78Q-33-63-31-31Q-62-33-80-17" fill="url(#${id}light)"/>
            <path d="M-59-58L-49-33M-72-38L-29-53" stroke="${base}" stroke-width="2.3" opacity=".34"/>
            <path d="M33-72Q78-51 81-8Q72-34 60-37Q58-54 33-72" fill="white" opacity=".52"/>
            <ellipse cx="-24" cy="-58" rx="8" ry="3" transform="rotate(-32 -24 -58)" fill="white"/>
            <path d="M-62 48Q-40 86 17 81Q-27 90-62 48" fill="${light}" opacity=".71"/>
          </g>
        </g>
      </g>
      <path d="${edge}" stroke="${light}" stroke-width="1" opacity=".57"/>
      <ellipse cy="-85" rx="22" ry="5" fill="${shade}" opacity=".44"/>
      <circle cy="-110" r="10" stroke="${gold}" stroke-width="4.2"/>
      <g fill="${gold}" stroke="#874008" stroke-width=".7">
        <path d="M-17-102H17L21-86Q16-80 11-86Q5-80 0-86Q-5-80-11-86Q-16-80-21-86Z"/>
        <rect x="-19" y="-105" width="38" height="5" rx="2.5"/>
        <rect x="-21" y="-91" width="42" height="4" rx="2"/>
      </g>
      <path d="M-14-98L-15-93M-7-98V-93M0-98V-93M7-98V-93M14-98L15-93" stroke="#7b350e" stroke-width="2" opacity=".5"/>
    </g>
  </svg>`
}
