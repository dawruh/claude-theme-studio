// «Созвездие» на видеокарте: облако частиц медленно вращается, узлы светятся,
// между ними тянутся связи. Форма и цвета перетекают одна в другую.
//
// Точки считаются прямо на видеокарте из номера точки: никаких списков в памяти,
// каждый кадр это 1100 точек, 12 узлов и до 24 линий. Под ними неподвижный фон
// из Svg: небо, дымка, звёзды и виньетка.
//
// Узлы, связи и центры туманности взяты из stars.ts (generate), так что они
// совпадают со снимком облака на телефоне.
import {
  abs,
  buffer,
  clamp,
  composer,
  cos,
  dt,
  exp,
  floor,
  fwidth,
  int,
  length,
  log,
  max,
  min,
  mix,
  mod,
  picture,
  pow,
  px,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  still,
  table,
  time,
  unsigned,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const v = values({
  shape: [0, 7],
  scheme: [0, 5],
  speed: [0, 3],
  tilt: [-70, 70],
  zoom: [0.5, 1.8],
  pos: [-1, 1],
  size: [0.5, 2.5],
  mood: [-1, 1],
})

const COUNT = 1100

// Шесть цветовых схем по три цвета: моно, лёд, угли, изумруд, синтвейв, закат.
const SCH = table([
  [1.0, 1.0, 1.0],
  [0.812, 0.839, 1.0],
  [0.933, 0.933, 0.933],
  [0.749, 0.914, 1.0],
  [0.424, 0.722, 1.0],
  [0.91, 0.965, 1.0],
  [1.0, 0.69, 0.404],
  [1.0, 0.369, 0.227],
  [1.0, 0.851, 0.627],
  [0.49, 1.0, 0.69],
  [0.263, 0.851, 1.0],
  [0.769, 1.0, 0.541],
  [1.0, 0.373, 0.824],
  [0.608, 0.42, 1.0],
  [0.373, 0.882, 1.0],
  [1.0, 0.6, 0.4],
  [1.0, 0.369, 0.541],
  [1.0, 0.82, 0.4],
])

// Узлы каждой формы: x и z в средней плоскости, по 12 на форму.
const HUBS = table([
  // nebula
  [0.724, 0.635], [1.1, -0.451], [0.086, 0.307], [0.506, 0.26], [-0.984, -0.632], [-0.876, -0.259], [-0.138, -0.153], [-0.043, -0.145], [-0.854, 0.023], [-0.028, -0.364], [-0.582, 0.472], [0.761, -0.278],
  // galaxy
  [0.049, 0.018], [0.136, -0.292], [-0.052, -0.774], [-0.208, -0.001], [0.162, 0.023], [0.544, -0.08], [-0.459, -0.49], [-0.537, 0.531], [-0.453, -0.292], [-0.341, -0.517], [-0.402, -0.377], [-0.412, -0.152],
  // planet
  [1.11, 0.199], [-0.801, -0.327], [0.02, -0.51], [0.393, 0.347], [1.11, 0.199], [0.482, -0.172], [-0.482, 0.048], [-0.266, 0.436], [0.391, 0.36], [0.911, -0.388], [0.188, 0.503], [-0.093, -0.504],
  // ring
  [-0.496, 0.57], [-0.594, -0.298], [0.716, -0.131], [-0.669, -0.375], [0.782, -0.124], [0.454, 0.524], [-0.557, -0.653], [0.782, -0.315], [-0.391, 0.746], [-0.813, 0.229], [0.674, 0.095], [0.56, 0.609],
  // orbits
  [-0.074, -0.427], [0.142, -0.039], [0.529, 0.47], [-0.327, 0.22], [0.219, 0.055], [-0.92, -0.425], [0.32, -0.279], [0.389, -0.168], [0.35, 0.25], [-0.36, 0.135], [-0.391, -0.14], [0.124, 0.067],
  // dna
  [-0.24, -0.137], [-0.302, -0.12], [-0.314, 0.155], [-0.312, 0.062], [-0.252, -0.196], [0.273, -0.208], [-0.205, -0.117], [0.191, 0.11], [0.334, -0.058], [-0.285, -0.167], [-0.304, -0.175], [0.307, -0.079],
  // brain
  [-0.274, -0.031], [-0.309, 0.586], [-0.001, -0.205], [0.386, 0.085], [-0.548, -0.376], [-0.184, 0.128], [-0.438, 0.604], [0.428, 0.537], [0.075, 0.17], [-0.183, 0.608], [-0.366, 0.313], [0.566, 0.307],
  // vortex
  [-0.031, 0.343], [0.311, -0.267], [0.428, -0.03], [-0.338, 0.357], [0.226, 0.329], [0.226, 0.329], [0.117, 0.306], [0.274, 0.349], [-0.272, -0.154], [0.407, 0.138], [-0.401, 0.102], [-0.286, 0.313],
])

// Связи: пары узлов, по 24 на форму; -1 значит пусто.
const EDGES = table([
  // nebula
  [0, 3], [0, 2], [1, 11], [1, 3], [2, 3], [2, 7], [4, 5], [4, 8], [5, 8], [6, 7], [6, 9], [7, 9], [8, 10], [10, 2], [11, 3], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // galaxy
  [0, 4], [0, 3], [1, 4], [1, 0], [2, 9], [2, 6], [3, 11], [5, 4], [5, 1], [6, 9], [6, 10], [7, 3], [7, 11], [8, 10], [8, 11], [9, 10], [11, 10], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // planet
  [0, 4], [0, 9], [1, 6], [1, 11], [2, 11], [2, 5], [3, 8], [3, 10], [4, 9], [5, 9], [5, 3], [6, 7], [7, 10], [8, 10], [11, 5], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // ring
  [0, 8], [0, 9], [1, 3], [1, 6], [2, 4], [2, 7], [3, 6], [4, 7], [5, 11], [5, 10], [8, 9], [9, 1], [10, 2], [10, 4], [11, 10], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // orbits
  [0, 6], [0, 10], [1, 11], [1, 4], [2, 8], [2, 4], [3, 9], [3, 10], [4, 11], [5, 10], [5, 9], [6, 7], [6, 1], [7, 1], [8, 4], [9, 10], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // dna
  [0, 6], [0, 9], [1, 9], [1, 10], [2, 3], [2, 1], [3, 1], [4, 9], [4, 10], [5, 11], [5, 8], [6, 4], [7, 8], [7, 11], [8, 11], [9, 10], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // brain
  [0, 5], [0, 2], [1, 9], [1, 6], [2, 5], [3, 11], [3, 8], [4, 0], [4, 2], [5, 10], [6, 9], [7, 11], [7, 3], [8, 5], [10, 1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
  // vortex
  [0, 6], [0, 4], [1, 2], [1, 9], [2, 9], [3, 11], [3, 10], [4, 5], [4, 7], [5, 7], [6, 4], [6, 5], [8, 10], [8, 11], [9, 7], [10, 11], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1], [-1, -1],
])

// Центры сгустков туманности: x, y, z и разброс.
const NEB = table([
  [0.724, 0.089, 0.635, 0.143],
  [1.1, 0.018, -0.451, 0.166],
  [0.086, -0.061, 0.307, 0.143],
  [0.506, 0.038, 0.26, 0.218],
  [-0.984, 0.098, -0.632, 0.193],
  [-0.876, -0.004, -0.259, 0.138],
  [-0.138, 0.083, -0.153, 0.146],
  [-0.043, -0.004, -0.145, 0.159],
  [-0.854, 0.186, 0.023, 0.117],
  [-0.028, -0.034, -0.364, 0.199],
  [-0.582, 0.067, 0.472, 0.125],
  [0.761, 0.021, -0.278, 0.199],
])


// Три орбиты: радиус и два наклона.
const ORB = table([
  [0.42, 0, 0],
  [0.72, 0.55, 0.3],
  [1.02, -0.6, -0.4],
])

// Поворот копится кадр за кадром: смена скорости его не дёргает.
const spin: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const before = spin.at(vec2(0, 0)).x
  const step = dt * v.speed * (6.28318 / 60) * (1 - still)

  return vec4(mod(before + step, 6.28318), 0, 0, 1)
})

