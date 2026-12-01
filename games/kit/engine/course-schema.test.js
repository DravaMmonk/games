import assert from 'node:assert/strict'
import { test } from 'node:test'
import { volumeProblems } from './course-schema.js'
import { volumeRanges } from '../course.js'

const chapters = ['@g/a', '@g/b', '@g/c']

test('parts run from their first chapter to the next part', () => {
  const volumes = [{ title: 'One', from: '@g/a' }, { title: 'Two', topic: 'More', from: '@g/c' }]
  assert.deepEqual(volumeProblems(volumes, chapters), [])
  assert.deepEqual(volumeRanges(volumes, chapters.map(id => ({ id }))), [
    { title: 'One', topic: undefined, start: 0, end: 2 },
    { title: 'Two', topic: 'More', start: 2, end: Infinity },
  ])
  assert.deepEqual(volumeRanges(undefined, []), [{ start: 0, end: Infinity }])
})

test('parts start at the first chapter, then later chapters in order', () => {
  const says = volumes => volumeProblems(volumes, chapters).map(problem => problem.says)
  assert.deepEqual(says([{ from: '@g/b' }, { from: '@g/c' }]), ['the first part starts at the first chapter'])
  assert.deepEqual(says([{ from: '@g/a' }, { from: '@g/a' }]), ['each part starts after the one before it'])
  assert.deepEqual(says([{ from: '@g/a' }, { from: '@g/x' }]), ["@g/x is not one of the game's chapters"])
})
