// Сцена «Волшебница»: оригинальная героиня-волшебница в сумерках.
// Чистый SVG + CSS. У каждой движущейся детали есть место покоя.

const W = 1600
const H = 1000

function rng(seed: number): () => number {
  let s = seed >>> 0

  return () => {
    s = (s * 1664525 + 1013904223) >>> 0

    return s / 4294967296
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10

const STAR4 = 'M0 -10L2.4 -2.4L10 0L2.4 2.4L0 10L-2.4 2.4L-10 0L-2.4 -2.4Z'
const PETAL = 'M0 -10C7 -9 10 -2 7 5C5 9 1 10 0 7C-1 10 -5 9 -7 5C-10 -2 -7 -9 0 -10Z'

function sky(): string {
  const rand = rng(21)
  let out = '<g fill="#fff">'

  for (let i = 0; i < 120; i += 1) {
    out += `<circle class="tw t${i % 4}" cx="${r1(rand() * W)}" cy="${r1(rand() * 700)}" r="${r1(0.5 + rand() * 1.5)}"/>`
  }

  return `${out}</g>`
}

function sparkles(): string {
  const rand = rng(77)
  let out = '<g fill="#fff6c8">'

  for (let i = 0; i < 26; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * H)
    const s = r1(0.4 + rand() * 0.9)
    out += `<g transform="translate(${x} ${y}) scale(${s})"><path class="sk k${i % 4}" d="${STAR4}"/></g>`
  }

  return `${out}</g>`
}

function motes(): string {
  const rand = rng(5)
  let out = '<g>'

  for (let i = 0; i < 28; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * H)
    const c = i % 3 === 0 ? '#ffd6f5' : i % 3 === 1 ? '#c9b6ff' : '#fff2b3'
    out += `<g transform="translate(${x} ${y})"><circle class="mo m${i % 5}" r="${r1(2 + rand() * 3)}" fill="${c}"/></g>`
  }

  return `${out}</g>`
}

function petals(): string {
  const rand = rng(99)
  let out = ''

  for (let i = 0; i < 22; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * H)
    const s = r1(0.6 + rand() * 0.7)
    const c = i % 2 === 0 ? '#ffb7d5' : '#ffd1e3'
    out += `<g transform="translate(${x} ${y}) scale(${s})"><path class="pt p${i % 5}" fill="${c}" d="${PETAL}"/></g>`
  }

  return out
}

/** Руны на магическом круге: короткие черты по окружности. */
function runes(r: number, n: number): string {
  let d = ''

  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2
    const x = r1(Math.cos(a) * r)
    const y = r1(Math.sin(a) * r)
    const x2 = r1(Math.cos(a) * (r - 14))
    const y2 = r1(Math.sin(a) * (r - 14))
    d += `M${x} ${y}L${x2} ${y2}`

    if (i % 3 === 0) {
      d += `M${r1(Math.cos(a + 0.05) * (r - 7))} ${r1(Math.sin(a + 0.05) * (r - 7))}l4 0`
    }
  }

  return d
}

/** Шестиконечная звезда (гексаграмма) радиуса r. */
function hexagram(r: number): string {
  const p = (k: number) => {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2

    return `${r1(Math.cos(a) * r)} ${r1(Math.sin(a) * r)}`
  }

  return `M${p(0)}L${p(2)}L${p(4)}ZM${p(1)}L${p(3)}L${p(5)}Z`
}

const MAGIC_CIRCLE =
  '<g transform="translate(200 742) scale(1 .26)">' +
  '<circle r="190" fill="url(#mcGlow)"/>' +
  '<g class="mc1" fill="none" stroke="#ffd8f6" stroke-width="3">' +
  '<circle r="178"/><circle r="150" stroke-dasharray="6 10"/>' +
  `<path d="${runes(176, 36)}" stroke-width="2.5"/></g>` +
  '<g class="mc2" fill="none" stroke="#cdb8ff" stroke-width="2.5">' +
  `<circle r="120"/><path d="${hexagram(118)}"/><circle r="60" stroke-dasharray="4 6"/></g>` +
  '</g>'

