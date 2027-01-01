import type { CardContext, CardLayout, ParagraphLayout } from './painter-types.js'

type Metrics = Pick<CardContext<never>, 'measureText' | 'font'>

const leadingPunctuation = /[\u0000-\u00ff\uff00-\uffff。，：【】「」]/u

export function resolveFont(layout: CardLayout, key: string) {
  return layout.fontMap[key] || key
}

function fitParagraphs(
  ctx: Metrics, text: string, fontSize: number, font: string, maxLines: number, width: number,
) {
  ctx.font = `${fontSize}px ${font}`
  const paragraphs = text.split('\n')
  while (paragraphs.length > maxLines) paragraphs[maxLines - 1] += paragraphs.pop()!

  const widths = paragraphs.map(paragraph => ctx.measureText(paragraph).width)
  let scale = 1
  while (scale > 0 && widths.reduce((lines, next) => lines + Math.ceil(scale * next / width), 0) > maxLines) {
    scale -= 0.01
  }

  return paragraphs.map((text, i) => {
    const length = scale * widths[i]
    return { text, maximum: Math.max(scale * width, length / Math.ceil(length / width)), scale }
  })
}

function wrapCharacters(ctx: Metrics, text: string, maximum: number, scale: number) {
  const lines: string[] = []
  let line = ''
  for (const char of text) {
    if (line === '' && lines.length > 0 && leadingPunctuation.test(char)) {
      lines[lines.length - 1] += char
      continue
    }
    line += char
    if (scale * ctx.measureText(line).width >= maximum) {
      lines.push(line)
      line = ''
    }
  }
  if (line) lines.push(line)
  return lines
}

function wrapWords(ctx: Metrics, text: string, maximum: number, scale: number) {
  const lines: string[] = []
  let line: string[] = []
  for (const word of text.split(' ')) {
    line.push(word)
    const lineWidth = scale * ctx.measureText(line.join(' ')).width
    if (lineWidth >= maximum) {
      // The original word-break threshold uses the unscaled width of the last word.
      if (lineWidth - maximum > ctx.measureText(' ' + word).width / 2) {
        line.pop()
        lines.push(line.join(' '))
        line = [word]
      } else {
        lines.push(line.join(' '))
        line = []
      }
    }
  }
  if (line.length) lines.push(line.join(' '))
  return lines
}

export function paintParagraph<Image>(
  ctx: CardContext<Image>, text: string, style: ParagraphLayout, layout: CardLayout, scale: number,
  english: boolean, measurementFont = resolveFont(layout, style.font),
) {
  const wrap = english ? wrapWords : wrapCharacters
  const paragraphs = text
    ? fitParagraphs(ctx, text, style.fontSize, measurementFont, style.maxLines, style.maxWidth)
    : []
  // Measure with the design size first, then draw with the output size.
  const lines = paragraphs.flatMap(({ text, maximum, scale }) => wrap(ctx, text, maximum, scale))
  const [x, y] = style.position
  ctx.fillStyle = '#000'
  ctx.font = `${style.style ? style.style + ' ' : ''}${style.fontSize * scale}px ${resolveFont(layout, style.font)}`
  lines.forEach((line, i) => ctx.fillText(line, x * scale, (y + i * style.lineHeight) * scale, style.maxWidth * scale))
}
