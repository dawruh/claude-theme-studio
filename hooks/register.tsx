import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Activity, ClassicId, CustomKind, CustomSound, Settings, ThemeId } from '../types'
import { importSound, playCustom } from './custom-sound'
import { GLASS, glassById, glassLook, glassPreview, glassScene } from './glass'
import { SCENES } from './scenes'
import { AMBIENCES, DEFAULTS, normalize, SCHEMES, SHAPES, TYPING } from './settings'
import { schemeColors, starsLook, starsPreview, starsScene } from './stars'
import { buildLook, CLASSIC } from './themes'

const PANE = 'theme-picker'
const STORE_THEME = 'theme'
const STORE_SETTINGS = 'settings'
const STORE_VERSION = 'version'
const VERSION = 4
const DEFAULT_THEME: ThemeId = 'glass-neon'

const current = atom({ plugin: 'theme-studio', key: 'current' } as const, DEFAULT_THEME)
const activity = atom({ plugin: 'theme-studio', key: 'activity' } as const, 'idle' as Activity)
const quiet = atom({ plugin: 'theme-studio', key: 'quiet' } as const, false)
const settings = atom({ plugin: 'theme-studio', key: 'settings' } as const, DEFAULTS)

// ─── Каталог ────────────────────────────────────────────────────────

type Kind = 'glass' | 'stars' | 'classic'
type Card = { id: ThemeId; name: string; emoji: string; blurb: string; kind: Kind }

const MAIN: readonly Card[] = [
  ...GLASS.map(g => ({ id: g.id, name: g.name, emoji: g.emoji, blurb: g.blurb, kind: 'glass' as const })),
  { id: 'stars', name: 'Созвездие', emoji: '✨', blurb: 'Вращающееся облако звёзд со связями', kind: 'stars' },
]
const OTHER: readonly Card[] = CLASSIC.map(c => ({ ...c, kind: 'classic' as const }))
const ALL: readonly Card[] = [...MAIN, ...OTHER]

const cardOf = (id: ThemeId): Card => ALL.find(c => c.id === id) ?? MAIN[0]!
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
    const kind = kindOf(id)
    const g = glassById(id)
    const built =
      kind === 'glass' && g !== undefined
        ? glassLook(g, s.sound)
        : kind === 'stars'
          ? starsLook(s.stars, s.sound)
          : buildLook(id as ClassicId)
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

    if (id !== 'default' && kindOf(id) !== 'classic') {
      await apply($, id, false)
    }
  }
}

const openPicker = ($: EngineInterface) => $.ui.open({ id: PANE, title: '🎨 Темы' })

// ─── Звуки ──────────────────────────────────────────────────────────

/** Громкость как у темы: 50 на ползунке звучит как обычно. */
const gainOf = (v: number, all: number) => Math.sqrt(Math.max(0, v) / 50) * (all / 100)

const studio = (id: ThemeId) => id !== 'default' && kindOf(id) !== 'classic'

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
    await playCustom($, so.custom.key, kind === 'en' ? gain * 1.15 : gain)

    return
  }

  const preset = so.typing === 'custom' ? 'wood' : so.typing
  step += 1
  const suffix =
    kind === 'sp' ? 'sp' : kind === 'en' ? 'en' : kind === 'bk' ? (preset === 'crystal' ? 'bk' : 'k0') : `k${step % (preset === 'crystal' ? 8 : 3)}`

  void $.audio.play({ asset: `sounds/${preset}-${suffix}.wav` }, { gain: Math.min(4, gain) }).catch(() => undefined)
}

