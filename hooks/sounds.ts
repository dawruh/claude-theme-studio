import type { ThemeCue, ThemeSound } from 'claude-code'

// Звук тем: тихий фон (ambience) и короткие сигналы (cues).
// Всё синтезируется приложением из чисел, файлов нет. Включается кнопкой
// динамика в заголовке сессии в десктоп-приложении.

type Scale = { send: string[]; done: string[]; ask: string[]; click: string[]; low: string }

function cues(s: Scale, wave: 'bell' | 'sine' | 'triangle', reverb: number): NonNullable<ThemeSound['cues']> {
  const cue = (layers: ThemeCue['layers']): ThemeCue => ({ layers, reverb })

  return {
    send: cue([{ wave, notes: s.send, step: 0.07, gain: 0.25, release: 0.5 }]),
    tool: cue([{ wave: 'sine', notes: [s.click[2]!], gain: 0.08, attack: 0.004, release: 0.12 }]),
    done: cue([{ wave, notes: s.done, step: 0.11, gain: 0.3, release: 1.2 }]),
    ask: cue([{ wave, notes: s.ask, step: 0.16, gain: 0.28, release: 0.8 }]),
    error: cue([{ wave: 'triangle', notes: [s.low, s.low], step: 0.18, glide: -3, gain: 0.25, release: 0.5 }]),
    compact: cue([{ wave: 'pink', gain: 0.18, attack: 0.25, release: 0.7, filter: { type: 'bandpass', hz: 600, to: 3000 } }]),
    click: cue([{ wave: 'bell', notes: s.click, gain: 0.22, release: 1.5 }]),
  }
}

