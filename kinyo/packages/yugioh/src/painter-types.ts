type Point = readonly [number, number]
type Rectangle = readonly [number, number, number, number]

export interface CaptionLayout {
  font: string
  fontSize: number
  position: Point
  maxWidth: number
}

export interface ParagraphLayout extends CaptionLayout {
  lineHeight: number
  maxLines: number
  style?: string
}

interface StampLayout {
  position: Point
  size: Point
}

export interface CardLayout {
  size: Point
  artwork: { position: Rectangle; pendulumPosition: Rectangle }
  attribute: { position: Rectangle; size: Point }
  level: StampLayout & { distance: number }
  line: { position: Point; width: number; lineWidth: number }
  attack: CaptionLayout & { label: string; labelPosition: Point }
  defense: CaptionLayout & { label: string; labelPosition: Point; linkLabel: string; linkLabelPosition: Point; linkFontSize: number }
  pendulumScale: { font: string; fontSize: number; left: Point; right: Point }
  linkArrows: { center: Point; arrow1: StampLayout; arrow2: StampLayout }
  setCode: { font: string; fontSize: number; position: Point; linkPosition: Point; pendulumPosition: Point }
  password: Omit<CaptionLayout, 'maxWidth'>
  holo: StampLayout
  title: CaptionLayout
  monsterRules: ParagraphLayout & {
    pendulumFontSize: number
    pendulumPosition: Point
    pendulumLineHeight: number
    pendulumMaxLines: number
    pendulumMaxWidth: number
  }
  spellRules: ParagraphLayout
  race: CaptionLayout & { fontWeight?: string }
  type: Omit<CaptionLayout, 'maxWidth'> & { icon: Point; iconSize: Point }
  copyright: Omit<CaptionLayout, 'maxWidth'>
  fontMap: Record<string, string>
}

export interface CardLabels {
  race: Record<string, string>
  type: Record<string, string>
  brackets: readonly [string, string]
  spell: string
  trap?: string
}


export interface CardProfile {
  fonts: Record<string, string>
  style: CardLayout
  labels: CardLabels
}

export interface RasterCanvas {
  width: number
  height: number
  getContext(kind: '2d'): unknown
}

/** Canvas operations shared by native Canvas and browsers. */
export type CardContext<Image> = Pick<CanvasRenderingContext2D,
  'font' | 'textBaseline' | 'textAlign' | 'fillStyle' | 'strokeStyle' | 'lineWidth' |
  'globalAlpha' | 'save' | 'restore' | 'beginPath' | 'moveTo' | 'lineTo' | 'stroke' |
  'translate' | 'rotate' | 'fillText' | 'strokeText' | 'measureText'
> & { drawImage(image: Image, ...coordinates: number[]): void }

export type CardImages<Image> = Partial<Record<
  'frame' | 'artwork' | 'foil' | 'attribute' | 'level' | 'icon' | 'holo' |
  'arrow1_0' | 'arrow1_1' | 'arrow2_0' | 'arrow2_1',
  Image
>>
