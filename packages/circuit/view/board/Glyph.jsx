import { createElement } from 'react'
import { L, PartArt } from 'kernel/view'


// A part's icon: a React component (an icon set's, say) or text (a glyph such as ∑, or a { zh, en } pair).
const isComponent = (icon) => typeof icon === 'function' || (icon !== null && typeof icon === 'object' && '$$typeof' in icon)

export default function Glyph({ part, state, icon, size = 12, strokeWidth = 1.8 }) {
  if (part) return <PartArt part={part} state={state} size={size} />
  if (!icon) return null
  return isComponent(icon) ? createElement(icon, { size, strokeWidth }) : <span className="glyph-text">{String(L(icon))}</span>
}
