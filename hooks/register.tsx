import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Activity, CustomKind, CustomSound, Settings, Tab, ThemeId } from '../types'
import { importSound, playCue, playCustom } from './custom-sound'
import { GLASS, glassById, glassIndex, glassLook, glassScene } from './glass'
import { play } from './mixer'
import { AMBIENCES, DEFAULTS, normalize, SCHEMES, SHAPES, TYPING } from './settings'
import { starsBackdrop, starsLook } from './stars'

const PANE = 'theme-picker'
const STORE_THEME = 'theme'
const STORE_SETTINGS = 'settings'
const STORE_VERSION = 'version'
const VERSION = 5
const DEFAULT_THEME: ThemeId = 'glass-neon'

const current = atom({ plugin: 'theme-studio', key: 'current' } as const, DEFAULT_THEME)
const activity = atom({ plugin: 'theme-studio', key: 'activity' } as const, 'idle' as Activity)
const quiet = atom({ plugin: 'theme-studio', key: 'quiet' } as const, false)
const settings = atom({ plugin: 'theme-studio', key: 'settings' } as const, DEFAULTS)
const tab = atom({ plugin: 'theme-studio', key: 'tab' } as const, 'theme' as Tab)

// ─── Каталог ────────────────────────────────────────────────────────

type Kind = 'glass' | 'stars' | 'off'
type Card = { id: ThemeId; name: string; emoji: string; blurb: string; kind: Kind }

const THEMES: readonly Card[] = [
  ...GLASS.map(g => ({ id: g.id, name: g.name, emoji: g.emoji, blurb: g.blurb, kind: 'glass' as const })),
  { id: 'stars', name: 'Созвездие', emoji: '✨', blurb: 'Вращающееся облако звёзд со связями', kind: 'stars' },
]
const OFF: Card = { id: 'default', name: 'Без оформления', emoji: '⚪', blurb: 'Обычный вид приложения', kind: 'off' }
const ALL: readonly Card[] = [...THEMES, OFF]

const cardOf = (id: ThemeId): Card => ALL.find(c => c.id === id) ?? THEMES[0]!
const isThemeId = (v: unknown): v is ThemeId => ALL.some(c => c.id === v)
const kindOf = (id: ThemeId): Kind => cardOf(id).kind

const KINDS: readonly (readonly [CustomKind, string, string])[] = [
  ['send', 'Отправка', 'отправка'],
  ['done', 'Готово', 'готово'],
  ['ask', 'Вопрос', 'вопрос'],
  ['key', 'Печать', 'печать'],
]

// ─── Тема ───────────────────────────────────────────────────────────

/** Включает тему: цвета, живой фон, стиль сообщений и звук. Выбор запоминается. */
async function apply($: EngineInterface, id: ThemeId, announce: boolean): Promise<void> {
  if (id === 'default') {
    await $.theme.clear()
  } else {
    const s = await read($, settings)
    const g = glassById(id)
    const built = g !== undefined ? glassLook(g, s.sound) : starsLook(s.stars, s.sound)
    const unpainted = built.problems.find((l: string) => l.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }

    let lastError: unknown

    for (const variant of built.variants) {
      try {
        await $.theme.set(variant)
        lastError = undefined
        break
      } catch (error) {
        // Сборка не приняла часть темы: пробуем вариант попроще.
        lastError = error
        $.ui.log(String(error))
      }
    }

    if (lastError !== undefined) {
      $.ui.toast('Не удалось включить тему, подробности в логе')

      return
    }
  }

  await update($, current, () => id)
  await $.store.set(STORE_THEME, id)

  if (announce) {
    const t = cardOf(id)
    $.ui.toast(`${t.emoji} Тема «${t.name}» включена`)
  }
}

/** Меняет настройки и запоминает их. `look`: тему надо собрать заново (звук, цвета). */
async function change($: EngineInterface, fn: (s: Settings) => Settings, look: boolean): Promise<void> {
  await update($, settings, s => normalize(fn(s)))
  await $.store.set(STORE_SETTINGS, await read($, settings))

  if (look) {
    const id = await read($, current)

    if (id !== 'default') {
      await apply($, id, false)
    }
  }
}

const openPicker = ($: EngineInterface) => $.ui.open({ id: PANE, title: '🎨 Темы' })

