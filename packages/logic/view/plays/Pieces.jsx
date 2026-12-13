import { useState } from 'react'
import { checkAction, FormulaText, L, NamedLines, PlayLayout, RunDock, TestTabs, Verdict, inspectWork, useCheckedWork } from 'kernel/view'
import { tr } from 'kernel/words'
import Unwind from './Unwind.jsx'
import { usePreferredTest } from '../general-form.js'

// A board played with pieces rather than written (build.js, signature.js): rows of either a stack — the tower a slot
// takes, and the one it hands back, built from a base piece and S blocks — or a few cards to pick one from; under them,
// the machine at work on the selected test (Unwind.jsx) or the rules a declaration gives.

const Piece = ({ piece }) => <span className={`lg-block${piece.tall ? ' is-tall' : ' is-base'}`}>{L(piece.label)}</span>

/** S blocks on a base piece, top first; the top block, when `take` is given, is a button that takes it off. */
function Stack({ stack, block, take }) {
  const blocks = [...Array.from({ length: stack.ups }, () => <span className="lg-block">{L(block)}</span>), <Piece piece={stack.base} />]
  return (
    <span className="lg-tower lg-stack">
      {blocks.map((b, k) => (k === 0 && take
        ? <button key={k} type="button" className="lg-stack-top" onClick={take} aria-label={tr('拿掉顶上一块')}>{b}</button>
        : <span key={k}>{b}</span>))}
    </span>
  )
}

/** A sockets strip under a block that needs this many numbers. */
const Sockets = ({ n }) => (n ? <span className="lg-sockets" aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} />)}</span> : null)

function StackRow({ row, block }) {
  return (
    <li className="lg-piece-row">
      <span className="lg-piece-head"><FormulaText text={row.head} /></span>
      <span className="lg-piece-io">
        <Stack stack={row.input} block={block} />
        <span className="lg-piece-arrow" aria-hidden="true">→</span>
        {row.output ? <Stack stack={row.output} block={block} take={row.down} /> : <span className="lg-plot-empty" />}
      </span>
      <span className="lg-piece-shelf" role="group">
        <button type="button" className="lg-shelf-item" disabled={!row.up} onClick={row.up ?? undefined} aria-label={tr('加一块 S')}>
          <span className="lg-block">{L(block)}</span>
        </button>
        {row.pieces.map((piece, k) => (
          <button key={k} type="button" className="lg-shelf-item" aria-pressed={piece.on} onClick={piece.pick}><Piece piece={piece} /></button>
        ))}
      </span>
    </li>
  )
}

function CardRow({ row }) {
  return (
    <li className="lg-piece-row">
      {row.block && <span className="lg-piece-head"><span className="lg-block lg-shelf-block">{L(row.block.name)}<Sockets n={row.block.sockets} /></span></span>}
      <span className="lg-piece-cards" role="group">
        {row.cards.map((card, k) => (
          <button key={k} type="button" className="lg-card" aria-pressed={card.on} onClick={card.pick}><FormulaText text={card.text} /></button>
        ))}
      </span>
    </li>
  )
}

export default function Pieces({ screen, resource, play }) {
  const { phone } = screen
  const [selected, select] = useState(null)
  const first = usePreferredTest(resource.tabs)
  const at = selected ?? first ?? 0
  const { work, verdict, check, change, edits } = useCheckedWork(screen, { read: resource.initial, write: resource.keep }, inspectWork(play, resource.judge), resource.completion)
  const lines = resource.lines?.(work, L)
  const stage = (
    <div className={`lg-board ${play.stage}`}>
      <ol className="lg-pieces">
        {resource.rows(work, change).map((row, k) => (row.kind === 'stack' ? <StackRow key={k} row={row} block={resource.block} /> : <CardRow key={k} row={row} />))}
      </ol>
      {lines?.length > 0 && <NamedLines lines={lines} formulas />}
      {resource.trace && <Unwind trace={resource.trace(work, at)} />}
    </div>
  )
  const tests = resource.tabs?.length > 1 && <TestTabs tests={resource.tabs} first={first} index={at} onSelect={select} phone={phone} />
  const results = verdict && <Verdict pass={verdict.pass} failure={verdict.failure}>{L(resource.passed)}</Verdict>
  const dock = <RunDock edits={edits} go={checkAction(check, Boolean(verdict?.pass))} />
  return <PlayLayout screen={screen} play={play} tests={tests || null} stage={stage} results={results} dock={dock} />
}
