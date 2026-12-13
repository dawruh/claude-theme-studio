import { expect, test } from 'claude-code/testing'

const IDS = ['aurora', 'synthwave', 'ocean', 'cosmos', 'sakura'] as const

for (const id of IDS) {
  test(`тема ${id} ставится целиком, со звуком и стилем`, async ($, on) => {
    const sets: Record<string, unknown>[] = []
    on('command.register', () => ({ value: { command: 'themes' } }))
    on('theme.set', (_, e) => {
      sets.push(e as Record<string, unknown>)

      return { value: { isDrawn: true, requestId: 'backdrop' } }
    })
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('store.get', () => ({ value: undefined }))
    on('store.set', () => ({ value: undefined }))
    on('state.set', (_, e) => ({ value: { version: 1 } }))
    on('ui.toast', () => ({ value: undefined }))
    on('ui.log', () => ({ value: undefined }))
    on('command.run', () => ({ text: '' }))

    await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
    await $.command.run({ command: 'themes', args: id })

    const last = sets.at(-1)!
    expect(last['sound']).toBeDefined()
    expect(last['style']).toBeDefined()
    expect((last['backdrop'] as { scene: string }).scene).toBe(id)
  })
}
