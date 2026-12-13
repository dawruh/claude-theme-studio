import { MAGIC_SCENE } from './magic-scene'

// Живые фоны тем: чистый SVG с CSS-анимацией.
// Каждая сцена собирается один раз при загрузке модуля и хранится строкой.
// У каждой движущейся детали есть место покоя, так что с выключенной
// анимацией (reduced motion) сцена выглядит законченной.

const W = 1600
const H = 1000

/** Детерминированный генератор, чтобы сцена была одинаковой при каждой загрузке. */
function rng(seed: number): () => number {
  let s = seed >>> 0

  return () => {
    s = (s * 1664525 + 1013904223) >>> 0

    return s / 4294967296
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10

function open(defs: string, style: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">` +
    `<style>${style}</style><defs>${defs}</defs>`
  )
}

/** Мерцающие звёзды: четыре класса с разным ритмом. */
function stars(seed: number, count: number, maxY: number, color: string): string {
  const rand = rng(seed)
  let out = `<g fill="${color}">`

  for (let i = 0; i < count; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * maxY)
    const r = r1(0.6 + rand() * 1.6)
    out += `<circle class="tw t${i % 4}" cx="${x}" cy="${y}" r="${r}"/>`
  }

  return `${out}</g>`
}

const TWINKLE =
  '.tw{opacity:.75;animation:tw 5s ease-in-out infinite alternate}' +
  '.t1{animation-duration:3.7s;animation-delay:-1s}' +
  '.t2{animation-duration:6.3s;animation-delay:-2.4s}' +
  '.t3{animation-duration:4.4s;animation-delay:-3.1s}' +
  '@keyframes tw{from{opacity:.2}to{opacity:1}}'

// ─── Северное сияние ──────────────────────────────────────────────

const AURORA =
  open(
    '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#02060d"/><stop offset=".6" stop-color="#061424"/><stop offset="1" stop-color="#0a2236"/></linearGradient>' +
      '<linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#34d399" stop-opacity="0"/><stop offset=".45" stop-color="#34d399" stop-opacity=".5"/>' +
      '<stop offset=".8" stop-color="#22d3ee" stop-opacity=".18"/><stop offset="1" stop-color="#22d3ee" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#a78bfa" stop-opacity="0"/><stop offset=".5" stop-color="#c084fc" stop-opacity=".38"/>' +
      '<stop offset="1" stop-color="#34d399" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#5eead4" stop-opacity="0"/><stop offset=".55" stop-color="#5eead4" stop-opacity=".32"/>' +
      '<stop offset="1" stop-color="#5eead4" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="glow" cx=".5" cy="1" r=".7"><stop offset="0" stop-color="#34d399" stop-opacity=".16"/>' +
      '<stop offset="1" stop-color="#34d399" stop-opacity="0"/></radialGradient>',
    TWINKLE +
      '.rb{transform-box:fill-box;transform-origin:50% 50%}' +
      '.b1{animation:s1 19s ease-in-out infinite alternate}' +
      '.b2{animation:s2 23s ease-in-out infinite alternate}' +
      '.b3{animation:s3 15s ease-in-out infinite alternate}' +
      '@keyframes s1{from{transform:translateX(-70px) skewX(-6deg) scaleY(.92);opacity:.75}to{transform:translateX(70px) skewX(6deg) scaleY(1.08);opacity:1}}' +
      '@keyframes s2{from{transform:translateX(90px) skewX(5deg);opacity:.5}to{transform:translateX(-80px) skewX(-7deg);opacity:.95}}' +
      '@keyframes s3{from{transform:translateX(-40px) scaleY(1.1);opacity:.9}to{transform:translateX(50px) scaleY(.9);opacity:.45}}',
  ) +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  stars(7, 110, 620, '#e6fbff') +
  '<path class="rb b2" fill="url(#g2)" d="M-200 120C150 40 420 260 760 170S1350 40 1800 150V430C1450 330 1150 470 780 400S150 300-200 420Z"/>' +
  '<path class="rb b1" fill="url(#g1)" d="M-200 230C200 110 500 400 880 260S1450 150 1800 270V600C1480 470 1180 660 820 560S120 480-200 640Z"/>' +
  '<path class="rb b3" fill="url(#g3)" d="M-100 380C260 300 560 520 960 420S1500 330 1800 420V640C1500 560 1200 700 900 640S200 560-100 700Z"/>' +
  `<rect y="500" width="${W}" height="500" fill="url(#glow)"/>` +
  '<path fill="#030a12" d="M0 1000V800L120 730L230 790L360 690L470 760L560 700L700 800L820 740L960 820L1080 720L1200 790L1310 710L1440 780L1600 720V1000Z"/>' +
  '<path fill="#01050a" d="M0 1000V880L150 840L300 900L460 850L640 910L800 860L980 920L1150 860L1320 910L1480 860L1600 890V1000Z"/>' +
  '</svg>'

