export interface LegacyConfig {
  fonts: Record<string, { name: string; type: string }>
  style: {
    fontMap: Record<string, string>
    name: { font: string; fontSize: number; position: [number, number]; maxWidth: number }
    holo: { position: [number, number]; size: [number, number] }
  }
}

export const configs: Record<'cn' | 'cnSimplify' | 'jp' | 'jpNotation' | 'en', LegacyConfig>
export function transType(data: Record<string, unknown>): Record<string, unknown>
export function variation(data: Record<string, unknown>): Record<string, unknown> | false
export function paintLegacy(
  canvas: HTMLCanvasElement,
  values: Record<string, unknown>,
  files: Record<string, HTMLImageElement>,
  options: {
    config: LegacyConfig
    lang: string
    holo: boolean
    passwordSwitch: boolean
    cardbagSwitch: boolean
    color?: string
    outlineColor?: string
    outlineWidth?: number
    flash: number
    flashImg?: HTMLImageElement
  },
): void
