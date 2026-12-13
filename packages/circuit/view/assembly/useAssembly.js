import { useLayoutEffect, useState } from 'react'
import { applyAssembly } from '../../core/board/assembly.js'

export function useAssembly(adapter) {
  const [selection, setSelection] = useState(null)
  const focus = !adapter.locked && selection && adapter.exists(selection) ? selection : null
  useLayoutEffect(() => {
    if (selection && !focus) setSelection(null)
  }, [selection, focus])
  const send = (type, value, from) => {
    const next = applyAssembly(focus, { type, value, from }, adapter)
    setSelection(next)
    return !next
  }
  return {
    port: focus?.kind === 'port' ? focus.key : null,
    part: focus?.kind === 'part' ? focus.key : null,
    tapPort: (key) => send('port', key),
    tapPart: (id) => send('part', id),
    tapSlot: (slot) => send('slot', slot),
    link: (from, to) => send('lead', to, from),
    selectPart: (key) => setSelection(key == null ? null : { kind: 'part', key }),
    clear: () => setSelection(null),
  }
}
