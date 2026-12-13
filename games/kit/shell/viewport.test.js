import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playFrame, screenAdvice } from './viewport.js'

test('elastic offsets cannot displace the play surface, including after keyboard dismissal', () => {
  for (const offsetTop of [-160, 0, 240, 800]) {
    assert.deepEqual(playFrame({ height: 700, offsetTop, scale: 1 }, 700, false), { height: 700, top: 0 })
    assert.deepEqual(playFrame({ height: 700, offsetTop, scale: 1 }, 700, true), { height: 700, top: 0 })
  }
})

test('keyboard panning stays inside the layout viewport and handles a resized browser bar', () => {
  assert.deepEqual(playFrame({ height: 400, offsetTop: 120, scale: 1 }, 700, true), { height: 400, top: 120 })
  assert.deepEqual(playFrame({ height: 400, offsetTop: 600, scale: 1 }, 700, true), { height: 400, top: 300 })
  assert.deepEqual(playFrame({ height: 760, offsetTop: -40, scale: 1 }, 700, false), { height: 700, top: 0 })
})

test('native zoom leaves the play surface at layout size, including when panned', () => {
  for (const offsetTop of [0, 240]) {
    const zoomed = { height: 350, offsetTop, scale: 2 }
    assert.equal(playFrame(zoomed, 700, false), null)
    assert.equal(playFrame(zoomed, 700, true), null)
  }
})

test('the minimum play area depends on the current orientation', () => {
  for (const [width, height] of [[390, 650], [390, 844], [744, 1133], [1133, 640], [1133, 744], [1366, 768]])
    assert.equal(screenAdvice(width, height), null)
  for (const [width, height] of [[389, 844], [390, 649], [375, 812], [812, 375], [640, 640]])
    assert.equal(screenAdvice(width, height), 'larger')
  for (const [width, height] of [[844, 390], [1132, 744], [1133, 639]])
    assert.equal(screenAdvice(width, height), 'rotate')
})

test('browser controls can hide the short edge of a phone, but a split window still needs enough space', () => {
  assert.equal(screenAdvice(844, 320, { width: 390, height: 844 }), 'rotate')
  assert.equal(screenAdvice(844, 320, { width: 844, height: 390 }), 'rotate')
  assert.equal(screenAdvice(812, 320, { width: 375, height: 812 }), 'larger')
  assert.equal(screenAdvice(375, 812, { width: 1133, height: 744 }), 'larger')
})
