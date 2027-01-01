import { Button, Column, Pressable, Row, Text, View, component, createApp, signal } from '@kinyo/ui'
import { editorPalette, editorTheme, templateEditor, type EditorProps } from '@kinyo/template'
import type { Node } from '@kinyo/ui'

const kinyoUrl = 'https://yamiyang.github.io/kinyo/'
const repositoryUrl = 'https://github.com/yamiyang/ygo-card'
const sizes = signal({ width: window.innerWidth, height: window.innerHeight })
const Editor = signal<((props: EditorProps) => Node) | undefined>(undefined)
const error = signal(false)

async function loadEditor() {
  error.value = false
  try {
    const [{ createYugiohTemplate, goldNameColor }, { resolveYugiohAsset }, { yugiohPreview }] = await Promise.all([
      import('@kinyo/yugioh'), import('./assets'), import('./yugioh-preview'),
    ])
    const template = createYugiohTemplate({ resolve: resolveYugiohAsset })
    Editor.value = templateEditor(
      { ...template, Preview: yugiohPreview(template.paint) },
      { value: {
        ...template.defaults(), name: '星野信使', description: '在群星之间传递消息的旅人。',
        hologram: true, nameColor: goldNameColor,
      } },
    )
  } catch {
    error.value = true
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
        <Pressable label="Kinyo 官网" theme={editorTheme} height={42} borderRadius={8}
          semantics={{ role: 'link' }} onClick={() => window.open(kinyoUrl, '_blank', 'noopener,noreferrer')}>
          <Row height={42} gap={narrow ? 6 : 10} alignItems="center">
            <Wordmark width={32} height={19} />
            <Text fontSize={narrow ? 23 : 30} fontFamily='Georgia, "Times New Roman", serif'
              fontStyle="italic" color={editorPalette.text}>Kinyo</Text>
            {!narrow && <Text color={editorPalette.muted} fontSize={14}>Template</Text>}
          </Row>
        </Pressable>
        <Row position="absolute" top={(headerHeight - 36) / 2} left={(content - 84) / 2}
          width={84} height={36} justifyContent="center" alignItems="center" borderRadius={18}
          backgroundColor={editorPalette.selected}>
          <Text fontSize={14} fontWeight={650} color={editorPalette.accent}>游戏王</Text>
        </Row>
        <Pressable label="GitHub 仓库" theme={editorTheme} width={narrow ? 76 : 97} height={36}
          backgroundColor={editorPalette.text} borderRadius={8}
          semantics={{ role: 'link' }} onClick={() => window.open(repositoryUrl, '_blank', 'noopener,noreferrer')}>
          <Row height={36} alignItems="center" justifyContent="center" gap={5}>
            <Text color={editorPalette.surface} fontSize={narrow ? 12 : 14} fontWeight={650}>GitHub</Text>
            <Text color={editorPalette.surface} fontSize={12}>↗</Text>
          </Row>
        </Pressable>
      </Row>
      <View width={content} height={Math.max(0, height - headerHeight - inset)}>
        {Active ? <Active width={content} height={Math.max(0, height - headerHeight - inset)} />
          : error.value
            ? <Row gap={12} padding={20} alignItems="center">
                <Text>无法加载游戏王模板</Text>
                <Button theme={editorTheme} onClick={loadEditor}>重试</Button>
              </Row>
            : <Text padding={20}>正在加载模板</Text>}
      </View>
    </Column>
  )
})

const app = createApp(document.querySelector('canvas')!, { autoResize: true, semantics: true })
app.render(<Studio />)
window.addEventListener('resize', () => {
  sizes.value = { width: window.innerWidth, height: window.innerHeight }
})
void loadEditor()
