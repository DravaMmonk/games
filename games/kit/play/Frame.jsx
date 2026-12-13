import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, Flag, Lightbulb, Map as MapIcon, Pin, Settings, X } from 'lucide-react'
import { useOverlay, useWorkspaceKeys } from '../shell/useOverlay.js'
import { usePlayOptions } from './options.jsx'
import { appearances } from './appearance.js'
import './frame.css'

// Keep a pin for the current level, including when the
// player switches steps, alternate circuits or screen layouts.
const Pinned = createContext(null)
export function TaskPinScope({ children }) {
  const { panels } = usePlayOptions()
  const pinned = useRef(panels === 'manual')
  return <Pinned.Provider value={pinned}>{children}</Pinned.Provider>
}

export function useTaskPin() {
  const local = useRef(false)
  return useContext(Pinned) ?? local
}

export function PlayHeader({ className = '', children }) {
  const { motion } = usePlayOptions()
  return (
    <header data-motion={motion} className={'play-header ' + className}>
      {children}
    </header>
  )
}

// The emblem belongs to the map control's hit area, including on phones.
export function CourseSwitch({ emblem, name, label, onClick, expanded }) {
  return (
    <button
      type="button"
      className="course-switch drawer-toggle"
      aria-haspopup="dialog"
      aria-expanded={expanded}
      aria-label={label}
      title={name + ' · ' + label}
      onClick={onClick}
    >
      <i className="course-seal" aria-hidden="true">
        {emblem}
      </i>
      <strong>{name}</strong>
      <span className="course-location">
        <MapIcon size={18} />
        <span>{label}</span>
        <ChevronDown size={14} />
      </span>
    </button>
  )
}

// Undefined on desktop. On phones the hint shares its action group with the pin.
export const MissionActions = createContext(undefined)

export function PhoneLevelBar({ className, emblem, number, name, titleMark, mapLabel, onMap, mapOpen,
  settingsLabel, onSettings, settingsOpen, children }) {
  return (
    <PlayHeader className={`phone-level-bar ${className}`}>
      <h1 className="level-identity" aria-label={`${number} ${name}`} data-long={name.length > 3 || undefined}>
        <button type="button" className="level-map-key drawer-toggle" aria-label={mapLabel}
          aria-haspopup="dialog" aria-expanded={mapOpen} onClick={onMap} title={name}>
          <span className="level-emblem" aria-hidden="true">{emblem}</span>
          <span className="level-number">{number}</span>
          <span className="level-name" {...titleMark}>{name}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </h1>
      {children}
      <button type="button" className="level-settings" aria-label={settingsLabel} title={settingsLabel}
        aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onSettings}>
        <Settings size={21} aria-hidden="true" />
      </button>
    </PlayHeader>
  )
}

export function LevelHint({ label, ...props }) {
  return (
    <button type="button" className="level-hint hint-toggle" aria-label={label} aria-haspopup="dialog" title={label} {...props}>
      <Lightbulb size={21} fill="var(--play-gold)" aria-hidden="true" />
    </button>
  )
}

export function TaskPin({ panels, label, release }) {
  const text = panels.pinned ? release : label
  return (
    <button type="button" className="task-pin" aria-pressed={panels.pinned} aria-label={text}
      title={text} onClick={panels.togglePin}>
      <Pin size={20} aria-hidden="true" />
    </button>
  )
}

export function PanelToggle({ folded, disabled, label, target, className, onFold, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      className={'panel-toggle ' + className}
      aria-label={label}
      title={label}
      aria-expanded={!folded}
      aria-controls={target}
      onClick={() => onFold(!folded)}
    >
      {children}
      <ChevronDown size={18} aria-hidden="true" />
    </button>
  )
}

// The monitor, tray and validation controls have one edge, one running state
// and one safe area. Their contents remain specific to the current task.
export function PlayConsole({ children, busy, folded, className = '' }) {
  const { motion } = usePlayOptions()
  return (
    <div className={'play-console ' + className} data-motion={motion} data-folded={folded || undefined} data-busy={busy || undefined}>
      {children}
    </div>
  )
}

// Arrows explore a group without activating an answer, navigating a level
// or consuming an attempt. Enter and Space use the normal button handler.
export function focusChoice(event) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const key = event.key
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -1, ArrowDown: 1 }[key]
  if (!step && key !== 'Home' && key !== 'End') return
  const items = [...event.currentTarget.querySelectorAll('button:enabled')].filter(
    (button) => !button.closest('[inert]') && button.getClientRects().length,
  )
  const index = items.indexOf(event.target)
  if (index < 0) return
  const target = key === 'Home' ? items[0] : key === 'End' ? items.at(-1) : items[index + step]
  if (!target) return
  event.preventDefault()
  target.focus()
  return target
}

// Show a moving window for a long chapter. The complete list stays in the map.
export function LevelStops({ items, current, className = '', onPick, onLocked, check }) {
  const at = items.findIndex((item) => item.id === current)
  const { stops } = usePlayOptions()
  if (!stops || at < 0 || items.length < 2) return null
  const first = Math.max(0, Math.min(at - 3, items.length - 7))
  return (
    <div className={'play-stops ' + className} onKeyDown={focusChoice}>
      {items.slice(first, first + 7).map(({ id, label, done, blocked, badge }, index) => (
        <button
          key={id}
          type="button"
          title={label}
          aria-label={label}
          aria-current={id === current ? 'step' : undefined}
          aria-disabled={blocked || undefined}
          data-blocked={blocked ? '' : undefined}
          className={id === current ? 'here' : done ? 'done' : ''}
          onClick={() => {
            if (blocked) onLocked(id)
            else if (current !== id) onPick(id)
          }}
        >
          {done ? check : (badge ?? first + index + 1)}
        </button>
      ))}
    </div>
  )
}

