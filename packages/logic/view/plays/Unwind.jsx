import { FormulaText, L } from 'kernel/view'
import { tr } from 'kernel/words'

// A definition's machine at work on one test (rowValues.js traceOf): the towers under the argument it takes apart,
// from the bottom block alone up to the whole argument, standing side by side with the top block of each lit (the row
// it takes), and under each what it gives — a value, itself a tower where it is one, or, where the output is a sentence
// about the input (a motive), that sentence and whether it is the one the layer wants.
const Tower = ({ blocks, lit = true, ghost = false }) => (
  <span className={`lg-tower${ghost ? ' is-ghost' : ''}`} aria-label={blocks.map(L).join(' ')}>
    {blocks.map((block, k) => (
      <span key={k} className={`lg-block${k === 0 ? ' is-base' : ''}${lit && k === blocks.length - 1 ? ' is-top' : ''}`}>{L(block)}</span>
    )).reverse()}
  </span>
)

const Shown = ({ blocks, text, ghost }) => (blocks ? <Tower blocks={blocks} lit={false} ghost={ghost} /> : <FormulaText text={text} />)

// What the layer gives, and, beside it in dashes, what it should give where that differs (or is not there yet).
function Out({ layer }) {
  const want = layer.want && <Shown blocks={layer.wantBlocks} text={layer.want} ghost />
  if (layer.loops) return <span className="lg-unwind-out lg-unwind-pair is-miss"><span>…</span>{want}</span>
  if (!layer.value) return <span className="lg-unwind-out lg-unwind-pair is-open">{want ?? '?'}</span>
  return (
    <span className={`lg-unwind-out lg-unwind-pair ${layer.fits ? 'is-fit' : 'is-miss'}`}>
      <Shown blocks={layer.valueBlocks} text={layer.value} />{want}
    </span>
  )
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
