export type GlassId = 'glass-neon' | 'glass-sunset' | 'glass-ocean' | 'glass-graphite' | 'glass-black'
/** 'default': оформление выключено, стандартный вид приложения. */
export type ThemeId = GlassId | 'stars' | 'default'

/** Вкладка панели тем. */
export type Tab = 'theme' | 'look' | 'sound'

/** Что сейчас делает Claude: для капсулы над полем ввода и реакции фона. */
export type Activity = 'idle' | 'busy' | 'done' | 'waiting'

export type StarShape = 'nebula' | 'galaxy' | 'planet' | 'ring' | 'orbits' | 'dna' | 'brain' | 'vortex'
export type StarScheme = 'mono' | 'ice' | 'ember' | 'emerald' | 'synth' | 'dusk'
export type TypingId = 'crystal' | 'soft' | 'thock' | 'clicky' | 'typewriter' | 'drops' | 'bubbles' | 'synth' | 'wood' | 'off' | 'custom'
export type AmbienceId = 'pad' | 'harmonica' | 'rain' | 'space' | 'off'
export type CustomKind = 'send' | 'done' | 'ask' | 'key'

export type CustomSound = { name: string; file: string; mime: string }

export type GlassFx = {
  shift: boolean
  speed: number
  ribbons: boolean
  glare: boolean
  grain: boolean
  ripple: boolean
  react: boolean
  focus: boolean
}

export type StarsCfg = {
  shape: StarShape
  scheme: StarScheme
  rotate: boolean
  bgstars: boolean
  speed: number
  size: number
  tilt: number
  zoom: number
  pos: 'left' | 'center' | 'right'
}

export type SoundCfg = {
  all: number
  amb: number
  key: number
  cue: number
  ambience: AmbienceId
  typing: TypingId
  /** Свои звуки: имя исходного файла, где лежит копия и её формат. */
  custom: Partial<Record<CustomKind, CustomSound>>
}

export type Settings = { fx: GlassFx; stars: StarsCfg; sound: SoundCfg }

// Свои имена: внутри блока ниже «Settings» значило бы тип самого движка.
export type StudioTheme = ThemeId
export type StudioActivity = Activity
export type StudioSettings = Settings
export type StudioTab = Tab

declare module 'claude-code' {
  interface PluginState {
    'theme-studio': {
      current: StudioTheme
      activity: StudioActivity
      quiet: boolean
      settings: StudioSettings
      tab: StudioTab
    }
  }
}