export function MissionBand({ panels, className, controls, navigation, art, scene, children }) {
  const { scene: illustrate } = usePlayOptions()
  const [actions, setActions] = useState(null)
  const [folded, fold] = useState(false)
  const id = useId()
  const closed = panels?.taskFolded ?? folded
  const { expand, collapse } = controls
  return (
    <section
      className={`play-mission ` + className + (closed && !panels?.phone ? ' is-folded folded' : '')}
      data-pinned={panels?.phone && panels.pinned || undefined}
      data-scene={(illustrate && scene) || undefined}
      data-illustrated={illustrate && art ? true : undefined}
    >
      {illustrate && art}
      {panels?.phone && (
        <div className="mission-tools">
          {navigation}
          <div className="mission-actions" ref={setActions}>
            <TaskPin panels={panels} label={controls.pin} release={controls.unpin} />
          </div>
        </div>
      )}
      <div className="mission-copy mission" id={id}>
        <MissionActions.Provider value={panels?.phone ? actions : undefined}>{children}</MissionActions.Provider>
      </div>
      {!panels?.phone && (
        <PanelToggle
          className="mission-fold"
          target={id}
          folded={closed}
          label={closed ? expand : collapse}
          onFold={panels?.setTaskFolded ?? fold}
        />
      )}
    </section>
  )
}

export function PlayDock({ className = '', children }) {
  return <footer className={`play-dock ` + className}>{children}</footer>
}

export function PlayAction({ className = '', icon, label, busy, pass, failed, submit = true, ...props }) {
  const button = useRef(null)
  const SubmitIcon = failed ? X : pass ? Check : Flag
  // Keyboard, touch and mouse all use the current action, including fast-forward.
  useWorkspaceKeys(event => {
    const current = button.current
    if (!submit || !current?.getClientRects().length || current.disabled || current.closest('[inert], [hidden]')) return
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.altKey) return
    if (event.target.closest?.('input, textarea, select, dialog, [contenteditable]:not([contenteditable="false"])')) return
    event.preventDefault()
    if (!event.repeat) current.click()
  })
  return (
    <button
      type="button"
      ref={button}
      aria-keyshortcuts={submit ? 'Control+Enter Meta+Enter' : undefined}
      data-submit={submit ? '' : undefined}
      className={`play-action ` + className + (busy ? ' is-busy' : '') + (pass ? ' is-pass' : failed ? ' is-fail' : '')}
      {...props}
    >
      {submit && !busy ? <SubmitIcon size={18} strokeWidth={pass || failed ? 3 : 2} fill={pass || failed ? "none" : "currentColor"} aria-hidden="true" /> : icon}
      <span>{label}</span>
    </button>
  )
}

export function PlayDialog({ title, close, children, wide, closeLabel = '关闭', className = '' }) {
  // The dialog stays outside the scrollable, collapsible brief.
  const host = useContext(MissionActions)?.closest('.game')
  const ref = useOverlay(close)
  const backdrop = useRef(false)
  useLayoutEffect(() => {
    const dialog = ref.current
    const previous = document.querySelector('dialog[open]:not([inert])')
    const scroll = previous?.scrollTop
    dialog.showModal()
    if (previous) {
      previous.inert = true
      previous.setAttribute('aria-hidden', 'true')
    }
    return () => {
      if (previous) {
        previous.inert = false
        previous.removeAttribute('aria-hidden')
      }
      dialog.close()
      if (previous?.open) previous.scrollTop = scroll
    }
  }, [])
  const content = (
    <dialog
      ref={ref}
      className={`play-dialog ` + className + (wide ? ' wide' : '')}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onPointerDown={(event) => {
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
        backdrop.current =
          event.target === event.currentTarget &&
          (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      }}
      onClick={(event) => {
        if (backdrop.current && event.target === event.currentTarget) close()
        backdrop.current = false
      }}
      aria-label={title}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button type="button" className="icon dialog-back" aria-label={closeLabel} title={closeLabel} onClick={close}>
            <X size={21} />
          </button>
        </header>
        <section>{children}</section>
      </div>
    </dialog>
  )
  return host ? createPortal(content, host) : content
}

export function HintDialog({ hints, count, reveal, close, labels }) {
  const list = useRef(null)
  useLayoutEffect(() => {
    list.current?.lastElementChild?.scrollIntoView({ block: 'nearest' })
  }, [count])
  return (
    <PlayDialog
      className="play-hints"
      title={labels.title}
      closeLabel={labels.close}
      close={close}
    >
      <ol ref={list} aria-live="polite" aria-relevant="additions">
        {hints.slice(0, count).map((hint, i) => (
          <li key={i}>
            <div>{hint}</div>
          </li>
        ))}
      </ol>
      <div className="actions">
        {count < hints.length && (
          <button type="button" className="btn" onClick={() => reveal(count + 1)}>
            {labels.next}
          </button>
        )}
        <button type="button" className="btn primary" onClick={close}>
          {labels.back}
        </button>
      </div>
    </PlayDialog>
  )
}

// Each course supplies its labels. The theme order, preview colours and hit areas stay the same.
export function ThemeChoices({ theme, choose, title, label }) {
  return (
    <div className="play-themes" role="group" aria-label={title} onKeyDown={focusChoice}>
      {appearances.map((id) => (
        <button key={id} type="button" aria-pressed={theme === id} onClick={() => choose(id)}>
          <i aria-hidden="true" className={'theme-swatch swatch-' + id} />
          {label(id)}
        </button>
      ))}
    </div>
  )
}