// ─── Неон 80-х ────────────────────────────────────────────────────

function neonGrid(): string {
  const hz = 640
  let out = '<g stroke="#ff4fd8" stroke-width="2" opacity=".75">'

  for (let i = -14; i <= 14; i += 1) {
    out += `<line x1="${800 + i * 22}" y1="${hz}" x2="${800 + i * 190}" y2="${H}"/>`
  }

  out += '</g><g stroke="#ff7be6" stroke-width="2">'

  for (let i = 0; i < 8; i += 1) {
    out += `<line class="hl h${i}" x1="0" y1="${hz}" x2="${W}" y2="${hz}"/>`
  }

  return `${out}</g>`
}

const SYNTHWAVE =
  open(
    '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#0d0221"/><stop offset=".45" stop-color="#2b0a4a"/><stop offset=".64" stop-color="#7a1f6e"/></linearGradient>' +
      '<linearGradient id="sun" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#ffe46b"/><stop offset=".5" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ff2f9a"/></linearGradient>' +
      '<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#2a0845"/><stop offset="1" stop-color="#0a0118"/></linearGradient>' +
      '<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff4fd8" stop-opacity=".35"/>' +
      '<stop offset="1" stop-color="#ff4fd8" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="cut"><rect x="560" y="240" width="480" height="256"/><rect x="560" y="502" width="480" height="20"/>' +
      '<rect x="560" y="530" width="480" height="16"/><rect x="560" y="556" width="480" height="12"/>' +
      '<rect x="560" y="580" width="480" height="9"/><rect x="560" y="602" width="480" height="6"/><rect x="560" y="622" width="480" height="18"/></clipPath>',
    TWINKLE +
      '.halo{transform-box:fill-box;transform-origin:50% 50%;animation:pulse 6s ease-in-out infinite alternate}' +
      '@keyframes pulse{from{transform:scale(.92);opacity:.7}to{transform:scale(1.08);opacity:1}}' +
      '.hl{opacity:.6;animation:fall 6s cubic-bezier(.55,0,1,.45) infinite}' +
      '@keyframes fall{from{transform:translateY(0);opacity:0}15%{opacity:.9}to{transform:translateY(360px);opacity:1}}' +
      '.h1{animation-delay:-.75s}.h2{animation-delay:-1.5s}.h3{animation-delay:-2.25s}.h4{animation-delay:-3s}' +
      '.h5{animation-delay:-3.75s}.h6{animation-delay:-4.5s}.h7{animation-delay:-5.25s}' +
      '.mt{animation:drift 40s ease-in-out infinite alternate}' +
      '@keyframes drift{from{transform:translateX(-30px)}to{transform:translateX(30px)}}',
  ) +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  stars(80, 90, 420, '#ffd6fb') +
  '<circle class="halo" cx="800" cy="470" r="330" fill="url(#halo)"/>' +
  '<circle cx="800" cy="470" r="210" fill="url(#sun)" clip-path="url(#cut)"/>' +
  '<g class="mt"><path fill="#1a0533" d="M-100 640L120 520L260 600L420 470L560 580L620 540L700 640Z"/>' +
  '<path fill="#1a0533" d="M900 640L980 560L1060 610L1210 480L1360 590L1480 520L1700 640Z"/>' +
  '<path fill="none" stroke="#ff4fd8" stroke-width="2" opacity=".6" d="M-100 640L120 520L260 600L420 470L560 580L620 540L700 640M900 640L980 560L1060 610L1210 480L1360 590L1480 520L1700 640"/></g>' +
  `<rect y="640" width="${W}" height="360" fill="url(#floor)"/>` +
  neonGrid() +
  `<line x1="0" y1="640" x2="${W}" y2="640" stroke="#ffb3f0" stroke-width="3"/>` +
  '</svg>'

