import { useLayoutEffect, useState } from 'react'
import { Check, ChevronDown, Lock, Map, Play, Star, X } from 'lucide-react'
import { L, tr } from './i18n.js'
import { Markup } from './Markup.jsx'
import { NeededNote, useNeeded } from './LevelMap.jsx'
import CoursePicker, { ChapterProgress, useCourseNavigation } from './CoursePicker.jsx'
import { progressOf } from './course-index.js'
import { useOverlay } from './useOverlay.js'
import './level-picker.css'

function LevelRow({ game, level, solved, all, current, needed, onOpen, onLocked }) {
  const done = solved.has(level.id)
  const open = game.isOpen(level, solved, all)
  const here = level.id === current
  const Status = !open ? Lock : done ? Check : Play
  const classes = [
    'map-node drawer-level',
    !open ? 'is-locked' : done ? 'is-solved' : 'is-open',
    here && 'is-here',
    needed.ids.has(level.id) && 'is-needed',
    needed.asked === level.id && 'is-asked',
  ].filter(Boolean).join(' ')
  return (
    <button
      className={classes}
      type="button"
      data-level={level.id}
      aria-current={here ? 'page' : undefined}
      aria-disabled={!open}
      onClick={() => open ? onOpen(level.id) : onLocked(level)}
    >
      <b className="drawer-level-number">{game.levelLabel(level)}</b>
      <span className="drawer-level-title"><Markup text={level.title} /></span>
      {level.optional && <Star size={15} aria-label={L({ zh: '选做', en: 'Optional' })} />}
      {level.skippable && !level.optional && <small>{tr('可跳过')}</small>}
      <Status size={17} strokeWidth={done ? 3 : 2}
        aria-label={!open ? L({ zh: '未解锁', en: 'Locked' }) : done ? L({ zh: '已通过', en: 'Cleared' }) : undefined}
        aria-hidden={open && !done || undefined}
      />
    </button>
  )
}

export default function LevelDrawer({ game, current, solved, all, onOpen, onClose, onOverview }) {
  const nav = useCourseNavigation(game, game.byId[current], true)
  const { rows, levels } = nav.group
  const list = nav.list
  const chapterOf = game.byId[current]?.chapter
  const [openChapters, setOpenChapters] = useState(() => new Set([chapterOf]))
  const overlay = useOverlay(onClose, { modal: true, focus: false })
  const needed = useNeeded(game, solved, all)
  const { done, total } = progressOf(levels, game, solved, all)
  const title = L({ zh: '选择关卡', en: 'Choose a level' })

  useLayoutEffect(() => {
    const previous = document.activeElement
    const here = list.current.querySelector('[aria-current="page"]')
    const focus = here ?? overlay.current.querySelector('.drawer-close')
    focus.focus({ preventScroll: true })
    // Scroll the list only. Opening this picker should never move the workbench.
    if (here) {
      const box = list.current.getBoundingClientRect()
      const row = here.getBoundingClientRect()
      list.current.scrollTop += row.top - box.top - (box.height - row.height) / 2
    }
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }) }
  }, [current, list, overlay])

  const toggle = (id) =>
    setOpenChapters((open) => {
      const next = new Set(open)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const pick = (at, k) => {
    const id = nav.groups.find((group) => group.at === at).rows[k].chapter.id
    needed.clear()
    setOpenChapters((open) => new Set([...open, id]))
    nav.jump(at, k)
  }
  const slide = (event) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (!step) return
    const buttons = Array.from(list.current.querySelectorAll('button'))
    const next = buttons[buttons.indexOf(event.target) + step]
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }
  const ask = (level) => {
    // Open prerequisite chapters together with the note, before it locates a row.
    const required = game.needed(level, solved).map((item) => item.chapter)
    setOpenChapters((open) => new Set([...open, ...required]))
    needed.ask(level.id)
  }

  return (
    <section ref={overlay} role="dialog" aria-modal="true" aria-label={title} className="level-drawer level-picker">
      <header className="drawer-head">
        <div className="drawer-title">
          <h2>{title}</h2>
          {onOverview && (
            <button className="drawer-overview" type="button" onClick={onOverview}>
              <Map size={17} aria-hidden="true" />{L({ zh: '完整地图', en: 'Full map' })}
            </button>
          )}
          <button className="drawer-close" type="button" onClick={onClose} aria-label={tr('关闭')}>
            <X size={21} />
          </button>
        </div>
        <div className="drawer-path">
          <CoursePicker drawer {...{ nav, game, solved, all }} onPick={pick} />
          <span className="drawer-count"><Check size={15} aria-hidden="true" />{done} / {total}</span>
        </div>
        <progress className="drawer-progress" value={done} max={total || 1}
          aria-label={L({ zh: '系列进度', en: 'Series progress' })} />
      </header>

      <div className="drawer-list" ref={list} onKeyDown={slide}>
        {rows.map(({ chapter, levels: inChapter }) => {
          const progress = progressOf(inChapter, game, solved, all)
          const expanded = openChapters.has(chapter.id)
          const state = progress.passed ? ' is-cleared' : progress.locked ? ' is-locked' : ''
          return (
            <section key={chapter.id} className={'drawer-chapter' + state + (chapter.id === chapterOf ? ' is-current' : '')}>
              <button type="button" className="drawer-chapter-head" onClick={() => toggle(chapter.id)} aria-expanded={expanded}>
                <span className="drawer-chapter-index">{chapter.number ?? String(chapter.id).split('/').at(-1)}</span>
                <span className="drawer-chapter-title">{L(chapter.title)}</span>
                {progress.locked ? <Lock size={14} aria-label={L({ zh: '未解锁', en: 'Locked' })} />
                  : progress.passed && <Check size={16} aria-label={L({ zh: '已通过', en: 'Cleared' })} />}
                <ChapterProgress done={progress.done} total={progress.total} />
                <ChevronDown size={16} className="drawer-chevron" aria-hidden="true" />
              </button>
              {expanded && (
                <div className="map-tree drawer-levels">
                  {inChapter.map((level) => (
                    <LevelRow key={level.id} {...{ game, level, solved, all, current, needed, onOpen }} onLocked={ask} />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
      <NeededNote game={game} needed={needed} onOpen={onOpen} />
    </section>
  )
}
