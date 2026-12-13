// «Живое стекло» целиком на видеокарте.
// Пятна цвета плавают и переливаются, идут ленты света и блик, по краям виньетка,
// поверх лёгкое зерно. Пока Claude пишет, у поля ввода дышит свечение; пока
// человек печатает, фон притемняется; клик даёт одну волну, она гаснет за секунду.
//
// Всё мягкое считается в буфере втрое меньшего размера, финальный проход только
// растягивает его и добавляет зерно. Поэтому фон почти ничего не стоит.
import {
  abs,
  buffer,
  clamp,
  composer,
  cos,
  dt,
  exp,
  floor,
  fract,
  int,
  length,
  max,
  mix,
  mod,
  picture,
  pointers,
  range,
  shader,
  sin,
  size,
  smoothstep,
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
  theme: [0, 4],
  speed: [0, 3],
  ribbons: [0, 1],
  glare: [0, 1],
  grain: [0, 1],
  mood: [-1, 1],
  ripple: [0, 1],
})

// Пять тем по пять цветов: неон, закат, океан, графит, чёрный.
const PAL = table([
  [0.969, 0.145, 0.522],
  [0.694, 0.294, 1.0],
  [0.263, 0.38, 0.933],
  [0.298, 0.788, 0.941],
  [1.0, 0.302, 0.427],
  [1.0, 0.42, 0.42],
  [1.0, 0.624, 0.263],
  [0.996, 0.792, 0.341],
  [1.0, 0.435, 0.71],
  [0.773, 0.424, 0.941],
  [0.0, 0.824, 0.827],
  [0.039, 0.741, 0.89],
  [0.282, 0.859, 0.984],
  [0.114, 0.82, 0.631],
  [0.373, 0.435, 1.0],
  [0.612, 0.639, 0.686],
  [0.42, 0.447, 0.502],
  [0.294, 0.333, 0.388],
  [0.58, 0.639, 0.722],
  [0.278, 0.333, 0.412],
  [1.0, 1.0, 1.0],
  [0.831, 0.831, 0.847],
  [0.631, 0.631, 0.667],
  [0.894, 0.894, 0.906],
  [0.443, 0.443, 0.478],
])

// Фон, яркость пятен и сила лент.
const META = table([
  [0.016, 0.016, 0.027, 0.5],
  [0.016, 0.016, 0.027, 0.44],
  [0.016, 0.016, 0.027, 0.44],
  [0.016, 0.016, 0.027, 0.3],
  [0.0, 0.0, 0.0, 0.11],
])

// Пятна в макете 1600 на 1000: x, y, радиус, период движения.
const BLOBS = table([
  [380, 300, 525, 26],
  [760, 640, 595, 31],
  [260, 780, 455, 23],
  [1180, 260, 560, 29],
  [1300, 780, 508, 35],
])

// Фаза переливания копится кадр за кадром: смена скорости её не дёргает.
const clock: Buffer = buffer({ size: [1, 1], float: 32 }, () => {
  const before = clock.at(vec2(0, 0)).x
  const step = dt * v.speed * (4 / 18) * (1 - still)

  return vec4(mod(before + step, 5), 0, 0, 1)
})

const color = (theme: number, index: number): vec3 => vec3(PAL.at(theme * 5 + mod(index, 5)))

