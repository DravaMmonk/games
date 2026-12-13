import { tr } from 'kernel/words'
import { isText } from './i18n.js'

// The editor and runtime share these data-only course settings.
export const playDefaults = Object.freeze({
  art: Object.freeze({}),
  signals: Object.freeze({}),
  motion: 'full',
  panels: 'auto',
  scene: true,
  stops: true,
  speed: 1,
})
const choices = (values) => ({ type: 'oneOf', values, optional: true })
const switchField = () => ({ type: 'bool', optional: true })
export const signalIcons = [
  'rain',
  'wind',
  'wet',
  'sun',
  'cloud',
  'snow',
  'umbrella',
  'door',
  'light',
  'mail',
  'flag',
  'signal',
]
export const signalStates = ['truth', 'bit', 'switch', 'presence']
export const validSignalId = (id) => /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(id) && safe(id)
const one = (values) => ({ type: 'oneOf', values })
const signalSchema = {
  type: 'obj',
  fields: { label: { type: 'text' }, icon: one(signalIcons), state: one(signalStates) },
}
export const playOptionsSchema = {
  type: 'obj',
  optional: true,
  fields: {
    signals: { type: 'map', of: signalSchema, optional: true },
    art: { type: 'map', of: { type: 'str' }, optional: true },
    motion: choices(['full', 'reduced', 'off']),
    panels: choices(['auto', 'manual']),
    speed: choices([0.5, 1, 1.5, 2]),
    scene: switchField(),
    stops: switchField(),
  },
}
const dict = (value) => value != null && typeof value === 'object' && !Array.isArray(value)
const safe = (key) => !Object.hasOwn(Object.prototype, key) && key !== 'prototype'
function checkSignals(signals) {
  if (!dict(signals)) throw Error(tr('请检查状态库。'))
  for (const [id, item] of Object.entries(signals)) {
    const label = item?.label
    const names =
      typeof label === 'string'
        ? [label]
        : isText(label)
          ? Object.entries(label)
              .filter(([k]) => k !== '$key')
              .map(([, text]) => text)
          : []
    if (
      !validSignalId(id) ||
      !dict(item) ||
      !signalStates.includes(item.state) ||
      !signalIcons.includes(item.icon) ||
      !names.some((t) => t.trim()) ||
      names.some((t) => /[<>【】]/.test(t) || t.includes('{{'))
    )
      throw Error(tr('请检查状态名称、图标与类型 · {id}', { id }))
  }
}
export function checkPlayOptions(options) {
  if (options === undefined) return
  if (!dict(options)) throw Error(tr('请检查界面与动效设置。'))
  for (const [name, value] of Object.entries(options)) {
    if (name === 'signals') {
      checkSignals(value)
      continue
    }
    const field = playOptionsSchema.fields[name]
    const valid =
      field?.type === 'oneOf'
        ? field.values.includes(value)
        : field?.type === 'bool'
          ? typeof value === 'boolean'
          : name === 'art' &&
            dict(value) &&
            Object.entries(value).every(
              ([id, key]) =>
                id &&
                id.length <= 180 &&
                safe(id) &&
                typeof key === 'string' &&
                safe(key) &&
                /^[\w./@+-]{1,140}$/.test(key),
            )
    if (!valid) throw Error(tr('请检查界面与动效设置 · {name}', { name }))
  }
}
