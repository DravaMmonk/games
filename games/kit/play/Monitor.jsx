import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, Waves } from 'lucide-react'
import { PanelToggle } from './Frame.jsx'
import './monitor.css'

export function MonitorToggle({ title, className = '', ...props }) {
  return (
    <PanelToggle className={'reading-toggle ' + className} {...props}>
      <Waves size={21} />
      {title && <span className="wide-label">{title}</span>}
    </PanelToggle>
  )
}

export function MonitorStepper({ count, current, choose, previous, next, disabled }) {
  return (
    <div className="stepper reading-stepper">
      <button type="button" className="icon" aria-label={previous} title={previous} disabled={disabled}
        onClick={() => choose((current + count - 1) % count)}><ChevronLeft size={19}/></button>
      <b>{current + 1} / {count}</b>
      <button type="button" className="icon" aria-label={next} title={next} disabled={disabled}
        onClick={() => choose((current + 1) % count)}><ChevronRight size={19}/></button>
    </div>
  )
}

// The lesson supplies only visible readings. A pending column has no actual
// value, even in its accessible name. Each column is one selectable case.
export function ReadingStrip({ heading, labels, count, current, choose, label, cell, missed, locked }) {
  const strip = useRef(null)
  const dragging = useRef(false)
  useEffect(() => {
    const el = strip.current
    const active = el.querySelector('.active')
    if (!active) return
    const inset = el.querySelector('.names').offsetWidth
    if (active.offsetLeft < el.scrollLeft + inset) el.scrollLeft = Math.max(0, active.offsetLeft - inset - 4)
    else if (active.offsetLeft + active.offsetWidth > el.scrollLeft + el.clientWidth)
      el.scrollLeft = active.offsetLeft + active.offsetWidth - el.clientWidth + 12
  }, [current, count, locked])
  return (
    <div ref={strip} className="reading-strip"
      onKeyDown={event => {
        if (locked || !['ArrowLeft','ArrowRight'].includes(event.key)) return
        event.preventDefault()
        const to = Math.min(count - 1, Math.max(0, current + (event.key === 'ArrowRight' ? 1 : -1)))
        choose(to)
        strip.current.querySelectorAll('.beat')[to]?.focus({ preventScroll: true })
      }}>
      <div className="names">
        <span>{heading}</span>
        {labels.map((name, i) => <span key={i}>{name}</span>)}
      </div>
      {Array.from({ length: count }, (_, t) => (
        <button type="button" key={t} disabled={locked} aria-label={label(t)}
          className={'beat' + (current === t ? ' active' : '') + (missed?.(t) ? ' miss' : '')}
          aria-pressed={t === current} onClick={() => choose(t)}
          onPointerDown={event => {
            if (locked || event.pointerType === 'touch') return
            dragging.current = true
            event.currentTarget.releasePointerCapture?.(event.pointerId)
          }}
          onPointerEnter={event => {
            if (dragging.current && event.buttons && !locked) choose(t)
          }}
          onPointerUp={() => { dragging.current = false }}>
          <span>{t + 1}</span>
          {labels.map((_, j) => {
            const { role, text, on, bad, pending } = cell(t, j)
            return (
              <span key={j} className={[role, on && 'on', bad && 'bad', pending && 'pending'].filter(Boolean).join(' ')}>
                <b>{pending ? '–' : text}</b>
              </span>
            )
          })}
        </button>
      ))}
    </div>
  )
}
