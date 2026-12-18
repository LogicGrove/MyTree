(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n)}})();var e=[[246,184],[193,258],[306,263],[146,345],[251,336],[351,347],[201,414],[307,415],[102,487],[196,500],[293,497],[393,485]];e.length;var t=[`ruby`,`gold`,`ice`,`rose`],n=[0,2,1,1,0,3,3,2,0,2,1,0].map((e,n)=>({id:String(n),color:t[e]})),r=`M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12`;function i(e,t,n){return`<g transform="translate(250 ${t}) scale(${e/200} ${n/180})">
    <path fill="url(#green)" d="M0 0C-58 79-108 113-194 129Q-199 151-149 147L-166 158Q-151 171-104 161Q-111 172-118 174Q-94 187-51 167Q-51 174-61 180Q-22 187 3 165Q38 187 68 173L60 164Q99 186 129 171L113 158Q153 169 178 156L163 145Q196 146 199 126Q99 115 0 0Z"/>
    <path fill="#338777" d="M0 0Q-91 107-199 126Q-184 147-105 116L-140 143Q-104 149-56 120L-84 159Q-50 150-10 116L-28 160L17 132Q60 166 75 153L49 119Q108 150 131 141L99 117Q158 144 199 126Q103 115 0 0"/>
    <path fill="url(#frost)" d="M0 0Q-66 87-192 119C-216 126-190 144-165 134Q-134 126-124 132C-92 145-80 120-64 129Q-33 144-9 125Q6 117 26 127C76 151 74 119 105 130Q139 144 152 131C165 123 193 145 199 126Q202 119 171 116Q62 87 0 0"/>
    <path fill="#fffdf3" d="M-186 120Q-63 87 0 0Q65 89 179 119C103 115 112 102 81 110Q35 118 16 103Q-35 121-63 109Q-106 130-121 113Z"/>
  </g>`}function a(e,t,n,r){let i=Math.round(n/24),a=Array.from({length:i+1},(a,o)=>{let s=o/i;return`<g transform="translate(${e+n*s} ${t+4*r*s*(1-s)})">
      <circle class="halo" r="20" fill="url(#glow)"/>
      <circle r="3.9" fill="#fff4ba" stroke="#ffce65"/>
    </g>`});return`<path fill="none" stroke="#d8ae5b" stroke-width="2.1" d="M${e} ${t}q${n/2} ${r*2} ${n} 0"/>${a.join(``)}`}function o(e,t,n,r,i,a){return`<g transform="translate(${e} ${t})">
    <rect width="${n}" height="${r}" fill="${i}" rx="5"/>
    <path d="M0 12h${n}v6H0z" fill="#301529" opacity=".23"/>
    <rect x="-3" y="-2" width="${n+6}" height="15" rx="3" fill="${i}"/>
    <path stroke="${a}" stroke-width="11" d="M${n/2} 0v${r}"/>
    <path stroke="${a}" fill="none" stroke-width="5" d="M${n/2} 0c-52-5-15-39 0 0c39-44 42-1 0 0Z"/>
  </g>`}function s(t,n){let s=t.map(({color:t},r)=>{let[i,a]=e[r],o=`class="ornament ${t}" style="left:${i/5}%;top:${a/6}%" `;return n?`<button ${o}aria-label="Bola ${r+1}"><span></span></button>`:`<div ${o}><span></span></div>`});return`<div class="tree">
    <svg viewBox="0 0 500 600" aria-hidden="true">
      <defs>
        <linearGradient id="green" x2="0.3" y2="1"><stop stop-color="#429080"/><stop offset=".58" stop-color="#106051"/><stop offset="1" stop-color="#053a38"/></linearGradient>
        <linearGradient id="frost" x2=".1" y2="1"><stop stop-color="#fffcef"/><stop offset="1" stop-color="#bedfe6"/></linearGradient>
        <radialGradient id="glow"><stop stop-color="#ffe999"/><stop offset=".4" stop-color="#ffb939" stop-opacity=".46"/><stop offset="1" stop-color="#ffb939" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="250" cy="556" rx="228" ry="20" fill="#19384e" opacity=".24"/>
      <rect x="227" y="488" width="46" height="71" fill="#75443a" rx="6"/>
      ${i(231,310,217)}${i(198,246,193)}${i(160,183,165)}
      ${i(121,118,148)}${i(80,65,123)}
      ${a(188,151,124,39)}${a(151,226,198,45)}
      ${a(121,305,258,54)}${a(90,385,320,52)}${a(51,458,398,49)}
      <g transform="translate(250 59)">
        <circle r="80" fill="url(#glow)"/>
        <path fill="#ffdb6c" stroke="#ffefae" stroke-width="3" stroke-linejoin="round" d="M0-46L13-15L47-12L22 11L29 44L0 27L-29 44L-22 11L-47-12L-13-15Z"/>
        <path fill="#fff5c3" d="M0-46V0L-13-15ZM-47-12L0 0L-22 11ZM0 0L29 44L0 27Z"/>
        <path fill="#f3a448" d="M47-12L0 0L22 11ZM-29 44L0 0V27Z"/>
      </g>
      ${[[161,96],[334,62],[372,144],[99,229],[398,248],[49,362],[458,384],[128,44]].map(([e,t])=>`<path fill="#ffdf91" transform="translate(${e} ${t})" d="${r}"/>`).join(``)}
      ${o(102,507,75,52,`#d94c43`,`#ffdb87`)}${o(163,523,53,48,`#ffca69`,`#ba4241`)}
      ${o(301,499,58,60,`#479792`,`#fff0ad`)}${o(343,524,83,45,`#bc303c`,`#ffda7c`)}
    </svg>${s.join(``)}</div>`}function c(e,t,n){let r=t(`Agita el móvil`,`
    <span class="bauble ${e.color}" aria-hidden="true"></span>
    <progress max="100" value="0" aria-label="Apertura"></progress>
    <p id="motion">Agita hasta que salga el papel o usa el botón.</p>
    <button class="primary" id="skip">Abrir sin agitar</button>`),i=document.querySelector(`#motion`),a=document.querySelector(`progress`);document.querySelector(`#skip`).onclick=o;function o(){if(r.aborted)return;let e=t(`Una nota para ti`,`
      <div class="folded" aria-hidden="true">✦</div>
      <p>Gira el móvil en horizontal para leer tu mensaje.</p>
      <button class="primary" id="unfold">Desplegar papel</button>`),i=document.querySelector(`#unfold`),a=async()=>{if(!(i.disabled||e.aborted)){i.disabled=!0;try{await n(e)}catch{e.aborted||(document.querySelector(`[role=alert]`).textContent=`No se pudo leer la nota. Vuelve a intentarlo.`,i.disabled=!1)}}};i.onclick=a;let o=matchMedia(`(orientation: landscape)`);o.addEventListener(`change`,()=>{o.matches&&a()},{signal:e})}let s,c=-1/0;function l(e){let t=e.accelerationIncludingGravity??e.acceleration;if(t?.x==null||t.y==null||t.z==null)return;let n=[t.x,t.y,t.z],r=s?Math.hypot(t.x-s[0],t.y-s[1],t.z-s[2]):0;if(s=n,r<4||e.timeStamp-c<90)return;c=e.timeStamp;let i=Math.min(r/24,1);a.value+=5+i*8,navigator.vibrate?.(Math.round(8+i*24+a.value*.52)),a.value>=100&&o()}(async function(){let e=window.DeviceMotionEvent;try{if(e&&(!e.requestPermission||await e.requestPermission()===`granted`)){window.addEventListener(`devicemotion`,l,{signal:r});return}}catch{}i.textContent=`Movimiento no disponible. Usa el botón para abrir la bola.`})()}var l=e=>document.querySelector(e),u=l(`dialog`),d=l(`#content`),f=l(`.intro`),p=l(`.scene`),m=l(`.actions`),h=0,g=new AbortController,_={arrow:`M4 12h16m-7-7 7 7-7 7`,code:`M10 4 6 20M18 4l-4 16M4 9h17M3 15h17`,mail:`M3 5h18v14H3zM3 6l9 7 9-7`,share:`M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2`,refresh:`M20 5v6h-6m6 0a8 8 0 1 0-1 6`},v=e=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${_[e]}"/></svg>`,y=e=>e instanceof Error?e.message:`Inténtalo de nuevo.`;l(`#landscape`).innerHTML=function(){let e=function(e){return()=>(e=e*16807%0x7fffffff)/0x7fffffff}(17),t=Array.from({length:155},(t,n)=>`<i class="${n%9?``:`spark`}" style="left:${e()*100}%;top:${e()*97}%;opacity:${e()*.65+.3};--s:${(e()*3+1).toFixed(1)}px;animation-delay:-${e()*6}s"></i>`),n=(t,n,r,i)=>`<g fill="${i}">${Array.from({length:t},(i,a)=>{let o=1600*a/t;return`<use href="#fir" transform="translate(${o} ${n+Math.sin(o/110)*18}) scale(${r*(.35+e()*.7)})"/>`}).join(``)}</g>`;return`<div class="snow">${t.join(``)}</div>
    <svg class="hills" viewBox="0 0 1600 550" preserveAspectRatio="xMidYMax slice">
      <defs>
        <radialGradient id="warm"><stop stop-color="#ffb452" stop-opacity=".55"/><stop offset="1" stop-color="#ffb452" stop-opacity="0"/></radialGradient>
        <linearGradient id="drift" x2="0" y2="1"><stop stop-color="#effaff"/><stop offset="1" stop-color="#92adc8"/></linearGradient>
        <path id="fir" d="M0-170l-14 40 7-2-16 32 10-3-21 38 14-3-23 36 15-3-25 38H53L28-35l15 3-23-36 14 3-21-38 10 3-16-32 7 2z"/>
        <g id="cabin">
    <path fill="#573e50" d="M0 0v-62l44-36 45 38v60z"/><path fill="#352e48" d="M85 0v-58h73V0z"/>
    <path fill="#47324a" d="M110-74v-38h17v38z"/>
    <path fill="#8095af" d="M41-104h80l47 48H85z"/>
    <path stroke="#e0eef4" stroke-width="10" stroke-linecap="round" fill="none" d="M-6-58l49-46 45 45h75l-43-45H44"/>
    <path fill="#ffda82" d="M17-49h23v26H17zm38 0h19v26H55zm48 2h13v20h-13zm24 0h13v20h-13z"/>
    <path stroke="#99553c" stroke-width="3" d="M16-36h59m-47-14v28m36-28v28"/>
    <ellipse cx="46" cy="-35" rx="85" ry="80" fill="url(#warm)"/>
    <path stroke="#eef8ff" opacity=".3" stroke-width="6" stroke-linecap="round" fill="none" d="M118-122q-16-18 7-30t10-28"/>
  </g>
      </defs>
      <path fill="#7694ae" opacity=".5" d="M0 96l195 136 89-58 150 115 119-64 122 73 156-94 113 68 189-135 110 67 113-64 139 63 105-80v427H0z"/>
      ${n(94,352,.82,`#6589a0`)}
      <path fill="#b3cde0" d="M0 305Q360 343 780 320T1600 300V550H0Z"/>
      ${n(65,403,1.18,`#305872`)}
      <path fill="#cedfec" d="M0 395Q390 323 702 395T1600 355V550H0Z"/>
      <use href="#cabin" transform="translate(610 397) scale(.65)"/>
      <use href="#cabin" transform="translate(1335 386) scale(.91)"/>
      <use href="#cabin" transform="translate(261 400) scale(.54)"/>
      ${[[-5,2.4],[94,1.6],[172,1.08],[329,.7],[550,1.02],[750,.8],[1280,.92],[1520,1.5],[1600,2.25]].map(([e,t])=>`<use href="#fir" fill="#163950" transform="translate(${e} 446) scale(${t})"/>`).join(``)}
      <path fill="url(#drift)" d="M0 373Q303 474 758 415T1600 426V550H0Z"/>
      <path fill="#e1eff8" d="M0 475Q390 387 926 481T1600 447V550H0Z"/>
    </svg>`}(),function(e){let t=t=>{document.body.classList.toggle(`night`,t),e.setAttribute(`aria-pressed`,String(t))},n=new AbortController;e.onclick=()=>{n.abort(),t(!document.body.classList.contains(`night`))};let r=window.AmbientLightSensor;if(r)try{let e=new r;n.signal.addEventListener(`abort`,()=>e.stop()),e.addEventListener(`reading`,()=>{e.illuminance!=null&&(e.illuminance<25&&t(!0),e.illuminance>45&&t(!1))},{signal:n.signal}),e.start()}catch{}}(l(`#lights`)),l(`.close`).onclick=()=>u.close(),u.onclick=e=>{e.target===u&&u.close()},u.addEventListener(`close`,()=>{u.open||(g.abort(),d.replaceChildren())}),l(`#help`).onclick=()=>b(`Cómo funciona`,`
  <ol>
    <li>Crea un árbol con tu nombre y guarda tu enlace privado.</li>
    <li>Comparte solo la invitación. Cada persona podrá colgar una bola con un mensaje.</li>
    <li>El 25 de diciembre, abre tu enlace privado. Agita el móvil y gíralo para leer cada nota, o usa los botones.</li>
  </ol>
  <p>En esta demostración solo puedes abrir notas de ejemplo. Para crear y compartir árboles hace falta conectar la base de datos.</p>`);function b(e,t){return g.abort(),g=new AbortController,l(`[role=alert]`).textContent=``,d.innerHTML=`<h2 id="modal-title"></h2>${t}`,l(`#modal-title`).textContent=e,u.open||u.showModal(),d.querySelector(`input:not([readonly]), textarea, button`)?.focus(),g.signal}function x(){let e=[`Que este año nos sobren las sobremesas y nos falten las prisas.`,`Ojalá siempre haya sitio para una silla más en nuestra mesa.`,`Por otro año de canciones en el coche y de perdernos juntos.`,`Te guardo el último trozo de turrón. ¡Feliz Navidad!`];l(`.intro p`).textContent=`Toca una bola para leer un deseo de ejemplo. En esta demo aún no se pueden compartir árboles.`;let t=p.querySelectorAll(`button.ornament`);t.forEach((t,r)=>{t.onclick=()=>c(n[r],b,async()=>{b(`Un deseo de ejemplo`,`<p class="letter"></p><button class="secondary" id="return">Volver al árbol</button>`),l(`.letter`).textContent=e[r%e.length],l(`#return`).onclick=()=>u.close()})}),m.innerHTML=`<button class="primary" id="try">${v(`mail`)} Abrir una bola</button>`,l(`#try`).onclick=()=>t[Math.floor(Math.random()*t.length)].click()}async function S(){let e=++h,t=location.hash.slice(1);if(!t)return f.innerHTML=`<h1>Un árbol,<br><em>mil deseos.</em></h1>
    <p>Invita a tus personas favoritas a colgar mensajes que abrirás en Navidad.</p>`,p.innerHTML=s(n,!0),x();let r=/^(?:a\/([0-9A-F]{12})|mi\/([0-9A-F]{12})\/([a-f0-9-]{36}))$/.exec(t);m.replaceChildren(),f.innerHTML=`<p role="status">Buscando tu árbol…</p>`,p.innerHTML=s([],!1);try{throw Error(r?`Los árboles compartidos aún no están disponibles en esta demo.`:`Enlace no válido`)}catch(t){if(e!==h)return;f.innerHTML=`<h1 class="error"></h1>`,l(`h1`).textContent=y(t),m.innerHTML=`<button class="primary">Reintentar</button><a class="glass" href="#">Inicio</a>`,l(`.actions button`).onclick=()=>void S()}}window.addEventListener(`hashchange`,()=>{u.close(),S()}),S();