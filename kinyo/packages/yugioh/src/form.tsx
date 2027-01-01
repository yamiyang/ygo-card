import {
  Button, Checkbox, Column, Input, InputNumber, Row, Select, Text, Textarea, component,
} from '@kinyo/ui'
import { editorPalette, editorTheme, type FormProps } from '@kinyo/template'
import {
  attributes, canPendulum, frames, isMonster, monsterTraits, selectFrame, spellTypes, trapTypes,
  type Attribute, type Frame, type Language, type YugiohData,
} from './data.js'
import { goldNameColor, hasGoldName } from './render.js'

const frameLabels: Record<Frame, string> = {
  normal: '通常怪兽', effect: '效果怪兽', ritual: '仪式怪兽', fusion: '融合怪兽',
  synchro: '同调怪兽', xyz: '超量怪兽', link: '链接怪兽', token: '衍生物',
  spell: '魔法卡', trap: '陷阱卡',
}
const languageLabels: Record<Language, string> = {
  cn: '繁體中文', cnSimplify: '简体中文', jp: '日本語', jpNotation: '日本語（注音）', en: 'English',
}
const attributeLabels: Record<Attribute, string> = {
  dark: '暗', light: '光', earth: '地', water: '水', fire: '炎', wind: '风', divine: '神',
}
const subtypeLabels: Record<string, string> = {
  '': '无', tc: '通常', ys: '仪式', sg: '速攻', zb: '装备', cd: '场地', yx: '永续', fj: '反击',
  ec: '二重', tz: '调整', tm: '同盟', kt: '卡通', lh: '灵魂', fz: '反转', ts: '特殊召唤', xg: '效果',
}
const options = (labels: Record<string, string>, keys = Object.keys(labels)) =>
  keys.map(value => ({ value, label: labels[value] }))

const DirectionPicker = component<{ arrows: readonly boolean[]; onChange: (next: boolean[]) => void }>(() =>
  ({ arrows, onChange }) => {
    const directions = [['↖', '↑', '↗'], ['←', '', '→'], ['↙', '↓', '↘']]
    const names = ['左上', '上', '右上', '左', '右', '左下', '下', '右下']
    let nextIndex = 0
    return (
      <Row gap={14} alignItems="start">
        <Column gap={4}>
          {directions.map((row, index) => <Row key={index} gap={4}>
            {row.map(direction => {
              if (!direction) return <Text key="center" width={40} textAlign="center">·</Text>
              const i = nextIndex++
              return (
                <Button theme={editorTheme} key={direction} width={40} variant={arrows[i] ? 'solid' : 'outline'}
                  onClick={() => onChange(names.map((_, at) => at === i ? !arrows[i] : Boolean(arrows[at])))}
                  semantics={{ name: `链接箭头 ${names[i]}` }}>{direction}</Button>
              )
            })}
          </Row>)}
        </Column>
        <Text fontSize={13} paddingTop={10} color={editorPalette.text}>LINK-{arrows.filter(Boolean).length}</Text>
      </Row>
    )
  })

const ImageField = component<{ label: string; value: string; onChange: (next: string) => void }>(
  ({ signal, onCleanup }) => {
    const error = signal('')
    let chooser: HTMLInputElement | undefined
    let revision = 0
    onCleanup(() => { revision++; chooser?.remove() })
    return ({ label, value, onChange }) => (
      <Column gap={5}>
        <Text fontSize={13}>{label}</Text>
        <Row gap={8}>
          <Button theme={editorTheme} variant="outline" onClick={() => {
            chooser?.remove()
            const input = document.createElement('input')
            chooser = input
            input.type = 'file'
            input.accept = 'image/png,image/jpeg,image/webp,image/gif'
            const request = ++revision
            input.onchange = () => {
              const file = input.files?.[0]
              if (!file) return
              error.value = ''
              if (file.size > 15 * 1024 * 1024) {
                error.value = '请选择 15 MB 以内的图片'
                return
              }
              const reader = new FileReader()
              reader.onload = () => {
                if (request === revision && typeof reader.result === 'string') onChange(reader.result)
              }
              reader.onerror = () => {
                if (request === revision) error.value = '无法读取图片'
              }
              reader.readAsDataURL(file)
            }
            input.click()
          }}>上传{label}</Button>
          {value && <Button theme={editorTheme} variant="outline" onClick={() => { revision++; onChange('') }}>移除</Button>}
        </Row>
        {error.value ? <Text fontSize={12} color="#9c3939">{error.value}</Text> : null}
      </Column>
    )
  },
)

type Update = <Key extends keyof YugiohData>(key: Key, value: YugiohData[Key]) => void
type FieldProps = { value: YugiohData; update: Update }

type TextField = {
  [Key in keyof YugiohData]: string extends YugiohData[Key] ? Key : never
}[keyof YugiohData]

const label = (name: string, child: ReturnType<typeof Input>) =>
  <Column gap={5}><Text fontSize={13} color={editorPalette.muted}>{name}</Text>{child}</Column>

function CardTextField({ label: name, value, update, field, multiline }: FieldProps & {
  label: string
  field: TextField
  multiline?: boolean
}) {
  const Editor = multiline ? Textarea : Input
  return label(name, <Editor theme={editorTheme} value={value[field]} height={multiline ? 84 : 36}
    semantics={{ name }} onChange={next => update(field, next)} />)
}

