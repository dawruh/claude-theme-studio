import type { AmbienceId, Settings, StarScheme, StarShape, TypingId } from '../types'

/** Настройки по умолчанию: те, что выбраны в студии темы. */
export const DEFAULTS: Settings = {
  fx: { shift: true, speed: 1.8, ribbons: true, glare: true, grain: true, ripple: false, react: true, focus: true },
  stars: { shape: 'nebula', scheme: 'mono', rotate: true, bgstars: true, links: true, glow: true, speed: 1, size: 1, count: 700, tilt: 18, zoom: 1, pos: 'center' },
  sound: { all: 95, amb: 15, key: 53, cue: 15, ambience: 'pad', typing: 'wood', custom: {} },
}

export const SHAPES: readonly (readonly [StarShape, string])[] = [
  ['nebula', 'Туманность'], ['galaxy', 'Галактика'], ['planet', 'Планета'], ['ring', 'Кольцо'],
  ['orbits', 'Орбиты'], ['dna', 'ДНК'], ['brain', 'Мозг'], ['vortex', 'Вихрь'],
]
export const SCHEMES: readonly (readonly [StarScheme, string, readonly [string, string, string]])[] = [
  ['mono', 'Моно', ['#ffffff', '#cfd6ff', '#eeeeee']],
  ['ice', 'Лёд', ['#bfe9ff', '#6cb8ff', '#e8f6ff']],
  ['ember', 'Угли', ['#ffb067', '#ff5e3a', '#ffd9a0']],
  ['emerald', 'Изумруд', ['#7dffb0', '#43d9ff', '#c4ff8a']],
  ['synth', 'Синтвейв', ['#ff5fd2', '#9b6bff', '#5fe1ff']],
  ['dusk', 'Закат', ['#ff9966', '#ff5e8a', '#ffd166']],
]
export const TYPING: readonly (readonly [TypingId, string])[] = [
  ['crystal', 'Хрустальные ноты'], ['soft', 'Мягкие'], ['thock', 'Механика thock'], ['clicky', 'Механика clicky'],
  ['typewriter', 'Машинка'], ['drops', 'Капли'], ['bubbles', 'Пузырьки'], ['synth', 'Синт-блипы'],
  ['wood', 'Дерево'], ['off', 'Без звука'], ['custom', 'Свой звук'],
]
export const AMBIENCES: readonly (readonly [AmbienceId, string])[] = [
  ['pad', 'Тихий пэд'], ['harmonica', 'Гармоника'], ['rain', 'Дождь'], ['space', 'Космос'], ['off', 'Выкл'],
]

const pick = <T extends string>(v: unknown, list: readonly (readonly [T, ...unknown[]])[], dflt: T): T =>
  list.some(x => x[0] === v) ? (v as T) : dflt
const num = (v: unknown, lo: number, hi: number, dflt: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt
const bool = (v: unknown, dflt: boolean): boolean => (typeof v === 'boolean' ? v : dflt)
const obj = (v: unknown): Record<string, unknown> => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Приводит сохранённое значение к нынешней форме: новое поле берёт значение по умолчанию. */
export function normalize(raw: unknown): Settings {
  const r = obj(raw), fx = obj(r.fx), st = obj(r.stars), so = obj(r.sound), cu = obj(so.custom)
  const d = DEFAULTS
  const custom: Settings['sound']['custom'] = {}

  for (const k of ['send', 'done', 'ask', 'key'] as const) {
    const c = obj(cu[k])

    if (typeof c.name === 'string' && typeof c.file === 'string' && typeof c.mime === 'string' && c.file !== '') {
      custom[k] = { name: c.name, file: c.file, mime: c.mime }
    }
  }

  return {
    fx: {
      shift: bool(fx.shift, d.fx.shift), speed: num(fx.speed, 0.2, 3, d.fx.speed), ribbons: bool(fx.ribbons, d.fx.ribbons),
      glare: bool(fx.glare, d.fx.glare), grain: bool(fx.grain, d.fx.grain), ripple: bool(fx.ripple, d.fx.ripple),
      react: bool(fx.react, d.fx.react), focus: bool(fx.focus, d.fx.focus),
    },
    stars: {
      shape: pick(st.shape, SHAPES, d.stars.shape), scheme: pick(st.scheme, SCHEMES, d.stars.scheme),
      rotate: bool(st.rotate, d.stars.rotate), bgstars: bool(st.bgstars, d.stars.bgstars), links: bool(st.links, d.stars.links),
      glow: bool(st.glow, d.stars.glow), speed: num(st.speed, 0.25, 3, d.stars.speed), size: num(st.size, 0.5, 2.5, d.stars.size),
      count: num(st.count, 200, 1500, d.stars.count), tilt: num(st.tilt, -70, 70, d.stars.tilt), zoom: num(st.zoom, 0.5, 1.8, d.stars.zoom),
      pos: st.pos === 'left' || st.pos === 'right' ? st.pos : 'center',
    },
    sound: {
      all: num(so.all, 0, 100, d.sound.all), amb: num(so.amb, 0, 100, d.sound.amb), key: num(so.key, 0, 100, d.sound.key),
      cue: num(so.cue, 0, 100, d.sound.cue), ambience: pick(so.ambience, AMBIENCES, d.sound.ambience),
      typing: pick(so.typing, TYPING, d.sound.typing), custom,
    },
  }
}
