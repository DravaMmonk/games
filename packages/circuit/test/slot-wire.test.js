import { test } from 'node:test'
import assert from 'node:assert/strict'
import { socketAt } from '../view/board/wire-target.js'
import { sampleWire } from '../core/wires.js'

test('forward and return leads reach both sockets without doubling back', () => {
  const a = { x: 111, y: 400 }
  for (const vertical of [true, false]) {
    for (const b of [{ x: 285, y: 346 }, { x: 40, y: 510 }, { x: 111, y: 80 }, { x: 30, y: 400 }, a]) {
      const points = sampleWire(a, b, { vertical })
      assert.deepEqual(points[0], [a.x, a.y])
      assert.deepEqual(points.at(-1), [b.x, b.y])
      for (const [i, axis] of ['x', 'y'].entries()) {
        const sign = Math.sign(b[axis] - a[axis])
        points.slice(1).forEach((p, k) => {
          const delta = p[i] - points[k][i]
          assert.ok(sign ? sign * delta >= 0 : delta === 0)
        })
      }
    }
  }
})
test('dragging from either side finds the closest legal visible port in screen space', () => {
  const dot = (p, x, w = 20) => ({ dataset: { p }, getBoundingClientRect: () => ({ left: x - w/2, top: 0, width: w, height: 20 }) })
  const a = dot('o|gate#left', 95), b = dot('o|gate#right', 112)
  const ports = [dot('i|other|a', 96), dot('o|hidden', 96, 0), a, b]
  assert.equal(socketAt(ports, 96, 10, 'i|other|a', () => true), a)
  assert.equal(socketAt(ports, 96, 10, 'i|other|a', (to) => to !== a.dataset.p), b)
  assert.equal(socketAt(ports, 96, 10, 'o|gate#right', () => true), ports[0])
  assert.equal(socketAt(ports, 156, 10, 'i|other|a', () => true), null)
})
