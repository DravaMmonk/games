import { L, T, tr } from '../../shell/i18n.js'
import { Toggle } from './controls.jsx'

const options = [
  ['previewCase', T('拼装时预览所选案例')],
  ['showTarget', T('监视窗显示预期目标')],
]

export default function CircuitOptions({ value, onChange, defaults = {} }) {
  function change(key, enabled) {
    const next = { ...value, [key]: enabled }
    if (enabled === (defaults[key] ?? false)) delete next[key]
    onChange(next)
  }
  return (
    <div className="dev-circuit-options" role="group" aria-label={tr('拼装与验证')}>
      {options.map(([key, label]) => (
        <Toggle
          key={key}
          label={L(label)}
          checked={value[key] ?? defaults[key] ?? false}
          onChange={(enabled) => change(key, enabled)}
        />
      ))}
    </div>
  )
}
