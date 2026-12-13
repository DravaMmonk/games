import { useLayoutEffect, useRef, useState } from 'react'
import { isTextField, playFrame } from '../shell/viewport.js'

// Keep provisional IME text in this control. Only a committed edit belongs
// in undo history, validation, autosave and the running game preview.
export function TextInput({ as: Control = 'input', value, onChange, ...attrs }) {
  const [draft, setDraft] = useState(null)
  const composing = useRef(false)
  function commit(event) {
    composing.current = false
    setDraft(null)
    if (event.target.value !== value) onChange(event)
  }
  return (
    <Control
      {...attrs}
      value={draft ?? value}
      onCompositionStart={() => {
        composing.current = true
      }}
      onChange={(event) => {
        if (composing.current || event.nativeEvent.isComposing) {
          composing.current = true
          setDraft(event.target.value)
        } else commit(event)
      }}
      onCompositionEnd={commit}
      onBlur={(event) => {
        if (composing.current) commit(event)
      }}
    />
  )
}

// Moving the document can make Safari pan the visual viewport in response,
// generating another scroll event. Move just the containing panel.
export function revealField(el) {
  const panel = el?.closest('.de-body, dialog')
  if (!panel) return
  const bounds = panel.getBoundingClientRect()
  const header = panel.querySelector(':scope > div > header, :scope > .de-order-head')
  const sticky = header && getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0
  const top = bounds.top + sticky + 8
  const bottom = bounds.bottom - 8
  const field = el.getBoundingClientRect()
  if (field.top < top || field.height > bottom - top) panel.scrollTop += field.top - top
  else if (field.bottom > bottom) panel.scrollTop += field.bottom - bottom
}

export function useInputFrame(root) {
  useLayoutEffect(() => {
    const el = root.current
    const screen = window.visualViewport
    if (!el || !screen) return
    let frame, settle, lastHeight, lastField
    let keyboard = false
    function update() {
      frame = null
      const active = document.activeElement
      const field = el.contains(active) && isTextField(active) ? active : null
      const layout = Math.max(window.innerHeight, document.documentElement.clientHeight)
      // Blur can precede the following button click. Keep actions in place
      // until the keyboard actually retracts instead of moving on blur.
      const viewport = playFrame(screen, layout, !!field || keyboard)
      const height = viewport?.height
      keyboard = (!!field || keyboard) && height < layout - 64
      el.toggleAttribute('data-keyboard', keyboard)
      el.toggleAttribute('data-short', height < 480)
      el.toggleAttribute('data-tight', keyboard && height < 260)
      el.style.setProperty('--input-height', keyboard ? height + 'px' : '')
      el.style.setProperty('--input-top', keyboard ? viewport.top + 'px' : '')
      if (lastField !== field || lastHeight !== height) {
        lastField = field
        lastHeight = height
        clearTimeout(settle)
        if (keyboard && field) {
          settle = setTimeout(() => {
            if (document.activeElement === field) revealField(field)
          }, 90)
        }
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    el.addEventListener('focusin', schedule)
    el.addEventListener('focusout', schedule)
    screen.addEventListener('resize', schedule)
    screen.addEventListener('scroll', schedule)
    return () => {
      el.removeEventListener('focusin', schedule)
      el.removeEventListener('focusout', schedule)
      screen.removeEventListener('resize', schedule)
      screen.removeEventListener('scroll', schedule)
      cancelAnimationFrame(frame)
      clearTimeout(settle)
    }
  }, [root])
}
