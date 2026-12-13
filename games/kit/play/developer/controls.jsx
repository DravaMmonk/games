import { T, tr } from '../../shell/i18n.js'
import { createContext } from 'react'
import { PencilRuler } from 'lucide-react'
import './controls.css'

export const authorLabels = {
  edit: T('编辑关卡'),
  back: T('返回编辑'),
  play: T('试玩本关'),
}

export const DraftTextContext = createContext(null)
export const DeveloperContext = createContext(null)

export function Toggle({ label, checked, onChange, icon: Icon }) {
  return (
    <button
      className="dev-switch"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
    >
      {Icon && <Icon size={17} aria-hidden="true" />}
      <span>{label}</span>
      <i aria-hidden="true" />
    </button>
  )
}

export function DeveloperSwitch({ enabled, onChange }) {
  const label = tr('开发者模式')
  return <Toggle label={label} checked={!!enabled} onChange={onChange} icon={PencilRuler} />
}
