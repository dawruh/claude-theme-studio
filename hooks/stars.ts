import type { SoundCfg, StarScheme, StarShape, StarsCfg } from '../types'
import { type Built, lookFrom, mix } from './glass'
import { SCHEMES } from './settings'

// «Созвездие»: светящееся облако частиц, которое медленно вращается вокруг
// вертикальной оси, со звёздами-узлами и связями между ними.
//
// В десктопном приложении облако рисует видеокарта (stars-shader.ts), а здесь
// только неподвижный фон под ним: тёмное небо, дымка, звёзды и виньетка.
// Там, где шейдера нет (мобильное приложение), в фон добавляется снимок облака.
// Узлы и связи для шейдера берутся отсюда же: generate() считает их один раз,
// а scripts/stars-tables.ts записывает их в таблицы шейдера.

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

export function generate(shape: StarShape, n: number): Cloud {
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

/** Фоновые звёзды: неподвижные, разной яркости. */
function backgroundStars(): string {
  let s = 99
  const r2 = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  const groups = ['', '', '']

  for (let i = 0; i < 240; i += 1) {
    groups[i % 3] += `M${Math.round(r2() * 1600)} ${Math.round(r2() * 1000)}h0`
  }

  return (
    '<g fill="none" stroke="#ffffff" stroke-linecap="round" vector-effect="non-scaling-stroke">' +
    `<path d="${groups[0]}" stroke-width="1.3" opacity=".3" vector-effect="non-scaling-stroke"/>` +
    `<path d="${groups[1]}" stroke-width="1.3" opacity=".6" vector-effect="non-scaling-stroke"/>` +
    `<path d="${groups[2]}" stroke-width="2" opacity=".45" vector-effect="non-scaling-stroke"/></g>`
  )
}

const BG_STARS = backgroundStars()
const POS = { left: 520, center: 800, right: 1080 } as const
const cache = new Map<string, string>()

/** Снимок облака для поверхностей без шейдера: та же форма, неподвижная. */
function snapshot(cfg: StarsCfg): string {
  const cl = cloudOf(cfg.shape, 700)
  const sch = schemeColors(cfg.scheme)
  const yaw = 0.6
  const cY = Math.cos(yaw)
  const sY = Math.sin(yaw)
  const pit = (cfg.tilt * Math.PI) / 180
  const cP = Math.cos(pit)
  const sP = Math.sin(pit)
  const sc = 380 * cfg.zoom
  const cx = POS[cfg.pos]
  const ds = ['', '', '']

  for (let i = 0; i < cl.n; i += 1) {
    const x1 = cl.x[i]! * cY + cl.z[i]! * sY
    const z1 = -cl.x[i]! * sY + cl.z[i]! * cY
    const y1 = cl.y[i]! * cP - z1 * sP
    ds[cl.col[i]!] += `M${Math.round(cx + x1 * sc)} ${Math.round(500 - y1 * sc)}h0`
  }

  const w = Math.round(3 * cfg.size * 10) / 10

  return (
    `<g fill="none" stroke-linecap="round">` +
    ds.map((d, c) => `<path d="${d}" stroke="${sch[c]}" stroke-width="${w}" opacity=".85"/>`).join('') +
    '</g>'
  )
}

/**
 * Неподвижный фон «Созвездия». `withCloud`: добавить снимок облака, когда его
 * некому рисовать (нет шейдера).
 */
export function starsBackdrop(cfg: StarsCfg, withCloud: boolean): string {
  const key = JSON.stringify([cfg.bgstars, cfg.scheme, cfg.pos, cfg.zoom, withCloud ? [cfg.shape, cfg.tilt, cfg.size] : 0])
  const hit = cache.get(key)

  if (hit !== undefined) {
    return hit
  }

  const sch = schemeColors(cfg.scheme)
  const cx = POS[cfg.pos]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs>' +
    `<radialGradient id="hz"><stop offset="0" stop-color="${sch[1]}" stop-opacity=".2"/><stop offset="1" stop-color="${sch[1]}" stop-opacity="0"/></radialGradient>` +
    '<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".4" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity=".7"/></radialGradient>' +
    '</defs><rect width="1600" height="1000" fill="#020205"/>' +
    (cfg.bgstars ? BG_STARS : '') +
    `<circle cx="${cx}" cy="500" r="${Math.round(380 * cfg.zoom * 1.8)}" fill="url(#hz)"/>` +
    (withCloud ? snapshot(cfg) : '') +
    '<rect width="1600" height="1000" fill="url(#vg)"/></svg>'

  cache.set(key, svg)

  return svg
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
