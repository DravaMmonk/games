import test from 'node:test'
import assert from 'node:assert/strict'
import { applyAssembly } from '../core/board/assembly.js'

function board() {
  const effects = []
  const adapter = {
    input: (key) => key[0] === 'i',
    wired: (key) => key === 'i2',
    connect: ({ source, target }) => {
      effects.push([source, target])
    },
    unplug: ({ target }) => {
      effects.push(['remove', target])
    },
    move: ({ id, slot }) => {
      effects.push([id, slot])
    },
    wireCard: ({ from, id }) => {
      effects.push([from, id])
    },
    catalog: ({ slot }) => {
      effects.push(['open', slot])
    },
  }
  let state = null
  const send = (type, value, from) => (state = applyAssembly(state, { type, value, from }, adapter))
  return { effects, adapter, send }
}

test('a tap on an occupied destination disconnects exactly that port and leaves nothing selected', () => {
  const { send, effects } = board()
  assert.equal(send('port', 'i2'), null)
  assert.equal(send('port', 'o1').key, 'o1')
  assert.equal(send('port', 'o1'), null)
  assert.equal(send('lead', 'i2', 'i1'), null)
  assert.deepEqual(effects, [['remove', 'i2']])
})
test('tap and drag normalize both directions including replacement', () => {
  const { send, effects } = board()
  send('port', 'i1')
  send('port', 'o1')
  send('lead', 'o1', 'i1')
  send('port', 'o2')
  send('port', 'o1')
  send('port', 'i2')
  assert.deepEqual(effects, [
    ['o1', 'i1'],
    ['o1', 'i1'],
    ['o1', 'i2'],
  ])
})
test('rejected edits allow retry, locked boards ignore all gestures', () => {
  const { send, effects, adapter } = board()
  adapter.connect = () => false
  const focus = send('port', 'o1')
  assert.equal(send('port', 'i2'), focus)
  adapter.locked = true
  assert.equal(send('port', 'i2'), null)
  send('slot', 0)
  send('part', 'a')
  send('lead', 'i2', 'o1')
  assert.deepEqual(effects, [])
})
test('only an explicit move takes the next destination and releases the selection', () => {
  const { send, effects } = board()
  send('part', 'a')
  send('slot', 0)
  send('part', 'a')
  send('toggleMove')
  send('toggleMove')
  send('slot', 0)
  send('part', 'a')
  send('toggleMove')
  assert.equal(send('slot', 1), null)
  assert.deepEqual(effects, [['a', 1]])
})
test('tap a card to finish an in-flight connection, otherwise open the requested slot', () => {
  const { send, effects } = board()
  send('port', 'o1')
  send('part', 'b')
  send('part', 'a')
  send('part', 'a')
  send('slot', 1)
  assert.deepEqual(effects, [
    ['o1', 'b'],
    ['open', 1],
  ])
})