function IdentityFields({ onFrameChange, ...fields }: FieldProps & { onFrameChange: (frame: Frame) => void }) {
  const { value, update } = fields
  return <>
    <CardTextField {...fields} label="卡名" field="name" />
    {label('语言', <Select theme={editorTheme} height={36} value={value.language} options={options(languageLabels)}
      semantics={{ name: '语言' }} onChange={next => update('language', next as Language)} />)}
    {label('卡框', <Select theme={editorTheme} height={36} value={value.frame} options={options(frameLabels)}
      semantics={{ name: '卡框' }} onChange={next => onFrameChange(next as Frame)} />)}
    <ImageField label="卡图" value={value.artwork} onChange={next => update('artwork', next)} />
  </>
}

function MonsterFields(fields: FieldProps) {
  const { value, update } = fields
  return <>
    {label('属性', <Select theme={editorTheme} height={36} value={value.attribute} options={options(attributeLabels, [...attributes])}
      semantics={{ name: '属性' }} onChange={next => update('attribute', next as Attribute)} />)}
    <CardTextField {...fields} label="种族" field="race" />
    {value.frame !== 'link' && label('等级 / 阶级', <InputNumber theme={editorTheme} height={36}
      value={value.level} min={0} max={13} onChange={n => update('level', n)}
      semantics={{ name: '等级 / 阶级' }} />)}
    <CardTextField {...fields} label="攻击力" field="attack" />
    {value.frame === 'link'
      ? <DirectionPicker arrows={value.arrows} onChange={next => update('arrows', next)} />
      : <CardTextField {...fields} label="守备力" field="defense" />}
    {canPendulum(value.frame) && <>
      <Checkbox label="灵摆" checked={value.pendulum} onChange={next => update('pendulum', next)} />
      {value.pendulum && <>
        {label('灵摆刻度', <InputNumber theme={editorTheme} height={36} value={value.pendulumScale} min={0} max={13}
          onChange={n => update('pendulumScale', n)} semantics={{ name: '灵摆刻度' }} />)}
        <CardTextField {...fields} label="灵摆效果" field="pendulumEffect" multiline />
      </>}
    </>}
    {!value.pendulum && label('追加类型', <Select theme={editorTheme} height={36} value={value.trait}
      options={options(subtypeLabels, [...monsterTraits])} onChange={next => update('trait', next)} />)}
    {label('第二追加类型', <Select theme={editorTheme} height={36} value={value.extraTrait}
      options={options(subtypeLabels, [...monsterTraits])} onChange={next => update('extraTrait', next)} />)}
  </>
}

function SpellTrapFields({ value, update }: FieldProps) {
  return label('子类型', <Select theme={editorTheme} height={36} value={value.subtype}
    options={options(subtypeLabels, [...(value.frame === 'spell' ? spellTypes : trapTypes)])}
    semantics={{ name: '子类型' }} onChange={next => update('subtype', next)} />)
}

function FinishFields(fields: FieldProps) {
  const { value, update } = fields
  return <>
    <CardTextField {...fields} label="卡名颜色" field="nameColor" />
    <Checkbox label="烫金卡名" checked={hasGoldName(value)}
      onChange={next => update('nameColor', next ? goldNameColor : '')} />
    <CardTextField {...fields} label="卡名描边颜色" field="outlineColor" />
    {value.outlineColor && label('描边宽度', <InputNumber theme={editorTheme} height={36} value={value.outlineWidth}
      min={0} max={12} step={0.1} onChange={n => update('outlineWidth', n)} />)}
    <ImageField label="闪面图片" value={value.foilImage} onChange={next => update('foilImage', next)} />
    {value.foilImage && label('闪面透明度', <InputNumber theme={editorTheme} height={36} value={value.foilOpacity}
      min={0} max={1} step={0.1} onChange={n => update('foilOpacity', n)} />)}
  </>
}

function PrintingFields(fields: FieldProps) {
  const { value, update } = fields
  return <>
    <Checkbox label="显示卡包编号" checked={value.showSetCode} onChange={next => update('showSetCode', next)} />
    {value.showSetCode && <CardTextField {...fields} label="卡包编号" field="setCode" />}
    <Checkbox label="显示卡密" checked={value.showPassword} onChange={next => update('showPassword', next)} />
    {value.showPassword && <CardTextField {...fields} label="卡密" field="password" />}
    <Checkbox label="显示防伪标志" checked={value.hologram} onChange={next => update('hologram', next)} />
    <CardTextField {...fields} label="版权文字" field="copyright" />
  </>
}

export const YugiohForm = component<FormProps<YugiohData>>(() => {
  let latest: YugiohData
  return ({ value, onChange }) => {
    latest = value
    const update: Update = (key, next) => {
      latest = { ...latest, [key]: next }
      onChange(latest)
    }
    function changeFrame(frame: Frame) {
      latest = selectFrame(latest, frame)
      onChange(latest)
    }
    const fields = { value, update }
    return (
      <Column gap={13}>
        <IdentityFields {...fields} onFrameChange={changeFrame} />
        {isMonster(value.frame) ? <MonsterFields {...fields} /> : <SpellTrapFields {...fields} />}
        <CardTextField {...fields} label="效果文字" field="description" multiline />
        <FinishFields {...fields} />
        <PrintingFields {...fields} />
      </Column>
    )
  }
})