/** Случайное число 0..1 для точки i и её k-го броска. */
function rnd(i: number, k: number): number {
  let h = int(i) * 374761393 + int(k) * 668265263 + 1013904223
  h = int((h ^ (h >>> 13)) * 1274126177)
  h = int(h ^ (h >>> 16))

  return unsigned(h) / 4294967296
}

/** Нормальное распределение по двум броскам. */
function gauss(i: number, k: number): number {
  const u = max(rnd(i, k), 0.000001)

  return sqrt(-2 * log(u)) * cos(6.28318 * rnd(i, k + 1))
}

/** Где точка i лежит в форме s (0 туманность … 7 вихрь). */
function place3(s: number, i: number): vec3 {
  const r0 = rnd(i, 0)
  const r1 = rnd(i, 1)
  const r2 = rnd(i, 2)
  const r3 = rnd(i, 3)
  const g1 = gauss(i, 10)
  const g2 = gauss(i, 12)
  const g3 = gauss(i, 14)
  const odd = mod(i, 2)

  if (s < 0.5) {
    const c = vec4(NEB.at(mod(i, 12)))

    return r0 < 0.8
      ? vec3(c.x + g1 * c.w, c.y + g2 * c.w * 0.8, c.z + g3 * c.w)
      : vec3(g1 * 0.6, g2 * 0.32, g3 * 0.5)
  }

  if (s < 1.5) {
    const t = pow(r1, 0.7)
    const a = mod(i, 3) * 2.094 + t * 3.8 + g2 * 0.26 * (1 - t * 0.4)
    const r = 0.08 + t

    return r0 < 0.14
      ? vec3(g1 * 0.12, g2 * 0.06, g3 * 0.12)
      : vec3(cos(a) * r, g3 * 0.04 * (1.2 - t), sin(a) * r)
  }

  if (s < 2.5) {
    const u = r1 * 2 - 1
    const a = r2 * 6.283
    const q = sqrt(max(1 - u * u, 0))
    const rs = 0.52 + g3 * 0.015
    const rr = 0.78 + r2 * 0.38
    const zz = sin(r1 * 6.283) * rr
    const yy = g3 * 0.01

    return r0 < 0.6
      ? vec3(q * cos(a) * rs, u * rs, q * sin(a) * rs)
      : vec3(cos(r1 * 6.283) * rr, yy * 0.9287 - zz * 0.3709, yy * 0.3709 + zz * 0.9287)
  }

  if (s < 3.5) {
    const u = r0 * 6.283
    const w = r1 * 6.283
    const rr = 0.17 * sqrt(r2)
    const ring = 0.8 + rr * cos(w)

    return vec3(ring * cos(u), rr * sin(w), ring * sin(u))
  }

  if (s < 4.5) {
    const o = vec3(ORB.at(mod(i, 3)))
    const a = r1 * 6.283
    const xx = cos(a) * (o.x + g1 * 0.015)
    const yy = g2 * 0.012
    const zz = sin(a) * (o.x + g3 * 0.015)
    const y1 = yy * cos(o.y) - zz * sin(o.y)
    const z1 = yy * sin(o.y) + zz * cos(o.y)

    return r0 < 0.1
      ? vec3(g1 * 0.07, g2 * 0.07, g3 * 0.07)
      : vec3(xx * cos(o.z) - y1 * sin(o.z), xx * sin(o.z) + y1 * cos(o.z), z1)
  }

  if (s < 5.5) {
    const yy = r0 * 2.2 - 1.1
    const a = yy * 5.2 + odd * 3.14159
    const step = floor(yy * 10 + 0.5) / 10
    const b = step * 5.2
    const across = 1 - 2 * r2

    return r1 < 0.24
      ? vec3(cos(b) * across * 0.34, step, sin(b) * across * 0.34)
      : vec3(cos(a) * 0.34 + g1 * 0.02, yy, sin(a) * 0.34 + g2 * 0.02)
  }

  if (s < 6.5) {
    const u = r0 * 2 - 1
    const a = r1 * 6.283
    const q = sqrt(max(1 - u * u, 0))
    const side = odd * 2 - 1
    const fold = 1 + 0.07 * sin(a * 9) * sin(u * 8)
    const k = r3 < 0.8 ? 1 : sqrt(rnd(i, 4))

    return r2 < 0.1
      ? vec3(q * cos(a) * 0.22, -0.34 + u * 0.14, 0.42 + q * sin(a) * 0.16)
      : vec3(side * 0.3 + q * cos(a) * 0.34 * fold * k, u * 0.42 * fold * k, q * sin(a) * 0.64 * fold * k)
  }

  const yy = r0 * 2 - 1
  const r = 0.12 + 0.92 * pow((yy + 1) / 2, 1.6)
  const a = r1 * 6.283 + yy * 3

  return vec3(cos(a) * r + g2 * 0.03, yy * 0.95, sin(a) * r + g3 * 0.03)
}

