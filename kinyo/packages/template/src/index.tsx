import { Button, Column, Row, ScrollView, Text, View, component, createApp } from '@kinyo/ui'
import type { Node } from '@kinyo/ui'
import { editorPalette, editorTheme } from './appearance.js'

export { editorPalette, editorTheme } from './appearance.js'

export interface FormProps<Data> {
  value: Data
  onChange: (next: Data) => void
}

export interface RenderProps<Data, Resources> {
  value: Data
  resources: Resources
  width: number
  height: number
  resolution?: { width: number; height: number }
}

export interface PreviewProps<Data, Resources> extends RenderProps<Data, Resources> {
  x: number
  y: number
  viewportWidth: number
  viewportHeight: number
}

export interface Template<Data, Resources> {
  id: string
  version: number
  label: string
  size: { width: number; height: number }
  defaults: () => Data
  Form: (props: FormProps<Data>) => Node
  Render: (props: RenderProps<Data, Resources>) => Node
  Preview?: (props: PreviewProps<Data, Resources>) => Node
  prepare: (value: Data) => Promise<Resources>
}

export function defineTemplate<Data, Resources>(definition: Template<Data, Resources>) {
  return definition
}

export function mountTemplate<Data, Resources>(
  canvas: HTMLCanvasElement, template: Template<Data, Resources>, options: { scale?: number } = {},
) {
  const scale = options.scale ?? 1
  if (!Number.isFinite(scale) || scale <= 0) throw new RangeError('Invalid output scale')
  const width = Math.max(1, Math.round(template.size.width * scale))
  const height = Math.max(1, Math.round(template.size.height * scale))
  const resolution = { width, height }
  const app = createApp(canvas, { width, height, pixelRatio: 1, semantics: false, painterBatching: false })
  let revision = 0
  let closed = false

  return {
    canvas,
    async render(value: Data) {
      if (closed) throw new Error('Template mount is closed')
      const current = ++revision
      let resources: Resources
      try {
        resources = await template.prepare(value)
      } catch (error) {
        if (current === revision) throw error
        return false
      }
      if (current !== revision) return false
      app.render(template.Render({ width, height, value, resources, resolution }))
      await app.flush()
      return current === revision
    },
    unmount() {
      if (closed) return
      closed = true
      revision++
      app.unmount()
    },
  }
}

export async function renderTemplate<Data, Resources>(
  template: Template<Data, Resources>, value: Data, scale = 1,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  const mount = mountTemplate(canvas, template, { scale })
  try {
    await mount.render(value)
    return canvas
  } finally {
    mount.unmount()
  }
}

export async function exportTemplate<Data, Resources>(
  template: Template<Data, Resources>, value: Data, scale = 2,
): Promise<Blob> {
  const canvas = await renderTemplate(template, value, scale)
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('PNG encoding failed')), 'image/png')
  })
}

export function rasterView<Data, Resources>(
  size: Template<Data, Resources>['size'],
  paint: (canvas: HTMLCanvasElement, value: Data, resources: Resources) => void,
) {
  return component<RenderProps<Data, Resources>>('canvas', () => {
    let surface: HTMLCanvasElement
    let previous: RenderProps<Data, Resources> | undefined
    return ({ ctx, width, height, props }) => {
      const resolution = props.resolution ?? size
      if (!previous || props.value !== previous.value || props.resources !== previous.resources
        || surface.width !== resolution.width || surface.height !== resolution.height) {
        surface ??= document.createElement('canvas')
        surface.width = resolution.width
        surface.height = resolution.height
        paint(surface, props.value, props.resources)
        previous = props
      }
      ctx.drawImage(surface, 0, 0, width, height)
    }
  })
}

export interface EditorProps {
  width: number
  height: number
}

