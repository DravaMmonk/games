import { useContext } from 'react'
import { DeveloperContext } from '../developer/controls.jsx'
import { L, tr } from '../../shell/i18n.js'
import { usePlayOptions } from '../options.jsx'
import { SignalArt } from './SignalArt.jsx'
import './signals.css'

export const stateWords = {
  truth: [
    { zh: '假', en: 'False' },
    { zh: '真', en: 'True' },
  ],
  bit: ['0', '1'],
  switch: [
    { zh: '关', en: 'Off' },
    { zh: '开', en: 'On' },
  ],
  presence: [
    { zh: '无', en: 'No' },
    { zh: '有', en: 'Yes' },
  ],
}

export function signalText(def, value, fallback) {
  if (!def || (typeof value !== 'boolean' && value !== 1 && value !== 0)) return fallback
  return stateWords[def.state][Number(value)]
}

// Only an input's supplied value animates. Decorations never read a board or run a solver.
export function SignalValue({ id, def, value, label }) {
  const { motion } = usePlayOptions()
  const dev = useContext(DeveloperContext)
  const open = (event) => {
    event.preventDefault()
    event.stopPropagation()
    dev.editSignal(id)
  }
  const icon = <SignalArt icon={def.icon} active={value === true || value === 1} size={39} still={motion !== 'full'} />
  const active = value === true || value === 1
  return (
    <span className="signal-value" data-state={active ? 'on' : 'off'} data-motion={motion}>
      {dev?.active && dev.editSignal ? (
        <button
          type="button"
          className="signal-edit"
          aria-label={tr('编辑共享状态 · {label}', { label: L(label) })}
          title={tr('编辑共享状态')}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          onClick={open}
        >
          {icon}
        </button>
      ) : (
        icon
      )}
      <span className="signal-caption">
        <span className="signal-name">{L(label)}</span>
        <span className="signal-reading">{L(signalText(def, value, '—'))}</span>
      </span>
    </span>
  )
}

// Column icons are stable keys, even as the player inspects different rows.
export function SignalHead({ def, children }) {
  return (
    <span className="signal-head">
      <SignalArt icon={def.icon} active still size={21} />
      <span>{children}</span>
    </span>
  )
}
