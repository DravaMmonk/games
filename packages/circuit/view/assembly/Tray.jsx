import { useLayoutEffect, useRef, useState } from 'react'
import { Info, Plus, Search } from 'lucide-react'
import './tray.css'

// The course supplies the face and the placement command. Native touch pan
// stays in charge until the board's drag sensor takes the pointer.
function useTrayScroll(count) {
  const list = useRef(null)
  useLayoutEffect(() => {
    const el = list.current
    const edges = () => {
      el.classList.toggle('more-left', el.scrollLeft > 1)
      el.classList.toggle('more-right', el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
      if (el.scrollWidth) {
        el.style.setProperty('--thumb', (100 * el.clientWidth) / el.scrollWidth + '%')
        el.style.setProperty('--start', (100 * el.scrollLeft) / el.scrollWidth + '%')
      }
    }
    const scroll = (event) => {
      if (event.ctrlKey || event.deltaX || event.defaultPrevented || el.scrollWidth <= el.clientWidth) return
      event.preventDefault()
      const step = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? el.clientWidth : 1
      el.scrollLeft += event.deltaY * step
    }
    const observer = new ResizeObserver(edges)
    observer.observe(el)
    for (const child of el.children) observer.observe(child)
    edges()
    el.addEventListener('scroll', edges)
    el.addEventListener('wheel', scroll, { passive: false })
    return () => {
      el.removeEventListener('scroll', edges)
      el.removeEventListener('wheel', scroll)
      observer.disconnect()
    }
  }, [count])
  return list
}

export function TrayFace({ icon, label, fresh }) {
  return <>
    <i className="assembly-icon">{icon}</i>
    <span className="assembly-label">{label}</span>
    {fresh && <em className="assembly-new">{fresh}</em>}
  </>
}

export function AssemblyTray({
  items,
  place,
  onPress,
  renderFace,
  buttonProps,
  renderGroup,
  label,
  className,
  scrollClass,
  trackClass,
  trayRef,
  locked,
  start,
  slot,
  overlay,
  indicator,
}) {
  const list = useTrayScroll(items.length)
  const part = (item, grouped = false) => (
    <button
      key={item.type}
      type="button"
      data-tray={item.onPick ? undefined : item.type}
      data-family={item.family}
      data-assembly-part={grouped ? undefined : 'tray'}
      {...buttonProps(item, grouped)}
      onPointerDown={onPress && !item.onPick ? (event) => onPress(event, item.type) : undefined}
      onContextMenu={onPress ? (event) => event.preventDefault() : undefined}
      onClick={(event) => {
        if (item.onPick) item.onPick(event)
        // A press sensor already handled pointer taps. Keyboard clicks
        // always take the same route as selecting from the catalogue.
        else if (!onPress || event.detail === 0) place(item.type)
      }}
    >
      {renderFace(item, grouped)}
    </button>
  )
  const entries = items.map((item) => (item.children ? renderGroup(item, (child) => part(child, true)) : part(item)))
  return (
    <section ref={trayRef} className={className} data-trash="" aria-label={label} inert={locked}>
      {start}
      <div className={scrollClass + ' assembly-tray-scroll'} ref={list}>
        {trackClass ? <div className={trackClass}>{entries}</div> : entries}
        {indicator}
      </div>
      {slot}
      {overlay}
    </section>
  )
}

export function TraySlot({ title, open, toggle, children, icon = <Plus size={21} aria-hidden="true" />, ...props }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-haspopup="dialog"
      aria-expanded={!!open}
      data-tray-slot=""
      onClick={toggle}
      {...props}
    >
      {icon}
      {children}
    </button>
  )
}

export function trayParts(items, folded) {
  const flatten = (list) => list.flatMap((item) => item.children ?? [item]).filter((item) => item.type && !item.onPick)
  const visible = flatten(items)
  const all = [...new Map([...visible, ...flatten(folded)].map((item) => [item.type, item])).values()]
  return { all, visible }
}

// Keep the catalogue mounted during inspection. A host with its own dialog
// stack may handle inspect directly, without replacing the search or list.
export function TrayCatalog({
  all,
  visible,
  add,
  panel,
  label,
  description,
  renderFace,
  inspectLabel,
  renderDetail,
  onInspect,
  searchLabel,
  emptyLabel,
  pickLabel,
  classes = {},
  infoIcon = <Info size={17} />,
}) {
  const [detail, inspect] = useState(null)
  const [query, filter] = useState('')
  if (panel) return panel(add, visible)
  const term = query.trim().toLowerCase()
  const hits = all.filter(
    (item) => !term || [label(item), description(item), item.type].join(' ').toLowerCase().includes(term),
  )
  return (
    <>
      {all.length > 5 && (
        <label className={classes.search ?? 'catalog-search'}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label={searchLabel}
            value={query}
            placeholder={searchLabel}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
      )}
      <div className={classes.items ?? 'catalog-items'}>
        {hits.map((item) => (
          <div className={classes.item ?? 'catalog-item'} key={item.type} data-family={item.family}>
            <button
              type="button"
              className={classes.pick}
              aria-label={pickLabel?.(item)}
              onClick={() => add(item.type)}
            >
              {renderFace(item)}
            </button>
            {(onInspect || item.desc) && (
              <button
                type="button"
                className={classes.detail}
                aria-label={inspectLabel(item)}
                title={inspectLabel(item)}
                aria-haspopup="dialog"
                onClick={(event) => {
                  if (onInspect) onInspect(item)
                  else inspect({ item, target: event.currentTarget })
                }}
              >
                {infoIcon}
              </button>
            )}
          </div>
        ))}
        {!hits.length && <p>{emptyLabel}</p>}
      </div>
      {detail && renderDetail(detail, () => inspect(null))}
    </>
  )
}
