// Живой слой поверх фонов «Живое стекло» и «Созвездие», на GPU.
// Пока Claude пишет, вокруг поля ввода медленно дышит свечение цвета темы.
// Пока человек печатает, фон чуть притемняется. Клик даёт одну волну, она гаснет за секунду.
// Курсор ничего за собой не тянет.
//
// Свечение мягкое, поэтому считается в буфере вчетверо меньшего размера,
// а финальный проход только растягивает его на окно.
import { abs, buffer, clamp, composer, length, max, picture, pointers, shader, sin, smoothstep, still, time, values, vec2, vec3, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

const v = values({
  busy: [0, 1],
  dim: [0, 1],
  ripple: [0, 1],
  r: [0, 1],
  g: [0, 1],
  b: [0, 1],
})

const light: Buffer = buffer({ scale: 0.5 }, p => {
  const calm = 1 - still
  const acc = vec3(v.r, v.g, v.b)

  // Расстояние до прямоугольника поля ввода, в долях окна.
  const lo = vec2(composer.x, composer.y)
  const hi = vec2(composer.z, composer.w)
  const mid = vec2((lo + hi) * 0.5)
  const half = vec2(abs(hi - lo) * 0.5)
  const d = vec2(max(abs(p.uv - mid) - half, vec2(0, 0)))
  const far = length(vec2(d.x * 0.6, d.y))
  const has = smoothstep(0.02, 0.06, half.x)

  // Дыхание раз в четыре секунды, без вспышек.
  const breathe = 0.7 + 0.3 * sin(time * 1.5) * calm
  const aura = smoothstep(0.28, 0, far) * v.busy * breathe * has * 0.55
  let rgb = acc * aura

  // Волна по клику: одно кольцо, гаснет за секунду.
  const white = vec3(acc * 0.5 + 0.5)

  for (const ptr of pointers) {
    const life = clamp(1 - ptr.age, 0, 1) * ptr.down * calm * v.ripple
    const ring = smoothstep(9, 0, abs(length(p.point - ptr.at) - ptr.age * 260)) * life * 0.45
    rgb = rgb + white * ring
  }

  const lit = vec3(clamp(rgb, 0, 1))
  const glow = max(max(lit.r, lit.g), lit.b)
  // Притемнение: чёрная вуаль под свечением.
  const veil = v.dim * 0.32

  return vec4(lit, clamp(glow + veil - glow * veil, 0, 1))
})

const out = picture(p => light.sample(p.uv))

export default shader({ fps: 30, passes: [light, out] })
