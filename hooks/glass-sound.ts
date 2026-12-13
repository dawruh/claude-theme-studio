import type { ThemeCue, ThemeSound } from 'claude-code'

import type { AmbienceId, CustomKind, SoundCfg } from '../types'

// Звук «Живого стекла»: тихий фон на выбор и мягкие стеклянные сигналы.
// Громкость каждого слоя берётся из настроек. Сигнал, для которого человек
// выбрал свой файл, приложение не играет: его играет мод.

type Layers = NonNullable<ThemeSound['ambience']>['layers']

const AMB: Record<Exclude<AmbienceId, 'off'>, { reverb: number; layers: Layers }> = {
  // Тихий пэд: тёплый аккорд и редкие колокольчики.
  pad: {
    reverb: 0.6,
    layers: [
      { wave: 'sine', drone: true, notes: ['C3', 'G3', 'E4'], gain: 0.16, tremolo: { hz: 0.08, depth: 0.35 }, filter: { type: 'lowpass', hz: 700, to: 1200 } },
      { wave: 'bell', scatter: 0.06, notes: ['G5', 'C6', 'D6', 'E6', 'G6'], gain: 0.06, release: 3 },
    ],
  },
  // Стеклянная гармоника: высокие чистые тона, медленно дышат.
  harmonica: {
    reverb: 0.7,
    layers: [
      { wave: 'sine', drone: true, notes: ['E4', 'B4'], gain: 0.09, tremolo: { hz: 0.22, depth: 0.5 }, filter: { type: 'lowpass', hz: 2200 } },
      { wave: 'sine', drone: true, notes: ['G#4', 'E5'], gain: 0.06, tremolo: { hz: 0.15, depth: 0.6 }, filter: { type: 'lowpass', hz: 2400 } },
      { wave: 'bell', scatter: 0.05, notes: ['B5', 'E6', 'G#6'], gain: 0.04, release: 3.5 },
    ],
  },
  // Дождь за окном: шум, капли и глухой низ.
  rain: {
    reverb: 0.35,
    layers: [
      { wave: 'pink', drone: true, gain: 0.18, filter: { type: 'bandpass', hz: 900, to: 2200 }, tremolo: { hz: 0.1, depth: 0.3 } },
      { wave: 'crackle', scatter: 0.5, gain: 0.06, release: 0.04, filter: { type: 'highpass', hz: 2500 } },
      { wave: 'brown', drone: true, gain: 0.1, filter: { type: 'lowpass', hz: 300 } },
    ],
  },
  // Космос: глубокий низ, далёкий шорох и редкие звёзды.
  space: {
    reverb: 0.8,
    layers: [
      { wave: 'sine', drone: true, notes: ['C2', 'G2', 'D3'], gain: 0.13, tremolo: { hz: 0.06, depth: 0.35 }, filter: { type: 'lowpass', hz: 300, to: 700 } },
      { wave: 'pink', drone: true, gain: 0.035, filter: { type: 'bandpass', hz: 900, to: 2400 } },
      { wave: 'bell', scatter: 0.05, notes: ['G5', 'D6', 'A6', 'E6', 'B6'], gain: 0.06, release: 3.5 },
    ],
  },
}

const scale = (layers: Layers, m: number): Layers =>
  layers.map(l => ({ ...l, gain: Math.round(Math.min(1, (l.gain ?? 0.5) * m) * 1000) / 1000 })) as Layers

const cue = (layers: ThemeCue['layers'], m: number): ThemeCue => ({ layers: scale(layers as Layers, m) as ThemeCue['layers'], reverb: 0.55 })

/** Громкость из настроек: 50 на ползунке звучит как обычная тема, слух различает шаги и внизу шкалы. */
const factor = (v: number, all: number): number => Math.sqrt(Math.max(0, v) / 50) * (all / 100)

export function glassSound(s: SoundCfg): ThemeSound | undefined {
  const am = factor(s.amb, s.all)
  const cm = factor(s.cue, s.all)
  const out: { ambience?: ThemeSound['ambience']; cues?: ThemeSound['cues'] } = {}

  if (s.ambience !== 'off' && am > 0.01) {
    const a = AMB[s.ambience]
    out.ambience = { reverb: a.reverb, layers: scale(a.layers, am) }
  }

  if (cm > 0.01) {
    const all: Record<string, ThemeCue> = {
      send: cue([{ wave: 'sine', notes: ['E5', 'B5'], step: 0.06, gain: 0.24, release: 0.45 }], cm),
      done: cue([{ wave: 'bell', notes: ['E5', 'G#5', 'B5', 'E6'], step: 0.1, gain: 0.28, release: 1.1 }], cm),
      ask: cue([{ wave: 'bell', notes: ['B5', 'F#5'], step: 0.15, gain: 0.26, release: 0.8 }], cm),
      tool: cue([{ wave: 'sine', notes: ['B5'], gain: 0.07, attack: 0.004, release: 0.12 }], cm),
      error: cue([{ wave: 'triangle', notes: ['E3', 'E3'], step: 0.18, glide: -3, gain: 0.24, release: 0.5 }], cm),
      compact: cue([{ wave: 'pink', gain: 0.16, attack: 0.25, release: 0.7, filter: { type: 'bandpass', hz: 600, to: 3000 } }], cm),
      click: cue([{ wave: 'bell', notes: ['E5', 'F#5', 'G#5', 'B5', 'C#6', 'E6'], gain: 0.2, release: 1.4 }], cm),
    }

    // Свой файл звучит вместо сигнала приложения.
    for (const k of ['send', 'done', 'ask'] as const satisfies readonly CustomKind[]) {
      if (s.custom[k] !== undefined) {
        delete all[k]
      }
    }

    out.cues = all as ThemeSound['cues']
  }

  return out.ambience === undefined && out.cues === undefined ? undefined : (out as ThemeSound)
}