// ─── Глубина океана ───────────────────────────────────────────────

function bubbles(): string {
  const rand = rng(31)
  let out = '<g fill="#bfefff" fill-opacity=".08" stroke="#bfefff" stroke-opacity=".45" stroke-width="1.5">'

  for (let i = 0; i < 34; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * H)
    const r = r1(3 + rand() * 9)
    out += `<g transform="translate(${x} ${y})"><circle class="bu u${i % 5}" r="${r}"/></g>`
  }

  return `${out}</g>`
}

function rays(): string {
  let out = '<g fill="url(#ray)">'
  const xs = [180, 420, 700, 960, 1240, 1460]

  for (let i = 0; i < xs.length; i += 1) {
    const x = xs[i]!
    out += `<path class="ry y${i % 3}" d="M${x - 40} -20H${x + 40}L${x + 260} ${H}H${x + 60}Z"/>`
  }

  return `${out}</g>`
}

const OCEAN =
  open(
    '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#0b4a6e"/><stop offset=".35" stop-color="#06304b"/><stop offset="1" stop-color="#020d18"/></linearGradient>' +
      '<linearGradient id="ray" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#9be7ff" stop-opacity=".22"/><stop offset="1" stop-color="#9be7ff" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="sun" cx=".5" cy="0" r=".6"><stop offset="0" stop-color="#7dd3fc" stop-opacity=".35"/>' +
      '<stop offset="1" stop-color="#7dd3fc" stop-opacity="0"/></radialGradient>',
    '.ry{transform-box:fill-box;transform-origin:50% 0;animation:sway 14s ease-in-out infinite alternate;opacity:.8}' +
      '.y1{animation-duration:18s;animation-delay:-5s}.y2{animation-duration:11s;animation-delay:-8s}' +
      '@keyframes sway{from{transform:skewX(-5deg);opacity:.45}to{transform:skewX(5deg);opacity:1}}' +
      '.bu{animation:rise 16s linear infinite}' +
      '.u1{animation-duration:21s;animation-delay:-7s}.u2{animation-duration:13s;animation-delay:-3s}' +
      '.u3{animation-duration:25s;animation-delay:-12s}.u4{animation-duration:18s;animation-delay:-15s}' +
      '@keyframes rise{from{transform:translate(0,1150px)}25%{transform:translate(14px,575px)}50%{transform:translate(-10px,0)}75%{transform:translate(12px,-575px)}to{transform:translate(0,-1150px)}}' +
      '.kp{transform-box:fill-box;transform-origin:50% 100%;animation:kelp 9s ease-in-out infinite alternate}' +
      '.k1{animation-duration:12s;animation-delay:-4s}' +
      '@keyframes kelp{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}',
  ) +
  `<rect width="${W}" height="${H}" fill="url(#sea)"/>` +
  `<rect width="${W}" height="600" fill="url(#sun)"/>` +
  rays() +
  bubbles() +
  '<g fill="#04263a">' +
  '<path class="kp" d="M90 1000C60 880 140 800 100 700S150 560 120 470C170 560 140 640 170 720S120 860 150 1000Z"/>' +
  '<path class="kp k1" d="M220 1000C200 900 260 840 230 760S270 650 250 590C290 660 270 720 290 790S250 900 270 1000Z"/>' +
  '<path class="kp k1" d="M1380 1000C1350 900 1420 820 1390 730S1440 600 1410 520C1460 600 1430 680 1460 750S1410 880 1440 1000Z"/>' +
  '<path class="kp" d="M1500 1000C1480 920 1530 860 1510 790S1550 700 1530 650C1570 710 1550 770 1570 820S1530 930 1550 1000Z"/></g>' +
  '<path fill="#010a13" d="M0 1000V930C200 900 380 950 600 925S1000 900 1200 935S1450 910 1600 925V1000Z"/>' +
  '</svg>'

