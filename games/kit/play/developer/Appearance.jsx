import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, RotateCcw, Search, SlidersHorizontal } from 'lucide-react'
import { focusChoice } from '../Frame.jsx'
import { playDefaults, playOptionsSchema } from '../../engine/play-options.js'
import { PartArt } from '../parts/PartArt.jsx'
import { artKeys, artKeyFor, artLabel, shortPartName } from '../parts/catalog.js'
import { Toggle } from './controls.jsx'
import './appearance.css'

// Only explicit overrides travel with an author's game. Unchanged options
// continue to inherit defaults even after re-exporting the course.
function withOption(value, key, next) {
  const copy = { ...value, [key]: next }
  if (next === playDefaults[key] || (key === 'art' && !Object.keys(next).length)) delete copy[key]
  return copy
}

const groups = [
  { field: 'panels', label: '手机题面', names: { auto: '随滚动', manual: '默认固定' } },
  { field: 'speed', label: '验证速度' },
  { field: 'motion', label: '元件动效', names: { full: '完整', reduced: '轻量', off: '关闭' } },
]

function Choice({ label, field, names, value, onPick }) {
  return (
    <div className="da-choice">
      <span>{label}</span>
      <div role="group" aria-label={label} onKeyDown={focusChoice}>
        {playOptionsSchema.fields[field].values.map((option) => (
          <button key={option} type="button" aria-pressed={value === option} onClick={() => onPick(option)}>
            {names?.[option] ?? option + '×'}
          </button>
        ))}
      </div>
    </div>
  )
}

const perPage = 12
const defaultGraphic = (part) => artKeyFor(part.origin ?? part.id)
const graphicFor = (part, art) => art[part.id] ?? art[shortPartName(part.id)] ?? defaultGraphic(part)
const symbols = artKeys.map((id) => ({ id, label: artLabel(id), graphic: id }))
const queryKey = (text) => text.trim().toLowerCase().replace(/\s+/g, '')

// Parts and pictures use the same searchable picker. Only one page of
// static SVGs is mounted. The current part above it previews the motion.
function Picker({ items, kind, selected, onPick }) {
  const [query, search] = useState('')
  const [page, setPage] = useState(() =>
    Math.floor(
      Math.max(
        0,
        items.findIndex((item) => item.id === selected),
      ) / perPage,
    ),
  )
  const term = queryKey(query)
  const matches = !term ? items : items.filter((item) => queryKey(item.label + ' ' + item.id).includes(term))
  const pages = Math.max(1, Math.ceil(matches.length / perPage))
  const at = Math.min(page, pages - 1)
  const section = matches.slice(at * perPage, (at + 1) * perPage)
  return (
    <div className="da-picker">
      {(items.length > perPage || query) && (
        <div className="da-search">
          <span>
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label={'搜索' + kind}
              placeholder={'搜索' + kind}
              autoComplete="off"
              value={query}
              onChange={(event) => {
                search(event.target.value)
                setPage(0)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault()
                  search('')
                  setPage(0)
                }
              }}
            />
          </span>
          {pages > 1 && (
            <>
              <button type="button" aria-label={'上一页' + kind} disabled={at === 0} onClick={() => setPage(at - 1)}>
                <ChevronLeft size={18} />
              </button>
              <small aria-live="polite">
                {at + 1} / {pages}
              </small>
              <button
                type="button"
                aria-label={'下一页' + kind}
                disabled={at === pages - 1}
                onClick={() => setPage(at + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
        </div>
      )}
      {section.length ? (
        <div className="da-grid" role="group" aria-label={kind + '列表'} onKeyDown={focusChoice}>
          {section.map(({ id, label, graphic, changed }) => (
            <button
              key={id}
              type="button"
              title={label + ' · ' + id}
              aria-label={kind + ' · ' + label + (changed ? '，已自定义' : '')}
              aria-pressed={selected ? id === selected : undefined}
              onClick={(event) => onPick(id, event.currentTarget)}
            >
              <PartArt part={id} artKey={graphic} size={32} motion="off" />
              <span>{label}</span>
              {selected === id && <Check className="da-check" size={14} aria-hidden="true" />}
              {changed && <i aria-hidden="true" />}
            </button>
          ))}
        </div>
      ) : (
        <div className="da-empty" role="status">
          没有匹配的{kind}，试试其他名称
        </div>
      )}
    </div>
  )
}

function PartPicker({ parts, art, motion, onChange }) {
  const [id, choose] = useState(null)
  const back = useRef(null)
  const previous = useRef(null)
  const items = parts.map((part) => {
    const graphic = graphicFor(part, art)
    const original = defaultGraphic(part)
    const fallback = original === 'chip' ? shortPartName(part.id) : artLabel(original)
    const label = part.label && part.label !== part.id ? part.label : fallback
    return { ...part, label, graphic, changed: graphic !== original }
  })
  const part = items.find((item) => item.id === id)
  useLayoutEffect(() => {
    const anchor = id ? back.current : previous.current
    if (!anchor) return
    anchor.focus({ preventScroll: true })
    anchor.scrollIntoView({ block: 'nearest' })
  }, [id])

  const assign = (graphic) => {
    if (graphic === part.graphic) return
    const copy = { ...art, [id]: graphic }
    const inherited = id === shortPartName(id) ? undefined : art[shortPartName(id)]
    if (graphic === (inherited ?? defaultGraphic(part))) delete copy[id]
    onChange(copy)
  }
  return (
    <div
      className="da-library"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented && part) {
          event.preventDefault()
          choose(null)
        }
      }}
    >
      <div hidden={!!part}>
        <Picker
          kind="元件"
          items={items}
          onPick={(key, button) => {
            previous.current = button
            choose(key)
          }}
        />
      </div>
      {part && (
        <>
          <div className="da-current">
            <button type="button" ref={back} onClick={() => choose(null)} aria-label="返回元件列表">
              <ChevronLeft size={18} />
            </button>
            <PartArt key={part.graphic} part={id} artKey={part.graphic} size={36} state="running" motion={motion} />
            <span aria-live="polite">
              <strong>{part.label}</strong>
              <small>{artLabel(part.graphic)}</small>
            </span>
            {part.changed && (
              <button
                type="button"
                aria-label="恢复元件默认图标"
                title="恢复元件默认图标"
                onClick={() => assign(defaultGraphic(part))}
              >
                <RotateCcw size={17} />
              </button>
            )}
          </div>
          <Picker kind="图标" items={symbols} selected={part.graphic} onPick={assign} />
        </>
      )}
    </div>
  )
}