export const SOUNDS: Record<'magic' | 'aurora' | 'synthwave' | 'ocean' | 'cosmos' | 'sakura', ThemeSound> = {
  // Сказочная музыкальная шкатулка: мягкий пэд, искрящиеся колокольчики, шёпот ветра.
  magic: {
    ambience: {
      reverb: 0.7,
      layers: [
        { wave: 'sine', drone: true, notes: ['F2', 'C3', 'A3'], gain: 0.12, tremolo: { hz: 0.1, depth: 0.35 }, filter: { type: 'lowpass', hz: 600, to: 1100 } },
        { wave: 'bell', scatter: 0.18, notes: ['C6', 'D6', 'F6', 'G6', 'A6', 'C7'], step: 0.09, gain: 0.06, release: 2.5 },
        { wave: 'white', drone: true, gain: 0.025, filter: { type: 'bandpass', hz: 2500, to: 5000 } },
      ],
    },
    cues: cues(
      { send: ['F5', 'A5', 'C6'], done: ['F5', 'A5', 'C6', 'F6'], ask: ['C6', 'A5'], click: ['F5', 'G5', 'A5', 'C6', 'D6', 'F6'], low: 'F2' },
      'bell',
      0.65,
    ),
  },
  // Холодный пэд и редкие высокие колокольчики, как звёзды над снегом.
  aurora: {
    ambience: {
      reverb: 0.6,
      layers: [
        { wave: 'sine', drone: true, notes: ['A2', 'E3', 'B3'], gain: 0.14, filter: { type: 'lowpass', hz: 500, to: 900 }, tremolo: { hz: 0.08, depth: 0.4 } },
        { wave: 'bell', scatter: 0.07, notes: ['E5', 'F#5', 'A5', 'B5', 'C#6', 'E6'], gain: 0.07, release: 3 },
        { wave: 'white', drone: true, gain: 0.03, filter: { type: 'bandpass', hz: 1800, to: 3200 } },
      ],
    },
    cues: cues(
      { send: ['A4', 'E5'], done: ['A4', 'C#5', 'E5', 'A5'], ask: ['E5', 'B4'], click: ['A4', 'B4', 'C#5', 'E5', 'F#5', 'A5'], low: 'A2' },
      'bell',
      0.5,
    ),
  },

  // Тёплая синт-подложка с медленным фильтром и редкие ноты арпеджио.
  synthwave: {
    ambience: {
      reverb: 0.45,
      layers: [
        { wave: 'saw', drone: true, notes: ['A1', 'E2'], gain: 0.1, filter: { type: 'lowpass', hz: 300, to: 900 } },
        { wave: 'triangle', drone: true, notes: ['C4', 'E4', 'A4'], gain: 0.05, tremolo: { hz: 0.15, depth: 0.5 }, filter: { type: 'lowpass', hz: 1500 } },
        { wave: 'triangle', scatter: 0.12, notes: ['A4', 'C5', 'E5', 'G5', 'A5'], step: 0.12, gain: 0.06, release: 0.9 },
      ],
    },
    cues: cues(
      { send: ['E5', 'A5'], done: ['A4', 'C5', 'E5', 'A5'], ask: ['G5', 'E5'], click: ['A4', 'C5', 'D5', 'E5', 'G5', 'A5'], low: 'E2' },
      'triangle',
      0.35,
    ),
  },

  // Глухой гул толщи воды, медленные волны и пузырьки, скользящие вверх.
  ocean: {
    ambience: {
      reverb: 0.55,
      layers: [
        { wave: 'brown', drone: true, gain: 0.22, filter: { type: 'lowpass', hz: 350, to: 650 }, tremolo: { hz: 0.09, depth: 0.5 } },
        { wave: 'sine', drone: true, notes: ['D2', 'A2'], gain: 0.08, filter: { type: 'lowpass', hz: 400 } },
        { wave: 'sine', scatter: 0.35, notes: ['D6', 'F6', 'A6', 'C7'], glide: 7, gain: 0.04, attack: 0.003, release: 0.08 },
      ],
    },
    cues: cues(
      { send: ['D5', 'A5'], done: ['D5', 'F5', 'A5', 'D6'], ask: ['A5', 'E5'], click: ['D5', 'E5', 'F5', 'A5', 'C6', 'D6'], low: 'D2' },
      'sine',
      0.6,
    ),
  },

  // Почти тишина: глубокий низ, далёкий шорох и редкие звёздные колокольчики.
  cosmos: {
    ambience: {
      reverb: 0.8,
      layers: [
        { wave: 'sine', drone: true, notes: ['C2', 'G2', 'D3'], gain: 0.12, tremolo: { hz: 0.06, depth: 0.35 }, filter: { type: 'lowpass', hz: 300, to: 700 } },
        { wave: 'pink', drone: true, gain: 0.03, filter: { type: 'bandpass', hz: 900, to: 2400 } },
        { wave: 'bell', scatter: 0.05, notes: ['G5', 'D6', 'A6', 'E6', 'B6'], gain: 0.06, release: 3.5 },
      ],
    },
    cues: cues(
      { send: ['G4', 'D5'], done: ['C5', 'G5', 'D6'], ask: ['D6', 'A5'], click: ['C5', 'D5', 'G5', 'A5', 'D6', 'E6'], low: 'C2' },
      'bell',
      0.75,
    ),
  },

  // Лёгкий ветер в листве и редкие пентатонические ноты, как струна кото.
  sakura: {
    ambience: {
      reverb: 0.4,
      layers: [
        { wave: 'pink', drone: true, gain: 0.06, filter: { type: 'bandpass', hz: 700, to: 1600 }, tremolo: { hz: 0.12, depth: 0.6 } },
        { wave: 'crackle', scatter: 0.4, gain: 0.03, release: 0.05, filter: { type: 'highpass', hz: 3000 } },
        { wave: 'bell', scatter: 0.1, notes: ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'], gain: 0.08, release: 2 },
      ],
    },
    cues: cues(
      { send: ['E5', 'A5'], done: ['D5', 'E5', 'A5', 'B5'], ask: ['B5', 'E5'], click: ['D5', 'E5', 'G5', 'A5', 'B5', 'D6'], low: 'E3' },
      'bell',
      0.4,
    ),
  },
}
