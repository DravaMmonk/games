import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildsOf, checkBlocks } from '../core/blocks.js'

const level = {
  upto: 6,
  blocks: [
    { name: '0', worth: 0, sockets: 0 }, { name: '1', worth: 1, sockets: 0 }, { name: '2', worth: 2, sockets: 0 },
    { name: '+1', worth: 1, sockets: 1 }, { name: '+2', worth: 2, sockets: 1 }, { name: '+', worth: 0, sockets: 2 },
  ],
}
const why = (kit) => { const fail = checkBlocks(level)(kit); return fail ? Number.parseInt(fail.why.zh, 10) : null }
const counts = (kit) => buildsOf(level, kit).map((builds) => builds.length)

test('a kit builds every number in one way only with a first block and a block that stands on one tower', () => {
  assert.equal(why(['0', '+1']), null)
  assert.deepEqual(buildsOf(level, ['0', '+1'])[2], [{ block: '+1', under: [{ block: '+1', under: [{ block: '0', under: [] }] }] }])
  // Another inductive type, with two first blocks and a step of two, builds them too.
  assert.equal(why(['0', '1', '+2']), null)
})

test('a kit that misses a number, or builds one twice, says which', () => {
  assert.deepEqual(counts(['0', '1', '2']), [1, 1, 1, 0, 0, 0, 0])
  assert.equal(why(['+1']), 0)
  assert.equal(why(['0', '+2']), 1)
  assert.equal(why(['0', '1', '+1']), 1)
  assert.deepEqual(counts(['0', '1', '+1']), [1, 2, 2, 2, 2, 2, 2])
  // With 0, a block over two towers builds every number on and on (0 = 0 + 0 = 0 + (0 + 0) …); two builds tell.
  assert.equal(why(['0', '+1', '+']), 0)
  assert.deepEqual(buildsOf(level, ['0', '+1', '+'])[2].map((b) => b.block), ['+1', '+'])
})