function Options({ value, parts, onChange }) {
  const settings = { ...playDefaults, ...value }
  const set = (key) => (next) => {
    if (settings[key] !== next) onChange(withOption(value, key, next))
  }
  const [library, showLibrary] = useState(false)
  const [confirm, ask] = useState(false)
  const art = settings.art ?? {}
  const sample = parts.find((part) => Object.hasOwn(art, part.id)) ?? parts[0]
  const count = Object.keys(art).length
  const modified =
    count || ['stops', 'scene', 'motion', 'speed', 'panels'].some((key) => settings[key] !== playDefaults[key])
  return (
    <div
      className="da-options"
      onClickCapture={(e) => {
        if (confirm && !e.target.closest('.da-reset')) ask(false)
      }}
    >
      <div className="da-toggles">
        <Toggle label="关卡进度" checked={settings.stops} onChange={set('stops')} />
        <Toggle label="任务插画" checked={settings.scene} onChange={set('scene')} />
      </div>
      {groups.map((group) => (
        <Choice key={group.field} {...group} value={settings[group.field]} onPick={set(group.field)} />
      ))}
      {sample && (
        <>
          <button
            type="button"
            className="da-title"
            aria-label="元件图标"
            aria-expanded={library}
            onClick={() => showLibrary(!library)}
          >
            <PartArt
              part={sample.id}
              artKey={graphicFor(sample, art)}
              size={32}
              state="running"
              motion={settings.motion}
            />
            元件图标
            {count > 0 && <small>已改 {count}</small>}
            <ChevronDown size={17} />
          </button>
          {library && <PartPicker art={art} parts={parts} motion={settings.motion} onChange={set('art')} />}
        </>
      )}
      {!!modified && (
        <div className="da-reset">
          {confirm ? (
            <>
              <button type="button" onClick={() => ask(false)}>
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  ask(false)
                  onChange({})
                }}
              >
                确认恢复默认
              </button>
            </>
          ) : (
            <button type="button" onClick={() => ask(true)}>
              <RotateCcw size={15} />
              恢复默认
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Appearance({ value = {}, parts = [], onChange }) {
  const [open, show] = useState(false)
  const id = useId()
  return (
    <div className="dev-appearance">
      <button type="button" className="da-title" aria-expanded={open} aria-controls={id} onClick={() => show(!open)}>
        <SlidersHorizontal size={19} aria-hidden="true" />
        界面与动效
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <div id={id} hidden={!open}>
        {open && <Options value={value} parts={parts} onChange={onChange} />}
      </div>
    </div>
  )
}
