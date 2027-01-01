export interface LegacyConfig {
  fonts: Record<string, { name: string; type: string }>
  style: {
    fontMap: Record<string, string>
    name: { font: string; fontSize: number; position: [number, number]; maxWidth: number }
    holo: { position: [number, number]; size: [number, number] }
  }
}

export interface RasterCanvas {
  width: number
  height: number
  getContext(kind: '2d'): unknown
}