const SHAPE_INDEX = (id: Settings['stars']['shape']) => Math.max(0, SHAPES.findIndex(x => x[0] === id))
const SCHEME_INDEX = (id: Settings['stars']['scheme']) => Math.max(0, SCHEMES.findIndex(x => x[0] === id))
const POS_VALUE = { left: -1, center: 0, right: 1 } as const

// ─── Звуки ──────────────────────────────────────────────────────────

/** Громкость как у темы: 50 на ползунке звучит как обычно. */
const gainOf = (v: number, all: number) => Math.sqrt(Math.max(0, v) / 50) * (all / 100)

const studio = (id: ThemeId) => id !== 'default'

/** Сессия идёт не на компьютере человека (облако): его файлы отсюда не видны. */
let remote = false
/** Сессия идёт на Windows: сигналы играет система, а не окно приложения. */
let windows = false

let lastKey = 0
let step = 0

const NAV = new Set(['up', 'down', 'left', 'right', 'home', 'end', 'pageup', 'pagedown', 'tab', 'escape', 'shift', 'ctrl', 'meta', 'alt'])

/** Звук клавиши. `kind`: обычная, пробел, стирание или Enter. */
async function keySound($: EngineInterface, s: Settings, kind: 'k' | 'sp' | 'bk' | 'en'): Promise<void> {
  const so = s.sound
  const gain = gainOf(so.key, so.all) * 1.2

  if (so.typing === 'off' || gain <= 0.01) {
    return
  }

  if (so.typing === 'custom' && so.custom.key !== undefined) {
    await playCustom($, so.custom.key, kind === 'en' ? gain * 1.15 : gain, 'key')

    return
  }

  const preset = so.typing === 'custom' ? 'wood' : so.typing
  step += 1
  const suffix =
    kind === 'sp' ? 'sp' : kind === 'en' ? 'en' : kind === 'bk' ? (preset === 'crystal' ? 'bk' : 'k0') : `k${step % (preset === 'crystal' ? 8 : 3)}`

  play($, { asset: `sounds/${preset}-${suffix}.wav` }, gain, 'key')
}

async function cueSound($: EngineInterface, s: Settings, kind: 'send' | 'done' | 'ask'): Promise<void> {
  const c = s.sound.custom[kind]

  if (c !== undefined) {
    const gain = gainOf(s.sound.cue, s.sound.all) * 1.6

    if (windows) {
      // Не ждём: система держит процесс, пока звук не доиграет.
      void playCue($, c, gain)
    } else {
      await playCustom($, c, gain)
    }
  }
}

// Притемнение, пока человек печатает: гаснет через две секунды тишины.
let quietUntil = 0
let quietTimer = false

async function hush($: EngineInterface, now: number): Promise<void> {
  quietUntil = now + 2200

  if (!(await read($, quiet))) {
    await update($, quiet, () => true)
  }

  if (quietTimer) {
    return
  }

  quietTimer = true
  const check = async () => {
    const t = await $.clock.now()

    if (t < quietUntil) {
      $.clock.after(quietUntil - t + 50, () => void check())

      return
    }

    quietTimer = false
    await update($, quiet, () => false)
  }
  $.clock.after(2300, () => void check())
}

async function setCustom($: EngineInterface, kind: CustomKind, raw: string): Promise<string> {
  const r = await importSound($, kind, raw)

  if (!r.ok) {
    $.ui.toast(r.why)

    return r.why
  }

  const sound: CustomSound = r.sound
  await change(
    $,
    s => ({
      ...s,
      sound: { ...s.sound, custom: { ...s.sound.custom, [kind]: sound }, typing: kind === 'key' ? 'custom' : s.sound.typing },
    }),
    kind !== 'key',
  )
  const label = KINDS.find(k => k[0] === kind)![1]
  const text = `🔊 ${label}: свой звук «${sound.name}»${r.note !== undefined ? `. ${r.note}` : ''}`
  $.ui.toast(text)
  await playCustom($, sound, 1)

  return text
}

async function resetCustom($: EngineInterface, kind: CustomKind): Promise<void> {
  await change(
    $,
    s => {
      const custom = { ...s.sound.custom }
      delete custom[kind]

      return { ...s, sound: { ...s.sound, custom, typing: kind === 'key' && s.sound.typing === 'custom' ? 'wood' : s.sound.typing } }
    },
    kind !== 'key',
  )
  $.ui.toast('Вернул стандартный звук')
}