// ─── Космос ───────────────────────────────────────────────────────

const COSMOS =
  open(
    '<radialGradient id="n1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#7c3aed" stop-opacity=".45"/>' +
      '<stop offset=".6" stop-color="#4c1d95" stop-opacity=".15"/><stop offset="1" stop-color="#4c1d95" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="n2" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#db2777" stop-opacity=".32"/>' +
      '<stop offset="1" stop-color="#db2777" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="n3" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0ea5e9" stop-opacity=".28"/>' +
      '<stop offset="1" stop-color="#0ea5e9" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="pl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f0abfc"/>' +
      '<stop offset=".55" stop-color="#7c3aed"/><stop offset="1" stop-color="#1e0b3d"/></radialGradient>' +
      '<linearGradient id="tail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#fff"/></linearGradient>',
    TWINKLE +
      '.nb{transform-box:fill-box;transform-origin:50% 50%}' +
      '.m1{animation:nd1 38s ease-in-out infinite alternate}' +
      '.m2{animation:nd2 46s ease-in-out infinite alternate}' +
      '.m3{animation:nd1 52s ease-in-out infinite alternate-reverse}' +
      '@keyframes nd1{from{transform:translate(-50px,20px) scale(.95) rotate(-4deg)}to{transform:translate(60px,-30px) scale(1.1) rotate(5deg)}}' +
      '@keyframes nd2{from{transform:translate(40px,-20px) scale(1.05)}to{transform:translate(-60px,40px) scale(.9)}}' +
      '.ss{opacity:0;animation:shoot 11s ease-in infinite}' +
      '.s2{animation-delay:-6s;animation-duration:14s}' +
      '@keyframes shoot{0%{transform:translate(0,0);opacity:0}2%{opacity:1}9%{transform:translate(520px,260px);opacity:0}to{transform:translate(520px,260px);opacity:0}}' +
      '.ring{transform-box:fill-box;transform-origin:50% 50%;animation:tilt 20s ease-in-out infinite alternate}' +
      '@keyframes tilt{from{transform:rotate(-14deg)}to{transform:rotate(-8deg)}}' +
      '.sp{animation:tw 7s ease-in-out infinite alternate}',
  ) +
  `<rect width="${W}" height="${H}" fill="#04030a"/>` +
  '<ellipse class="nb m1" cx="330" cy="260" rx="520" ry="320" fill="url(#n1)"/>' +
  '<ellipse class="nb m2" cx="1280" cy="760" rx="560" ry="300" fill="url(#n2)"/>' +
  '<ellipse class="nb m3" cx="1150" cy="200" rx="420" ry="260" fill="url(#n3)"/>' +
  stars(5, 170, H, '#ffffff') +
  '<g fill="#fff"><path class="sp" d="M250 760l4 14 14 4-14 4-4 14-4-14-14-4 14-4z"/>' +
  '<path class="sp t2" d="M1420 120l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/></g>' +
  '<g class="ss"><line x1="120" y1="90" x2="300" y2="180" stroke="url(#tail)" stroke-width="2"/></g>' +
  '<g class="ss s2"><line x1="760" y1="40" x2="900" y2="110" stroke="url(#tail)" stroke-width="1.6"/></g>' +
  '<svg x="0" y="0" width="100%" height="100%" viewBox="0 0 400 400" preserveAspectRatio="xMaxYMax meet">' +
  '<circle cx="300" cy="300" r="58" fill="url(#pl)"/>' +
  '<ellipse class="ring" cx="300" cy="300" rx="100" ry="20" fill="none" stroke="#f5d0fe" stroke-opacity=".55" stroke-width="5"/>' +
  '</svg></svg>'

// ─── Сакура ───────────────────────────────────────────────────────

const PETAL = 'M0 -10C7 -9 10 -2 7 5C5 9 1 10 0 7C-1 10 -5 9 -7 5C-10 -2 -7 -9 0 -10Z'

