import type { Ornament } from './api'

const spots = [
  [250,161], [197,240],[303,232], [149,325],[250,320],[351,312],
  [192,399],[306,396], [94,475],[192,491],[302,488],[404,470],
]
export const pageSize = spots.length
const tips = [
  'M0-46 14-16 46-13 22 10 28 42 0 27-28 42-22 10-46-13-14-16Z',
  'M12-45A46 46 0 1 0 44 14A38 38 0 0 1 12-45Z',
  'M0 43C-13 30-58-1-43-30Q-26-55 0-30Q26-55 43-30C58-1 13 30 0 43Z',
]
export const topperIcon = (index: number) =>
  `<svg viewBox="-54 -54 108 108"><path d="${tips[index]}"/></svg>`

const spark = 'M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12'
export function landscape() {
  let seed = 41
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const sky = Array.from({ length: 170 }, (_, i) =>
    `<i class="${i % 13 ? '' : 'spark'}" style="left:${rand()*100}%;top:${rand()*97}%;opacity:${rand()*.65+.3};--s:${(rand()*2+1).toFixed(1)}px"></i>`)
  const forest = (y: number, scale: number, color: string) =>
    `<g fill="${color}">${Array.from({ length: 88 }, (_, i) => {
      const x = i * 19
      const height = y + Math.sin(x/220)*40 - Math.pow((x-800)/800,4)*92
      return `<use href="#fir" transform="translate(${x} ${height}) scale(${scale*(.18+rand()*.8)})"/>`
    }).join('')}</g>`
  return `<div class="stars">${sky.join('')}</div>
    <svg class="hills" viewBox="0 0 1600 550" preserveAspectRatio="none">
      <defs>
        <path id="fir" d="M0-172l-10 42 6-3-15 33 9-5-19 38 13-5-22 38 15-6-27 40 42-10v1100h16V-10L50 0 23-40l15 6-22-38 13 5-19-38 9 5-15-33 6 3z"/>
        <linearGradient id="drift" x2="0" y2="1"><stop stop-color="#dfd5ff"/><stop offset="1" stop-color="#51477e"/></linearGradient>
      </defs>
      <path fill="#8e81b9" d="M0 54 210 184 329 140 408 170 615 64 690 105 743 94 930 185 1280 126 1480 153 1600 46V550H0Z"/>
      <path fill="#7466a5" d="M0 147Q210 77 408 207T960 213T1600 130V550H0Z"/>
      ${forest(302,.84,'#584d8b')}
      ${forest(398,1.46,'#392f68')}
      <path fill="url(#drift)" d="M0 332Q188 370 463 345T900 354T1600 307V550H0Z"/>
      <path fill="#766ca3" d="M0 384Q191 340 805 430T1600 363V550H0Z"/>
      <path fill="#332e60" d="M0 386Q280 489 777 475T1600 405V550H0Z"/>
      <g fill="#211e47">
        ${[[-10,535,3],[87,510,1.6],[146,533,1.08],[1490,485,1.4],[1575,521,2.52],[1610,530,3.8]].map(([x,y,s])=>`<use href="#fir" transform="translate(${x} ${y}) scale(${s})"/>`).join('')}
      </g>
    </svg>
    <div class="snowfall far"></div><div class="snowfall near"></div>`
}

const palettes = [
  ['#cbfff5','#57efcf','#14a39e','#115574','#28255a'],
  ['#f7eaff','#cf9bff','#8d61e7','#553497','#2b1d5e'],
  ['#f3ffff','#8ce5ff','#449de6','#3858aa','#221e62'],
  ['#fff0df','#ffadb9','#f36391','#af3d88','#561557'],
]
const lights = [['#ffe499'],['#e3faff'],['#ff97bf','#a4ffff','#ffe588']]

// Each layer is a folded, translucent ribbon. Bulbs follow its lower curve.
function ribbon(width: number, y: number, tilt: number, lamps: string[]) {
  const count = Math.round(width / 16)
  const line = Array.from({length: count+1}, (_,i) => {
    const t = i/count
    const color = lamps[i % lamps.length]
    return `<g transform="translate(${(t-.5)*width*1.65} ${97+4*34*t*(1-t)})" color="${color}">
      <circle r="23" class="halo" fill="url(#bulb-${i % lamps.length})"/>
      <circle r="10" fill="url(#bulb-${i % lamps.length})"/>
      <circle r="3.9" fill="${color}"/><circle r="1.45" fill="white"/>
    </g>`
  }).join('')
  return `<g transform="translate(250 ${y}) rotate(${tilt})">
    <g transform="scale(${width/200} 1)">
      <path fill="url(#leaf)" stroke="url(#edge)" stroke-width="2" d="M0-39C-41 22-111 58-190 85C-218 95-194 125-161 140Q-22 211 157 143C200 124 220 96 186 86Q60 41 0-39Z"/>
      <path fill="url(#fold)" d="M-194 91Q-234 126-108 151Q55 181 184 105Q207 88 168 79C50 26-10 11 0-39C-44 27-143 69-194 91Z"/>
      <path fill="none" stroke="url(#edge)" stroke-width="2.4" d="M-194 91Q-232 128-108 151Q55 181 184 105Q207 88 168 79"/>
      <path fill="url(#shine)" d="M-198 105Q-165 143-43 146Q-138 155-198 113Z"/>
      <path fill="none" stroke="#fff4cb" stroke-opacity=".65" d="M-165 97Q0 165 165 97"/>
    </g>${line}</g>`
}

