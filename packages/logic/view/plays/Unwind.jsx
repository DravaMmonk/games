import { FormulaText, L } from 'kernel/view'
import { tr } from 'kernel/words'

// A definition's machine at work on one test (rowValues.js traceOf): the towers under the argument it takes apart,
// from the bottom block alone up to the whole argument, standing side by side with the top block of each lit (the row
// it takes), and under each what it gives — a value, itself a tower where it is one, or, where the output is a sentence
// about the input (a motive), that sentence and whether it is the one the layer wants.
const Tower = ({ blocks, lit = true }) => (
  <span className="lg-tower" aria-label={blocks.map(L).join(' ')}>
    {blocks.map((block, k) => (
      <span key={k} className={`lg-block${k === 0 ? ' is-base' : ''}${lit && k === blocks.length - 1 ? ' is-top' : ''}`}>{L(block)}</span>
    )).reverse()}
  </span>
)

function Out({ layer }) {
  if (layer.loops) return <span className="lg-unwind-out is-open">…</span>
  if (!layer.value) return <span className="lg-unwind-out is-open">?</span>
  return <span className="lg-unwind-out">{layer.valueBlocks ? <Tower blocks={layer.valueBlocks} lit={false} /> : <FormulaText text={layer.value} />}</span>
}

function Says({ layer }) {
  return (
    <span className={`lg-unwind-out${layer.wants ? (layer.fits ? ' is-fit' : ' is-miss') : ''}`}>
      <FormulaText text={layer.gives} />
      {layer.wants && !layer.fits && <small>{tr('P 要 {want}', { want: L(layer.wants) })}</small>}
    </span>
  )
}

export default function Unwind({ trace }) {
  if (!trace) return null
  return (
    <ol className="lg-unwind">
      {trace.layers.map((layer, k) => (
        <li key={k}>
          <Tower blocks={layer.blocks} />
          <span className="lg-unwind-arrow" aria-hidden="true">↓</span>
          {trace.kind === 'motive' ? <Says layer={layer} /> : <Out layer={layer} />}
        </li>
      ))}
    </ol>
  )
}