function petals(): string {
  const rand = rng(99)
  let out = ''

  for (let i = 0; i < 30; i += 1) {
    const x = r1(rand() * W)
    const y = r1(rand() * H)
    const s = r1(0.7 + rand() * 0.8)
    const c = i % 3 === 0 ? '#f9a8c9' : i % 3 === 1 ? '#fbc4d8' : '#f48fb6'
    out += `<g transform="translate(${x} ${y}) scale(${s})"><path class="pt p${i % 5}" fill="${c}" d="${PETAL}"/></g>`
  }

  return out
}

const SAKURA =
  open(
    '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#fde7ee"/><stop offset=".6" stop-color="#fbeef2"/><stop offset="1" stop-color="#f6dbe3"/></linearGradient>' +
      '<radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6e0" stop-opacity=".9"/>' +
      '<stop offset="1" stop-color="#fff6e0" stop-opacity="0"/></radialGradient>' +
      '',
    '.pt{animation:fall 17s linear infinite}' +
      '.p1{animation-duration:22s;animation-delay:-9s}.p2{animation-duration:14s;animation-delay:-4s}' +
      '.p3{animation-duration:26s;animation-delay:-17s}.p4{animation-duration:19s;animation-delay:-12s}' +
      '@keyframes fall{from{transform:translate(-120px,-1150px) rotate(0deg)}' +
      '25%{transform:translate(-20px,-575px) rotate(160deg)}50%{transform:translate(-90px,0) rotate(320deg)}' +
      '75%{transform:translate(30px,575px) rotate(470deg)}to{transform:translate(-40px,1150px) rotate(640deg)}}' +
      '.br{transform-box:fill-box;transform-origin:0 0;animation:breeze 10s ease-in-out infinite alternate}' +
      '@keyframes breeze{from{transform:rotate(-1deg)}to{transform:rotate(1.5deg)}}' +
      '.bl{transform-box:fill-box;transform-origin:50% 50%;animation:bloom 5s ease-in-out infinite alternate}' +
      '@keyframes bloom{from{transform:scale(.94)}to{transform:scale(1.06)}}',
  ) +
  `<rect width="${W}" height="${H}" fill="url(#sky)"/>` +
  '<circle cx="1320" cy="230" r="260" fill="url(#sun)"/>' +
  '<path fill="#f3d3dd" d="M0 1000V840C180 800 360 850 560 820S960 790 1160 830S1450 800 1600 820V1000Z"/>' +
  '<path fill="#eec3d0" d="M0 1000V910C240 880 480 930 760 900S1240 890 1600 910V1000Z"/>' +
  '<svg x="0" y="0" width="100%" height="100%" viewBox="0 0 700 500" preserveAspectRatio="xMinYMin meet">' +
  '<g class="br"><path fill="none" stroke="#5b3a43" stroke-width="14" stroke-linecap="round" d="M-20 40C120 60 220 110 330 190"/>' +
  '<path fill="none" stroke="#5b3a43" stroke-width="8" stroke-linecap="round" d="M150 80C200 40 260 30 320 40M240 130C280 160 300 210 300 260M330 190C380 210 420 250 440 300"/>' +
  '<g class="bl" fill="#f7a9c6"><circle cx="320" cy="40" r="22"/><circle cx="300" cy="262" r="20"/><circle cx="440" cy="302" r="24"/>' +
  '<circle cx="200" cy="60" r="18"/><circle cx="260" cy="120" r="20"/><circle cx="110" cy="58" r="16"/></g>' +
  '<g fill="#fbd0e0"><circle cx="340" cy="56" r="14"/><circle cx="286" cy="246" r="13"/><circle cx="456" cy="286" r="15"/>' +
  '<circle cx="216" cy="76" r="12"/><circle cx="246" cy="104" r="13"/></g>' +
  '<g fill="#d94f84"><circle cx="320" cy="40" r="4"/><circle cx="300" cy="262" r="4"/><circle cx="440" cy="302" r="4"/>' +
  '<circle cx="200" cy="60" r="3"/><circle cx="260" cy="120" r="4"/></g></g></svg>' +
  petals() +
  '</svg>'

export const SCENES: Record<string, string> = {
  magic: MAGIC_SCENE,
  aurora: AURORA,
  synthwave: SYNTHWAVE,
  ocean: OCEAN,
  cosmos: COSMOS,
  sakura: SAKURA,
}
