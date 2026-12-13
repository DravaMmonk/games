import { useId, useLayoutEffect, useRef } from 'react'
import { Inbox, Waves } from 'lucide-react'
import { PlayConsole, PlayDock } from './Frame.jsx'
import './floating-console.css'

// Keep both panels mounted. Switching views must preserve
// tray scroll position, the chosen test, focus and the board's drag sensors.
export default function FloatingConsole({ panels, tray, monitor, monitorControl, action, busy, translate }) {
  const label = (zh, en) => translate({ zh, en })
  const trayName = label('元件托盘', 'Parts tray')
  const screen = monitorControl?.label ?? label('监视区', 'Monitor')
  const labels = { tray: trayName, monitor: screen }
  const id = useId()
  const deck = useRef(null)
  const active = panels.tool
  useLayoutEffect(() => {
    const root = deck.current
    const visible = root.querySelector('[data-open]')
    const measure = () => root.style.setProperty('--deck-height', visible ? visible.offsetHeight + 'px' : '0px')
    measure()
    if (!visible) return
    // A card can change height as results arrive. Its parent has its own
    // observer, so commit the new height at the next animation frame.
    let frame
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    })
    resize.observe(visible)
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
    }
  }, [active, Boolean(tray), Boolean(monitor)])

  // Reserve just the visible controls. If the player reached the last
  // output, keep it in view as the drawer opens or changes size.
  useLayoutEffect(() => {
    const stack = deck.current
    const bar = stack.parentElement
    const host = bar.parentElement
    const board = host.querySelector(':scope > .pl-scroll')
    if (!board) return
    let frame, inset, room
    const fit = () => {
      const { bottom, height } = bar.getBoundingClientRect()
      const available = bottom - board.getBoundingClientRect().top
      if (room !== available) {
        room = available
        bar.style.setProperty('--work-height', room + 'px')
      }
      if (height !== inset) {
        // The end of the brief on a short board isn't the last output.
        const range = parseFloat(board.style.getPropertyValue('--task-range')) || 0
        const atEnd = board.scrollTop > range && board.scrollHeight - board.clientHeight - board.scrollTop <= 1
        inset = height
        host.style.setProperty('--console-inset', height + 'px')
        if (atEnd) board.scrollTop = board.scrollHeight
      }
    }
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    })
    // WebKit can coalesce the last fractional height change into the previous
    // resize notification. Align the tools to the final edge, too.
    const finish = event => {
      if (event.target === stack && event.propertyName === 'height') fit()
    }
    fit()
    stack.addEventListener('transitionend', finish)
    resize.observe(bar)
    resize.observe(board, { box: 'border-box' })
    return () => {
      stack.removeEventListener('transitionend', finish)
      cancelAnimationFrame(frame)
      resize.disconnect()
      host.style.removeProperty('--console-inset')
    }
  }, [Boolean(tray), Boolean(monitor)])

  function panel(name, body) {
    return body && (
      <section key={name} id={id + name} className={'float-card ' + name + '-card'}
        aria-label={labels[name]} data-open={active === name || undefined} inert={active !== name}>
        {body}
      </section>
    )
  }
  function toggle(name, Icon) {
    const open = active === name
    const caption = (open ? label('收起', 'Close ') : label('展开', 'Open ')) + labels[name]
    return (
      <button type="button" className={'float-key ' + name + '-key'} aria-label={caption} title={caption}
        aria-expanded={open} aria-controls={id + name} disabled={busy}
        onClick={() => panels.chooseTool(open ? null : name)}>
        <Icon size={24} strokeWidth={2.25} aria-hidden="true" />
      </button>
    )
  }
  return (
    <PlayConsole className="float-console" busy={busy}>
      <div className="float-deck" ref={deck} data-active={active}>
        {panel('tray', tray)}
        {panel('monitor', monitor)}
      </div>
      <PlayDock className="float-keys">
        {tray && toggle('tray', Inbox)}
        {monitor && toggle('monitor', monitorControl?.icon ?? Waves)}
        {action}
      </PlayDock>
    </PlayConsole>
  )
}
