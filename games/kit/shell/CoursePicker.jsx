import { focusChoice } from '../play/Frame.jsx'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Circle, ChevronDown, ChevronRight, Layers, LayoutGrid, ListTree, Lock } from 'lucide-react'
import { L, tr } from './i18n.js'
import Sheet from './Sheet.jsx'
import { courseIndex, progressOf } from './course-index.js'
import './course-picker.css'
import './atlas.css'

export const chapterIndexText = (chapter) =>
  chapter.kicker ? L(chapter.kicker) : tr('第 {id} 章', { id: chapter.number ?? String(chapter.id).split('/').at(-1) })

// Commit the destination after the new tree has mounted. A series being browsed in the
// sheet is only a draft, so cancelling never replaces the map or resets its scroll.
export function useCourseNavigation(game, initialLevel, drawer = false) {
  const groups = useMemo(() => courseIndex(game), [game])
  const [route, setRoute] = useState(() => ({
    at: groups.find((g) => g.rows.some((r) => r.chapter.id === initialLevel?.chapter))?.at,
  }))
  const group = groups.find((g) => g.at === route.at) ?? groups[0]
  const viewport = useRef(null)
  const sections = useRef(null)
  const list = drawer ? viewport : sections
  const bar = useRef(null)
  const [index, setIndex] = useState(0)
  const enabled = groups.length > 1 || group.rows.length > 1

  useLayoutEffect(() => {
    if (route.index === undefined) return
    const root = viewport.current
    const target = list.current.children[route.index]
    if (target) {
      const offset = (bar.current?.offsetHeight ?? 0) + 12
      root.scrollTop += target.getBoundingClientRect().top - root.getBoundingClientRect().top - offset
      const focus = target.querySelector('.drawer-chapter-head') ?? target
      focus.focus({ preventScroll: true })
    } else {
      root.scrollTop = 0
    }
  }, [route])

  useLayoutEffect(() => {
    const root = viewport.current
    const track = list.current
    const update = () => {
      const line =
        root.getBoundingClientRect().top + (bar.current?.offsetHeight ?? 0) + Math.min(76, root.clientHeight / 5)
      let i = 0
      for (const section of track.children) {
        if (section.getBoundingClientRect().top > line) break
        i++
      }
      setIndex(Math.max(0, i - 1))
    }
    const observer = new ResizeObserver(update)
    if (drawer) for (const section of track.children) observer.observe(section)
    observer.observe(root)
    observer.observe(track)
    root.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      root.removeEventListener('scroll', update)
    }
  }, [group, route, drawer])
  return { groups, group, enabled, viewport, list, bar, index, jump: (at, index) => setRoute({ at, index }) }
}

// The map and both chooser layers use the same small, legible progress meter.
export function ChapterProgress({ done, total }) {
  return (
    <span className="chapter-count">
      <span>{done} / {total}</span>
      <span className="chapter-track" aria-hidden="true"><span style={{ width: ((done / Math.max(1, total)) * 100) + '%' }} /></span>
    </span>
  )
}

function Status({ progress, number }) {
  if (progress.locked) return <Lock size={14} aria-label={L({ zh: '未解锁', en: 'Locked' })} />
  if (progress.passed) return <Check size={16} aria-label={L({ zh: '已通过', en: 'Cleared' })} />
  return number
}

export default function CoursePicker({ nav, game, solved, all, onPick, drawer = false }) {
  const [draft, setDraft] = useState(null)
  const trigger = useRef(null)
  const { groups, group, index } = nav
  const multi = groups.length > 1
  const title = multi ? L({ zh: '系列与章节', en: 'Series & chapters' }) : tr('章节')
  const series = multi && (L(group.volume.title) || String(group.at + 1))
  const row = group.rows[index] ?? group.rows[0]
  const dismiss = () => {
    setDraft(null)
    trigger.current?.focus({ preventScroll: true })
  }
  if (!row) return null
  const chapter = L(row.chapter.title)
  const number = chapterIndexText(row.chapter)
  if (!nav.enabled) return drawer ? <span>{chapter}</span> : null

  return (
    <>
      <button
        type="button"
        className="course-path"
        aria-label={[title, series, number, chapter].filter(Boolean).join(' · ')}
        aria-haspopup="dialog"
        aria-expanded={draft !== null}
        ref={trigger}
        onClick={() => setDraft(group.at)}
      >
        <ListTree size={18} />
        {multi && (
          <>
            <strong>{series}</strong>
            <ChevronRight className="path-divider" size={15} />
          </>
        )}
        <span className="path-chapter">
          <small>{number}</small>
          <b>{chapter}</b>
        </span>
        <ChevronDown size={17} />
      </button>
      {draft !== null &&
        createPortal(
          <Sheet className={'course-sheet' + (multi ? ' has-series' : '')} title={title} onClose={dismiss}>
            <Directory
              {...{ nav, game, solved, all, draft, setDraft, drawer }}
              pick={(at, k) => {
                dismiss()
                onPick(at, k)
              }}
            />
          </Sheet>,
          document.body,
        )}
    </>
  )
}