// ─── Хуки ───────────────────────────────────────────────────────────

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'themes',
      description: 'Темы оформления: /themes, /themes glass-black, /themes off, /themes звук отправка <путь или ссылка>',
    })

    const machine = await $.session.machine().catch(() => undefined)
    remote = machine?.sysname === 'Linux'
    windows = machine?.sysname === 'Windows_NT'

    await update($, settings, () => normalize(undefined))
    const savedSettings = await $.store.get(STORE_SETTINGS)

    if (savedSettings !== undefined) {
      await update($, settings, () => normalize(savedSettings))
    }

    // Старые темы (Волшебница, Сияние и другие) убраны: их место занимает стекло.
    const saved = await $.store.get(STORE_THEME)

    if ((await $.store.get(STORE_VERSION)) !== VERSION) {
      await $.store.set(STORE_VERSION, VERSION)
    }

    await apply($, isThemeId(saved) ? saved : DEFAULT_THEME, false)

    return next(e)
  })

  on('command.run', { command: 'themes' }, async ($, e) => {
    const args = e.args.trim()
    const [first = '', second = ''] = args.split(/\s+/)
    const word = first.toLowerCase()

    if (args === '') {
      await openPicker($)

      return { text: 'Панель тем открыта 🎨' }
    }

    if (word === 'звук' || word === 'sound') {
      const kind = KINDS.find(k => k[0] === second.toLowerCase() || k[2] === second.toLowerCase())?.[0]
      const path = args.slice(args.indexOf(second) + second.length).trim()

      if (kind === undefined) {
        return { text: 'Так: /themes звук отправка|готово|вопрос|печать <путь к файлу или ссылка> (или «сброс»)' }
      }

      if (path === 'сброс' || path === 'reset' || path === '') {
        await resetCustom($, kind)

        return { text: 'Вернул стандартный звук' }
      }

      return { text: await setCustom($, kind, path) }
    }

    if (word === 'off' || word === 'выкл' || word === 'default') {
      await apply($, 'default', true)

      return { text: 'Оформление выключено. Включить снова: /themes' }
    }

    const hit = THEMES.find(t => t.id === word || t.name.toLowerCase() === args.toLowerCase())

    if (hit === undefined) {
      return { text: `Нет такой темы. Есть: ${THEMES.map(t => t.id).join(', ')}, off` }
    }

    await apply($, hit.id, true)

    return { text: `Тема «${hit.name}» включена ${hit.emoji}` }
  })

  // Что делает Claude: для капсулы над полем ввода, реакции фона и своих звуков.
  let prev: 'busy' | 'waiting' | 'idle' = 'idle'
  let doneTimer: { cancel: () => void } | undefined

  on('session.state', async ($, e, next) => {
    const result = await next(e)
    const was = prev
    prev = e.status

    if (e.status === was) {
      return result
    }

    doneTimer?.cancel()
    doneTimer = undefined
    const s = await read($, settings)

    if (e.status === 'busy') {
      await update($, activity, () => 'busy')
    } else if (e.status === 'waiting') {
      await update($, activity, () => 'waiting')
      await cueSound($, s, 'ask')
    } else if (was === 'busy') {
      await update($, activity, () => 'done')
      await cueSound($, s, 'done')
      doneTimer = $.clock.after(2600, () => {
        void update($, activity, a => (a === 'done' ? 'idle' : a))
      })
    } else {
      await update($, activity, () => 'idle')
    }

    return result
  })

  on('prompt.submit', async ($, e, next) => {
    const s = await read($, settings)

    if (studio(await read($, current))) {
      void keySound($, s, 'en')
    }

    void cueSound($, s, 'send')
    quietUntil = 0

    return next(e)
  }).catch(($, e, next) => next(e))

  on('prompt.edit', async ($, e, next) => {
    // Правка идёт своим чередом, звук догоняет её, не задерживая ввод.
    const result = next(e)
    const k = e.key?.key

    if (k === undefined || NAV.has(k) || (e.key?.ctrl ?? false) || (e.key?.meta ?? false)) {
      return result
    }

    const id = await read($, current)

    if (!studio(id)) {
      return result
    }

    const s = await read($, settings)
    const now = await $.clock.now()

    if (s.fx.focus) {
      await hush($, now)
    }

    if (now - lastKey >= 28) {
      lastKey = now
      const kind = k === ' ' || k === 'space' ? 'sp' : k === 'backspace' || k === 'delete' ? 'bk' : k === 'return' ? 'en' : 'k'
      await keySound($, s, kind)
    }

    return result
  }).catch(($, e, next) => next(e))

  // Живой фон. Двигает его видеокарта (шейдер), а Svg под ним неподвижный:
  // его видно только там, где шейдеров нет. Поэтому фон почти не ест память
  // и процессор, и не тормозит интерфейс.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const name = e.props.scene
    const g = glassById(name)

    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || (g === undefined && name !== 'stars')) {
      return next(e)
    }

    const els = $.ui.resolve(e)
    const { Svg } = els
    const s = await read($, settings)
    const gpu = e.surface === 'desktop' && 'Shader' in els
    const act = await read($, activity)
    const hushed = await read($, quiet)
    const mood = s.fx.react && act === 'busy' ? 1 : s.fx.focus && hushed ? -1 : 0

    if (g !== undefined) {
      const svg = <Svg source={glassScene(g, s.fx)} alt={`Живое стекло: ${g.name}`} />

      if (!gpu) {
        return svg
      }

      const { Shader } = els

      return (
        <Shader
          module="./glass-shader.ts"
          values={{
            theme: glassIndex(g.id),
            speed: s.fx.shift ? s.fx.speed : 0,
            ribbons: s.fx.ribbons ? 1 : 0,
            glare: s.fx.glare ? 1 : 0,
            grain: s.fx.grain ? 1 : 0,
            mood,
            ripple: s.fx.ripple ? 1 : 0,
          }}
        >
          {svg}
        </Shader>
      )
    }

    const st = s.stars
    const svg = <Svg source={starsBackdrop(st, !gpu)} alt="Созвездие: вращающееся облако звёзд" />

    if (!gpu) {
      return svg
    }

    const { Shader } = els

    return (
      <Shader
        module="./stars-shader.ts"
        values={{
          shape: SHAPE_INDEX(st.shape),
          scheme: SCHEME_INDEX(st.scheme),
          speed: st.rotate ? st.speed : 0,
          tilt: st.tilt,
          zoom: st.zoom,
          pos: POS_VALUE[st.pos],
          size: st.size,
          mood,
        }}
      >
        {svg}
      </Shader>
    )
  })

  // Над полем ввода: что делает Claude и кнопка «Темы».
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.surface === 'terminal') {
      return next(e)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const id = await read($, current)
    const act = await read($, activity)
    const t = cardOf(id)
    const status =
      act === 'busy' ? '✦ Claude пишет…' : act === 'done' ? '✓ Готово' : act === 'waiting' ? '● Ждёт твоего ответа' : ''

    return (
      <Box flexDirection="row" justifyContent="space-between" alignItems="center">
        <Text dimColor={act !== 'waiting'} bold={act === 'waiting'}>
          {status}
        </Text>
        <Button key="open-themes" dimColor onPress={() => openPicker($)}>
          {`🎨 Темы · ${t.emoji} ${t.name}`}
        </Button>
      </Box>
    )
  })

  // Панель: три вкладки, только кнопки и текст. Без картинок, чтобы она не
  // перестраивалась при прокрутке и не прыгала наверх.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const Input = 'Input' in els ? els.Input : undefined
    const id = await read($, current)
    const s = await read($, settings)
    const page = await read($, tab)
    const kind = kindOf(id)
    const now = cardOf(id)

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column" gap={0} padding={1}>
          <Text bold>{`${now.emoji} ${now.name}`}</Text>
          <Text dimColor>🎨 Темы</Text>
        </Box>
      )
    }

    const pick = <T extends string | number>(
      key: string,
      options: readonly (readonly [T, string])[],
      value: T,
      onPick: (v: T) => void,
    ) => (
      <Box key={key} flexDirection="row" flexWrap="wrap" gap={1}>
        {options.map(([v, label]) => (
          <Button key={`${key}-${v}`} label={label} variant={v === value ? 'primary' : undefined} onPress={() => onPick(v)} />
        ))}
      </Box>
    )

    const toggle = (key: string, label: string, isOn: boolean, onPress: () => void) => (
      <Button key={key} label={`${isOn ? '●' : '○'} ${label}`} variant={isOn ? 'primary' : undefined} onPress={onPress} />
    )

    const fx = (k: keyof Settings['fx'], label: string) =>
      toggle(`fx-${k}`, label, s.fx[k] === true, () => void change($, x => ({ ...x, fx: { ...x.fx, [k]: !x.fx[k] } }), false))

    const st = (k: 'rotate' | 'bgstars', label: string) =>
      toggle(`st-${k}`, label, s.stars[k], () => void change($, x => ({ ...x, stars: { ...x.stars, [k]: !x.stars[k] } }), false))

    const stars = <K extends 'speed' | 'size' | 'tilt' | 'zoom'>(k: K, label: string, options: readonly (readonly [number, string])[]) =>
      row(`row-${k}`, label, pick(`st-${k}`, options, s.stars[k], v => void change($, x => ({ ...x, stars: { ...x.stars, [k]: v } }), false)))

    const row = (key: string, label: string, body: unknown) => (
      <Box key={key} flexDirection="column" gap={0}>
        <Text dimColor>{label}</Text>
        {body as never}
      </Box>
    )

    const vol = (k: 'all' | 'amb' | 'key' | 'cue', label: string) => {
      const set = (d: number) =>
        void change($, x => ({ ...x, sound: { ...x.sound, [k]: Math.max(0, Math.min(100, x.sound[k] + d)) } }), k !== 'key')

      return (
        <Box key={`vol-${k}`} flexDirection="row" gap={1} alignItems="center">
          <Text>{`${label}: ${Math.round(s.sound[k])}%`}</Text>
          <Button key={`vol-${k}-down`} label="−" onPress={() => set(-5)} />
          <Button key={`vol-${k}-up`} label="+" onPress={() => set(5)} />
        </Box>
      )
    }

    const custom = (k: CustomKind, label: string) => {
      const c = s.sound.custom[k]

      return (
        <Box key={`custom-${k}`} flexDirection="column" gap={0}>
          <Box flexDirection="row" gap={1} alignItems="center">
            <Text>{`${label}: ${c !== undefined ? `свой · ${c.name}` : k === 'key' ? 'пресет печати' : 'стандартный'}`}</Text>
            {c !== undefined && <Button key={`custom-${k}-play`} label="▶" onPress={() => void playCustom($, c, 1)} />}
            {c !== undefined && <Button key={`custom-${k}-reset`} dimColor label="Сбросить" onPress={() => void resetCustom($, k)} />}
          </Box>
          {Input !== undefined && (
            <Input
              key={`custom-${k}-path`}
              placeholder={remote ? 'Ссылка на файл: https://…/звук.mp3' : 'Путь к файлу (C:\\Users\\Имя\\Music\\звук.mp3) или ссылка https://…'}
              submitLabel="загрузить"
              onSubmit={v => void setCustom($, k, v)}
            />
          )}
        </Box>
      )
    }

    const tabs = (
      <Box key="tabs" flexDirection="row" gap={1}>
        {(
          [
            ['theme', '🎨 Тема'],
            ['look', '🌌 Фон'],
            ['sound', '🔊 Звук'],
          ] as const
        ).map(([t, label]) => (
          <Button key={`tab-${t}`} label={label} variant={t === page ? 'primary' : undefined} onPress={() => void update($, tab, () => t)} />
        ))}
      </Box>
    )

    const themePage = (
      <Box key="page-theme" flexDirection="column" gap={1}>
        {THEMES.map(c => (
          <Button key={`theme-${c.id}`} label={c.name} variant={c.id === id ? 'primary' : undefined} onPress={() => apply($, c.id, true)}>
            <Box flexDirection="column" gap={0}>
              <Text bold>{`${c.emoji} ${c.name}${c.id === id ? '  ✓' : ''}`}</Text>
              <Text dimColor>{c.blurb}</Text>
            </Box>
          </Button>
        ))}
        {id === 'default' ? (
          <Text dimColor>Оформление выключено: выбери тему выше.</Text>
        ) : (
          <Button key="theme-off" dimColor label="Выключить оформление" onPress={() => apply($, 'default', true)} />
        )}
      </Box>
    )

    const glassPage = (
      <Box key="page-glass" flexDirection="column" gap={1}>
        <Text bold>Эффекты стекла</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {fx('shift', 'Переливание')}
          {fx('ribbons', 'Ленты')}
          {fx('glare', 'Блик')}
          {fx('grain', 'Зерно')}
        </Box>
        {s.fx.shift &&
          row(
            'row-speed',
            'Скорость переливания',
            pick('speed', [[0.5, '0.5×'], [1, '1×'], [1.8, '1.8×'], [2.5, '2.5×'], [3, '3×']] as const, s.fx.speed, v => void change($, x => ({ ...x, fx: { ...x.fx, speed: v } }), false)),
          )}
      </Box>
    )

    const starsPage = (
      <Box key="page-stars" flexDirection="column" gap={1}>
        <Text bold>Созвездие</Text>
        {row('row-shape', 'Форма', pick('shape', SHAPES, s.stars.shape, v => void change($, x => ({ ...x, stars: { ...x.stars, shape: v } }), false)))}
        {row(
          'row-scheme',
          'Цвета',
          pick(
            'scheme',
            SCHEMES.map(([v, label]) => [v, label] as const),
            s.stars.scheme,
            v => void change($, x => ({ ...x, stars: { ...x.stars, scheme: v } }), true),
          ),
        )}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {st('rotate', 'Вращение')}
          {st('bgstars', 'Звёзды фона')}
        </Box>
        {s.stars.rotate && stars('speed', 'Скорость вращения', [[0.5, '0.5×'], [1, '1×'], [1.5, '1.5×'], [2, '2×'], [3, '3×']])}
        {stars('size', 'Размер звёзд', [[0.7, 'Мелкие'], [1, 'Обычные'], [1.4, 'Крупные'], [2, 'Огромные']])}
        {stars('tilt', 'Наклон', [[-30, 'Снизу'], [8, 'Сбоку'], [18, 'Чуть сверху'], [35, 'Сверху'], [60, 'Почти сверху']])}
        {stars('zoom', 'Масштаб', [[0.7, '70%'], [0.85, '85%'], [1, '100%'], [1.2, '120%'], [1.5, '150%']])}
        {row('row-pos', 'Положение', pick('pos', [['left', 'Слева'], ['center', 'Центр'], ['right', 'Справа']] as const, s.stars.pos, v => void change($, x => ({ ...x, stars: { ...x.stars, pos: v } }), false)))}
      </Box>
    )

    const lookPage =
      kind === 'off' ? (
        <Text key="page-off" dimColor>
          Оформление выключено. Выбери тему на вкладке «Тема».
        </Text>
      ) : (
        <Box key="page-look" flexDirection="column" gap={1}>
          {kind === 'glass' ? glassPage : starsPage}
          <Text bold>Живой фон</Text>
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            {kind === 'glass' && fx('ripple', 'Волна по клику')}
            {fx('react', 'Свечение, пока Claude пишет')}
            {fx('focus', 'Затемнение при наборе')}
          </Box>
        </Box>
      )

    const soundPage = (
      <Box key="page-sound" flexDirection="column" gap={1}>
        <Box flexDirection="row" flexWrap="wrap" gap={2}>
          {vol('all', 'Общая')}
          {vol('amb', 'Фон')}
          {vol('key', 'Печать')}
          {vol('cue', 'Сигналы')}
        </Box>
        {row('row-amb', 'Фоновая музыка', pick('amb', AMBIENCES, s.sound.ambience, v => void change($, x => ({ ...x, sound: { ...x.sound, ambience: v } }), true)))}
        {row('row-typing', 'Звук печати', pick('typing', TYPING, s.sound.typing, v => void change($, x => ({ ...x, sound: { ...x.sound, typing: v } }), false)))}
        <Text bold>Свои звуки</Text>
        <Text dimColor>
          {remote
            ? 'Эта сессия работает в облаке и не видит файлы на твоём компьютере: вставь прямую ссылку на звук или загрузи его из обычной сессии на ПК.'
            : 'Вставь путь к файлу или ссылку и нажми Enter. MP3, WAV, OGG, M4A, FLAC: мод сам переведёт в нужный вид и обрежет до 6 секунд (печать до 1).'}
        </Text>
        {Input === undefined && <Text dimColor>Команда: /themes звук отправка путь-или-ссылка («сброс» вернёт стандартный).</Text>}
        {KINDS.map(([k, label]) => custom(k, label))}
        <Text dimColor>Фон и сигналы темы включаются кнопкой динамика в заголовке сессии. Всё запоминается.</Text>
      </Box>
    )

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        {tabs}
        {page === 'theme' ? themePage : page === 'look' ? lookPage : soundPage}
      </Box>
    )
  })
}
