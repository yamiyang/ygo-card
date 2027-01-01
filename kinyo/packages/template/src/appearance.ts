import type { Theme } from '@kinyo/ui'

export const editorPalette = {
  background: '#f5f5f2',
  surface: '#ffffff',
  text: '#101010',
  muted: '#696d75',
  border: '#dedfe3',
  accent: '#163fff',
  selected: '#dee6ff',
} as const

export const editorTheme: Theme = {
  appearance: 'web',
  surface: editorPalette.surface,
  accent: editorPalette.accent,
  hover: '#102cc5',
  soft: editorPalette.selected,
  muted: editorPalette.muted,
  text: editorPalette.text,
  border: '#ced1d8',
  font: '450 14pr -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif',
}
