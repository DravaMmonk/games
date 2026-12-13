import { T } from 'kernel/words'
import { ProjectError, insertLevel, removeLevel } from './project.js'

// Only scheduled chapters are destinations. Library levels must never be
// silently turned into playable tasks when the source selection goes stale.
function chapterOf(project, levelId) {
  const key = project.game.chapters?.find((k) => project.chapters[k]?.levels.includes(levelId))
  if (!key) throw new ProjectError(T('请先选择地图上的关卡。'))
  return key
}

function chapterKey(chapters, origin) {
  const prefix = origin.slice(0, origin.lastIndexOf('/') + 1)
  let i = 1
  while (Object.hasOwn(chapters, prefix + 'chapter-' + i)) i++
  return prefix + 'chapter-' + i
}

// Map labels use explicit numbers where supplied, otherwise the chapter
// position. Preserve intentional gaps while avoiding two labels such as 1-1.
function makeRoom(chapters, order, start) {
  let number = chapters[order[start - 1]].number ?? start - 1
  for (let i = start; i < order.length; i++) {
    const key = order[i]
    const value = chapters[key].number ?? i
    number = Math.max(number + 1, value)
    if (value !== number) chapters[key] = { ...chapters[key], number }
  }
}

export function addChapter(project, afterLevelId) {
  const origin = chapterOf(project, afterLevelId)
  const template = project.levels.find((level) => level.id === afterLevelId)
  const previous = project.chapters[origin]
  const chapter = chapterKey(project.chapters, origin)
  const at = project.game.chapters.indexOf(origin) + 1
  const order = [...project.game.chapters]
  order.splice(at, 0, chapter)
  // Reuse the same task-ID allocation, local reference mapping and single
  // publisher rule as duplicating within one chapter. Keep the old map intact.
  const { project: copy, id } = insertLevel(project, template, afterLevelId)
  const chapters = {
    ...project.chapters,
    [chapter]: {
      chapter: { title: { zh: '新章节', en: 'New chapter' } },
      levels: [id],
      ...(previous.rows && { rows: [[id]] }),
      ...(previous.machine !== undefined && { machine: previous.machine }),
      ...(previous.number !== undefined && { number: previous.number + 1 }),
    },
  }
  makeRoom(chapters, order, at)
  // Volume boundaries refer to chapter keys and therefore stay valid. In
  // particular, inserting after a volume's final chapter extends that volume.
  const game = { ...project.game, chapters: order }
  return { project: { ...project, game, chapters, levels: copy.levels }, id, chapter }
}

export function transferLevel(project, levelId, targetChapter) {
  const origin = chapterOf(project, levelId)
  if (origin === targetChapter) return project
  const target = project.chapters[targetChapter]
  if (!project.game.chapters.includes(targetChapter) || !target) throw new ProjectError(T('请选择课程中已有的章节。'))
  if (target.levels.includes(levelId)) throw new ProjectError(T('目标章节已包含这个关卡。'))
  // Remove just the old placement, not the definition, its saved boards, or
  // its task IDs. The ordinary removal rule also protects the last puzzle.
  const next = removeLevel(project, levelId, { keepLibrary: true })
  const destination = { ...target, levels: [...target.levels, levelId] }
  if (target.rows) destination.rows = [...target.rows, [levelId]]
  return { ...next, chapters: { ...next.chapters, [targetChapter]: destination } }
}

// Removing a chapter only changes the map. Its level and task definitions may
// still be used by other puzzles, or copied from the template library later.
export function removeChapter(project, key) {
  const order = project.game.chapters ?? []
  const index = order.indexOf(key)
  if (index < 0 || !Object.hasOwn(project.chapters, key)) throw new ProjectError(T('请选择课程中已有的章节。'))
  if (order.length === 1) throw new ProjectError(T('课程至少保留一个章节。'))
  const chapters = { ...project.chapters }
  delete chapters[key]
  const game = { ...project.game, chapters: order.filter(id => id !== key) }
  if (game.volumes) {
    // Promote the next chapter only when it belongs to the same series.
    const next = order[index + 1]
    const volumes = game.volumes.flatMap((volume, i, all) => {
      if (volume.from !== key) return [volume]
      return next && next !== all[i + 1]?.from ? [{ ...volume, from: next }] : []
    })
    if (volumes.length >= 2) game.volumes = volumes
    else delete game.volumes
  }
  return { ...project, game, chapters }
}
