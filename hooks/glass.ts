import type { ThemeSetArgs, ThemeStyle } from 'claude-code'

import type { GlassFx, GlassId, SoundCfg } from '../types'
import { makeColors } from './make-colors.js'
import { glassSound } from './glass-sound'

// «Живое стекло»: тёмные темы в духе iOS Liquid Glass.
// Фон: пять мягких пятен цвета, которые плавают и переливаются, ленты света,
// блик, зерно и виньетка. Всё вектор и CSS-анимация, без фильтров размытия.

export type GlassTheme = {
  id: GlassId
  name: string
  emoji: string
  blurb: string
  /** Пять цветов пятен. */
  c: readonly [string, string, string, string, string]
  /** Яркость пятен. */
  dim: number
  /** Акцент и второй цвет. */
  acc: readonly [string, string]
  /** Пузырь человека: градиент. */
  ub: readonly [string, string]
  /** Фон под пятнами. */
  bg: string
  surfaces: readonly [string, string, string, string]
  text: readonly [string, string, string]
}

const DARK = '#0b0b12'

const hx = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
/** Смесь: t от первого цвета, остальное от второго. */
export const mix = (a: string, b: string, t: number): string =>
  `#${hx(a).map((v, i) => Math.round(v * t + hx(b)[i]! * (1 - t)).toString(16).padStart(2, '0')).join('')}`
