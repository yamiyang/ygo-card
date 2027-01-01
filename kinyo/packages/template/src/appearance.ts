import { component, type Theme } from '@kinyo/ui'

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

type CardBounds = { x: number; y: number; width: number; height: number }

export const PreviewBackdrop = component<{ card?: CardBounds }>('canvas', () =>
  ({ ctx, width, height, props }) => {
    ctx.fillStyle = editorPalette.accent
    ctx.fillRect(0, 0, width, height)

    const horizon = height * 0.54
    const floor = height - horizon
    const gradient = ctx.createLinearGradient(0, horizon, 0, height)
    gradient.addColorStop(0, '#ffffff00')
    gradient.addColorStop(1, '#a8baff65')
    ctx.strokeStyle = gradient
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let column = -16; column <= 16; column++) {
      const offset = column * Math.max(45, width / 14)
      ctx.moveTo(width / 2 + offset * 0.12, horizon)
      ctx.lineTo(width / 2 + offset, height)
    }
    for (let row = 0; row <= 10; row++) {
      const y = horizon + floor * (row / 10) ** 2.3
      ctx.moveTo(0, Math.round(y) + 0.5)
      ctx.lineTo(width, Math.round(y) + 0.5)
    }
    ctx.stroke()

    if (props.card) {
      const { x, y, width: w, height: h } = props.card
      ctx.save()
      ctx.fillStyle = '#102ba9'
      ctx.shadowColor = '#080e4d70'
      ctx.shadowBlur = Math.min(36, width / 16)
      ctx.shadowOffsetY = 13
      ctx.fillRect(x, y, w, h)
      ctx.restore()
    }
  },
)
