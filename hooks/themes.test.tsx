import { expect, test } from 'claude-code/testing'

type Seen = { sets: Record<string, unknown>[]; store: Map<string, unknown>; writes: string[]; plays: unknown[] }
type Body = Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>
type Dollar = Parameters<Body>[0]
type On = Parameters<Body>[1]

/** Хуки, которые здесь стоят вместо движка. */
function engine(on: On, stored: Record<string, unknown> = {}): Seen {
  const seen: Seen = { sets: [], store: new Map(Object.entries(stored)), writes: [], plays: [] }
  on('command.register', () => ({ value: { command: 'themes' } }))
  on('theme.set', (_, e) => {
    seen.sets.push(e as Record<string, unknown>)

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => ({ value: { isDrawn: true, requestId: 'backdrop' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: seen.store.get((e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    seen.store.set(key, value)

    return { value: undefined }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('command.run', () => ({ text: '' }))

  return seen
}

const start = ($: Dollar) => $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
const run = ($: Dollar, args: string) =>
  $.command.run({ command: 'themes', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 100 } })

const MAIN = ['glass-neon', 'glass-sunset', 'glass-ocean', 'glass-graphite', 'glass-black', 'stars'] as const

for (const id of MAIN) {
  test(`тема ${id} ставится целиком: фон, стиль и звук`, async ($, on) => {
    const seen = engine(on)
    await start($)
    await run($, id)

    const last = seen.sets.at(-1)!
    expect((last['backdrop'] as { scene: string }).scene).toBe(id)
    expect(last['style']).toBeDefined()
    expect(last['sound']).toBeDefined()
  })
}

for (const id of ['magic', 'aurora', 'synthwave', 'ocean', 'cosmos', 'sakura'] as const) {
  test(`классическая тема ${id} работает как раньше`, async ($, on) => {
    const seen = engine(on)
    await start($)
    await run($, id)

    expect((seen.sets.at(-1)!['backdrop'] as { scene: string }).scene).toBe(id)
  })
}

test('после обновления прежняя тема один раз сменяется на «Живое стекло»', async ($, on) => {
  const seen = engine(on, { theme: 'magic' })
  await start($)

  expect((seen.sets.at(-1)!['backdrop'] as { scene: string }).scene).toBe('glass-neon')
  expect(seen.store.get('version')).toBe(4)
})

test('выбор после обновления сохраняется', async ($, on) => {
  const seen = engine(on, { theme: 'stars', version: 4 })
  await start($)

  expect((seen.sets.at(-1)!['backdrop'] as { scene: string }).scene).toBe('stars')
})

test('без фоновой музыки и сигналов тема ставится без звука', async ($, on) => {
  const seen = engine(on, {
    theme: 'glass-black',
    version: 4,
    settings: { sound: { all: 0, amb: 0, key: 0, cue: 0, ambience: 'off', typing: 'off', custom: {} } },
  })
  await start($)

  expect(seen.sets.at(-1)!['sound']).toBe(undefined)
})

for (const scene of ['glass-neon', 'glass-black', 'stars'] as const) {
  for (const surface of ['desktop', 'mobile'] as const) {
    test(`фон ${scene} рисуется на ${surface}`, async ($, on) => {
      engine(on)
      const ui = await $.ui.mount({
        plugin: 'theme-studio',
        surface,
        component: 'Backdrop',
        requestId: 'backdrop',
        props: { scene, plugin: 'theme-studio', glass: false },
      })
      expect(await ui.find({ type: 'Svg' })).toBeDefined()

      if (surface === 'desktop') {
        expect(await ui.find({ type: 'Shader' })).toBeDefined()
      }

      await ui.unmount()
    })
  }
}

test('фон «Волшебницы» по-прежнему рисуется', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount({
    plugin: 'theme-studio',
    surface: 'desktop',
    component: 'Backdrop',
    requestId: 'backdrop',
    props: { scene: 'magic', plugin: 'theme-studio', glass: false },
  })
  expect(await ui.find({ type: 'Svg' })).toBeDefined()
  await ui.unmount()
})

const PANE = {
  plugin: 'theme-studio',
  component: 'Pane',
  requestId: 'theme-picker',
  props: { title: '🎨 Темы', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const id of ['glass-neon', 'stars'] as const) {
  test(`панель тем открывается с темой ${id}`, async ($, on) => {
    const seen = engine(on)
    await start($)
    await run($, id)

    for (const surface of ['desktop', 'terminal'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect(await ui.find({ type: 'Text', text: /Свои звуки/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: id === 'stars' ? /Созвездие/ : /Эффекты стекла/ })).toBeDefined()
      await ui.unmount()
    }

    expect(seen.sets.length).toBeGreaterThan(0)
  })
}

test('в панели переключается форма созвездия', async ($, on) => {
  const seen = engine(on, { theme: 'stars', version: 4 })
  await start($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'shape-galaxy' })
  await ui.unmount()

  expect((seen.store.get('settings') as { stars: { shape: string } }).stars.shape).toBe('galaxy')
})

// Короткий WAV: заголовок RIFF и немного тишины.
const WAV = 'UklGRiwAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQgAAAAAAAAAAAAAAA=='

test('свой WAV для отправки сохраняется и звучит вместо стандартного', async ($, on) => {
  const seen = engine(on, { theme: 'glass-neon', version: 4 })
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/me' : undefined }))
  on('fs.read', () => ({ value: { base64: WAV } }))
  on('fs.write', (_, e) => {
    seen.writes.push((e as { path: string }).path)

    return { value: undefined }
  })
  on('audio.play', (_, e) => {
    seen.plays.push(e)

    return { value: undefined }
  })

  await start($)
  const out = await run($, 'звук отправка "C:\\Users\\me\\Music\\send.wav"')

  expect(String((out as { text: string }).text)).toContain('send.wav')
  expect(seen.writes).toContain('/home/me/.claude/theme-studio/sounds/send.wav')
  const custom = (seen.store.get('settings') as { sound: { custom: { send?: { name: string } } } }).sound.custom
  expect(custom.send?.name).toBe('send.wav')

  const cues = (seen.sets.at(-1)!['sound'] as { cues: Record<string, unknown> }).cues
  expect(cues['send']).toBe(undefined)
  expect(cues['done']).toBeDefined()
})

test('«сброс» возвращает стандартный звук', async ($, on) => {
  const seen = engine(on, {
    theme: 'glass-neon',
    version: 4,
    settings: { sound: { custom: { done: { name: 'a.wav', file: 'x/done.wav', mime: 'audio/wav' } } } },
  })
  await start($)
  expect((seen.sets.at(-1)!['sound'] as { cues: Record<string, unknown> }).cues['done']).toBe(undefined)

  await run($, 'звук готово сброс')

  expect((seen.sets.at(-1)!['sound'] as { cues: Record<string, unknown> }).cues['done']).toBeDefined()
})

test('клавиша в поле ввода играет звук выбранного пресета', async ($, on) => {
  const seen = engine(on, { theme: 'glass-ocean', version: 4 })
  on('audio.play', (_, e) => {
    seen.plays.push(e)

    return { value: undefined }
  })
  on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: e.cursor + 1 }))
  on('clock.now', () => ({ value: 1000 }))
  on('clock.after', () => ({ value: undefined }))
  await start($)
  // Правку в поле ввода тест поднимает так же, как её поднимает движок.
  const raise = ($ as unknown as { prompt: { edit: (e: unknown) => Promise<unknown> } }).prompt.edit
  await raise({ origin: { kind: 'composer' }, key: { key: 'a' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'a' })

  expect(JSON.stringify(seen.plays)).toContain('sounds/wood-k')
})
