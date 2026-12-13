import { test } from 'node:test'
import assert from 'node:assert/strict'
import { writeJson } from './json.js'
import { lineDiff, unified } from './diff.js'

test('an unchanged document preserves its whitespace', () => {
  const text = '{\n  "title": "@sample",\n  "items": [ { "x": 1 },\n             { "x": 2 } ]\n}\n'
  assert.equal(writeJson(JSON.parse(text), text), text)
})

test('a nested edit preserves the untouched field', () => {
  const old = '{\n  "a": {"x": 1,   "y": [1,2]},\n  "b": [\n    "keep",\n    "me"\n  ],\n  "c": 3\n}\n'
  const value = JSON.parse(old)
  value.c = 4
  value.b.push('too')
  const updated = writeJson(value, old)
  assert.deepEqual(JSON.parse(updated), value)
  assert.ok(updated.includes(old.split('\n')[1]))
})

test('a diff keeps the common lines and marks the rest', () => {
  assert.deepEqual(lineDiff('a\nb\nc', 'a\nx\nc'), [[' ', 'a'], ['-', 'b'], ['+', 'x'], [' ', 'c']])
  assert.equal(unified('f', 'a\nb\nc\n', 'a\nb\nc\n'), '')
  assert.equal(unified('f', '1\n2\n3\n4\n5\n6\n7\n8\n9\n', '1\n2\n3\n4\nfive\n6\n7\n8\n9\n'), ['--- a/f', '+++ b/f', '@@ -2,7 +2,7 @@', ' 2', ' 3', ' 4', '-5', '+five', ' 6', ' 7', ' 8'].join('\n'))
  assert.match(unified('f', null, 'x\n'), /^--- \/dev\/null\n\+\+\+ b\/f/)
})
