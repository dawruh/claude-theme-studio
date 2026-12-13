import type { SoundCfg, StarScheme, StarShape, StarsCfg } from '../types'
import { type Built, lookFrom, mix } from './glass'
import { SCHEMES } from './settings'

// «Созвездие»: светящееся облако частиц, которое медленно вращается вокруг
// вертикальной оси, со звёздами-узлами и связями между ними.
//
// Как оно вращается в чистом SVG: точки разложены по слоям высоты. Каждый слой
// это плоскость, сжатая по вертикали на синус наклона, а внутри неё группа,
// которая крутится CSS-анимацией. Все слои крутятся синхронно, и облако
// выглядит объёмным. Точки рисуются отрезками нулевой длины с круглым концом и
// non-scaling-stroke, поэтому остаются круглыми при любом сжатии и повороте.

const DARK = '#0b0b12'

type Cloud = {
  x: Float32Array
  y: Float32Array
  z: Float32Array
  col: Uint8Array
  big: Uint8Array
  n: number
  hubs: { x: number; z: number }[]
  edges: [number, number][]
}

function generate(shape: StarShape, n: number): Cloud {
  let s = 7
  const r2 = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const gauss = () => {
    let u = 0

    while (u === 0) {
      u = r2()
    }

    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r2())
  }
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const z = new Float32Array(n)
  const put = (i: number, a: number, b: number, c: number) => {
    x[i] = a
    y[i] = b
    z[i] = c
  }
  const centres: [number, number, number, number][] = []

  if (shape === 'nebula') {
    for (let h = 0; h < 12; h += 1) {
      centres.push([gauss() * 0.5, gauss() * 0.1, gauss() * 0.42, 0.1 + r2() * 0.12])
    }

    for (let i = 0; i < n; i += 1) {
      if (r2() < 0.8) {
        const h = centres[i % centres.length]!
        put(i, h[0] + gauss() * h[3], h[1] + gauss() * h[3] * 0.8, h[2] + gauss() * h[3])
      } else {
        put(i, gauss() * 0.6, gauss() * 0.32, gauss() * 0.5)
      }
    }
  } else if (shape === 'galaxy') {
    for (let i = 0; i < n; i += 1) {
      if (r2() < 0.14) {
        put(i, gauss() * 0.12, gauss() * 0.06, gauss() * 0.12)
        continue
      }

      const t = r2() ** 0.7
      const a = (i % 3) * 2.094 + t * 3.8 + gauss() * 0.26 * (1 - t * 0.4)
      const r = 0.08 + t
      put(i, Math.cos(a) * r, gauss() * 0.04 * (1.2 - t), Math.sin(a) * r)
    }
  } else if (shape === 'planet') {
    const ct = Math.cos(0.38)
    const st = Math.sin(0.38)

    for (let i = 0; i < n; i += 1) {
      if (r2() < 0.6) {
        const u = r2() * 2 - 1
        const a = r2() * 6.283
        const q = Math.sqrt(1 - u * u)
        const r = 0.52 + gauss() * 0.015
        put(i, q * Math.cos(a) * r, u * r, q * Math.sin(a) * r)
      } else {
        const a = r2() * 6.283
        const r = 0.78 + r2() * 0.38
        const zz = Math.sin(a) * r
        const yy = gauss() * 0.01
        put(i, Math.cos(a) * r, yy * ct - zz * st, yy * st + zz * ct)
      }
    }
  } else if (shape === 'ring') {
    for (let i = 0; i < n; i += 1) {
      const u = r2() * 6.283
      const v = r2() * 6.283
      const rr = 0.17 * Math.sqrt(r2())
      put(i, (0.8 + rr * Math.cos(v)) * Math.cos(u), rr * Math.sin(v), (0.8 + rr * Math.cos(v)) * Math.sin(u))
    }
  } else if (shape === 'orbits') {
    const rings = [[0.42, 0, 0], [0.72, 0.55, 0.3], [1.02, -0.6, -0.4]] as const

    for (let i = 0; i < n; i += 1) {
      if (r2() < 0.1) {
        put(i, gauss() * 0.07, gauss() * 0.07, gauss() * 0.07)
        continue
      }

      const [r, ax, az] = rings[i % 3]!
      const a = r2() * 6.283
      const xx = Math.cos(a) * (r + gauss() * 0.015)
      const yy = gauss() * 0.012
      const zz = Math.sin(a) * (r + gauss() * 0.015)
      const y1 = yy * Math.cos(ax) - zz * Math.sin(ax)
      const z1 = yy * Math.sin(ax) + zz * Math.cos(ax)
      put(i, xx * Math.cos(az) - y1 * Math.sin(az), xx * Math.sin(az) + y1 * Math.cos(az), z1)
    }
  } else if (shape === 'dna') {
    for (let i = 0; i < n; i += 1) {
      const yy = r2() * 2.2 - 1.1
      const a = yy * 5.2

      if (r2() < 0.24) {
        const step = Math.round(yy * 10) / 10
        const b = step * 5.2
        const t = r2()
        put(
          i,
          (Math.cos(b) * (1 - t) + Math.cos(b + Math.PI) * t) * 0.34,
          step,
          (Math.sin(b) * (1 - t) + Math.sin(b + Math.PI) * t) * 0.34,
        )
      } else {
        const sh = i % 2 === 1 ? Math.PI : 0
        put(i, Math.cos(a + sh) * 0.34 + gauss() * 0.02, yy, Math.sin(a + sh) * 0.34 + gauss() * 0.02)
      }
    }
  } else if (shape === 'brain') {
    for (let i = 0; i < n; i += 1) {
      const u = r2() * 2 - 1
      const a = r2() * 6.283
      const q = Math.sqrt(1 - u * u)

      if (r2() < 0.1) {
        put(i, q * Math.cos(a) * 0.22, -0.34 + u * 0.14, 0.42 + q * Math.sin(a) * 0.16)
        continue
      }

      const side = i % 2 === 1 ? 1 : -1
      const fold = 1 + 0.07 * Math.sin(a * 9) * Math.sin(u * 8)
      const k = r2() < 0.8 ? 1 : Math.sqrt(r2())
      put(i, side * 0.3 + q * Math.cos(a) * 0.34 * fold * k, u * 0.42 * fold * k, q * Math.sin(a) * 0.64 * fold * k)
    }
  } else {
    for (let i = 0; i < n; i += 1) {
      const yy = r2() * 2 - 1
      const r = 0.12 + 0.92 * ((yy + 1) / 2) ** 1.6
      const a = r2() * 6.283 + yy * 3
      put(i, Math.cos(a) * r + gauss() * 0.03, yy * 0.95, Math.sin(a) * r + gauss() * 0.03)
    }
  }

  const col = new Uint8Array(n)
  const big = new Uint8Array(n)

  for (let i = 0; i < n; i += 1) {
    big[i] = r2() ** 3 > 0.3 ? 1 : 0
    const q = r2()
    col[i] = q < 0.55 ? 0 : q < 0.85 ? 1 : 2
  }

  // Узлы лежат в средней плоскости: так связи между ними тоже вращаются.
  const hubs: { x: number; z: number }[] = []

  if (shape === 'nebula') {
    for (const c of centres) {
      hubs.push({ x: c[0], z: c[2] })
    }
  } else {
    for (let tries = 0; hubs.length < 12 && tries < 4000; tries += 1) {
      const i = Math.floor(r2() * n)

      if (Math.abs(y[i]!) < 0.15 || tries > 3000) {
        hubs.push({ x: x[i]!, z: z[i]! })
      }
    }
  }

  const edges: [number, number][] = []
  hubs.forEach((h, i) => {
    hubs
      .map((o, j) => [j, (o.x - h.x) ** 2 + (o.z - h.z) ** 2] as const)
      .filter(q => q[0] !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2)
      .forEach(([j]) => {
        if (!edges.some(e => (e[0] === i && e[1] === j) || (e[0] === j && e[1] === i))) {
          edges.push([i, j])
        }
      })
  })

  return { x, y, z, col, big, n, hubs, edges }
}