// Героиня в своей системе координат 400 x 800, ноги около y=740.
const GIRL =
  '<g class="float">' +
  // Волосы сзади: длинные, розово-сиреневые, колышутся.
  '<g class="hairB">' +
  '<path fill="url(#hair)" d="M128 150C96 240 92 360 80 470C70 560 54 620 70 700C100 640 116 600 122 540C130 470 140 400 150 330Z"/>' +
  '<path fill="url(#hair)" d="M272 150C304 240 312 360 326 470C338 560 356 620 340 700C310 640 290 600 284 540C276 470 266 400 252 330Z"/>' +
  '<path fill="url(#hair)" d="M130 120C120 220 140 300 160 330L240 330C262 300 282 220 270 120C250 70 150 70 130 120Z"/>' +
  '</g>' +
  // Ноги.
  '<path fill="#fde4da" d="M172 560L168 690L186 690L192 560Z"/>' +
  '<path fill="#fde4da" d="M212 560L216 690L234 690L230 560Z"/>' +
  '<path fill="#ffffff" d="M166 652L188 652L187 700L166 700Z"/><path fill="#ffffff" d="M214 652L236 652L236 700L215 700Z"/>' +
  '<path fill="#ffc4de" d="M164 650h26v8h-26zM212 650h26v8h-26z"/>' +
  '<path fill="#6b4ca8" d="M160 698h30q4 0 4 8v10h-40q0-18 6-18zM212 698h30q6 0 6 18h-40v-10q0-8 4-8z"/>' +
  // Юбка: три слоя оборок.
  '<path fill="#ffd1e6" d="M150 410L110 560Q200 600 290 560L250 410Z"/>' +
  '<path fill="#ffffff" d="M146 410L118 540Q200 578 282 540L254 410Z"/>' +
  '<path fill="#e7dcff" d="M118 540Q200 578 282 540L286 552Q200 592 114 552Z"/>' +
  '<path fill="none" stroke="#9b7be0" stroke-width="3" d="M122 528Q200 564 278 528"/>' +
  '<g fill="#f5c84c"><path transform="translate(150 500) scale(.7)" d="' + STAR4 + '"/>' +
  '<path transform="translate(230 512) scale(.6)" d="' + STAR4 + '"/><path transform="translate(196 470) scale(.5)" d="' + STAR4 + '"/></g>' +
  // Корсаж и талия.
  '<path fill="#ffffff" d="M158 300Q200 290 242 300L252 412H148Z"/>' +
  '<path fill="#7b5cc4" d="M166 360H234L240 412H160Z"/>' +
  '<path fill="none" stroke="#f5c84c" stroke-width="2" d="M180 368V408M200 368V410M220 368V408"/>' +
  // Матросский воротник и бант.
  '<path fill="#ffc4de" d="M156 296L200 336L244 296L250 318L200 352L150 318Z"/>' +
  '<path fill="#ff6fae" d="M200 334L170 316Q164 340 172 352ZM200 334L230 316Q236 340 228 352Z"/>' +
  '<circle cx="200" cy="336" r="7" fill="#ff8fc2"/>' +
  '<path fill="#ff6fae" d="M196 340L186 378L196 372L200 382L204 372L214 378L204 340Z"/>' +
  // Левая рука вниз.
  '<path fill="#ffffff" d="M158 304Q134 330 128 380L144 384Q150 344 168 320Z"/>' +
  '<path fill="#fde4da" d="M128 380Q124 410 132 432L146 428Q142 406 144 384Z"/>' +
  '<path fill="#ffc4de" d="M126 374h20v10h-20z"/>' +
  // Правая рука поднята с палочкой.
  '<g class="arm">' +
  '<path fill="#ffffff" d="M240 304Q270 290 290 260L304 272Q286 306 250 324Z"/>' +
  '<path fill="#fde4da" d="M292 262Q302 238 310 222L322 230Q314 250 304 272Z"/>' +
  '<path fill="#ffc4de" d="M288 258l14 12l-6 6l-14-12z"/>' +
  '<path stroke="#f5e1ff" stroke-width="5" stroke-linecap="round" d="M314 228L356 140"/>' +
  '<path stroke="#ff8fc2" stroke-width="3" stroke-linecap="round" d="M318 220l6 -12"/>' +
  '<circle class="wandGlow" cx="360" cy="130" r="34" fill="url(#starGlow)"/>' +
  '<path class="wandStar" fill="#ffe680" stroke="#fff6c8" stroke-width="2" d="M360 106L366 124L385 124L370 135L376 153L360 142L344 153L350 135L335 124L354 124Z"/>' +
  '<circle cx="320" cy="226" r="9" fill="#fde4da"/>' +
  '</g>' +
  // Шея и голова.
  '<path fill="#fde4da" d="M188 262h24v36h-24z"/>' +
  '<path fill="#fde4da" d="M140 180Q140 120 200 116Q260 120 260 180Q260 240 200 268Q140 240 140 180Z"/>' +
  // Глаза (моргают).
  '<g class="blink">' +
  '<ellipse cx="174" cy="196" rx="15" ry="20" fill="#5b3aa8"/><ellipse cx="226" cy="196" rx="15" ry="20" fill="#5b3aa8"/>' +
  '<ellipse cx="174" cy="202" rx="11" ry="13" fill="#b07cff"/><ellipse cx="226" cy="202" rx="11" ry="13" fill="#b07cff"/>' +
  '<ellipse cx="174" cy="206" rx="7" ry="7" fill="#ffd6f5"/><ellipse cx="226" cy="206" rx="7" ry="7" fill="#ffd6f5"/>' +
  '<circle cx="168" cy="188" r="5" fill="#fff"/><circle cx="220" cy="188" r="5" fill="#fff"/>' +
  '<circle cx="179" cy="208" r="2.5" fill="#fff"/><circle cx="231" cy="208" r="2.5" fill="#fff"/>' +
  '</g>' +
  '<path fill="none" stroke="#3b2370" stroke-width="3" stroke-linecap="round" d="M156 180Q172 170 190 178M210 178Q228 170 244 180"/>' +
  '<ellipse cx="160" cy="226" rx="11" ry="6" fill="#ff9cc6" opacity=".55"/><ellipse cx="240" cy="226" rx="11" ry="6" fill="#ff9cc6" opacity=".55"/>' +
  '<path fill="#e0607e" d="M192 234Q200 242 208 234Q200 238 192 234Z"/>' +
  // Чёлка и пряди спереди.
  '<path fill="url(#hairF)" d="M136 186Q130 120 200 108Q270 120 264 186Q256 150 236 140Q232 166 214 172Q216 150 204 138Q190 164 168 168Q176 150 172 140Q150 150 136 186Z"/>' +
  '<g class="hairS"><path fill="url(#hair)" d="M138 180Q126 250 134 330Q122 280 118 230Q120 196 138 180Z"/>' +
  '<path fill="url(#hair)" d="M262 180Q274 250 266 330Q278 280 282 230Q280 196 262 180Z"/></g>' +
  // Бант и заколка-звезда.
  '<g class="bow"><path fill="#7b5cc4" d="M244 120L276 92Q290 112 272 132ZM244 120L254 82Q232 80 236 110Z"/>' +
  '<circle cx="248" cy="118" r="8" fill="#ff8fc2"/></g>' +
  '<path fill="#f5c84c" transform="translate(154 132) scale(.9)" d="' + STAR4 + '"/>' +
  '</g>'

