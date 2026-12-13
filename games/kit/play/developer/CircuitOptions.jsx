import { Toggle } from './controls.jsx'

const options = [
  ['previewCase', '拼装时预览所选案例'],
  ['showTarget', '监视窗显示预期目标'],
]

export default function CircuitOptions({ value, onChange, defaults = {} }) {
  function change(key, enabled) {
    const next = { ...value, [key]: enabled }
    if (enabled === (defaults[key] ?? false)) delete next[key]
    onChange(next)
  }
  return (
    <div className="dev-circuit-options" role="group" aria-label="拼装与验证">
      {options.map(([key, label]) => (
        <Toggle
          key={key}
          label={label}
          checked={value[key] ?? defaults[key] ?? false}
          onChange={(enabled) => change(key, enabled)}
        />
      ))}
    </div>
  )
}
