import { expect, test } from 'claude-code/testing'

import { fromBase64, readWav, shape, toBase64, writeWav } from './custom-sound'

type Seen = { sets: Record<string, unknown>[]; store: Map<string, unknown>; writes: string[]; plays: unknown[]; clears: number; said: string[] }
type Body = Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>
type Dollar = Parameters<Body>[0]
type On = Parameters<Body>[1]

/** Хуки, которые здесь стоят вместо движка. */
function engine(on: On, stored: Record<string, unknown> = {}): Seen {
  const seen: Seen = { sets: [], store: new Map(Object.entries(stored)), writes: [], plays: [], clears: 0, said: [] }
  on('command.register', () => ({ value: { command: 'themes' } }))
  on('theme.set', (_, e) => {
    seen.sets.push(e as Record<string, unknown>)

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    seen.clears += 1

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('store.get', (_, e) => ({ value: seen.store.get((e as { key: string }).key) }))
  on('store.set', (_, e) => {
    const { key, value } = e as { key: string; value: unknown }
    seen.store.set(key, value)

    return { value: undefined }
  })
  on('ui.toast', (_, e) => {
    seen.said.push(JSON.stringify(e))

    return { value: undefined }
  })
  on('ui.log', (_, e) => {
    seen.said.push(JSON.stringify(e))

    return { value: undefined }
  })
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

test('старые темы убраны: сохранённая «Волшебница» сменяется на «Живое стекло»', async ($, on) => {
  const seen = engine(on, { theme: 'magic', version: 4 })
  await start($)

  expect((seen.sets.at(-1)!['backdrop'] as { scene: string }).scene).toBe('glass-neon')
  expect(seen.store.get('version')).toBe(5)
})

test('выбранная тема после обновления сохраняется', async ($, on) => {
  const seen = engine(on, { theme: 'stars', version: 4 })
  await start($)

  expect((seen.sets.at(-1)!['backdrop'] as { scene: string }).scene).toBe('stars')
})

test('старой темы командой не включить, а «off» выключает оформление', async ($, on) => {
  const seen = engine(on)
  await start($)
  const before = seen.sets.length
  const out = await run($, 'magic')

  expect(String((out as { text: string }).text)).toContain('Нет такой темы')
  expect(seen.sets.length).toBe(before)

  await run($, 'off')
  expect(seen.clears).toBe(1)
  expect(seen.store.get('theme')).toBe('default')
})

test('без фоновой музыки и сигналов тема ставится без звука', async ($, on) => {
  const seen = engine(on, {
    theme: 'glass-black',
    version: 5,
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

test('фон на компьютере двигает шейдер, а Svg под ним без CSS-анимаций', async ($, on) => {
  engine(on)

  for (const scene of ['glass-neon', 'stars'] as const) {
    const ui = await $.ui.mount({
      plugin: 'theme-studio',
      surface: 'desktop',
      component: 'Backdrop',
      requestId: 'backdrop',
      props: { scene, plugin: 'theme-studio', glass: false },
    })
    const shader = (await ui.find({ type: 'Shader' })) as { props: { module: string } } | undefined
    const svg = (await ui.find({ type: 'Svg' })) as { props: { source: string; isInteractive?: boolean } } | undefined

    expect(shader?.props.module.endsWith(scene === 'stars' ? 'stars-shader.ts' : 'glass-shader.ts')).toBe(true)
    expect(svg?.props.source.includes('animation')).toBe(false)
    expect(svg?.props.isInteractive).toBe(undefined)
    await ui.unmount()
  }
})

const PANE = {
  plugin: 'theme-studio',
  component: 'Pane',
  requestId: 'theme-picker',
  props: { title: '🎨 Темы', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

for (const id of ['glass-neon', 'stars'] as const) {
  test(`панель тем открывается с темой ${id} и листается вкладками`, async ($, on) => {
    const seen = engine(on)
    await start($)
    await run($, id)

    for (const surface of ['desktop', 'terminal'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect(await ui.find({ type: 'Button', key: 'tab-theme' })).toBeDefined()
      expect(await ui.find({ type: 'Button', key: 'theme-off' })).toBeDefined()
      expect(await ui.find({ type: 'Svg' })).toBe(undefined)

      await ui.press({ key: 'tab-look' })
      expect(await ui.find({ type: 'Text', text: id === 'stars' ? /Созвездие/ : /Эффекты стекла/ })).toBeDefined()

      await ui.press({ key: 'tab-sound' })
      expect(await ui.find({ type: 'Text', text: /Свои звуки/ })).toBeDefined()

      await ui.press({ key: 'tab-theme' })
      await ui.unmount()
    }

    expect(seen.sets.length).toBeGreaterThan(0)
  })
}

test('старых тем в панели больше нет', async ($, on) => {
  engine(on)
  await start($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect(await ui.find({ type: 'Text', text: /Другие темы/ })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'theme-magic' })).toBe(undefined)
  expect(await ui.find({ type: 'Button', key: 'theme-aurora' })).toBe(undefined)
  await ui.unmount()
})

test('в панели переключается форма созвездия', async ($, on) => {
  const seen = engine(on, { theme: 'stars', version: 5 })
  await start($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'tab-look' })
  await ui.press({ key: 'shape-galaxy' })
  await ui.unmount()

  expect((seen.store.get('settings') as { stars: { shape: string } }).stars.shape).toBe('galaxy')
})

/** Полсекунды тона 440 Гц: WAV в нужном приложению виде. */
const tone = (rate = 22050, seconds = 0.5) => {
  const n = Math.round(rate * seconds)
  const x = new Float32Array(n)

  for (let i = 0; i < n; i += 1) {
    x[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / rate)
  }

  return x
}

test('WAV любого вида приводится к моно 22 кГц и режется по длине', () => {
  // Стерео 48 кГц, 8 секунд: собираем вручную.
  const rate = 48000
  const frames = rate * 8
  const bytes = new Uint8Array(44 + frames * 4)
  const dv = new DataView(bytes.buffer)
  const put = (at: number, s: string) => [...s].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)))
  put(0, 'RIFF')
  dv.setUint32(4, 36 + frames * 4, true)
  put(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true)
  dv.setUint16(20, 1, true)
  dv.setUint16(22, 2, true)
  dv.setUint32(24, rate, true)
  dv.setUint32(28, rate * 4, true)
  dv.setUint16(32, 4, true)
  dv.setUint16(34, 16, true)
  put(36, 'data')
  dv.setUint32(40, frames * 4, true)

  for (let i = 0; i < frames; i += 1) {
    const v = Math.round(10000 * Math.sin((2 * Math.PI * 300 * i) / rate))
    dv.setInt16(44 + i * 4, v, true)
    dv.setInt16(46 + i * 4, v, true)
  }

  const pcm = readWav(fromBase64(toBase64(bytes)))!
  expect(pcm.rate).toBe(48000)
  expect(pcm.mono.length).toBe(frames)

  const out = writeWav(shape(pcm.rate, pcm.mono, 6))
  const back = readWav(out)!
  expect(back.rate).toBe(22050)
  expect(back.mono.length).toBe(22050 * 6)
  expect(out.length).toBeLessThan(1024 * 1024)
})

/** Один вид пути на любой системе: прямые слэши, без буквы диска. */
const norm = (p: string) => p.replace(/\\/g, '/').replace(/^[a-z]:/i, '')

/** Хуки для своих звуков: дом /home/me, файлы в памяти, компьютер под Windows. */
function files(on: On, seen: Seen, disk: Map<string, string>, sysname = 'Windows_NT') {
  on('session.machine', () => ({ value: { sysname, release: '10.0', machine: 'x86_64', packageManagers: [], runtimes: [] } }))
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/me' : undefined }))
  on('fs.read', (_, e) => {
    // Движок делает путь абсолютным: ищем файл по концу пути.
    const path = norm((e as { path: string }).path)
    const b = [...disk].reverse().find(([k]) => path.endsWith(norm(k)))?.[1]

    if (b === undefined) {
      throw new Error('ENOENT: no such file')
    }

    return { value: { base64: b } }
  })
  on('fs.write', (_, e) => {
    const { path, base64 } = e as { path: string; base64?: string }
    seen.writes.push(norm(path))

    if (base64 !== undefined) {
      disk.set(path, base64)
    }

    return { value: undefined }
  })
  on('audio.play', (_, e) => {
    seen.plays.push(e)

    return { value: undefined }
  })
}

test('свой WAV для отправки сохраняется и звучит вместо стандартного', async ($, on) => {
  const seen = engine(on, { theme: 'glass-neon', version: 5 })
  files(on, seen, new Map([['C:\\Users\\me\\Music\\send.wav', toBase64(writeWav(tone()))]]))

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

test('MP3 переводится в WAV через ffmpeg', async ($, on) => {
  const seen = engine(on, { theme: 'glass-neon', version: 5 })
  const mp3 = toBase64(new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
  const disk = new Map([['C:/Music/done.mp3', mp3]])
  const argv: string[][] = []
  files(on, seen, disk)
  on('process.run', (_, e) => {
    const a = (e as { argv: string[] }).argv
    argv.push(a)
    // ffmpeg пишет в последний аргумент.
    disk.set(a.at(-1)!, toBase64(writeWav(tone())))

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  await start($)
  const out = await run($, 'звук готово C:/Music/done.mp3')

  expect(String((out as { text: string }).text)).toContain('done.mp3')
  expect(argv[0]?.[0]).toBe('ffmpeg')
  expect(seen.writes).toContain('/home/me/.claude/theme-studio/sounds/done.wav')
  const custom = (seen.store.get('settings') as { sound: { custom: { done?: { mime: string } } } }).sound.custom
  expect(custom.done?.mime).toBe('audio/wav')
})

test('в облачной сессии путь C:\\ объясняется, а не «не открыл файл»', async ($, on) => {
  const seen = engine(on, { theme: 'glass-neon', version: 5 })
  files(on, seen, new Map(), 'Linux')

  await start($)
  const out = await run($, 'звук отправка C:\\Users\\igor\\Downloads\\zvuk.mp3')

  expect(String((out as { text: string }).text)).toContain('в облаке')
  expect(seen.writes.length).toBe(0)
})

test('«сброс» возвращает стандартный звук', async ($, on) => {
  const seen = engine(on, {
    theme: 'glass-neon',
    version: 5,
    settings: { sound: { custom: { done: { name: 'a.wav', file: 'x/done.wav', mime: 'audio/wav' } } } },
  })
  await start($)
  expect((seen.sets.at(-1)!['sound'] as { cues: Record<string, unknown> }).cues['done']).toBe(undefined)

  await run($, 'звук готово сброс')

  expect((seen.sets.at(-1)!['sound'] as { cues: Record<string, unknown> }).cues['done']).toBeDefined()
})

test('клавиша в поле ввода играет звук выбранного пресета', async ($, on) => {
  const seen = engine(on, { theme: 'glass-ocean', version: 5 })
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

test('быстрый набор не упирается в предел приложения и не сыплет ошибками в чат', async ($, on) => {
  const seen = engine(on, {
    theme: 'glass-neon',
    version: 5,
    settings: { sound: { typing: 'custom', custom: { key: { name: 'hit-marker.mp3', file: '/s/key.wav', mime: 'audio/wav' } } } },
  })
  let pending = 0
  let calls = 0
  let t = 1000
  // Как приложение: четыре звука звучат, пятый отклоняется.
  on('audio.play', () => {
    calls += 1

    if (pending >= 4) {
      throw new Error('$.audio.play: refused: 4 plays are going at once')
    }

    pending += 1

    return new Promise<never>(() => undefined)
  })
  on('fs.read', () => ({ value: { base64: toBase64(writeWav(tone(22050, 1))) } }))
  on('prompt.edit', (_, e) => ({ text: e.text + e.inputText, cursor: e.cursor + 1 }))
  on('clock.now', () => ({ value: (t += 120) }))
  on('clock.after', () => ({ value: undefined }))
  await start($)
  const before = seen.said.length
  const raise = ($ as unknown as { prompt: { edit: (e: unknown) => Promise<unknown> } }).prompt.edit

  for (let i = 0; i < 12; i += 1) {
    await raise({ origin: { kind: 'composer' }, key: { key: 'a' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'a' })
  }

  for (let i = 0; i < 5; i += 1) await Promise.resolve()
  expect(calls).toBe(12)
  expect(seen.said.slice(before).filter(x => x.includes('не сыгран') || x.includes('at once'))).toEqual([])
})

const CUSTOM_SEND = { sound: { custom: { send: { name: 'a.wav', file: '/home/me/send.wav', mime: 'audio/wav' } } } }
const submit = ($: Dollar) => {
  const raise = ($ as unknown as { prompt: { submit: (e: unknown) => Promise<unknown> } }).prompt.submit

  return raise({ text: 'привет', origin: { kind: 'composer' } })
}

for (const exitCode of [0, 1]) {
  test(`на Windows сигнал играет система (код ${exitCode})`, async ($, on) => {
    const seen = engine(on, { theme: 'default', version: 5, settings: CUSTOM_SEND })
    const argv: string[][] = []
    files(on, seen, new Map([['/home/me/send.wav', toBase64(writeWav(tone()))]]))
    on('prompt.submit', (_, e) => ({ text: e.text }))
    on('process.run', (_, e) => {
      argv.push((e as { argv: string[] }).argv)

      return { value: { exitCode, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
    await start($)
    await submit($)

    // Сигнал идёт своим чередом: даём ему доиграть.
    for (let i = 0; i < 200 && !(argv.length > 0 && (exitCode === 0 || seen.plays.length > 0)); i += 1) {
      await run($, '')
    }

    expect(argv.length).toBe(1)
    expect(argv[0]![0]).toContain('powershell.exe')
    expect(seen.writes.some(w => w.endsWith('send-cue.wav'))).toBe(true)
    // Система не смогла: звук играет приложение, как раньше.
    expect(seen.plays.length).toBe(exitCode === 0 ? 0 : 1)
  })
}
