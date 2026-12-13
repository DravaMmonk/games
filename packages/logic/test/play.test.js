import { operations as scalar } from '../../numlib/core/index.js'
import { circuitPlaySchema } from 'circuit'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { definePlays } from '../../../games/kit/engine/plays.js'
import { defineParts } from 'circuit'
import { gateCourse } from '../core/gates.js'
import { play } from '../core/play.js'
import { truth } from '../core/truthValues.js'

// The gate the level holds, as a game's parts.json defines it.
const gNot = { name: { zh: '非' }, desc: { zh: 'd' }, icon: 'ToggleLeft', family: 'logic/gate', inputs: [{ name: 'a' }], op: 'numlib/not' }
const gates = { gNot: { ...defineParts({ parts: { gNot } }, scalar).PARTS.gNot, name: gNot.name, desc: gNot.desc } }

test('truth exercises distinguish missing and incorrect answers', () => {
  for (const [ask, field, formulas, correct] of [
    ['fill', 'fill', ['A'], [true, false]],
    ['valid', 'marks', ['A', 'A → A'], [false, true]],
  ]) {
    const { judge } = truth({ ask, formulas })
    const missing = judge({ [field]: [undefined, !correct[1]] })
    assert.equal(missing.pass, false)
    assert.deepEqual(missing.unanswered, new Set([0]))
    assert.deepEqual(missing.wrong, new Set([1]))
    assert.equal(judge({ [field]: correct }).pass, true)
  }
})

test('the circuit template requires an explicit target column policy', () => {
  const circuit = { editor: 'circuit', judge: 'cases', resources: 'logic/gates' }
  assert.throws(() => definePlays({ circuit }, circuitPlaySchema), /is missing/)
  assert.throws(() => definePlays({ circuit: { ...circuit, target: 'sometimes' } }, circuitPlaySchema), /expected one of/)
  for (const target of ['shown', 'hidden']) {
    assert.equal(definePlays({ circuit: { ...circuit, target } }, circuitPlaySchema).circuit.target, target)
  }
})

test('text play follows the circuit target policy in the table and on failure', () => {
  const game = { circuit: gateCourse({
    built: {},
    builders: {},
    syncOwn: () => {},
    offerIn: () => ({ shown: ['gNot', 'unrelated'], folded: [], types: ['gNot', 'unrelated'] }),
  }) }
  for (const [fields, showTarget, showSentence] of [
    [{}, false, true],
    [{ showTarget: true }, true, true],
    [{ showTarget: false }, false, true],
    [{ hideTarget: false }, true, true],
    [{ hideTarget: true }, false, true],
    [{ blind: true, hideTarget: false }, false, false],
  ]) {
    const source = { kind: 'logic/gates', target: '¬A', gates, ...fields }
    const ctx = { game, level: { kind: 'logic/gates', source }, progress: { built: {} } }
    const opened = play.open(ctx)
    assert.deepEqual(play.open({ ...ctx, game: null }, { testsOnly: true }), { tests: opened.tests })
    assert.deepEqual(opened.palette.map(({ type }) => type), ['gNot'])
    assert.equal(opened.given.en.includes('out: ¬A'), showSentence)
    assert.deepEqual(opened.tests.map(({ text }) => text.en), showTarget
      ? ['A (A): T | Target: F', 'A (A): F | Target: T']
      : ['A (A): T', 'A (A): F'])
    const wrong = play.attempt(ctx, 'out <- A')
    assert.equal(wrong.pass, false)
    assert.deepEqual(wrong.tests.map(({ label }) => label.en), opened.tests.map(({ label }) => label.en))
    assert.deepEqual(wrong.tests.map(({ pass }) => pass), [false, null])
    assert.equal(wrong.tests[0].says.en, showTarget
      ? 'This row is wrong: the circuit outputs T; it should be F.'
      : 'This row is wrong: the circuit outputs T.')
    const answer = 'n = gNot(A)\nout <- n'
    const passed = play.attempt(ctx, answer)
    assert.equal(passed.pass, true)
    assert.equal(play.open({ ...ctx, saved: passed.board }).start?.trimEnd(), answer)
    const invalid = { ...passed.board, wires: [...passed.board.wires, passed.board.wires[0]] }
    assert.equal(play.open({ ...ctx, saved: invalid }).start, null)
  }
})
