// node --test packages/circuit — a board drawn headlessly from its blueprint text (svg.js).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardSvg } from '../../core/board/svg.js'

test('a frame escapes parameters when exporting its blueprint', () => {
  const svg = boardSvg(['f = impI[A="A & B"](body: m2) {', '  body {', '    e = andE(f.body)', '    m1 = mp(p, e.left)', '    m2 = mp(m1, e.right)', '  }', '}', 'goal <- f'])
  assert.ok(svg.includes('A=A &amp; B'), 'text is escaped')
})

test('a quoted output name keeps its full spelling in the SVG', () => {
  const svg = boardSvg(['p = part()', 'out <- p."out#mode"'])
  assert.ok(svg.includes('out#mode'))
})
