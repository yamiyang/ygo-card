import { Column, Input, Text, Textarea, component } from '@kinyo/ui'
import { defineTemplate, editorTheme, rasterView, type FormProps } from '@kinyo/template'

type Greeting = { recipient: string; message: string }
const size = { width: 1100, height: 720 }
const Form = component<FormProps<Greeting>>(() => ({ value, onChange }) => (
  <Column gap={10}>
    <Text>收件人</Text>
    <Input theme={editorTheme} value={value.recipient} height={36} semantics={{ name: '收件人' }}
      onChange={recipient => onChange({ ...value, recipient })} />
    <Text>祝福语</Text>
    <Textarea theme={editorTheme} value={value.message} height={130} semantics={{ name: '祝福语' }}
      onChange={message => onChange({ ...value, message })} />
  </Column>
))

function paint(canvas: HTMLCanvasElement, value: Greeting) {
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(canvas.width / size.width, 0, 0, canvas.height / size.height, 0, 0)
  ctx.fillStyle = '#f8e5d4'
  ctx.fillRect(0, 0, size.width, size.height)
  ctx.strokeStyle = '#a84d39'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, 1044, 664)
  ctx.fillStyle = '#a84d39'
  ctx.beginPath()
  ctx.arc(909, 169, 74, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#52342e'
  ctx.font = '30px sans-serif'
  ctx.fillText('生日快乐', 91, 182)
  ctx.font = 'bold 72px serif'
  ctx.fillText(value.recipient, 86, 300, 780)
  ctx.font = '30px sans-serif'
  const lines = value.message.split('\n').slice(0, 5)
  lines.forEach((line, i) => ctx.fillText(line, 91, 397 + 43 * i, 913))
}

export const greeting = defineTemplate({
  id: 'greeting', label: '生日贺卡', version: 1, size,
  defaults: () => ({ recipient: '给今天的你', message: '愿新的一岁，天天有值得记下的好事。' }),
  Form, paint, prepare: async () => undefined,
  Render: rasterView<Greeting, undefined>(size, paint),
})
