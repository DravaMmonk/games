import { checkAction, RunDock, Verdict, L, PlayLayout, inspectWork, useCheckedWork } from 'kernel/view'
import { tr } from 'kernel/words'

// Building numbers from blocks (blocks.js): the shelf, its blocks put in the kit or taken out with a tap, and every
// number up to the level's bound as the kit builds it — its build standing over it, two where it is built more than
// one way, an empty plot where it is built in none.

/** A block with its sockets under it. */
const Block = ({ block }) => (
  <span className="lg-block lg-shelf-block">
    {block.name}
    {block.sockets > 0 && <span className="lg-sockets" aria-hidden="true">{Array.from({ length: block.sockets }, (_, k) => <i key={k} />)}</span>}
  </span>
)

/** A build: its top block over the builds it stands on, which it spans. */
const Build = ({ build }) => (
  <span className="lg-build">
    <span className={`lg-block${build.under.length ? '' : ' is-base'}`}>{build.block}</span>
    {build.under.length > 0 && <span className="lg-build-under">{build.under.map((under, k) => <Build key={k} build={under} />)}</span>}
  </span>
)

function Plot({ n, builds }) {
  const state = builds.length === 1 ? 'is-one' : builds.length ? 'is-many' : 'is-none'
  return (
    <li className={`lg-plot ${state}`}>
      <span className="lg-plot-builds">{builds.length ? builds.map((build, k) => <Build key={k} build={build} />) : <span className="lg-plot-empty" />}</span>
      <b>{n}</b>
    </li>
  )
}

export default function BlockKit({ screen, resource, play }) {
  const { work: kit, verdict, check, change, edits } = useCheckedWork(screen, { read: resource.initial, write: resource.keep }, inspectWork(play, resource.judge), resource.completion)
  const toggle = (name) => change(kit.includes(name) ? kit.filter((n) => n !== name) : resource.shelf.filter((b) => b.name === name || kit.includes(b.name)).map((b) => b.name))
  const stage = (
    <div className={`lg-board ${play.stage}`}>
      <div className="lg-shelf" role="group" aria-label={tr('积木')}>
        {resource.shelf.map((block) => (
          <button key={block.name} type="button" className="lg-shelf-item" aria-pressed={kit.includes(block.name)} onClick={() => toggle(block.name)}>
            <Block block={block} />
          </button>
        ))}
      </div>
      <ol className="lg-plots">{resource.numbers(kit).map((plot) => <Plot key={plot.n} {...plot} />)}</ol>
    </div>
  )
  const results = verdict && <Verdict pass={verdict.pass} failure={verdict.failure}>{L(resource.passed)}</Verdict>
  const dock = <RunDock edits={edits} go={checkAction(check, Boolean(verdict?.pass))} />
  return <PlayLayout screen={screen} play={play} tests={null} stage={stage} results={results} dock={dock} />
}
