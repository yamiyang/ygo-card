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

export const YugiohForm = component<FormProps<YugiohData>>(() => {
  let latest: YugiohData
  return ({ value, onChange }) => {
    latest = value
    function update<K extends keyof YugiohData>(key: K, next: YugiohData[K]) {
      latest = { ...latest, [key]: next }
      onChange(latest)
    }
    const label = (name: string, child: ReturnType<typeof Input>) =>
      <Column gap={5}><Text fontSize={13} color={editorPalette.muted}>{name}</Text>{child}</Column>
    const text = <K extends keyof YugiohData>(name: string, key: K & {
      [P in keyof YugiohData]: YugiohData[P] extends string ? string extends YugiohData[P] ? P : never : never
    }[K], multiline = false) => {
      const Editor = multiline ? Textarea : Input
      return label(name, <Editor theme={editorTheme} value={String(value[key])} height={multiline ? 84 : 36}
        semantics={{ name }} onChange={next => update(key, next as YugiohData[K])} />)
    }

    return (
      <Column gap={13}>
        {text('卡名', 'name')}
        {label('语言', <Select theme={editorTheme} height={36} value={value.language} options={options(languageLabels)}
          semantics={{ name: '语言' }} onChange={next => update('language', next as Language)} />)}
        {label('卡框', <Select theme={editorTheme} height={36} value={value.frame} options={options(frameLabels)}
          semantics={{ name: '卡框' }} onChange={next => {
            latest = selectFrame(latest, next as Frame)
            onChange(latest)
          }} />)}
        <ImageField label="卡图" value={value.artwork} onChange={next => update('artwork', next)} />
        {isMonster(value.frame) ? <>
          {label('属性', <Select theme={editorTheme} height={36} value={value.attribute} options={options(attributeLabels, [...attributes])}
            semantics={{ name: '属性' }} onChange={next => update('attribute', next as Attribute)} />)}
          {text('种族', 'race')}
          {value.frame !== 'link' && label('等级 / 阶级', <InputNumber theme={editorTheme} height={36}
            value={value.level} min={0} max={13} onChange={n => update('level', n)}
            semantics={{ name: '等级 / 阶级' }} />)}
          {text('攻击力', 'attack')}
          {value.frame === 'link'
            ? <DirectionPicker arrows={value.arrows} onChange={next => update('arrows', next)} />
            : text('守备力', 'defense')}
          {canPendulum(value.frame) && <>
            <Checkbox label="灵摆" checked={value.pendulum} onChange={next => update('pendulum', next)} />
            {value.pendulum && <>
              {label('灵摆刻度', <InputNumber theme={editorTheme} height={36} value={value.pendulumScale} min={0} max={13}
                onChange={n => update('pendulumScale', n)} semantics={{ name: '灵摆刻度' }} />)}
              {text('灵摆效果', 'pendulumEffect', true)}
            </>}
          </>}
          {!value.pendulum && label('追加类型', <Select theme={editorTheme} height={36} value={value.trait}
            options={options(subtypeLabels, [...monsterTraits])} onChange={next => update('trait', next)} />)}
          {label('第二追加类型', <Select theme={editorTheme} height={36} value={value.extraTrait}
            options={options(subtypeLabels, [...monsterTraits])} onChange={next => update('extraTrait', next)} />)}
        </> : label('子类型', <Select theme={editorTheme} height={36} value={value.subtype}
          options={options(subtypeLabels, [...(value.frame === 'spell' ? spellTypes : trapTypes)])}
          semantics={{ name: '子类型' }} onChange={next => update('subtype', next)} />)}
        {text('效果文字', 'description', true)}
        {text('卡名颜色', 'nameColor')}
        <Checkbox label="烫金卡名" checked={hasGoldName(value)}
          onChange={next => update('nameColor', next ? goldNameColor : '')} />
        {text('卡名描边颜色', 'outlineColor')}
        {value.outlineColor && label('描边宽度', <InputNumber theme={editorTheme} height={36} value={value.outlineWidth}
          min={0} max={12} step={0.1} onChange={n => update('outlineWidth', n)} />)}
        <ImageField label="闪面图片" value={value.foilImage} onChange={next => update('foilImage', next)} />
        {value.foilImage && label('闪面透明度', <InputNumber theme={editorTheme} height={36} value={value.foilOpacity}
          min={0} max={1} step={0.1} onChange={n => update('foilOpacity', n)} />)}
        <Checkbox label="显示卡包编号" checked={value.showSetCode} onChange={next => update('showSetCode', next)} />
        {value.showSetCode && text('卡包编号', 'setCode')}
        <Checkbox label="显示卡密" checked={value.showPassword} onChange={next => update('showPassword', next)} />
        {value.showPassword && text('卡密', 'password')}
        <Checkbox label="显示防伪标志" checked={value.hologram} onChange={next => update('hologram', next)} />
        {text('版权文字', 'copyright')}
      </Column>
    )
  }
})
