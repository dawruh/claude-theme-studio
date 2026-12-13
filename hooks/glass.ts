import type { ThemeSetArgs, ThemeStyle } from 'claude-code'

import type { GlassFx, GlassId, SoundCfg } from '../types'
import { makeColors } from './make-colors.js'
import { glassSound } from './glass-sound'

// «Живое стекло»: тёмные темы в духе iOS Liquid Glass.
// Фон: пять мягких пятен цвета, которые плавают и переливаются, ленты света,
// блик, зерно и виньетка. Двигает их видеокарта (glass-shader.ts), здесь только
// цвета тем и неподвижный кадр для мест, где шейдеров нет.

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

const R1 = 'M-100 420C300 260 700 560 1100 380S1600 300 1800 360'
const R2 = 'M-100 700C260 820 640 560 1000 700S1500 820 1800 640'

/** Мягкая лента: несколько слоёв одной кривой вместо размытия. */
const ribbon = (d: string, grad: string, w: number): string =>
  `<g fill="none" stroke="url(#${grad})" stroke-linecap="round" stroke-opacity=".2">` +
  [2.2, 1.5, 0.9, 0.45].map(k => `<path d="${d}" stroke-width="${Math.round(w * k)}"/>`).join('') +
  '</g>'

const cache = new Map<string, string>()

/**
 * Неподвижный кадр темы. Движение рисует видеокарта (glass-shader.ts) поверх
 * него; этот кадр виден, только где шейдеров нет (телефон), так что в нём нет
 * ни одной CSS-анимации: он рисуется один раз и больше не стоит ничего.
 */
export function glassScene(t: GlassTheme, fx: GlassFx): string {
  const key = `${t.id}|${+fx.ribbons}`
  const hit = cache.get(key)

  if (hit !== undefined) {
    return hit
  }

  const c = t.c
  let defs = ''
  let blobs = ''

  BLOBS.forEach(([x, y, r], i) => {
    const col = c[i % 5]!
    defs +=
      `<radialGradient id="b${i}"><stop offset="0" stop-color="${col}" stop-opacity=".95"/>` +
      `<stop offset=".5" stop-color="${col}" stop-opacity=".42"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`
    blobs += `<circle cx="${x}" cy="${y}" r="${Math.round(r * 1.75)}" fill="url(#b${i})"/>`
  })

  defs +=
    `<linearGradient id="r1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[0]}" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[3]}" stop-opacity="0"/></linearGradient>` +
    `<linearGradient id="r2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[4]}" stop-opacity="0"/>` +
    `<stop offset=".5" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[0]}" stop-opacity="0"/></linearGradient>` +
    '<radialGradient id="vg" cx=".5" cy=".5" r=".75"><stop offset=".35" stop-color="#000000" stop-opacity="0"/>' +
    '<stop offset="1" stop-color="#000000" stop-opacity=".78"/></radialGradient>'

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    `<defs>${defs}</defs>` +
    `<rect width="1600" height="1000" fill="${t.bg}"/>` +
    `<g opacity="${t.dim}">${blobs}</g>` +
    (fx.ribbons ? `<g opacity="${t.id === 'glass-black' ? 0.22 : 0.42}">${ribbon(R1, 'r1', 90)}${ribbon(R2, 'r2', 70)}</g>` : '') +
    '<rect width="1600" height="1000" fill="url(#vg)"/></svg>'

  cache.set(key, svg)

  return svg
}

/** Номер темы для шейдера: в том же порядке, что таблицы glass-shader.ts. */
export const glassIndex = (id: GlassId): number => Math.max(0, GLASS.findIndex(t => t.id === id))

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
      glass: { blur: 14, tint: t.id === 'glass-black' ? '#000000' : '#08080e', opacity: 0.5 },
      deep: t.id === 'glass-black',
    },
    sound,
  )
}
