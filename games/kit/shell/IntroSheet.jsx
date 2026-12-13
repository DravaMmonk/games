import { T as catalogText } from 'kernel/words'
import { createElement, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { L, tr } from './i18n.js'
import { Markup } from './Markup.jsx'
import { readShow } from '../engine/views.js'
import Show from '../views/Show.jsx'
import { useMark } from './edit.js'
import { AddMark } from './EditMarks.jsx'
import { useOverlay } from './useOverlay.js'

// A level's introduction, or a task's (`step`: its name): a few pages to read before playing, each with an optional picture
// the game draws (its IntroFigure). It opens by itself the first time and again from the bar. On a phone it is a
// bottom sheet, on a desktop a card in the middle. ← and → turn the page, Escape closes. `marks`: each page's field
// ({ at, scope }) while the studio edits (edit.js), its text picked by a click and a page added after it by a +.
export default function IntroSheet({ game, level, pages, marks = [], step, theme, onClose }) {
  const [page, setPage] = useState(0)
  const mark = useMark()
  const last = page === pages.length - 1

  const overlay = useOverlay(onClose, {
    active: pages.length > 0, modal: true, focus: '.intro-next',
    onKey(event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return false
      if (event.key === 'ArrowRight') setPage((p) => Math.min(pages.length - 1, p + 1))
      else setPage((p) => Math.max(0, p - 1))
      return true
    },
  })

  if (!pages.length) return null
  const current = pages[Math.min(page, pages.length - 1)]
  const at = marks[page]

  return (
    <div ref={overlay} className="intro-scrim" onClick={onClose}>
      <section className="intro-card" role="dialog" aria-modal="true" aria-labelledby="intro-title" onClick={(event) => event.stopPropagation()}>
        <header className="intro-head">
          <span className="intro-kicker">{game.levelLabel(level)} · {tr('引言')} {page + 1}/{pages.length}</span>
          <button className="intro-close" onClick={onClose} aria-label={tr('关闭')}><X size={18} /></button>
        </header>
        <h2 id="intro-title"><Markup text={level.title} />{step && <small className="intro-step"><Markup text={step} /></small>}</h2>
        <div className="intro-body" key={page}>
          {current.fig && game.IntroFigure && createElement(game.IntroFigure, { fig: current.fig, level, theme })}
          {current.show && <Show {...readShow(current.show)} scene="figure" />}
          <p className="intro-text" {...(at ? mark(`${at.at}.t`, at.scope) : {})}><Markup text={current.t} /></p>
        </div>
        <footer className="intro-foot">
          <span className="intro-dots" aria-hidden="true">{pages.map((_, i) => <i key={i} className={i === page ? 'is-on' : ''} />)}</span>
          {at && <AddMark at={at.at.replace(/\[\d+\]$/, '')} scope={at.scope} index={Number(/\[(\d+)\]$/.exec(at.at)[1])} label={catalogText("一页")} />}
          {page > 0 && <button className="intro-back" onClick={() => setPage(page - 1)}>{tr('上一页')}</button>}
          <button className="intro-next" onClick={() => (last ? onClose() : setPage(page + 1))}>{last ? tr('开始') : tr('下一页')}<ArrowRight size={15} /></button>
        </footer>
      </section>
    </div>
  )
}