/** Нынешняя форма и следующая, и сколько пройдено между ними. */
function morph(x: number, top: number): vec3 {
  const lo = min(floor(x + 0.02), top)
  const hi = min(lo + 1, top)

  return vec3(lo, hi, smoothstep(0, 1, clamp(x - lo, 0, 1)))
}

function scheme(c: number): vec3 {
  const m = morph(v.scheme, 5)

  return vec3(mix(vec3(SCH.at(m.x * 3 + c)), vec3(SCH.at(m.y * 3 + c)), m.z))
}

/** Точка облака на экране: x, y от -1 до 1, глубина и масштаб в точках. */
function project(p: vec3): vec4 {
  const yaw = spin.at(vec2(0, 0)).x
  const pitch = (v.tilt * 3.14159) / 180
  const x1 = p.x * cos(yaw) + p.z * sin(yaw)
  const z1 = -p.x * sin(yaw) + p.z * cos(yaw)
  const y1 = p.y * cos(pitch) - z1 * sin(pitch)
  const z2 = p.y * sin(pitch) + z1 * cos(pitch)
  const k = 3 / (3 + z2)

  // Тот же макет 1600x1000, что у Svg под облаком, чтобы облако стояло в дымке.
  const fit = max(size.x / 1600, size.y / 1000)
  const sc = 380 * v.zoom * fit * k
  const x = size.x * 0.5 + v.pos * 280 * fit + x1 * sc
  const y = size.y * 0.5 + y1 * sc

  return vec4((x / size.x) * 2 - 1, (y / size.y) * 2 - 1, z2, sc / (380 * fit))
}

