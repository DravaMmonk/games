import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { registerOverlay, topOverlay } from '../overlays.js'

// Native PlayDialog has keyboard containment built in. Non-native sheets,
// drawers and verdicts share this boundary through the same overlay stack.
function wrapTab(event, root) {
  if (event.key !== 'Tab' || !root) return false
  const selectors = 'button, a[href], input, select, textarea, summary, [tabindex], [contenteditable="true"]'
  const items = Array.from(root.querySelectorAll(selectors)).filter(element =>
    element.tabIndex >= 0 && !element.matches(':disabled') && !element.closest('[inert]') &&
    element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden')
  if (!items.length) return true
  const first = items[0], last = items.at(-1)
  if (items.includes(event.target) && event.target !== (event.shiftKey ? first : last)) return false
  const target = event.shiftKey ? last : first
  target.focus()
  return true
}

/** Put the ref on the positioned overlay. Its optional anchor is also inside for pointer dismissal. */
export function useOverlay(onClose, { active = true, onKey, onOutside, anchor, modal = false, focus } = {}) {
  const root = useRef(null)
  const controls = useRef(null)
  controls.current = {
    onClose, onOutside, anchor,
    onKey: event => (modal && wrapTab(event, root.current)) || onKey?.(event),
  }
  useLayoutEffect(() => {
    const node = root.current
    if (!active || !node) return
    const release = registerOverlay(node, () => controls.current)
    if (!modal || focus === false) return release
    const previous = document.activeElement
    if (node.contains(previous)) return release
    const initial = node.querySelector(focus || 'button:not(:disabled)')
    initial?.focus({ preventScroll: true })
    return () => {
      release()
      if (previous?.isConnected && (node.contains(document.activeElement) || document.activeElement === document.body)) {
        previous.focus({ preventScroll: true })
      }
    }
  }, [active, modal, focus])
  return root
}

/** Workspace shortcuts pause behind an overlay unless the caller explicitly owns that key there. */
export function useWorkspaceKeys(onKey, { allowOverlay } = {}) {
  const send = useEffectEvent((event) => {
    if (event.defaultPrevented || event.isComposing || (event.key === 'Escape' && event.repeat)) return
    const overlay = topOverlay()
    if (!overlay || allowOverlay?.(event, overlay)) onKey(event)
  })
  useEffect(() => {
    const key = (event) => send(event)
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
}
