import { Copy, Info, Trash2, X } from 'lucide-react'
import './part-face.css'
import './pieces.css'
import './port-shape.css'

// The complete accessible label belongs to the surrounding button. A short
// caption distinguishes user chips or operators which share the same art.
export function PartFace({ number, icon, caption, value }) {
  return (
    <span className="assembly-face" aria-hidden="true">
      <b className="assembly-index">{number}</b>
      {icon}
      {caption && <strong className="assembly-caption">{caption}</strong>}
      {value != null && <output className="assembly-value">{value}</output>}
    </span>
  )
}

// Placed after the scrolling region on a phone, and inside the canvas on a
// desktop. Keep board navigation and contextual actions independent.
export function SelectionBar({ name, children }) {
  return (
    <div className="assembly-selection" onPointerDown={event => event.stopPropagation()}>
      <div role="group" aria-label={name} className="selection-tools">{children}</div>
    </div>
  )
}

export function SelectionTools({ name, labels, copy, inspect, remove, clear, children }) {
  const action = (key, handler, icon) => handler && (
    <button type="button" data-action={key} aria-label={labels[key]} title={labels[key]} onClick={handler}>
      {icon}
    </button>
  )
  return (
    <SelectionBar name={name}>
      {action('inspect', inspect, <Info />)}
      {action('copy', copy, <Copy />)}
      {children}
      {action('remove', remove, <Trash2 />)}
      {action('cancel', clear, <X />)}
    </SelectionBar>
  )
}
