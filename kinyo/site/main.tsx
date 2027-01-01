import { Column, Pressable, Row, Text, View, component, createApp, signal } from '@kinyo/ui'
import { editorPalette, editorTheme, templateEditor, type EditorProps } from '@kinyo/template'
import type { Node } from '@kinyo/ui'

const templates = {
  yugioh: {
    label: '游戏王',
    async load() {
      const [{ createYugiohTemplate, goldNameColor }, { resolveYugiohAsset }, { yugiohPreview }] = await Promise.all([
        import('@kinyo/yugioh'), import('./assets'), import('./yugioh-preview'),
      ])
      const template = createYugiohTemplate({ resolve: resolveYugiohAsset })
      return templateEditor(
        { ...template, Preview: yugiohPreview(template.paint) },
        { value: { ...template.defaults(), hologram: true, nameColor: goldNameColor } },
      )
    },
  },
  greeting: {
    label: '生日贺卡',
    async load() {
      const { greeting } = await import('./greeting')
      return templateEditor(greeting, { value: greeting.defaults() })
    },
  },
}

type TemplateId = keyof typeof templates
const sizes = signal({ width: window.innerWidth, height: window.innerHeight })
const selected = signal<TemplateId>('yugioh')
const Editor = signal<((props: EditorProps) => Node) | undefined>(undefined)
const error = signal('')
let request = 0
const loaded = new Map<TemplateId, (props: EditorProps) => Node>()

async function choose(id: TemplateId) {
  if (id === selected.value && Editor.value) return
  const revision = ++request
  selected.value = id
  Editor.value = undefined
  error.value = ''
  try {
    const next = loaded.get(id) ?? await templates[id].load()
    loaded.set(id, next)
    if (revision === request) Editor.value = next
  } catch {
    if (revision === request) error.value = '无法加载模板，请重试'
  }
}

const Wordmark = component('canvas', () => ({ ctx }) => {
  ctx.fillStyle = editorPalette.text
  for (let bar = 0; bar < 3; bar++) {
    const x = bar * 9 + 1
    ctx.beginPath()
    ctx.moveTo(x, 19)
    ctx.lineTo(x + 6, 0)
    ctx.lineTo(x + 13, 0)
    ctx.lineTo(x + 7, 19)
    ctx.fill()
  }
})

const Studio = component(() => () => {
  const { width, height } = sizes.value
  const narrow = width < 740
  const inset = narrow ? 12 : 32
  const content = Math.min(1440, Math.max(1, width - 2 * inset))
  const headerHeight = narrow ? 63 : 78
  const Active = Editor.value

  return (
    <Column width={width} height={height} alignItems="center" backgroundColor={editorPalette.background}>
      <Row width={content} height={headerHeight} flexShrink={0} alignItems="center"
        justifyContent="space-between" position="relative">
        <Row gap={narrow ? 7 : 10} alignItems="center">
          <Wordmark width={32} height={19} />
          <Text fontSize={narrow ? 23 : 30} fontFamily='Georgia, "Times New Roman", serif'
            fontStyle="italic" color={editorPalette.text}>Kinyo</Text>
          {!narrow && <Text color={editorPalette.muted} fontSize={14}>Template</Text>}
        </Row>
        <Row height={44} padding={4} gap={2} alignItems="center" borderRadius={24}
          backgroundColor={editorPalette.surface} borderWidth={1} borderColor={editorPalette.border}
          position={narrow ? 'relative' : 'absolute'} top={narrow ? undefined : 17}
          left={narrow ? undefined : Math.round((content - 190) / 2)}>
          {(Object.keys(templates) as TemplateId[]).map(id => {
            const active = selected.value === id
            return (
              <Pressable key={id} theme={editorTheme} label={templates[id].label} width={89} height={34}
                borderRadius={18} alignItems="center" justifyContent="center" onClick={() => choose(id)}
                backgroundColor={active ? editorPalette.selected : editorPalette.surface}>
                <Text fontSize={14} fontWeight={650}
                  color={active ? editorPalette.accent : editorPalette.text}>{templates[id].label}</Text>
              </Pressable>
            )
          })}
        </Row>
      </Row>
      <View width={content} height={Math.max(0, height - headerHeight - inset)}>
        {Active ? <Active width={content} height={Math.max(0, height - headerHeight - inset)} />
          : <Text padding={20}>{error.value || '正在加载模板'}</Text>}
      </View>
    </Column>
  )
})

const app = createApp(document.querySelector('canvas')!, { autoResize: true, semantics: true })
app.render(<Studio />)
window.addEventListener('resize', () => {
  sizes.value = { width: window.innerWidth, height: window.innerHeight }
})
void choose('yugioh')