export function tree(items: Ornament[], interactive: boolean, design = 0) {
  if (!Number.isInteger(design) || design < 0 || design > 35) design = 0
  const [a,b,c,d,e] = palettes[design%4]
  const tip = Math.floor(design/4)%3
  const lamps = lights[Math.floor(design/12)]
  const ornaments = items.map(({color}, i) => {
    const [x,y] = spots[i]
    const attr = `class="ornament ${color}" style="left:${x/5}%;top:${y/6}%" `
    return interactive ? `<button ${attr}aria-label="Bola ${i+1}"><span></span></button>` : `<div ${attr}><span></span></div>`
  })
  return `<div class="tree" data-design="${design}">
  <svg viewBox="0 0 500 600" aria-hidden="true">
    <defs>
      <linearGradient id="leaf" x2=".28" y2="1">
        <stop stop-color="${e}"/><stop offset=".5" stop-color="${d}"/><stop offset=".82" stop-color="${c}"/><stop offset="1" stop-color="${a}"/>
      </linearGradient>
      <linearGradient id="fold" x2="1" y2=".55">
        <stop stop-color="${a}"/><stop offset=".26" stop-color="${b}"/><stop offset=".56" stop-color="${c}"/><stop offset=".91" stop-color="${d}"/><stop offset="1" stop-color="${b}"/>
      </linearGradient>
      <linearGradient id="edge" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset=".72" stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>
      <linearGradient id="shine"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="gold" x2=".38" y2="1"><stop stop-color="#fff"/><stop offset=".55" stop-color="#fff5a9"/><stop offset="1" stop-color="#ff973c"/></linearGradient>
      ${lamps.map((color,i)=>`<radialGradient id="bulb-${i}"><stop stop-color="white"/><stop offset=".25" stop-color="${color}" stop-opacity=".85"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`).join('')}
      <radialGradient id="glow"><stop stop-color="#fffce2"/><stop offset=".22" stop-color="#ffdc90" stop-opacity=".66"/><stop offset="1" stop-color="#ffbe74" stop-opacity="0"/></radialGradient>
      <linearGradient id="base"><stop stop-color="#fff"/><stop offset=".1" stop-color="#948ad0"/><stop offset=".35" stop-color="#dbedff"/><stop offset=".8" stop-color="#8179bc"/><stop offset=".98" stop-color="#ffebfa"/></linearGradient>
    </defs>
    <ellipse cx="250" cy="559" rx="211" ry="33" fill="#190c49" opacity=".23"/>
    <path d="M69 531h362v16a181 33 0 0 1-362 0z" fill="url(#base)" stroke="#fff"/>
    <ellipse cx="250" cy="531" rx="181" ry="33" fill="#d2cdff" stroke="#fff" stroke-width="2"/>
    <ellipse cx="250" cy="531" rx="151" ry="23" fill="${d}" opacity=".44"/>
    <rect x="228" y="470" width="44" height="66" rx="8" fill="url(#base)"/>
    ${ribbon(222,350,-4,lamps)}${ribbon(180,265,3,lamps)}${ribbon(144,183,-5,lamps)}${ribbon(103,106,5,lamps)}
    <g transform="translate(250 62)">
      <circle r="99" fill="url(#glow)"/>
      <path d="${tips[tip]}" fill="url(#gold)" stroke="#fff9cd" stroke-width="3" stroke-linejoin="round"/>
      ${tip === 0 ? '<path fill="#fffdf3" d="M0-46V0L-14-16ZM-46-13L0 0L-22 10ZM0 0L28 42L0 27Z"/><path fill="#ffb452" d="M46-13L0 0L22 10ZM-28 42L0 0V27Z"/>' : ''}
    </g>
    ${[[131,127],[326,49],[375,162],[71,260],[416,259],[26,383],[450,362],[164,36],[382,544]].map(([x,y])=>`<path fill="#fff6d8" transform="translate(${x} ${y})" d="${spark}"/>`).join('')}
  </svg>${ornaments.join('')}</div>`
}