const clouds = new Map<string, Cloud>()

function cloudOf(shape: StarShape, n: number): Cloud {
  const key = `${shape}|${n}`
  let c = clouds.get(key)

  if (c === undefined) {
    c = generate(shape, n)
    clouds.set(key, c)
  }

  return c
}

export const schemeColors = (id: StarScheme): readonly [string, string, string] =>
  (SCHEMES.find(s => s[0] === id) ?? SCHEMES[0]!)[2]

/** Фоновые звёзды: шесть групп мерцают каждая в своём ритме. */
function backgroundStars(): string {
  let s = 99
  const r2 = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const groups: string[] = ['', '', '', '', '', '']

  for (let i = 0; i < 240; i += 1) {
    groups[i % 6] += `M${Math.round(r2() * 1600)} ${Math.round(r2() * 1000)}h0`
  }

  return groups
    .map((d, i) => `<path class="bs t${i}${i === 5 ? ' bb' : ''}" d="${d}"/>`)
    .join('')
}

const BG_STARS = backgroundStars()
const BANDS = 44
const POS = { left: 520, center: 800, right: 1080 } as const
const cache = new Map<string, string>()

/** Сцена под нынешние настройки. Собирается один раз на набор настроек. */
export function starsScene(cfg: StarsCfg): string {
  const count = Math.round(cfg.count)
  const key = JSON.stringify([cfg.shape, cfg.scheme, cfg.rotate, cfg.bgstars, cfg.links, cfg.glow, cfg.speed, cfg.size, count, cfg.tilt, cfg.zoom, cfg.pos])
  const hit = cache.get(key)

  if (hit !== undefined) {
    return hit
  }

  const cl = cloudOf(cfg.shape, count)
  const sch = schemeColors(cfg.scheme)
  const tilt = (cfg.tilt * Math.PI) / 180
  let sP = Math.sin(tilt)

  if (Math.abs(sP) < 0.1) {
    sP = sP < 0 ? -0.1 : 0.1
  }

  const cP = Math.cos(tilt)
  const sc = 380 * cfg.zoom
  const cx = POS[cfg.pos]
  const cy = 500
  const size = cfg.size
  let yMin = Infinity
  let yMax = -Infinity

  for (let i = 0; i < cl.n; i += 1) {
    yMin = Math.min(yMin, cl.y[i]!)
    yMax = Math.max(yMax, cl.y[i]!)
  }

  const span = Math.max(0.001, yMax - yMin)
  // Точки каждого слоя: по цвету и размеру.
  const bands: string[][] = Array.from({ length: BANDS }, () => ['', '', '', '', '', ''])

  for (let i = 0; i < cl.n; i += 1) {
    const b = Math.round(((cl.y[i]! - yMin) / span) * (BANDS - 1))
    bands[b]![cl.col[i]! * 2 + cl.big[i]!] += `M${Math.round(cl.x[i]! * 1000)} ${Math.round(cl.z[i]! * 1000)}h0`
  }

  const r3 = (v: number) => Math.round(v * 1000) / 1000
  let layers = ''

  bands.forEach((paths, b) => {
    if (paths.every(p => p === '')) {
      return
    }

    const yb = yMin + (b / (BANDS - 1)) * span
    let inner = ''

    for (let c = 0; c < 3; c += 1) {
      const both = paths[c * 2]! + paths[c * 2 + 1]!

      if (cfg.glow && both !== '') {
        inner += `<path class="c${c} gw" d="${both}"/>`
      }

      if (paths[c * 2] !== '') {
        inner += `<path class="c${c} z0" d="${paths[c * 2]}"/>`
      }

      if (paths[c * 2 + 1] !== '') {
        inner += `<path class="c${c} z1" d="${paths[c * 2 + 1]}"/>`
      }
    }

    layers += `<g transform="translate(0 ${Math.round(-yb * 1000 * cP)}) scale(1 ${r3(sP)})"><g class="sp">${inner}</g></g>`
  })

  // Узлы и связи: средняя плоскость.
  let hubD = ''

  for (const h of cl.hubs) {
    hubD += `M${Math.round(h.x * 1000)} ${Math.round(h.z * 1000)}h0`
  }

  let links = ''

  if (cfg.links) {
    for (const [i, j] of cl.edges) {
      const a = cl.hubs[i]!
      const b = cl.hubs[j]!
      links += `M${Math.round(a.x * 1000)} ${Math.round(a.z * 1000)}L${Math.round(b.x * 1000)} ${Math.round(b.z * 1000)}`
    }
  }

  const hubLayer =
    `<g transform="scale(1 ${r3(sP)})"><g class="sp">` +
    (links !== '' ? `<path class="lk" d="${links}"/>` : '') +
    (cfg.glow ? `<path class="h1" d="${hubD}"/><path class="h2" d="${hubD}"/>` : '') +
    `<path class="h3" d="${hubD}"/></g></g>`

  const period = Math.round((60 / Math.max(0.25, cfg.speed)) * 10) / 10
  const px = (v: number) => `${Math.round(v * size * 100) / 100}px`
  const style =
    'path{fill:none;stroke-linecap:round;stroke-linejoin:round;vector-effect:non-scaling-stroke}' +
    `.c0{stroke:${sch[0]}}.c1{stroke:${sch[1]}}.c2{stroke:${sch[2]}}` +
    `.z0{stroke-width:${px(1.6)};opacity:.72}.z1{stroke-width:${px(2.8)}}` +
    `.gw{stroke-width:${px(8)};opacity:.12}` +
    `.lk{stroke:${sch[0]};stroke-width:.8px;opacity:.24}` +
    `.h1{stroke:${sch[1]};stroke-width:${px(26)};opacity:.09}.h2{stroke:${sch[0]};stroke-width:${px(11)};opacity:.22}` +
    `.h3{stroke:#ffffff;stroke-width:${px(4.2)}}` +
    '.bs{stroke:#ffffff;stroke-width:1.3px;opacity:.55}.bb{stroke-width:2.1px}' +
    '.t0{animation:tw 5s ease-in-out infinite alternate}.t1{animation:tw 6.4s ease-in-out -2s infinite alternate}' +
    '.t2{animation:tw 7.6s ease-in-out -4s infinite alternate}.t3{animation:tw 4.6s ease-in-out -1s infinite alternate}' +
    '.t4{animation:tw 8.8s ease-in-out -3s infinite alternate}.t5{animation:tw 6.9s ease-in-out -5s infinite alternate}' +
    '@keyframes tw{from{opacity:.18}to{opacity:.85}}' +
    '.cl{animation:in 2.6s ease-out both}@keyframes in{from{opacity:0}}' +
    (cfg.rotate ? `.sp{animation:sp ${period}s linear infinite}@keyframes sp{to{transform:rotate(360deg)}}` : '')

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    `<style>${style}</style><defs>` +
    `<radialGradient id="hz"><stop offset="0" stop-color="${sch[1]}" stop-opacity=".2"/><stop offset="1" stop-color="${sch[1]}" stop-opacity="0"/></radialGradient>` +
    '<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".4" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".7"/></radialGradient>' +
    '</defs><rect width="1600" height="1000" fill="#020205"/>' +
    (cfg.bgstars ? BG_STARS : '') +
    `<circle cx="${cx}" cy="${cy}" r="${Math.round(sc * 1.8)}" fill="url(#hz)"/>` +
    `<g class="cl" transform="translate(${cx} ${cy}) scale(${r3(sc / 1000)})">${layers}${hubLayer}</g>` +
    '<rect width="1600" height="1000" fill="url(#vg)"/></svg>'

  cache.set(key, svg)

  return svg
}

