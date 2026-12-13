import { groupByKey } from '../engine/array-tools.js'

// The same visible chapters drive the chooser, scroll positions and the level drawer.
// Keep the original ordinal for the editor and authored volume boundaries, including empty chapters.
export function courseIndex(game) {
  const byChapter = groupByKey(game.levels, (level) => level.chapter)
  const chapters = game.chapters.map((chapter, k) => ({ chapter, k, levels: byChapter.get(chapter.id) ?? [] }))
  const groups = game.volumes
    .map((volume, at) => {
      const rows = chapters.slice(volume.start, volume.end).filter((row) => row.levels.length)
      return { at, volume, rows, levels: rows.flatMap((row) => row.levels) }
    })
    .filter((group) => group.rows.length)
  // A new course in the editor can still be waiting for its first level.
  return groups.length ? groups : [{ at: 0, volume: game.volumes[0] ?? {}, rows: [], levels: [] }]
}

export function progressOf(levels, game, solved, all) {
  const done = levels.filter((level) => solved.has(level.id)).length
  return {
    done,
    total: levels.length,
    passed: done > 0 && levels.every((level) => level.optional || solved.has(level.id)),
    locked: !done && !levels.some((level) => game.isOpen(level, solved, all)),
  }
}