export const MAGIC_SCENE =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
  '<style>' +
  '.tw{opacity:.8;animation:tw 4.5s ease-in-out infinite alternate}.t1{animation-duration:3.3s;animation-delay:-1s}' +
  '.t2{animation-duration:6s;animation-delay:-2s}.t3{animation-duration:5.2s;animation-delay:-3s}' +
  '@keyframes tw{from{opacity:.2}to{opacity:1}}' +
  '.sk{transform-box:fill-box;transform-origin:50% 50%;animation:sk 3.6s ease-in-out infinite}' +
  '.k1{animation-delay:-.9s;animation-duration:4.4s}.k2{animation-delay:-1.8s;animation-duration:3.1s}.k3{animation-delay:-2.7s;animation-duration:5s}' +
  '@keyframes sk{0%,100%{transform:scale(.5) rotate(0deg);opacity:.35}50%{transform:scale(1.15) rotate(45deg);opacity:1}}' +
  '.mo{animation:mo 14s linear infinite}.m1{animation-duration:18s;animation-delay:-6s}.m2{animation-duration:11s;animation-delay:-3s}' +
  '.m3{animation-duration:21s;animation-delay:-12s}.m4{animation-duration:16s;animation-delay:-9s}' +
  '@keyframes mo{from{transform:translate(0,1100px)}25%{transform:translate(20px,550px)}50%{transform:translate(-14px,0)}75%{transform:translate(16px,-550px)}to{transform:translate(0,-1100px)}}' +
  '.pt{animation:pf 18s linear infinite}.p1{animation-duration:23s;animation-delay:-9s}.p2{animation-duration:15s;animation-delay:-4s}' +
  '.p3{animation-duration:26s;animation-delay:-17s}.p4{animation-duration:20s;animation-delay:-12s}' +
  '@keyframes pf{from{transform:translate(-120px,-1150px) rotate(0deg)}50%{transform:translate(-60px,0) rotate(320deg)}to{transform:translate(-40px,1150px) rotate(640deg)}}' +
  '.moon{animation:moon 8s ease-in-out infinite alternate}@keyframes moon{from{opacity:.75}to{opacity:1}}' +
  '.float{animation:float 6s ease-in-out infinite alternate}@keyframes float{from{transform:translateY(6px)}to{transform:translateY(-10px)}}' +
  '.hairB{transform-box:fill-box;transform-origin:50% 0;animation:hair 5s ease-in-out infinite alternate}' +
  '.hairS{transform-box:fill-box;transform-origin:50% 0;animation:hair 4s ease-in-out infinite alternate-reverse}' +
  '@keyframes hair{from{transform:skewX(-2.5deg)}to{transform:skewX(2.5deg)}}' +
  '.arm{transform-box:view-box;transform-origin:250px 310px;animation:arm 3s ease-in-out infinite alternate}' +
  '@keyframes arm{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}' +
  '.wandStar{transform-box:fill-box;transform-origin:50% 50%;animation:ws 2.4s ease-in-out infinite alternate}' +
  '@keyframes ws{from{transform:scale(.9) rotate(-8deg)}to{transform:scale(1.12) rotate(8deg)}}' +
  '.wandGlow{transform-box:fill-box;transform-origin:50% 50%;animation:wg 2.4s ease-in-out infinite alternate}' +
  '@keyframes wg{from{transform:scale(.8);opacity:.6}to{transform:scale(1.3);opacity:1}}' +
  '.blink{transform-box:fill-box;transform-origin:50% 50%;animation:blink 5.5s infinite}' +
  '@keyframes blink{0%,94%,100%{transform:scaleY(1)}96.5%{transform:scaleY(.08)}}' +
  '.bow{transform-box:fill-box;transform-origin:20% 80%;animation:bow 3.5s ease-in-out infinite alternate}' +
  '@keyframes bow{from{transform:rotate(-4deg)}to{transform:rotate(5deg)}}' +
  '.mc1{animation:spin 40s linear infinite}.mc2{animation:spin 26s linear infinite reverse}' +
  '@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}' +
  '.aura{transform-box:fill-box;transform-origin:50% 50%;animation:aura 5s ease-in-out infinite alternate}' +
  '@keyframes aura{from{opacity:.55;transform:scale(.96)}to{opacity:1;transform:scale(1.04)}}' +
  '@media (max-aspect-ratio: 5/4){.girlBox{transform:translateX(-300px)}}' +
  '@media (max-aspect-ratio: 1/1){.girlBox{transform:translateX(-470px)}}' +
  '@media (max-aspect-ratio: 3/5){.girlBox{transform:translateX(-560px)}}' +
  '</style><defs>' +
  '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#140a2e"/>' +
  '<stop offset=".55" stop-color="#3a1856"/><stop offset=".85" stop-color="#7a2f6e"/><stop offset="1" stop-color="#a84a7a"/></linearGradient>' +
  '<radialGradient id="moonG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff4e0" stop-opacity=".55"/>' +
  '<stop offset="1" stop-color="#fff4e0" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="auraG" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ff9ad5" stop-opacity=".45"/>' +
  '<stop offset=".6" stop-color="#b07cff" stop-opacity=".15"/><stop offset="1" stop-color="#b07cff" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="mcGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff9ad5" stop-opacity=".35"/>' +
  '<stop offset="1" stop-color="#ff9ad5" stop-opacity="0"/></radialGradient>' +
  '<radialGradient id="starGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8" stop-opacity=".9"/>' +
  '<stop offset="1" stop-color="#ffd86b" stop-opacity="0"/></radialGradient>' +
  '<linearGradient id="hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7b6df"/>' +
  '<stop offset=".6" stop-color="#d79bf0"/><stop offset="1" stop-color="#a98cf5"/></linearGradient>' +
  '<linearGradient id="hairF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc8e8"/><stop offset="1" stop-color="#f0a6dc"/></linearGradient>' +
  '</defs>' +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  sky() +
  '<circle class="moon" cx="260" cy="190" r="150" fill="url(#moonG)"/>' +
  '<circle cx="260" cy="190" r="58" fill="#fff1dc"/><circle cx="284" cy="176" r="58" fill="#2a1244" opacity=".0"/>' +
  '<circle cx="240" cy="176" r="9" fill="#f3dcc0"/><circle cx="276" cy="210" r="6" fill="#f3dcc0"/>' +
  '<path fill="#2a1240" d="M0 1000V860C200 820 400 870 640 840S1100 820 1300 850S1500 830 1600 840V1000Z"/>' +
  motes() +
  petals() +
  // Героиня справа внизу: держится в углу на любом размере окна.
  '<g class="girlBox"><svg x="0" y="0" width="100%" height="100%" viewBox="0 0 520 840" preserveAspectRatio="xMaxYMax meet">' +
  '<ellipse class="aura" cx="250" cy="420" rx="240" ry="360" fill="url(#auraG)"/>' +
  '<g transform="translate(60 0)">' +
  MAGIC_CIRCLE +
  GIRL +
  '</g></svg></g>' +
  sparkles() +
  '</svg>'
