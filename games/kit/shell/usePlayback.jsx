import { nextRate } from '../play/options.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FastForward, Pause, Play, StepForward } from 'lucide-react'
import { paceOf } from '../engine/playback-pace.js'
import { L, tr } from './i18n.js'
import { useSetting } from './useSetting.js'
import { reduced } from './useMedia.js'
import { playbackMark } from './run-marks.js'

// Playing a level's tests step by step, the same in every game: Run plays every test in turn (the first slowly, the
// rest fast: ../engine/trace.js paceOf), Step goes one step at a time (pausing a run under way), Pause and Continue
// hold and go on, and the big button speeds up then skips to the end while a run is under way. A run stops at once on a step that fails or
// a test whose result is wrong, and the level is solved only when every test passes (and `final` has nothing to say).
//
//   count            how many tests
//   stepsOf(k)       the steps of test k [{ failed?: reason }] (asked once per test and board; empty is fine)
//   check(k)         why test k's result is wrong, or '' when it is right
//   final?()         why the whole run fails though every test passed (over budget…), or ''
//   onSolve()        every test passed
//   onFail?(run)     a run stopped short of passing (a step or a test failed, or `final` had something to say)
//   onTest?(k, restored)  the run moved on to test k, or was restored there
//   board            anything that changes the board: a new one cancels the run
//   kept?            the last run's paused position or completed verdict, restored without reporting an outcome again
//   immediate        show the first step as soon as the player starts
//   onKeep?(mark)    the run stands still (held or over) after `mark` moves, or there is none (null)
//
// A run is { test, step, playing, results: [{ pass, reason }], over, final?, n, id }: step −1 before the test's first
// step, steps.length once its check has run; n moves made from the start, so the same board replays it from a fresh
// run; id tells one run from another. Each new run captures the current playback speed.

let runs = 0

export function usePlayback({ prepare, count, stepsOf, check, final, onSolve, onFail, onTest, board, kept, onKeep, immediate = false }) {
  const [speed] = useSetting('playbackSpeed')
  const cache = useMemo(() => new Map(), [board])
  const steps = (k) => {
    if (!cache.has(k)) cache.set(k, stepsOf(k))
    return cache.get(k)
  }

  // One step on: the next step, the check that ends a test, or the next test.
  const move = (r) => {
    const list = steps(r.test)
    const next = r.step + 1
    if (next < list.length) {
      const failed = list[next].failed
      return failed ? { ...r, step: next, playing: false, over: true, results: [...r.results, { pass: false, reason: failed }] } : { ...r, step: next }
    }
    if (next > list.length) return { ...r, test: r.test + 1, step: -1 }
    const reason = check(r.test)
    const results = [...r.results, { pass: !reason, reason }]
    if (reason) return { ...r, step: next, playing: false, over: true, results }
    if (r.test + 1 < count) return list.length ? { ...r, step: next, results } : { ...r, test: r.test + 1, step: -1, results }
    return { ...r, step: next, playing: false, over: true, results, final: final?.() || '' }
  }
  const advance = (r) => (!r || r.over ? r : { ...move(r), n: r.n + 1 })
  // Several steps a frame on a long run, never past a failure or into the next test.
  const advanceBy = (r, by) => {
    let cur = advance(r)
    for (let k = 1; k < by && !cur.over && cur.test === r.test; k++) cur = advance(cur)
    return cur
  }
  const fresh = (playing) => {
    cache.clear()
    prepare?.()
    return { test: 0, step: -1, playing, results: [], over: false, n: 0, id: ++runs, speed, rate: 1 }
  }
  const finish = (r) => {
    let cur = r
    for (let k = 0; k < 1e6 && !cur.over; k++) cur = advance(cur)
    return { ...cur, playing: false }
  }

  // The run belongs to the board it was made on: a new board has none.
  const [held, setHeld] = useState(() => {
    if (!kept) return null
    let r = fresh(false)
    if (kept.finished) r = finish(r)
    else for (let k = 0; k < kept.moves && !r.over; k++) r = advance(r)
    return { ...r, board }
  })
  const run = held?.board === board ? held : null
  const restored = useRef(run)
  const setRun = (r) => setHeld(r && { ...r, board })
  useEffect(() => onKeep?.(playbackMark(run)), [run?.n, run?.playing, run?.over, board])

  useEffect(() => {
    if (!run?.playing) return undefined
    const { per, stride } = paceOf(run.test, steps(run.test).length, run.speed * run.rate)
    const id = setTimeout(() => setRun(advanceBy(run, stride)), per)
    return () => clearTimeout(id)
  }, [run])
  useEffect(() => { if (run) onTest?.(run.test, run === restored.current) }, [run?.id, run?.test])
  const passed = Boolean(run?.over && run.results.length === count && run.results.every((x) => x.pass) && !run.final)
  // An explicit run reports its outcome once, even when it finishes before rendering an intermediate step.
  const reported = useRef(run?.over ? run.id : null)
  useEffect(() => {
    if (!run?.over || reported.current === run.id) return
    reported.current = run.id
    if (passed) onSolve()
    else onFail?.(run)
  }, [run?.over, run?.id, passed])

  const live = run && !run.over
  const playing = Boolean(run?.playing)
  const api = {
    run,
    playing,
    passed,
    /** Run; while a run is under way (playing or paused), accelerate once, then skip to the end. */
    play: () => {
      if (live) {
        const rate = nextRate(run.rate)
        setRun(rate === Infinity ? finish(run) : { ...run, rate, playing: true })
        return
      }
      const start = fresh(true)
      setRun(reduced() ? finish(start) : immediate ? advance(start) : start)
    },
    resume: () => live && setRun({ ...run, playing: true }),
    pause: () => live && setRun({ ...run, playing: false }),
    /** One step, pausing a run that plays; a new run, held, when none is under way. */
    step: () => setRun(advance(live ? { ...run, playing: false } : fresh(false))),
    cancel: () => setRun(null),
    /** The steps of test k shown so far, and which one is current (or −1). */
    shown: (k) => {
      if (!run) return { list: [], at: -1 }
      if (k < run.test) return { list: steps(k), at: -1 }
      if (k > run.test) return { list: [], at: -1 }
      const list = steps(k)
      return { list: list.slice(0, run.step + 1), at: run.step < list.length ? run.step : -1 }
    },
    /** The test states for the tabs: pass, fail or not run yet. */
    states: Array.from({ length: count }, (_, k) => (run?.results[k] ? (run.results[k].pass ? 'pass' : 'fail') : null)),
    /** The run bar's controls and big button (RunDock), given the button's labels. */
    dock: ({ go, done }) => ({
      controls: [
        ...(live ? [{ key: 'step', label: tr('步进'), icon: <StepForward size={16} />, onClick: api.step }] : []),
        ...(live ? [playing ? { key: 'pause', label: tr('暂停'), icon: <Pause size={16} />, onClick: api.pause } : { key: 'resume', label: tr('继续'), icon: <Play size={16} />, onClick: api.resume }] : []),
      ],
      go: { label: live ? run.rate > 1 ? L({zh:'跳到结果',en:'Skip to result'}) : L({zh:'4 倍快进',en:'Speed up ×4'}) : passed ? done : go,
        icon: live && run.rate === 1 ? <FastForward size={17} /> : undefined, busy: Boolean(live), pass: passed, failed: run?.over && !passed, onClick: api.play },
    }),
  }
  return api
}