async function cueSound($: EngineInterface, s: Settings, kind: 'send' | 'done' | 'ask'): Promise<void> {
  const c = s.sound.custom[kind]

  if (c !== undefined) {
    await playCustom($, c, gainOf(s.sound.cue, s.sound.all) * 1.6)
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

const hex3 = (h: string): [number, number, number] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'themes',
      description: 'Темы оформления: /themes, /themes glass-black, /themes звук отправка C:\\путь\\файл.mp3',
    })

    await update($, settings, () => normalize(undefined))
    const savedSettings = await $.store.get(STORE_SETTINGS)

    if (savedSettings !== undefined) {
      await update($, settings, () => normalize(savedSettings))
    }

    // Один раз после обновления: «Живое стекло» становится темой по умолчанию.
    const version = await $.store.get(STORE_VERSION)
    let saved = await $.store.get(STORE_THEME)

    if (version !== VERSION) {
      if (!isThemeId(saved) || kindOf(saved) === 'classic') {
        saved = DEFAULT_THEME
      }

      await $.store.set(STORE_VERSION, VERSION)
    }

    await apply($, isThemeId(saved) ? saved : DEFAULT_THEME, false)

    return next(e)
  })

  on('command.run', { command: 'themes' }, async ($, e) => {
    const args = e.args.trim()
    const [first = '', second = '', ...rest] = args.split(/\s+/)
    const word = first.toLowerCase()

    if (args === '') {
      await openPicker($)

      return { text: 'Панель тем открыта 🎨' }
    }

    if (word === 'звук' || word === 'sound') {
      const kind = KINDS.find(k => k[0] === second.toLowerCase() || k[2] === second.toLowerCase())?.[0]
      const path = args.slice(args.indexOf(second) + second.length).trim()

      if (kind === undefined) {
        return { text: 'Так: /themes звук отправка|готово|вопрос|печать C:\\путь\\файл.mp3 (или «сброс»)' }
      }

      if (path === 'сброс' || path === 'reset' || (path === '' && rest.length === 0)) {
        await resetCustom($, kind)

        return { text: 'Вернул стандартный звук' }
      }

      return { text: await setCustom($, kind, path) }
    }

    const hit = ALL.find(t => t.id === word || t.name.toLowerCase() === args.toLowerCase())

    if (hit === undefined) {
      return { text: `Нет такой темы. Есть: ${ALL.map(t => t.id).join(', ')}` }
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

  // Живой фон темы.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const name = e.props.scene

    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }

    const els = $.ui.resolve(e)
    const { Svg } = els
    const classic = SCENES[name]

    if (classic !== undefined) {
      const t = ALL.find(x => x.id === name)
      const alt = `Живой фон: ${t?.name ?? name}`

      if (e.surface === 'desktop' && name === 'magic' && 'Shader' in els) {
        // Волшебница: поверх сцены шейдер со шлейфом за курсором и вспышками по клику.
        const { Shader } = els

        return (
          <Shader module="./magic-shader.ts">
            <Svg source={classic} alt={alt} isInteractive />
          </Shader>
        )
      }

      return <Svg source={classic} alt={alt} isInteractive />
    }

    const g = glassById(name)

    if (g === undefined && name !== 'stars') {
      return next(e)
    }

    const s = await read($, settings)
    const source = g !== undefined ? glassScene(g, s.fx) : starsScene(s.stars)
    const alt = g !== undefined ? `Живое стекло: ${g.name}` : 'Созвездие: вращающееся облако звёзд'

    if (e.surface !== 'desktop' || !('Shader' in els)) {
      return <Svg source={source} alt={alt} isInteractive />
    }

    const { Shader } = els
    const act = await read($, activity)
    const hushed = await read($, quiet)
    const [r, gg, b] = hex3(g !== undefined ? g.acc[0] : schemeColors(s.stars.scheme)[0])

    return (
      <Shader
        module="./glass-shader.ts"
        values={{
          busy: s.fx.react && act === 'busy' ? 1 : 0,
          dim: s.fx.focus && hushed ? 1 : 0,
          ripple: s.fx.ripple ? 1 : 0,
          r,
          g: gg,
          b,
        }}
      >
        <Svg source={source} alt={alt} isInteractive />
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

  // Панель: темы, эффекты, созвездие и звук.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const Svg = 'Svg' in els ? els.Svg : undefined
    const Input = 'Input' in els ? els.Input : undefined
    const id = await read($, current)
    const s = await read($, settings)
    const kind = kindOf(id)

    const pick = <T extends string | number>(
      key: string,
      options: readonly (readonly [T, string])[],
      value: T,
      onPick: (v: T) => void,
    ) => (
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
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

    const st = (k: 'rotate' | 'bgstars' | 'links' | 'glow', label: string) =>
      toggle(`st-${k}`, label, s.stars[k], () => void change($, x => ({ ...x, stars: { ...x.stars, [k]: !x.stars[k] } }), false))

    const row = (label: string, body: unknown) => (
      <Box flexDirection="column" gap={0}>
        <Text dimColor>{label}</Text>
        {body as never}
      </Box>
    )

    const vol = (k: 'all' | 'amb' | 'key' | 'cue', label: string) => {
      const set = (d: number) => void change($, x => ({ ...x, sound: { ...x.sound, [k]: Math.max(0, Math.min(100, x.sound[k] + d)) } }), k !== 'key')

      return (
        <Box key={`vol-${k}`} flexDirection="row" gap={1} alignItems="center">
          <Text>{`${label}: ${Math.round(s.sound[k])}%`}</Text>
          <Button key={`vol-${k}-down`} label="−" onPress={() => set(-5)} />
          <Button key={`vol-${k}-up`} label="+" onPress={() => set(5)} />
        </Box>
      )
    }

    const card = (c: Card) => {
      const active = c.id === id
      const g = glassById(c.id)
      const preview = g !== undefined ? glassPreview(g) : starsPreview(s.stars)

      return (
        <Button key={`theme-${c.id}`} label={c.name} variant={active ? 'primary' : undefined} onPress={() => apply($, c.id, true)}>
          <Box flexDirection="column" gap={0} width={26} padding={1} borderStyle={active ? 'round' : undefined}>
            {Svg !== undefined && <Svg source={preview} alt={`Превью: ${c.name}`} width={200} height={112} />}
            <Text bold>{`${c.emoji} ${c.name}${active ? '  ✓' : ''}`}</Text>
            <Text dimColor>{c.blurb}</Text>
          </Box>
        </Button>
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
              placeholder="Путь к mp3 или wav, например C:\Users\Имя\Music\звук.mp3"
              submitLabel="загрузить"
              onSubmit={v => void setCustom($, k, v)}
            />
          )}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        <Text bold>Живое стекло</Text>
        {Svg === undefined && <Text dimColor>Темы рисуются только в десктопном и мобильном приложении.</Text>}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {MAIN.map(card)}
        </Box>

        <Text bold>Другие темы</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {OTHER.map(c => (
            <Button key={`theme-${c.id}`} label={`${c.emoji} ${c.name}`} variant={c.id === id ? 'primary' : undefined} onPress={() => apply($, c.id, true)} />
          ))}
        </Box>

        {kind === 'glass' && (
          <Box flexDirection="column" gap={1}>
            <Text bold>Эффекты стекла</Text>
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              {fx('shift', 'Переливание')}
              {fx('ribbons', 'Ленты')}
              {fx('glare', 'Блик')}
              {fx('grain', 'Зерно')}
            </Box>
            {s.fx.shift &&
              row(
                'Скорость переливания',
                pick('speed', [[0.5, '0.5×'], [1, '1×'], [1.8, '1.8×'], [2.5, '2.5×'], [3, '3×']] as const, s.fx.speed, v => void change($, x => ({ ...x, fx: { ...x.fx, speed: v } }), false)),
              )}
          </Box>
        )}

        {kind === 'stars' && (
          <Box flexDirection="column" gap={1}>
            <Text bold>Созвездие</Text>
            {row('Форма', pick('shape', SHAPES, s.stars.shape, v => void change($, x => ({ ...x, stars: { ...x.stars, shape: v } }), false)))}
            {row(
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
              {st('links', 'Связи')}
              {st('glow', 'Свечение')}
            </Box>
            {row('Скорость вращения', pick('sspeed', [[0.5, '0.5×'], [1, '1×'], [1.5, '1.5×'], [2, '2×'], [3, '3×']] as const, s.stars.speed, v => void change($, x => ({ ...x, stars: { ...x.stars, speed: v } }), false)))}
            {row('Размер звёзд', pick('size', [[0.7, 'Мелкие'], [1, 'Обычные'], [1.4, 'Крупные'], [2, 'Огромные']] as const, s.stars.size, v => void change($, x => ({ ...x, stars: { ...x.stars, size: v } }), false)))}
            {row('Частиц', pick('count', [[300, '300'], [500, '500'], [700, '700'], [1000, '1000'], [1400, '1400']] as const, s.stars.count, v => void change($, x => ({ ...x, stars: { ...x.stars, count: v } }), false)))}
            {row('Наклон', pick('tilt', [[-30, 'Снизу'], [8, 'Сбоку'], [18, 'Чуть сверху'], [35, 'Сверху'], [60, 'Почти сверху']] as const, s.stars.tilt, v => void change($, x => ({ ...x, stars: { ...x.stars, tilt: v } }), false)))}
            {row('Масштаб', pick('zoom', [[0.7, '70%'], [0.85, '85%'], [1, '100%'], [1.2, '120%'], [1.5, '150%']] as const, s.stars.zoom, v => void change($, x => ({ ...x, stars: { ...x.stars, zoom: v } }), false)))}
            {row('Положение', pick('pos', [['left', 'Слева'], ['center', 'Центр'], ['right', 'Справа']] as const, s.stars.pos, v => void change($, x => ({ ...x, stars: { ...x.stars, pos: v } }), false)))}
          </Box>
        )}

        {kind !== 'classic' && id !== 'default' && (
          <Box flexDirection="column" gap={1}>
            <Text bold>Живой фон</Text>
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              {fx('ripple', 'Волна по клику')}
              {fx('react', 'Реакция на Claude')}
              {fx('focus', 'Затемнение при наборе')}
            </Box>
          </Box>
        )}

        <Text bold>🔊 Звук</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={2}>
          {vol('all', 'Общая')}
          {vol('amb', 'Фон')}
          {vol('key', 'Печать')}
          {vol('cue', 'Сигналы')}
        </Box>
        {row('Фоновая музыка', pick('amb', AMBIENCES, s.sound.ambience, v => void change($, x => ({ ...x, sound: { ...x.sound, ambience: v } }), true)))}
        {row('Звук печати', pick('typing', TYPING, s.sound.typing, v => void change($, x => ({ ...x, sound: { ...x.sound, typing: v } }), false)))}

        <Text bold>Свои звуки</Text>
        <Text dimColor>
          {Input !== undefined
            ? 'Вставь путь к файлу и нажми Enter. Стандартный звук останется: вернуть его можно кнопкой «Сбросить».'
            : 'Команда: /themes звук отправка C:\\путь\\файл.mp3 (готово, вопрос, печать; «сброс» вернёт стандартный).'}
        </Text>
        {KINDS.map(([k, label]) => custom(k, label))}
        <Text dimColor>
          WAV до 1 МБ играет сразу. MP3 и другие форматы мод переводит в WAV через ffmpeg (winget install ffmpeg).
        </Text>
        <Text dimColor>Фон и сигналы темы включаются кнопкой динамика в заголовке сессии. Всё запоминается.</Text>
      </Box>
    )
  })
}
