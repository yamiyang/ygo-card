import type { LegacyConfig, RasterCanvas } from './painter-types.js'

export const configs: Record<'cn' | 'cnSimplify' | 'jp' | 'jpNotation' | 'en', LegacyConfig>
export function transType(data: Record<string, unknown>): Record<string, unknown>
export function variation(data: Record<string, unknown>): Record<string, unknown> | false
export function paintLegacy<Image>(
  canvas: RasterCanvas,
  values: Record<string, unknown>,
  files: Record<string, Image>,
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
    flashImg?: Image
  },
): void
