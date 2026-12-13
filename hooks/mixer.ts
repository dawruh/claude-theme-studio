import type { EngineInterface } from 'claude-code'

// Микшер: приложение играет не больше четырёх звуков мода одновременно, а
// лишние отклоняет. Поэтому мод сам держит счёт: звуков печати звучит не больше
// двух (новый обрывает самый старый, как у настоящей клавиатуры), а всего не
// больше трёх, чтобы сигналу «готово» или «вопрос» всегда оставалось место.

type Clip = Parameters<EngineInterface['audio']['play']>[0]
export type Group = 'key' | 'cue'
type Voice = { group: Group; stop: AbortController }

const TOTAL = 3
const KEYS = 2
const voices: Voice[] = []
let warned = false

const drop = (v: Voice) => {
  const i = voices.indexOf(v)

  if (i >= 0) {
    voices.splice(i, 1)
  }
}

/** Обрывает самый старый звук группы (или любой, если группы нет). */
function cutOldest(group?: Group): boolean {
  const v = voices.find(x => group === undefined || x.group === group)

  if (v === undefined) {
    return false
  }

  drop(v)
  v.stop.abort()

  return true
}

/**
 * Играет звук, не упираясь в предел приложения. `onError`: что сказать, если
 * звук не сыгран по другой причине (один раз за сессию).
 */
export function play($: EngineInterface, clip: Clip, gain: number, group: Group, onError?: (error: unknown) => void): void {
  while (group === 'key' && voices.filter(v => v.group === 'key').length >= KEYS && cutOldest('key')) {
    // Обрываем старые звуки печати.
  }

  while (voices.length >= TOTAL && (cutOldest('key') || cutOldest())) {
    // Освобождаем место: сначала за счёт печати.
  }

  const v: Voice = { group, stop: new AbortController() }
  voices.push(v)

  $.audio
    .play(clip, { gain: Math.max(0, Math.min(4, gain)), signal: v.stop.signal })
    .catch(error => {
      // Отказ «слишком много звуков сразу» не ошибка: этот звук просто пропущен.
      if (/at once/i.test(String(error)) || warned) {
        return
      }

      warned = true
      onError?.(error)
    })
    .finally(() => drop(v))
}
