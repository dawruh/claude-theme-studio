export type ThemeId = 'magic' | 'aurora' | 'synthwave' | 'ocean' | 'cosmos' | 'sakura' | 'default'

declare module 'claude-code' {
  interface PluginState {
    'theme-studio': { current: ThemeId }
  }
}