const lum = (h: string): number => {
  const [r, g, b] = hx(h).map(v => {
    const s = v / 255

    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
/** Белый или почти чёрный текст, смотря что читается лучше на этих цветах. */
export const onColor = (...cs: string[]): string => {
  const L = cs.reduce((s, c) => s + lum(c), 0) / cs.length

  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? '#ffffff' : '#0b0b10'
}

const NIGHT = ['#06060a', '#0c0c12', '#111118', '#16161e'] as const
const INK = ['#f4f4f8', '#c8c8d4', '#9d9dab'] as const

function glass(
  id: GlassId,
  name: string,
  emoji: string,
  blurb: string,
  c: GlassTheme['c'],
  dim: number,
  extra: Partial<Pick<GlassTheme, 'acc' | 'ub' | 'bg' | 'surfaces' | 'text'>> = {},
): GlassTheme {
  return {
    id,
    name,
    emoji,
    blurb,
    c,
    dim,
    acc: extra.acc ?? [c[0], c[1]],
    ub: extra.ub ?? [mix(c[0], DARK, 0.8), mix(c[1], DARK, 0.66)],
    bg: extra.bg ?? '#040407',
    surfaces: extra.surfaces ?? NIGHT,
    text: extra.text ?? INK,
  }
}

export const GLASS: readonly GlassTheme[] = [
  glass('glass-neon', 'Неон-ночь', '💜', 'Малиновый, фиолетовый и голубой', ['#f72585', '#b14bff', '#4361ee', '#4cc9f0', '#ff4d6d'], 0.5),
  glass('glass-sunset', 'Закат', '🌅', 'Коралл, персик и сирень', ['#ff6b6b', '#ff9f43', '#feca57', '#ff6fb5', '#c56cf0'], 0.44),
  glass('glass-ocean', 'Океан', '🌊', 'Бирюза, лазурь и мята', ['#00d2d3', '#0abde3', '#48dbfb', '#1dd1a1', '#5f6fff'], 0.44),
  glass('glass-graphite', 'Графит', '🩶', 'Спокойный тёмно-серый', ['#9ca3af', '#6b7280', '#4b5563', '#94a3b8', '#475569'], 0.3, {
    acc: ['#e5e7eb', '#9ca3af'],
    ub: ['#4b5563', '#2f3541'],
    surfaces: ['#08090b', '#0e1013', '#13161a', '#181b20'],
    text: ['#f3f4f6', '#c9cdd4', '#9ca3af'],
  }),
  glass('glass-black', 'Чёрный', '🖤', 'Чистый чёрный с белыми акцентами', ['#ffffff', '#d4d4d8', '#a1a1aa', '#e4e4e7', '#71717a'], 0.11, {
    acc: ['#ffffff', '#e4e4e7'],
    ub: ['#f4f4f5', '#d4d4d8'],
    bg: '#000000',
    surfaces: ['#000000', '#08080a', '#0e0e11', '#141417'],
    text: ['#ffffff', '#d4d4d8', '#a1a1aa'],
  }),
]

export const glassById = (id: string): GlassTheme | undefined => GLASS.find(t => t.id === id)

// ─── Сцена ──────────────────────────────────────────────────────────

const BLOBS = [
  [380, 300, 300, 26],
  [760, 640, 340, 31],
  [260, 780, 260, 23],
  [1180, 260, 320, 29],
  [1300, 780, 290, 35],
] as const

/** Зерно: плитка из случайных точек, всегда одна и та же. */
function grainTile(): string {
  let s = 11
  const rand = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
  let dots = ''

  for (let i = 0; i < 46; i += 1) {
    const x = Math.round(rand() * 640) / 10
    const y = Math.round(rand() * 640) / 10
    const o = Math.round((0.25 + rand() * 0.6) * 100) / 100
    dots += `<circle cx="${x}" cy="${y}" r=".7" opacity="${o}"/>`
  }

  return `<pattern id="gr" width="64" height="64" patternUnits="userSpaceOnUse"><g fill="#ffffff">${dots}</g></pattern>`
}

const GRAIN = grainTile()
const R1 = 'M-100 420C300 260 700 560 1100 380S1600 300 1800 360'
const R2 = 'M-100 700C260 820 640 560 1000 700S1500 820 1800 640'

/** Мягкая лента: шесть слоёв одной кривой вместо размытия. */
const ribbon = (d: string, grad: string, w: number, cls: string): string =>
  `<g class="rb ${cls}" fill="none" stroke="url(#${grad})" stroke-linecap="round" stroke-opacity=".17">` +
  [2.4, 1.9, 1.5, 1.15, 0.8, 0.45].map(k => `<path d="${d}" stroke-width="${Math.round(w * k)}"/>`).join('') +
  '</g>'

const cache = new Map<string, string>()

/** Сцена темы под нынешние эффекты. Собирается один раз на набор настроек. */
export function glassScene(t: GlassTheme, fx: GlassFx): string {
  const key = `${t.id}|${fx.shift ? fx.speed : 0}|${+fx.ribbons}${+fx.glare}${+fx.grain}`
  const hit = cache.get(key)

  if (hit !== undefined) {
    return hit
  }

  const c = t.c
  const period = Math.round((18 / Math.max(0.2, fx.speed)) * 10) / 10
  let style =
    '.in{transform-box:fill-box;transform-origin:50% 50%;animation:in 2.4s cubic-bezier(.2,.8,.2,1) both}' +
    '@keyframes in{from{opacity:0;transform:scale(.25)}}' +
    '.bl{transform-box:fill-box;transform-origin:50% 50%;animation:mv 26s ease-in-out infinite alternate}' +
    '@keyframes mv{0%{transform:translate(0px,0px)}50%{transform:translate(120px,-80px)}100%{transform:translate(-100px,60px)}}' +
    '.rb{transform-box:fill-box;transform-origin:50% 50%;animation:rb 30s ease-in-out infinite alternate}' +
    '.rb2{animation-duration:38s;animation-direction:alternate-reverse}' +
    '@keyframes rb{from{transform:rotate(-6deg) translateY(30px)}to{transform:rotate(5deg) translateY(-40px)}}' +
    '.gl{animation:gl 11s ease-in-out infinite;transform:translateX(-900px)}' +
    '@keyframes gl{0%{transform:translateX(-900px)}55%,100%{transform:translateX(2200px)}}'

  let defs = ''
  let blobs = ''

  BLOBS.forEach(([x, y, r, mv], i) => {
    const first = c[i % 5]!
    const stops = (cls: string) =>
      `<stop offset="0" class="${cls}" stop-color="${first}" stop-opacity=".95"/>` +
      `<stop offset=".5" class="${cls}" stop-color="${first}" stop-opacity=".42"/>` +
      `<stop offset="1" class="${cls}" stop-color="${first}" stop-opacity="0"/>`
    defs += `<radialGradient id="b${i}">${stops(`s${i}`)}</radialGradient>`
    style += `.m${i}{animation-duration:${mv}s}.i${i}{animation-delay:${(i * 0.15).toFixed(2)}s}`

    if (fx.shift) {
      const seq = [0, 1, 2, 3].map(j => c[(i + j) % 5]!)
      style +=
        `.s${i}{animation:k${i} ${period}s linear infinite}` +
        `@keyframes k${i}{0%,100%{stop-color:${seq[0]}}25%{stop-color:${seq[1]}}50%{stop-color:${seq[2]}}75%{stop-color:${seq[3]}}}`
    }

    blobs += `<g class="in i${i}"><circle class="bl m${i}" cx="${x}" cy="${y}" r="${Math.round(r * 1.75)}" fill="url(#b${i})"/></g>`
  })

  defs +=
    `<linearGradient id="r1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[0]}" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[3]}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="r2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[4]}" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></linearGradient>` +
    '<linearGradient id="gg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/>' +
    '<stop offset=".5" stop-color="#ffffff" stop-opacity=".09"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>' +
    '<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".35" stop-color="#000000" stop-opacity="0"/>' +
    '<stop offset="1" stop-color="#000000" stop-opacity=".78"/></radialGradient>' +
    (fx.grain ? GRAIN : '')

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    `<style>${style}</style><defs>${defs}</defs>` +
    `<rect width="1600" height="1000" fill="${t.bg}"/>` +
    `<g opacity="${t.dim}">${blobs}</g>` +
    (fx.ribbons ? `<g opacity="${t.id === 'glass-black' ? 0.22 : 0.42}">${ribbon(R1, 'r1', 90, '')}${ribbon(R2, 'r2', 70, 'rb2')}</g>` : '') +
    (fx.glare ? '<g transform="rotate(18 800 500)"><rect class="gl" x="0" y="-300" width="420" height="1700" fill="url(#gg)"/></g>' : '') +
    '<rect width="1600" height="1000" fill="url(#vg)"/>' +
    (fx.grain ? '<rect width="1600" height="1000" fill="url(#gr)" opacity=".06"/>' : '') +
    '</svg>'

  cache.set(key, svg)

  return svg
}

/** Маленькое неподвижное превью для карточки. */
export function glassPreview(t: GlassTheme): string {
  const blobs = BLOBS.map(
    ([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${Math.round(r * 1.75)}" fill="url(#p${i})"/>`,
  ).join('')
  const defs = t.c
    .map(
      (col, i) =>
        `<radialGradient id="p${i}"><stop offset="0" stop-color="${col}" stop-opacity=".95"/>` +
        `<stop offset=".5" stop-color="${col}" stop-opacity=".4"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`,
    )
    .join('')

  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    `<defs>${defs}</defs><rect width="1600" height="1000" fill="${t.bg}"/>` +
    `<g opacity="${Math.min(1, t.dim * 1.5)}">${blobs}</g>` +
    `<rect x="420" y="560" width="760" height="150" rx="75" fill="${t.ub[0]}" opacity=".9"/>` +
    '<rect x="220" y="260" width="900" height="200" rx="60" fill="#1a1a24" opacity=".92"/></svg>'
  )
}

// ─── Цвета и сообщения ──────────────────────────────────────────────

/** Пузыри и заголовки: сообщения хорошо видны на любом фоне. */
export function bubbleStyle(acc: string, ub: readonly [string, string], deep: boolean): ThemeStyle {
  const ut = onColor(ub[0], ub[1])
  const card: [string, string] = deep ? ['#0d0d10f5', '#060607f5'] : ['#1e1e2af2', '#101018f2']

  return {
    Heading: { color: acc, fontWeight: 'bold' },
    UserMessage: {
      color: ut,
      backgroundColor: mix(ub[0], ub[1], 0.5),
      fill: { gradient: { stops: [ub[0], ub[1]], angle: 135 } },
      radius: [22, 22, 8, 22],
      borderColor: ut === '#ffffff' ? '#ffffff38' : '#00000026',
      borderWidth: 1,
      paddingX: 16,
      paddingY: 12,
      shadow: { y: 10, blur: 30, color: `${ub[0]}7a` },
    },
    AssistantMessage: {
      color: '#f4f4f8',
      backgroundColor: deep ? '#0a0a0cf5' : '#171720f2',
      fill: { gradient: { stops: card, angle: 160 } },
      radius: 20,
      borderColor: deep ? '#ffffff33' : '#ffffff21',
      borderWidth: 1,
      paddingX: 18,
      paddingY: 14,
      shadow: { y: 8, blur: 28, color: '#000000a6' },
    },
    ToolUse: {
      color: '#d8d8e0',
      backgroundColor: deep ? '#0b0b0dee' : '#14141cee',
      radius: 12,
      borderColor: `${acc}40`,
      borderWidth: 1,
      paddingX: 10,
    },
  } as ThemeStyle
}

export type Built = { variants: ThemeSetArgs[]; problems: string[] }

type LookParts = {
  scene: string
  accent: string
  pro: string
  ub: readonly [string, string]
  surfaces: readonly [string, string, string, string]
  text: readonly [string, string, string]
  glass: { blur: number; tint: string; opacity: number }
  deep: boolean
}

/** Тема целиком: от полной (звук и стиль) к простой, для старых сборок. */
export function lookFrom(p: LookParts, sound: SoundCfg): Built {
  const { theme, problems } = makeColors({
    label: p.scene,
    only: 'dark',
    roles: { accent: p.accent, danger: '#ff5c7a', success: '#3ee6a0', warning: '#ffc14d', pro: p.pro },
    dark: {
      gray: {
        anchors: {
          'surface-0': p.surfaces[0],
          'surface-1': p.surfaces[1],
          'surface-2': p.surfaces[2],
          'surface-3': p.surfaces[3],
          'text-primary': p.text[0],
          'text-secondary': p.text[1],
          'text-muted': p.text[2],
        },
      },
    },
  } as Parameters<typeof makeColors>[0])

  const plain: ThemeSetArgs = {
    colors: theme,
    overrideColorScheme: 'dark',
    backdrop: { scene: p.scene, glass: p.glass },
  }
  const styled: ThemeSetArgs = { ...plain, style: bubbleStyle(p.accent, p.ub, p.deep) }
  const snd = glassSound(sound)

  return { variants: snd === undefined ? [styled, plain] : [{ ...styled, sound: snd }, styled, plain], problems }
}

export function glassLook(t: GlassTheme, sound: SoundCfg): Built {
  return lookFrom(
    {
      scene: t.id,
      accent: t.acc[0],
      pro: t.c[1],
      ub: t.ub,
      surfaces: t.surfaces,
      text: t.text,
      glass: { blur: 30, tint: t.id === 'glass-black' ? '#000000' : '#08080e', opacity: 0.42 },
      deep: t.id === 'glass-black',
    },
    sound,
  )
}