const soft: Buffer = buffer({ scale: 0.34, float: 16 }, p => {
  const calm = 1 - still
  const t = time * calm
  const th = floor(v.theme + 0.5)
  const meta = vec4(META.at(th))

  // Макет 1600x1000, растянутый на окно с обрезкой краёв.
  const fit = max(size.x / 1600, size.y / 1000)
  const q = vec2((p.point - size * 0.5) / fit + vec2(800, 500))

  // Пятна: кладутся друг на друга, как в CSS.
  const phase = clock.at(vec2(0, 0)).x
  const base = floor(phase)
  const blend = fract(phase)
  let rgb = vec3(0, 0, 0)
  let alpha = 0

  for (const i of range(5)) {
    const b = vec4(BLOBS.at(i))
    const w = 3.14159 / b.w
    const at = vec2(b.x + 110 * sin(t * w + i * 1.7), b.y + 70 * sin(t * w * 0.83 + i * 2.3))
    const d = length(q - at) / b.z
    const a = 0.95 * exp(-d * d * 3.3)
    const c = vec3(mix(color(th, base + i), color(th, base + i + 1), blend))
    rgb = vec3(c * a + rgb * (1 - a))
    alpha = a + alpha * (1 - a)
  }

  let col = vec3(vec3(meta.x, meta.y, meta.z) * (1 - alpha * meta.w) + rgb * meta.w)

  // Ленты света: две мягкие волны поперёк экрана.
  const sway = 35 * sin(t * 0.105)
  const along = clamp(sin(((q.x + 100) / 1900) * 3.14159), 0, 1)
  const y1 = 410 + 70 * sin(q.x * 0.0042 + 1.2 + t * 0.02) + sway
  const y2 = 690 + 80 * sin(q.x * 0.0045 + 4.0 - t * 0.017) - sway
  const k = v.ribbons * 0.3 * (th > 3.5 ? 0.5 : 1)
  const r1 = exp(-((q.y - y1) / 62) * ((q.y - y1) / 62)) * along * k
  const r2 = exp(-((q.y - y2) / 50) * ((q.y - y2) / 50)) * along * k
  col = vec3(mix(col, vec3(mix(color(th, 1), color(th, 3), q.x / 1600)), r1))
  col = vec3(mix(col, vec3(mix(color(th, 2), color(th, 0), q.x / 1600)), r2))

  // Блик: широкая полоса проходит наискосок раз в 11 секунд.
  const u = (q.x - 800) * cos(0.314) + (q.y - 500) * sin(0.314) + 800
  const run = clamp(fract(t / 11) / 0.55, 0, 1)
  const center = mix(-700, 2400, run)
  col = vec3(col + max(0, 1 - abs(u - center) / 210) * 0.09 * v.glare * calm)

  // Виньетка.
  const dn = length(vec2((q.x - 800) / 1200, (q.y - 500) / 750))
  col = vec3(col * (1 - 0.78 * clamp((dn - 0.35) / 0.65, 0, 1)))

  // Притемнение при наборе и свечение у поля ввода, пока Claude пишет.
  const busy = max(v.mood, 0)
  const hush = max(-v.mood, 0)
  col = vec3(col * (1 - hush * 0.32))
  const lo = vec2(composer.x, composer.y)
  const hi = vec2(composer.z, composer.w)
  const half = vec2(abs(hi - lo) * 0.5)
  const off = vec2(max(abs(p.uv - (lo + hi) * 0.5) - half, vec2(0, 0)))
  const far = length(vec2(off.x * 0.6, off.y))
  const has = smoothstep(0.02, 0.06, half.x)
  const breathe = 0.7 + 0.3 * sin(t * 1.5)
  const acc = color(th, 0)
  col = vec3(col + acc * smoothstep(0.28, 0, far) * busy * breathe * has * 0.55)

  // Волна по клику: одно кольцо на нажатие.
  const white = vec3(acc * 0.5 + 0.5)

  for (const ptr of pointers) {
    const life = clamp(1 - ptr.age, 0, 1) * ptr.down * calm * v.ripple
    const ring = smoothstep(9, 0, abs(length(p.point - ptr.at) - ptr.age * 260)) * life * 0.45
    col = vec3(col + white * ring)
  }

  return vec4(clamp(col, 0, 1), 1)
})

/** Зерно: неподвижный шум по пикселям, без мерцания. */
function grain(cell: vec2): number {
  let h = int(cell.x) * 374761393 + int(cell.y) * 668265263
  h = int((h ^ (h >>> 13)) * 1274126177)
  h = int(h ^ (h >>> 16))

  return unsigned(h) / 4294967296
}

const out = picture(p => {
  const c = vec3(soft.sample(p.uv).rgb)
  const n = (grain(p.pixel) - 0.5) * 0.035 * v.grain

  return vec4(clamp(c + n, 0, 1), 1)
})

export default shader({ fps: 30, passes: [clock, soft, out] })
