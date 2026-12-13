import type { ThemeSetArgs, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { PALETTES } from './palettes'
import { SOUNDS } from './sounds'

export type ThemeId = 'magic' | 'aurora' | 'synthwave' | 'ocean' | 'cosmos' | 'sakura' | 'default'

export type ThemeInfo = {
  id: ThemeId
  name: string
  emoji: string
  blurb: string
}

/** Порядок карточек в панели выбора. */
export const THEMES: readonly ThemeInfo[] = [
  { id: 'magic', name: 'Волшебница', emoji: '🪄', blurb: 'Героиня, магический круг, шлейф за курсором и вспышки по клику' },
  { id: 'aurora', name: 'Северное сияние', emoji: '🌌', blurb: 'Переливы зелёного и фиолетового над горами' },
  { id: 'synthwave', name: 'Неон 80-х', emoji: '🌆', blurb: 'Закатное солнце и бегущая неоновая сетка' },
  { id: 'ocean', name: 'Глубина', emoji: '🌊', blurb: 'Лучи света, пузырьки и водоросли' },
  { id: 'cosmos', name: 'Космос', emoji: '🪐', blurb: 'Туманности, мерцание звёзд и метеоры' },
  { id: 'sakura', name: 'Сакура', emoji: '🌸', blurb: 'Светлая тема: падающие лепестки' },
  { id: 'default', name: 'Стандартная', emoji: '◻️', blurb: 'Обычный вид приложения' },
]

export const isThemeId = (v: unknown): v is ThemeId => THEMES.some(t => t.id === v)

type Accent = { accent: string; bubble: string; card: string; text: string; glow: string; tint: string; mode: 'dark' | 'light' }

const ACCENTS: Record<Exclude<ThemeId, 'default'>, Accent> = {
  magic: { accent: '#ff8fc2', bubble: '#3a1a4e', card: '#1a0f2e', text: '#fff0fa', glow: '#ff8fc266', tint: '#160c28', mode: 'dark' },
  aurora: { accent: '#34d399', bubble: '#0f2e2a', card: '#0b1924', text: '#e6fbf4', glow: '#34d39955', tint: '#06121c', mode: 'dark' },
  synthwave: { accent: '#ff4fd8', bubble: '#3a0f4a', card: '#170e2e', text: '#fbeaff', glow: '#ff4fd866', tint: '#140a28', mode: 'dark' },
  ocean: { accent: '#38bdf8', bubble: '#0b3550', card: '#071c2c', text: '#e3f4ff', glow: '#38bdf855', tint: '#041828', mode: 'dark' },
  cosmos: { accent: '#a78bfa', bubble: '#24184a', card: '#0e0c18', text: '#eeeaff', glow: '#a78bfa55', tint: '#0a0814', mode: 'dark' },
  sakura: { accent: '#d6457a', bubble: '#fde1ea', card: '#fffafb', text: '#33202a', glow: '#d6457a33', tint: '#fdf3f6', mode: 'light' },
}

function styleFor(a: Accent): ThemeStyle {
  return {
    Heading: { color: a.accent, fontWeight: 'bold' },
    UserMessage: {
      color: a.text,
      backgroundColor: a.bubble,
      radius: [20, 20, 6, 20],
      borderColor: `${a.accent}88`,
      borderWidth: 1,
      paddingX: 16,
      paddingY: 12,
      shadow: { y: 4, blur: 18, color: a.glow },
    },
    AssistantMessage: {
      color: a.text,
      backgroundColor: `${a.card}f2`,
      radius: 18,
      borderColor: `${a.accent}33`,
      borderWidth: 1,
      paddingX: 18,
      paddingY: 14,
      shadow: { y: 6, blur: 24, color: a.mode === 'dark' ? '#00000066' : '#d6457a22' },
    },
    ToolUse: {
      color: a.text,
      backgroundColor: `${a.card}ee`,
      radius: 12,
      borderColor: `${a.accent}44`,
      paddingX: 10,
    },
  } as ThemeStyle
}

/** Варианты от полного к простому: старая сборка может не принять `sound` или `style`. */
export type Built = { variants: ThemeSetArgs[]; problems: string[] }

/** Собирает тему целиком: цвета, живой фон, стекло и стиль сообщений. */
export function buildLook(id: Exclude<ThemeId, 'default'>): Built {
  const palette = PALETTES[id]
  const a = ACCENTS[id]
  const { theme, problems } = makeColors(palette as Parameters<typeof makeColors>[0])
  const plain: ThemeSetArgs = {
    colors: theme,
    overrideColorScheme: a.mode,
    backdrop: { scene: id, glass: { blur: 22, tint: a.tint, opacity: a.mode === 'dark' ? 0.55 : 0.6 } },
  }

  const styled: ThemeSetArgs = { ...plain, style: styleFor(a) }

  return { variants: [{ ...styled, sound: SOUNDS[id] }, styled, plain], problems }
}
