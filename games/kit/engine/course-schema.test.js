import assert from 'node:assert/strict'
import { test } from 'node:test'
import { volumeRanges } from '../course.js'

const chapters = ['@g/a', '@g/b', '@g/c']

test('parts run from their first chapter to the next part', () => {
  const volumes = [{ title: 'One', from: '@g/a' }, { title: 'Two', topic: 'More', from: '@g/c' }]
  assert.deepEqual(volumeRanges(volumes, chapters.map(id => ({ id }))), [
    { title: 'One', topic: undefined, start: 0, end: 2 },
    { title: 'Two', topic: 'More', start: 2, end: Infinity },
  ])
  assert.deepEqual(volumeRanges(undefined, []), [{ start: 0, end: Infinity }])
})