/** Притемнение, пока человек печатает. */
const hush = (): number => 1 - max(-v.mood, 0) * 0.32

/** Свечение у поля ввода, пока Claude пишет; тень, пока человек печатает. */
const out = picture(p => {
  const busy = max(v.mood, 0)
  const lo = vec2(composer.x, composer.y)
  const hi = vec2(composer.z, composer.w)
  const half = vec2(abs(hi - lo) * 0.5)
  const off = vec2(max(abs(p.uv - (lo + hi) * 0.5) - half, vec2(0, 0)))
  const far = length(vec2(off.x * 0.6, off.y))
  const has = smoothstep(0.02, 0.06, half.x)
  const breathe = 0.7 + 0.3 * sin(time * (1 - still) * 1.5)
  const glow = smoothstep(0.28, 0, far) * busy * breathe * has * 0.45

  return vec4(scheme(0) * glow, max(-v.mood, 0) * 0.32)
})

// Связи между узлами: у старой формы гаснут, у новой загораются.
const links = shapes(
  { count: 48, instances: 2, cover: 0.2, draw: 'lines', blend: 'add' },
  (vertex, instance) => {
    const m = morph(v.shape, 7)
    const s = instance < 0.5 ? m.x : m.y
    const fade = instance < 0.5 ? 1 - smoothstep(0, 0.5, m.z) : smoothstep(0.5, 1, m.z)
    const e = vec2(EDGES.at(s * 24 + floor(vertex / 2)))
    const h = mod(vertex, 2) < 0.5 ? e.x : e.y
    const xz = vec2(mix(vec2(HUBS.at(m.x * 12 + h)), vec2(HUBS.at(m.y * 12 + h)), m.z))
    const at = project(vec3(xz.x, 0, xz.y))
    const alpha = 0.3 * fade * clamp(0.75 - at.z * 0.3, 0.3, 1) * hush()

    return { at: vec4(at.x, at.y, 0, 1), a: vec4(scheme(0), alpha), hide: e.x < 0 || fade < 0.01 }
  },
  p => vec4(p.a.xyz * p.a.w, p.a.w),
)

