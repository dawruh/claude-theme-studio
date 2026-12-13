import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ThemeId } from '../types'
import { SCENES } from './scenes'
import { THEMES, buildLook, isThemeId } from './themes'

const PANE = 'theme-picker'
const STORE_KEY = 'theme'
const DEFAULT_THEME: ThemeId = 'magic'

const current = atom({ plugin: 'theme-studio', key: 'current' } as const, DEFAULT_THEME)

/** Включает тему: цвета, живой фон, стиль сообщений. Запоминает выбор между сессиями. */
async function apply($: EngineInterface, id: ThemeId, announce: boolean): Promise<void> {
  if (id === 'default') {
    await $.theme.clear()
  } else {
    const built = buildLook(id)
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
  await $.store.set(STORE_KEY, id)

  if (announce) {
    const t = THEMES.find(x => x.id === id)!
    $.ui.toast(`${t.emoji} Тема «${t.name}» включена`)
  }
}

const openPicker = ($: EngineInterface) => $.ui.open({ id: PANE, title: '🎨 Темы' })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'themes',
      description: 'Выбрать тему оформления (можно сразу: /themes cosmos)',
    })
    const saved = await $.store.get(STORE_KEY)
    await apply($, isThemeId(saved) ? saved : DEFAULT_THEME, false)

    return next(e)
  })

  on('command.run', { command: 'themes' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === '') {
      await openPicker($)

      return { text: 'Панель тем открыта 🎨' }
    }

    const hit = THEMES.find(t => t.id === arg || t.name.toLowerCase() === arg)

    if (hit === undefined) {
      return { text: `Нет такой темы. Есть: ${THEMES.map(t => t.id).join(', ')}` }
    }

    await apply($, hit.id, true)

    return { text: `Тема «${hit.name}» включена ${hit.emoji}` }
  })

  // Живой фон темы.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const scene = SCENES[e.props.scene]

    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || scene === undefined) {
      return next(e)
    }

    const t = THEMES.find(x => x.id === e.props.scene)
    const alt = `Живой фон: ${t?.name ?? e.props.scene}`

    if (e.surface === 'desktop' && e.props.scene === 'magic') {
      // Волшебница: поверх сцены шейдер со шлейфом за курсором и вспышками по клику.
      const { Shader, Svg } = $.ui.resolve(e)

      return (
        <Shader module="./magic-shader.ts">
          <Svg source={scene} alt={alt} isInteractive />
        </Shader>
      )
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={scene} alt={alt} isInteractive />
  })

  // Отдельная кнопка «Темы» над полем ввода.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.surface === 'terminal') {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)
    const id = await read($, current)
    const t = THEMES.find(x => x.id === id) ?? THEMES[0]!

    return (
      <Box justifyContent="flex-end">
        <Button key="open-themes" dimColor onPress={() => openPicker($)}>
          {`🎨 Темы · ${t.emoji} ${t.name}`}
        </Button>
      </Box>
    )
  })

  // Панель выбора тем: карточки с живым превью.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button } = els
    const Svg = 'Svg' in els ? els.Svg : undefined
    const id = await read($, current)
    const canDraw = Svg !== undefined

    return (
      <Box flexDirection="column" gap={1} padding={1}>
        <Text bold>Выбери тему оформления</Text>
        {!canDraw && <Text dimColor>Темы рисуются только в десктопном и мобильном приложении.</Text>}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {THEMES.map(t => {
            const active = t.id === id
            const scene = SCENES[t.id]

            return (
              <Button
                key={`theme-${t.id}`}
                label={t.name}
                variant={active ? 'primary' : undefined}
                onPress={() => apply($, t.id, true)}
              >
                <Box flexDirection="column" gap={0} width={26} padding={1} borderStyle={active ? 'round' : undefined}>
                  {Svg !== undefined && scene !== undefined && <Svg source={scene} alt={`Превью: ${t.name}`} width={200} height={112} />}
                  <Text bold>{`${t.emoji} ${t.name}${active ? '  ✓' : ''}`}</Text>
                  <Text dimColor>{t.blurb}</Text>
                </Box>
              </Button>
            )
          })}
        </Box>
        <Text dimColor>🔊 У каждой темы свой звук: включи его кнопкой динамика в заголовке сессии.</Text>
        <Text dimColor>Подсказка: /themes cosmos — сменить тему без панели. Выбор запоминается.</Text>
      </Box>
    )
  })
}
