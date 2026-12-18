import type { Ornament } from './api'

// Coordinates in the same 500 × 600 space as the branches.
const spots = [
  [246, 184], [193, 258], [306, 263], [146, 345], [251, 336], [351, 347],
  [201, 414], [307, 415], [102, 487], [196, 500], [293, 497], [393, 485],
]
export const pageSize = spots.length
const colors = ['ruby', 'gold', 'ice', 'rose'] as const
export const examples = [0,2,1,1,0,3,3,2,0,2,1,0].map((shade, i) => ({
  id: String(i), color: colors[shade],
}))
const sparkle = 'M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12'

function random(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647
}

export function landscape() {
  const rand = random(17)
  const snow = Array.from({ length: 155 }, (_, i) =>
    `<i class="${i % 9 ? '' : 'spark'}" style="left:${rand()*100}%;top:${rand()*97}%;opacity:${rand()*.65+.3};--s:${(rand()*3+1).toFixed(1)}px;animation-delay:-${rand()*6}s"></i>`)
  const forest = (count: number, y: number, height: number, fill: string) =>
    `<g fill="${fill}">${Array.from({ length: count }, (_, i) => {
      const x = 1600*i/count
      return `<use href="#fir" transform="translate(${x} ${y+Math.sin(x/110)*18}) scale(${height*(.35+rand()*.7)})"/>`
    }).join('')}</g>`
  const house = `<g id="cabin">
    <path fill="#573e50" d="M0 0v-62l44-36 45 38v60z"/><path fill="#352e48" d="M85 0v-58h73V0z"/>
    <path fill="#47324a" d="M110-74v-38h17v38z"/>
    <path fill="#8095af" d="M41-104h80l47 48H85z"/>
    <path stroke="#e0eef4" stroke-width="10" stroke-linecap="round" fill="none" d="M-6-58l49-46 45 45h75l-43-45H44"/>
    <path fill="#ffda82" d="M17-49h23v26H17zm38 0h19v26H55zm48 2h13v20h-13zm24 0h13v20h-13z"/>
    <path stroke="#99553c" stroke-width="3" d="M16-36h59m-47-14v28m36-28v28"/>
    <ellipse cx="46" cy="-35" rx="85" ry="80" fill="url(#warm)"/>
    <path stroke="#eef8ff" opacity=".3" stroke-width="6" stroke-linecap="round" fill="none" d="M118-122q-16-18 7-30t10-28"/>
  </g>`
  return `<div class="snow">${snow.join('')}</div>
    <svg class="hills" viewBox="0 0 1600 550" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id="warm"><stop stop-color="#ffb452" stop-opacity=".55"/><stop offset="1" stop-color="#ffb452" stop-opacity="0"/></radialGradient>
        <linearGradient id="drift" x2="0" y2="1"><stop stop-color="#effaff"/><stop offset="1" stop-color="#92adc8"/></linearGradient>
        <path id="fir" d="M0-170l-14 40 7-2-16 32 10-3-21 38 14-3-23 36 15-3-25 38H53L28-35l15 3-23-36 14 3-21-38 10 3-16-32 7 2z"/>
        ${house}
      </defs>
      <path fill="#7694ae" opacity=".5" d="M0 96l195 136 89-58 150 115 119-64 122 73 156-94 113 68 189-135 110 67 113-64 139 63 105-80v427H0z"/>
      ${forest(94,352,.82,'#6589a0')}
      <path fill="#b3cde0" d="M0 305Q360 343 780 320T1600 300V550H0Z"/>
      ${forest(65,403,1.18,'#305872')}
      <path fill="#cedfec" d="M0 395Q390 323 702 395T1600 355V550H0Z"/>
      <use href="#cabin" transform="translate(610 397) scale(.65)"/>
      <use href="#cabin" transform="translate(1335 386) scale(.91)"/>
      <use href="#cabin" transform="translate(261 400) scale(.54)"/>
      ${[[-5,2.4],[94,1.6],[172,1.08],[329,.7],[550,1.02],[750,.8],[1280,.92],[1520,1.5],[1600,2.25]].map(([x,s])=>`<use href="#fir" fill="#163950" transform="translate(${x} 446) scale(${s})"/>`).join('')}
      <path fill="url(#drift)" d="M0 373Q303 474 758 415T1600 426V550H0Z"/>
      <path fill="#e1eff8" d="M0 475Q390 387 926 481T1600 447V550H0Z"/>
    </svg>`
}