// Частицы облака: мягкое ядро и ореол.
const dots = shapes(
  { count: COUNT, cover: 1, draw: 'points', blend: 'add' },
  vertex => {
    const m = morph(v.shape, 7)
    const at = project(vec3(mix(place3(m.x, vertex), place3(m.y, vertex), m.z)))
    const q = rnd(vertex, 20)
    const big = pow(rnd(vertex, 21), 3) > 0.3 ? 1 : 0
    const c = q < 0.55 ? 0 : q < 0.85 ? 1 : 2
    const pts = (7 + big * 4) * v.size * at.w
    const core = ((0.8 + big * 0.6) * v.size * at.w) / (pts * 0.5)
    const alpha = clamp(0.75 - at.z * 0.3, 0.25, 1) * (0.72 + big * 0.28) * hush()

    return {
      at: vec4(at.x, at.y, 0, 1),
      size: clamp(pts / px, 1, 64),
      a: vec4(scheme(c), alpha),
      b: vec4(core, 0, 0, 0),
    }
  },
  p => {
    const d = length(p.coord - 0.5) * 2
    const edge = max(fwidth(d), 0.02)
    const core = clamp((p.b.x - d) / edge + 0.5, 0, 1)
    const halo = exp(-d * d * 6) * (1 - d) * 0.2
    const a = clamp(core + halo, 0, 1) * p.a.w

    return vec4(p.a.xyz * a, a)
  },
)

// Узлы: белое ядро, цветной ореол и широкое мягкое свечение.
const hubs = shapes(
  { count: 12, cover: 0.2, draw: 'points', blend: 'add' },
  vertex => {
    const m = morph(v.shape, 7)
    const xz = vec2(mix(vec2(HUBS.at(m.x * 12 + vertex)), vec2(HUBS.at(m.y * 12 + vertex)), m.z))
    const at = project(vec3(xz.x, 0, xz.y))
    const pts = 26 * v.size * at.w
    const alpha = clamp(0.8 - at.z * 0.3, 0.35, 1) * hush()

    return {
      at: vec4(at.x, at.y, 0, 1),
      size: clamp(pts / px, 1, 64),
      a: vec4(scheme(0), alpha),
      b: vec4(scheme(1), 0),
    }
  },
  p => {
    const d = length(p.coord - 0.5) * 2
    const edge = max(fwidth(d), 0.02)
    const core = clamp((0.16 - d) / edge + 0.5, 0, 1)
    const mid = exp(-(d / 0.42) * (d / 0.42) * 2.5) * 0.35
    const wide = exp(-d * d * 3) * (1 - d) * 0.14
    const rgb = vec3(vec3(1, 1, 1) * core + p.a.xyz * mid + p.b.xyz * wide)
    const a = clamp(core + mid + wide, 0, 1)

    return vec4(rgb * p.a.w, a * p.a.w)
  },
)

export default shader({ fps: 30, passes: [spin, out, links, dots, hubs] })
