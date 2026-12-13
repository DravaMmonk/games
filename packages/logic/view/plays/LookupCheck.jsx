import { T } from 'kernel/words'
import { L, RunDock, Verdict, usePlayback, PlayLayout, useSavedWork } from 'kernel/view'
import BoardStage from './BoardStage.jsx'

/** Keep each family together with its choices and the result revealed by playback. */
export default function LookupCheck({ screen, resource, play }) {
  const { work, change, history, finish } = useSavedWork(screen, {
    read: (saved) => saved?.work ?? resource.initial,
    write: (work) => ({ work }),
  })
  const { steps, lines } = resource.run(work)
  const playback = usePlayback({
    count: 1,
    stepsOf: () => steps.map((step) => (step.failed ? { ...step, failed: L(step.failed) } : step)),
    check: () => '',
    onSolve: () => finish(null),
    board: work,
    kept: history.lastRun,
    onKeep: history.keepRun,
  })
  const { run, passed } = playback
  const shown = playback.shown(0)
  const failed = run?.over && !passed ? run.results.at(-1)?.reason : null
  const verdict = passed ? L(resource.passed) : failed
  const toggle = (k, d) => change(work.map((picked, j) => (j !== k ? picked : picked.includes(d) ? picked.filter((x) => x !== d) : [...picked, d].sort())))
  const table = (
    <div className="ck-world">
      {resource.worlds.map((world, k) => (
        <section key={k} className={shown.at === k ? 'is-on' : ''}>
          <h3>{L(world.title)}</h3>
          <div className="ck-family">
            {/* The choices below already name every member of the domain. */}
            {world.lines.slice(1).map((line, j) => <span key={j}>{L(line.text)}</span>)}
          </div>
          <div className="ck-picks" role="group" aria-label={`${L(world.title)} · ${L(T('预期结果'))}`}>
            {world.things.map((thing) => (
              <button key={thing.value} type="button" aria-pressed={work[k].includes(thing.value)} onClick={() => toggle(k, thing.value)}>{L(thing.text)}</button>
            ))}
          </div>
          {shown.list.length > k && (
            <div className={lines[k].right ? 'ck-right' : 'ck-wrong'}>
              {L(T('实际结果'))} · {L(lines[k].text)}
            </div>
          )}
        </section>
      ))}
    </div>
  )
  const stage = <BoardStage className={play.stage} say={resource.prompt} rows={resource.board} table={table} />
  const results = verdict ? <Verdict pass={passed} compact>{verdict}</Verdict> : null
  const dock = <RunDock {...playback.dock({ go: L(resource.go), done: L(resource.done) })} />
  return <PlayLayout screen={screen} play={play} stage={stage} results={results} dock={dock} />
}