function bough(width: number, y: number, height: number) {
  return `<g transform="translate(250 ${y}) scale(${width/200} ${height/180})">
    <path fill="url(#green)" d="M0 0C-58 79-108 113-194 129Q-199 151-149 147L-166 158Q-151 171-104 161Q-111 172-118 174Q-94 187-51 167Q-51 174-61 180Q-22 187 3 165Q38 187 68 173L60 164Q99 186 129 171L113 158Q153 169 178 156L163 145Q196 146 199 126Q99 115 0 0Z"/>
    <path fill="#338777" d="M0 0Q-91 107-199 126Q-184 147-105 116L-140 143Q-104 149-56 120L-84 159Q-50 150-10 116L-28 160L17 132Q60 166 75 153L49 119Q108 150 131 141L99 117Q158 144 199 126Q103 115 0 0"/>
    <path fill="url(#frost)" d="M0 0Q-66 87-192 119C-216 126-190 144-165 134Q-134 126-124 132C-92 145-80 120-64 129Q-33 144-9 125Q6 117 26 127C76 151 74 119 105 130Q139 144 152 131C165 123 193 145 199 126Q202 119 171 116Q62 87 0 0"/>
    <path fill="#fffdf3" d="M-186 120Q-63 87 0 0Q65 89 179 119C103 115 112 102 81 110Q35 118 16 103Q-35 121-63 109Q-106 130-121 113Z"/>
  </g>`
}

function garland(x: number, y: number, length: number, dip: number) {
  const n = Math.round(length / 24)
  const lights = Array.from({ length: n+1 }, (_, i) => {
    const t = i/n
    return `<g transform="translate(${x+length*t} ${y+4*dip*t*(1-t)})">
      <circle class="halo" r="20" fill="url(#glow)"/>
      <circle r="3.9" fill="#fff4ba" stroke="#ffce65"/>
    </g>`
  })
  return `<path fill="none" stroke="#d8ae5b" stroke-width="2.1" d="M${x} ${y}q${length/2} ${dip*2} ${length} 0"/>${lights.join('')}`
}

function gift(x: number, y: number, w: number, h: number, color: string, ribbon: string) {
  return `<g transform="translate(${x} ${y})">
    <rect width="${w}" height="${h}" fill="${color}" rx="5"/>
    <path d="M0 12h${w}v6H0z" fill="#301529" opacity=".23"/>
    <rect x="-3" y="-2" width="${w+6}" height="15" rx="3" fill="${color}"/>
    <path stroke="${ribbon}" stroke-width="11" d="M${w/2} 0v${h}"/>
    <path stroke="${ribbon}" fill="none" stroke-width="5" d="M${w/2} 0c-52-5-15-39 0 0c39-44 42-1 0 0Z"/>
  </g>`
}

export function tree(items: Ornament[], interactive: boolean) {
  const ornaments = items
    .map(({color}, i) => {
      const [x,y] = spots[i]
      const attr = `class="ornament ${color}" style="left:${x/5}%;top:${y/6}%" `
      return interactive ? `<button ${attr}aria-label="Bola ${i+1}"><span></span></button>` : `<div ${attr}><span></span></div>`
    })
  return `<div class="tree">
    <svg viewBox="0 0 500 600" aria-hidden="true">
      <defs>
        <linearGradient id="green" x2="0.3" y2="1"><stop stop-color="#429080"/><stop offset=".58" stop-color="#106051"/><stop offset="1" stop-color="#053a38"/></linearGradient>
        <linearGradient id="frost" x2=".1" y2="1"><stop stop-color="#fffcef"/><stop offset="1" stop-color="#bedfe6"/></linearGradient>
        <radialGradient id="glow"><stop stop-color="#ffe999"/><stop offset=".4" stop-color="#ffb939" stop-opacity=".46"/><stop offset="1" stop-color="#ffb939" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="250" cy="556" rx="228" ry="20" fill="#19384e" opacity=".24"/>
      <rect x="227" y="488" width="46" height="71" fill="#75443a" rx="6"/>
      ${bough(231,310,217)}${bough(198,246,193)}${bough(160,183,165)}
      ${bough(121,118,148)}${bough(80,65,123)}
      ${garland(188,151,124,39)}${garland(151,226,198,45)}
      ${garland(121,305,258,54)}${garland(90,385,320,52)}${garland(51,458,398,49)}
      <g transform="translate(250 59)">
        <circle r="80" fill="url(#glow)"/>
        <path fill="#ffdb6c" stroke="#ffefae" stroke-width="3" stroke-linejoin="round" d="M0-46L13-15L47-12L22 11L29 44L0 27L-29 44L-22 11L-47-12L-13-15Z"/>
        <path fill="#fff5c3" d="M0-46V0L-13-15ZM-47-12L0 0L-22 11ZM0 0L29 44L0 27Z"/>
        <path fill="#f3a448" d="M47-12L0 0L22 11ZM-29 44L0 0V27Z"/>
      </g>
      ${[[161,96],[334,62],[372,144],[99,229],[398,248],[49,362],[458,384],[128,44]].map(([x,y])=>`<path fill="#ffdf91" transform="translate(${x} ${y})" d="${sparkle}"/>`).join('')}
      ${gift(102,507,75,52,'#d94c43','#ffdb87')}${gift(163,523,53,48,'#ffca69','#ba4241')}
      ${gift(301,499,58,60,'#479792','#fff0ad')}${gift(343,524,83,45,'#bc303c','#ffda7c')}
    </svg>${ornaments.join('')}</div>`
}