export function templateEditor<Data, Resources>(
  template: Template<Data, Resources>, session?: { value: Data },
) {
  return component<EditorProps>(({ signal, onMount, onCleanup }) => {
    const value = signal(session?.value ?? template.defaults())
    const ready = signal<{ value: Data; resources: Resources } | undefined>(undefined)
    const status = signal('正在加载素材')
    const busy = signal(false)
    let revision = 0
    let mounted = true

    async function prepare(next: Data) {
      const current = ++revision
      if (!ready.value) status.value = '正在加载素材'
      try {
        const resources = await template.prepare(next)
        if (current !== revision) return
        ready.value = { value: next, resources }
        status.value = ''
      } catch (error) {
        if (current !== revision) return
        ready.value = undefined
        status.value = error instanceof Error ? error.message : '素材加载失败'
      }
    }

    onMount(() => { void prepare(value.value) })
    onCleanup(() => { mounted = false; revision++ })

    async function download() {
      if (busy.value) return
      const selected = value.value
      busy.value = true
      try {
        const blob = await exportTemplate(template, selected)
        if (!mounted) return
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `${template.id}.png`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      } catch (error) {
        if (mounted) status.value = error instanceof Error ? error.message : '导出失败'
      } finally {
        if (mounted) busy.value = false
      }
    }

    function change(next: Data) {
      value.value = next
      if (session) session.value = next
      void prepare(next)
    }

    return ({ width, height }) => {
      const compact = width < 720
      const gap = compact ? 12 : 18
      const formWidth = compact ? width : Math.min(400, Math.round(width * 0.37))
      const previewWidth = compact ? width : width - formWidth - gap
      const previewHeight = compact ? Math.max(210, Math.min(425, Math.round(height * 0.55))) : height
      const scale = Math.max(0.02, Math.min(
        (previewWidth - (compact ? 54 : 112)) / template.size.width,
        (previewHeight - (compact ? 96 : 124)) / template.size.height, 1,
      ))
      const cardWidth = Math.round(template.size.width * scale)
      const cardHeight = Math.round(template.size.height * scale)
      const card = {
        x: Math.round((previewWidth - cardWidth) / 2),
        y: Math.round((previewHeight - cardHeight) / 2) - 4,
        width: cardWidth,
        height: cardHeight,
      }
      const formHeading = (
        <Row padding={18} height={70} flexShrink={0} gap={10} alignItems="center"
          borderBottomWidth={1} borderColor={editorPalette.border}>
          <Text flex={1} color={editorPalette.text} fontSize={compact ? 19 : 23}
            fontWeight={700} semantics={{ role: 'heading' }}>{template.label}</Text>
          <Button theme={editorTheme} height={36}
            disabled={busy.value || !ready.value || ready.value.value !== value.value}
            onClick={download}>导出 PNG</Button>
        </Row>
      )
      const fields = (
        <Column width="100%" padding={18}>
          <template.Form value={value.value} onChange={change} />
        </Column>
      )
      const form = (
        <Column width={formWidth} height={compact ? undefined : height} flexShrink={0}
          backgroundColor={editorPalette.surface} borderColor={editorPalette.border}
          borderWidth={1} borderRadius={14} overflow={compact ? 'visible' : 'hidden'}>
          {formHeading}
          {compact ? fields : <ScrollView flex={1}>{fields}</ScrollView>}
        </Column>
      )
      const preview = (
        <Column width={previewWidth} height={previewHeight} position="relative" flexShrink={0}
          borderRadius={14} overflow="hidden" backgroundColor={editorPalette.surface}
          borderWidth={1} borderColor={editorPalette.border}>
          {ready.value && (template.Preview
            ? <template.Preview {...ready.value} {...card}
                viewportWidth={previewWidth} viewportHeight={previewHeight} />
            : <View position="absolute" top={card.y} left={card.x} width={card.width} height={card.height}>
                <template.Render {...ready.value} width={card.width} height={card.height} />
              </View>
          )}
          <Text position="absolute" top={15} left={18} color={editorPalette.text} fontSize={13} fontWeight={650}>预览</Text>
          {status.value && <Text position="absolute" bottom={14} left={18} color={editorPalette.muted}
            fontSize={13}>{status.value}</Text>}
          <Text position="absolute" bottom={14} right={18} color={editorPalette.muted} fontSize={12}
            fontFamily='Menlo, Consolas, monospace'>{template.size.width} × {template.size.height}</Text>
        </Column>
      )
      return compact
        ? <ScrollView width={width} height={height}><Column gap={gap}>{preview}{form}</Column></ScrollView>
        : <Row width={width} height={height} gap={gap}>{preview}{form}</Row>
    }
  })
}