function Directory({ nav, game, solved, all, draft, setDraft, drawer, pick }) {
  const { groups, group, index } = nav
  const selected = groups.find((g) => g.at === draft) ?? group
  const multi = groups.length > 1
  const list = useRef(null)
  const seriesButtons = useRef(null)
  const progress = (levels) => progressOf(levels, game, solved, all)
  const here = selected.at === group.at
  const opened = useRef(false)
  useLayoutEffect(() => {
    const focused = list.current.querySelector('[aria-current]') ?? list.current.querySelector('.chapter-option')
    const chosen = seriesButtons.current?.querySelector('[aria-pressed=true]')
    if (!opened.current) (chosen ?? focused)?.focus({ preventScroll: true })
    opened.current = true
    // Scroll only the inner lists, never the map behind this sheet.
    for (const button of [focused, chosen]) {
      if (!button) continue
      const box = button.parentElement
      const rect = box.getBoundingClientRect()
      const option = button.getBoundingClientRect()
      box.scrollTop += option.top - rect.top + (option.height - rect.height) / 2
      box.scrollLeft += option.left - rect.left + (option.width - rect.width) / 2
    }
  }, [selected.at])
  const arrows = (event) => {
    const target = focusChoice(event)
    if (target && event.currentTarget === seriesButtons.current) {
      const index = Array.from(seriesButtons.current.children).indexOf(target)
      if (groups[index]) setDraft(groups[index].at)
    }
  }
  return (
    <div className="course-directory">
      {multi && (
        <div
          className="course-series"
          role="group"
          aria-label={L({ zh: '系列', en: 'Series' })}
          ref={seriesButtons}
          onKeyDown={arrows}
        >
          {groups.map((g) => {
            const status = progress(g.levels)
            return (
              <button type="button" key={g.at} aria-pressed={g.at === draft} onClick={() => setDraft(g.at)}>
                <i>
                  <Status progress={status} number={<Layers size={16} />} />
                </i>
                <b>{L(g.volume.title) || g.at + 1}</b>
                <small>
                  {status.done} / {status.total}
                </small>
              </button>
            )
          })}
        </div>
      )}
      <div className="course-list">
        {!drawer && (
          <button className="course-overview" type="button" onClick={() => pick(selected.at, -1)}>
            <LayoutGrid size={16} />
            {L(multi ? { zh: '系列总览', en: 'Series overview' } : { zh: '关卡总览', en: 'Overview' })}
            <small>{L({ zh: '共 ' + selected.rows.length + ' 章', en: selected.rows.length + ' chapters' })}</small>
            <ChevronRight size={15} />
          </button>
        )}
        <div className="chapter-options" role="group" aria-label={tr('章节')} ref={list} onKeyDown={arrows}>
          {selected.rows.map(({ chapter, levels }, k) => {
            const status = progress(levels)
            return (
              <button
                key={chapter.id}
                type="button"
                className="chapter-option"
                onClick={() => pick(selected.at, k)}
                aria-current={here && index === k ? 'location' : undefined}
                data-state={status.locked ? 'locked' : status.passed ? 'cleared' : 'open'}
              >
                <i>
                  <Status progress={status} number={<Circle size={12} />} />
                </i>
                <span>
                  <small>{chapterIndexText(chapter)}</small>
                  <b>{L(chapter.title)}</b>
                </span>
                <ChapterProgress done={status.done} total={status.total} />
                <ChevronRight size={16} />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
