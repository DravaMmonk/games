import test from 'node:test'
import assert from 'node:assert/strict'
import { attentionTraining } from '../core/benches/attention-training.js'

test('a training step updates the projections and reset restores them', () => {
  const model = attentionTraining.make()
  const initial = model.start()
  const trained = model.act(initial, 'train')
  assert.notDeepEqual(trained.weights, initial.weights)
  const sample = model.view({ sample: 1 }, { process: trained })
  assert.ok(Number.isFinite(sample.loss))
  assert.equal(sample.query[0], sample.sources[0][0] * trained.weights[0])
  assert.equal(sample.values[1][0], sample.sources[1][0] * trained.weights[2])
  assert.deepEqual(model.act(trained, 'reset'), initial)
})
