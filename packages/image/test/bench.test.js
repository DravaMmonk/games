import { test } from 'node:test'
import assert from 'node:assert/strict'
import { benchRun, judge, knobStart, knobValues, openKnobs, passingSettings, startValues } from './../core/bench.js'

const BENCH = {
  knobs: {
    a: { min: 0, max: 1, step: 0.25 },
    b: { values: [10, 20, 30], start: 1 },
    c: { choices: [{ value: 'x' }, { value: 'y' }], start: null },
    d: { toggle: true, fixed: true, start: true },
    k: { min: 1, max: 5, step: 1, start: 2, perCase: true },
  },
  cases: [{ label: 'one' }, { label: 'two' }],
  goal: [{ of: 'sum', atLeast: 1 }],
}

test('a knob starts at its start, else at its first value; a stage overrides it, null included', () => {
  assert.equal(knobStart(BENCH.knobs.a), 0)
  assert.equal(knobStart(BENCH.knobs.b), 1)
  assert.equal(knobStart(BENCH.knobs.c), null)
  assert.equal(knobStart({ choices: [{ value: 3 }, { value: 4 }] }), 3)
  assert.deepEqual(knobStart({ list: true }), [])
  assert.deepEqual(startValues(BENCH), { a: 0, b: 1, c: null, d: true, k: [2, 2] })
  assert.deepEqual(startValues(BENCH, { start: { a: 0.5, c: 'y' } }), { a: 0.5, b: 1, c: 'y', d: true, k: [2, 2] })
})

test('every value a knob takes, and the knobs a stage opens', () => {
  assert.deepEqual(knobValues(BENCH.knobs.a), [0, 0.25, 0.5, 0.75, 1])
  assert.deepEqual(knobValues(BENCH.knobs.b), [0, 1, 2])
  assert.deepEqual(knobValues(BENCH.knobs.d), [false, true])
  assert.deepEqual(openKnobs(BENCH, null), ['a', 'b', 'c', 'k'])
  assert.deepEqual(openKnobs(BENCH, { opens: ['b'] }), ['b'])
})

test('the judge: every limit must hold; near measures the distance, abs the size; a missing number fails', () => {
  const q = { x: 0.48, y: -0.3, n: NaN, s: 'mag' }
  const holds = (limit) => judge([limit], q).pass
  assert.ok(holds({ of: 'x', near: 0.5, atMost: 0.05 }))
  assert.ok(!holds({ of: 'x', near: 0.5, below: 0.01 }))
  assert.ok(holds({ of: 'y', abs: true, above: 0.2 }))
  assert.ok(!holds({ of: 'y', above: 0.2 }))
  assert.ok(!holds({ of: 'n', atLeast: 0 }))
  assert.ok(!holds({ of: 'missing', atMost: 1 }))
  assert.ok(holds({ of: 's', is: 'mag' }))
  assert.ok(!holds({ of: 's', not: 'mag' }))
  assert.ok(!holds({ of: 'x', below: 0.4 }))
  assert.ok(!judge([{ of: 'e', below: 1.5 }], { e: Infinity }).pass)
  const both = judge([{ of: 'x', atLeast: 0 }, { of: 'y', atLeast: 0 }], q)
  assert.equal(both.pass, false)
  assert.deepEqual(both.rows.map((r) => r.pass), [true, false])
})

test('passing settings run over a stage’s open knobs and write each as its values', () => {
  const bench = {
    knobs: { a: { min: 0, max: 3, step: 1 }, b: { min: 0, max: 2, step: 1 } },
    stages: [{ opens: ['a', 'b'] }, { opens: ['a'], start: { b: 1 } }],
    goal: [{ of: 'sum', atLeast: 4 }],
  }
  const model = { view: (v) => ({ sum: v.a + v.b }) }
  assert.deepEqual(passingSettings(bench, model, 0), ['2×2', '3×1', '3×2'])
  assert.deepEqual(passingSettings(bench, model, 1), ['3'])
})

test('a bench applies its stage goal to each case with the same process and the case’s own budget', () => {
  const bench = {
    ...BENCH,
    cases: [{ budget: 2 }, { budget: 3 }],
    stages: [{}, { opens: ['k'], goal: [{ of: 'over', atMost: 0 }, { of: 'a', is: 0 }] }],
  }
  const model = {
    start: () => 1,
    view: (values, ctx) => ({ over: values.k[ctx.caseIndex] + ctx.process - ctx.case.budget, open: ctx.open, running: ctx.running }),
  }
  const values = startValues(bench)
  const report = benchRun(bench, model, values, { stageIndex: 1, running: 2 })
  assert.deepEqual(report.views, [{ over: 1, open: ['k'], running: 2 }, { over: 0, open: ['k'], running: 2 }])
  assert.deepEqual(report.verdicts.map(({ pass }) => pass), [false, true])
  assert.equal(report.pass, false)
  assert.equal(benchRun(bench, model, values, { stageIndex: 1, process: 0 }).pass, true)
})
