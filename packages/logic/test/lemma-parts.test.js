import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lemmaLetters } from '../core/work.js'

test("a lemma's letters are those its proof tasks write, predicates included", () => {
  const notEx = { tests: [{ premises: { p: '¬∃x. P(x)' }, goal: '∀x. ¬P(x)' }] }
  const notOr = { tests: [{ premises: { p: '¬(A ∨ B)' }, goal: '¬A ∧ ¬B' }] }
  assert.deepEqual(lemmaLetters([notOr, notEx]), ['A', 'B', 'P'])
  assert.deepEqual(lemmaLetters([{ tests: [{ goal: 'A → (B → A)' }] }]), ['A', 'B'])
})
