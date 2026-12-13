// Интерактивная магия поверх сцены «Волшебница», на GPU.
// За курсором тянется светящийся шлейф, клик даёт одно мягкое кольцо-вспышку.
// Шлейф живёт в буфере и тает сам; кольцо расходится и гаснет за секунду.
import {
  abs,
  buffer,
  clamp,
  dot,
  dt,
  exp,
  length,
  max,
  mix,
  picture,
  pointers,
  shader,
  sin,
  smoothstep,
  still,
  time,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

/** Расстояние от точки до отрезка a–b, в пунктах. */
function toSegment(p: vec2, a: vec2, b: vec2): number {
  const ab = vec2(b - a)
  const t = clamp(dot(p - a, ab) / max(dot(ab, ab), 0.001), 0, 1)

  return length(p - (a + ab * t))
}

// Шлейф: каждый кадр старое свечение тает, а путь курсора за кадр добавляет новое.
const trail: Buffer = buffer({ scale: 0.5 }, p => {
  let glow = trail.sample(p.uv).r * exp(-dt * 2.5)

  for (const ptr of pointers) {
    const d = toSegment(p.point, ptr.at, ptr.was)
    const fresh = smoothstep(12, 0, d) * (1 - clamp(ptr.gone * 4, 0, 1))
    glow = max(glow, fresh * 0.85)
  }

  return vec4(glow, 0, 0, 1)
})

const magic = picture(p => {
  const calm = 1 - still
  const g = trail.sample(p.uv).r * calm
  // Цвет шлейфа медленно переливается от розового к сиреневому и золотому.
  const shift = 0.5 + 0.5 * sin(time * 0.6 + p.uv.x * 4 + p.uv.y * 3)
  const pink = vec3(1.0, 0.55, 0.85)
  const lilac = vec3(0.72, 0.6, 1.0)
  const gold = vec3(1.0, 0.9, 0.55)
  let rgb = mix(pink, lilac, shift) * g + gold * smoothstep(0.6, 1.0, g) * 0.6

  // Клик: одно расходящееся кольцо и мягкая вспышка в центре, всё гаснет за секунду.
  for (const ptr of pointers) {
    const life = clamp(1 - ptr.age, 0, 1) * ptr.down * calm
    const r = ptr.age * 220
    const d = abs(length(p.point - ptr.at) - r)
    const ring = smoothstep(10, 0, d) * life * 0.8
    const core = smoothstep(70, 0, length(p.point - ptr.at)) * life * life * 0.5
    rgb = rgb + mix(gold, pink, 0.4) * ring + vec3(1.0, 0.85, 0.95) * core
  }

  // Свечение: непрозрачность равна яркости, цвет уже домножен (premultiplied).
  const lit = vec3(clamp(rgb, 0, 1))
  const a = max(max(lit.r, lit.g), lit.b)

  return vec4(lit, a)
})

export default shader({ fps: 60, passes: [trail, magic] })