/** Маленькое неподвижное превью облака для карточки. */
export function starsPreview(cfg: StarsCfg): string {
  const cl = cloudOf(cfg.shape, 260)
  const sch = schemeColors(cfg.scheme)
  const yaw = 0.6
  const cY = Math.cos(yaw)
  const sY = Math.sin(yaw)
  const ds = ['', '', '']

  for (let i = 0; i < cl.n; i += 1) {
    const x1 = cl.x[i]! * cY + cl.z[i]! * sY
    const z1 = -cl.x[i]! * sY + cl.z[i]! * cY
    const y1 = cl.y[i]! * 0.95 - z1 * 0.31
    ds[cl.col[i]!] += `M${Math.round(800 + x1 * 420)} ${Math.round(500 + y1 * 420)}h0`
  }

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    '<rect width="1600" height="1000" fill="#020205"/>' +
    `<g fill="none" stroke-linecap="round" stroke-width="16">${ds.map((d, c) => `<path d="${d}" stroke="${sch[c]}" opacity=".85"/>`).join('')}</g></svg>`
  )
}

export function starsLook(cfg: StarsCfg, sound: SoundCfg): Built {
  const s = schemeColors(cfg.scheme)
  const mono = cfg.scheme === 'mono'

  return lookFrom(
    {
      scene: 'stars',
      accent: mono ? '#ffffff' : s[0],
      pro: s[1],
      ub: mono ? ['#f4f4f5', '#d4d4d8'] : [mix(s[1], DARK, 0.78), mix(s[0], DARK, 0.62)],
      surfaces: ['#030306', '#09090d', '#0f0f14', '#14141a'],
      text: ['#f6f6fa', '#cacad6', '#9e9eac'],
      glass: { blur: 6, tint: '#05050a', opacity: 0.4 },
      deep: mono,
    },
    sound,
  )
}
