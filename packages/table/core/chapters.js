import { eraLevels, getLang, sideOf } from 'kernel'
import { lazy, tr } from './lang.js'
import { robotOf } from './model/robots.js'

/** The map follows authored titles. Equipment is a capability of a chapter,
 * and several chapters can use the same robot. */
export function tableChapters(eras) {
  return eras.map((era, index) => ({
    era: era.id,
    kicker: lazy(() => tr('第 {e} 代', { e: era.number ?? index })),
    name: era.chapter.title ?? robotOf(era.machine)?.name,
    desc: era.chapter.desc,
    levels: eraLevels(era),
  }))
}

/** A chapter's box contains everything introduced up to and including it.
 * Keep the saved robot filter key for courses with a single chapter per model.
 * Reused models need separate keys, labels and unlocks for each chapter. */
export function tablePartFilters(eras, { LEVELS, LABELS }, primitives) {
  const counts = new Map()
  const award = new Map(LEVELS.filter(level => level.unlock).map(level => [level.id, level.unlock]))
  for (const { machine } of eras) counts.set(machine, (counts.get(machine) ?? 0) + 1)
  const visited = new Set()
  const available = new Set()
  const filters = eras.flatMap((era, index) => {
    const ids = eraLevels(era)
    for (const id of ids) {
      visited.add(id)
      if (award.has(id)) available.add(award.get(id))
    }
    const robot = robotOf(era.machine)
    if (!robot || !ids.length) return []
    const shared = counts.get(era.machine) > 1
    const keys = new Set(available)
    for (const part of primitives) if (part.at.some(id => visited.has(id))) keys.add(part.key)
    return [{
      first: ids[0],
      key: shared ? era.machine + ':' + era.id : era.machine,
      name: shared
        ? lazy(() => (era.number ?? index) + ' · ' + sideOf(era.chapter.title ?? robot.name, getLang()))
        : robot.name,
      icon: robot.look,
      keys,
    }]
  })
  return progress => filters.map(({ first, ...filter }) => ({
    ...filter,
    lock: progress.all || progress.solved.includes(first) ? null : LABELS.get(first),
  }))
}
