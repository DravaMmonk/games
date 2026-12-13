import { useEffect } from 'react'

// Hovering a socket should show the whole fan-out. Keep this off the drag/render hot path.
export function useWireTrace(surface, enabled) {
  useEffect(() => {
    const root = surface.current
    if (!root || !enabled) return
    let last
    const marked = new Set()
    const mark = (el) => {
      if (!el) return
      el.setAttribute('data-tracing', '')
      marked.add(el)
    }
    const clear = () => {
      for (const el of marked) el.removeAttribute('data-tracing')
      marked.clear()
      last = undefined
    }
    const trace = (event) => {
      if (event.buttons || event.pointerType === 'touch') return
      const target = event.target.closest?.('[data-p]')
      if (target === last) return
      clear()
      if (!target || target.closest('.kit-board') !== root) return
      last = target
      const port = target.dataset.p
      const wires = root.querySelectorAll('[data-lead-from]')
      for (const wire of wires) {
        const { leadFrom, leadTo } = wire.dataset
        if (leadFrom !== port && leadTo !== port) continue
        mark(wire)
        for (const p of [leadFrom, leadTo]) {
          mark(root.querySelector('[data-p="' + CSS.escape(p) + '"]'))
        }
      }
    }
    const leave = (event) => {
      if (event.target === root) clear()
    }
    const events = [
      ['pointerover', trace],
      ['pointerleave', leave],
      ['pointerdown', clear],
      ['focusin', trace],
      ['focusout', clear],
    ]
    for (const [name, fn] of events) root.addEventListener(name, fn, true)
    return () => {
      for (const [name, fn] of events) root.removeEventListener(name, fn, true)
      clear()
    }
  }, [surface, enabled])
}
