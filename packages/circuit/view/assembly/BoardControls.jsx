import { Cable, ChevronDown } from 'lucide-react'
import './board-controls.css'

// The empty space between the two groups belongs to the underlying board.
export function BoardTools({ className, floating = true, children }) {
  return <div className={className + (floating ? ' assembly-float' : '')}>{children}</div>
}

export function PortPicker({ label, prompt, choose, compact = true, icon, children }) {
  const select = (
    <select
      aria-label={label}
      value=""
      onChange={(e) => {
        if (e.target.value) choose(e.target.value)
      }}
    >
      <option disabled value="">
        {prompt}
      </option>
      {children}
    </select>
  )
  if (!compact) return select
  return (
    <label className="assembly-picker" title={label}>
      {icon ?? <Cable size={20} aria-hidden="true" />}
      <ChevronDown size={14} aria-hidden="true" />
      {select}
    </label>
  )
}
