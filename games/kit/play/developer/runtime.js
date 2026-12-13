import { tr } from '../../lang.js'
import { assemble } from '../../engine/content.js'
import { copyWithoutTextKeys } from '../../engine/catalogs.js'
import { checkContent } from '../../engine/vocabulary.js'
import { getAt, parsePath, setAt } from '../../engine/ops/edit.js'
import { shapeAt } from '../../engine/schema.js'
import { copyTask, encodeProject } from './project.js'

// Keep package registrations, executable code, assets and catalog loaders in
// the installed adapter. Only editable content crosses the file boundary.
export function projectOf(source) {
  return copyWithoutTextKeys({
    game: source.game,
    chapters: source.contentObjects.chapter,
    levels: source.levels.map(([id, fields]) => ({ ...fields, id })),
  })
}

export function compileProject(source, project) {
  encodeProject(source.id, project)
  const { game, levels, chapters } = project
  const vocabulary = source.schemas
  const ids = new Set(levels.map((l) => l.id))
  if (game.chapters?.some((k) => !Object.hasOwn(chapters, k))) throw new Error(tr('课程引用了不存在的章节。'))
  if (!game.chapters?.length || !game.chapters.some((k) => chapters[k].levels.length))
    throw new Error(tr('请给课程添加至少一关。'))
  const chapterIds = new Set(game.chapters)
  if (chapterIds.size !== game.chapters.length) throw new Error(tr('课程中有重复的章节。'))
  const scheduled = new Set()
  for (const key of chapterIds)
    for (const id of chapters[key].levels) {
      if (scheduled.has(id)) throw new Error(tr('关卡重复加入地图 · {id}', { id }))
      scheduled.add(id)
    }
  const retained = (id) => typeof id !== 'string' || !source.levels.some(([name]) => name === id) || ids.has(id)
  const relations = source.relations.map(([name, value, ns]) => [
    name,
    value.kind !== 'requires'
      ? value
      : { ...value, edges: value.edges.filter((e) => retained(e.from) && retained(e.to)) },
    ns,
  ])
  const content = assemble({
    ...source,
    fromDisk: false,
    game,
    contentObjects: { ...source.contentObjects, chapter: chapters },
    relations,
    levels: levels.map(({ id, ...rest }) => [id, rest]),
  })
  const problems = checkContent({ vocabulary }, content)
  if (problems.length) {
    const message = problems
      .slice(0, 4)
      .map((p) => p.at + ' · ' + p.says)
      .join('\n')
    throw new Error(tr('请检查下列配置\n{message}', { message }))
  }
  return content
}

export function fieldAt(level, vocabulary, mark) {
  const parts = parsePath(mark.at)
  const candidate = (keys) => {
    const nested = ['tasks', mark.task ?? 0, ...keys]
    return mark.scope === 'level' ? [keys, nested] : [nested, keys]
  }
  const paths = candidate(parts)
  if (typeof parts.at(-1) === 'number') paths.push(...candidate(parts.slice(0, -1)))
  return (
    paths.find((p) => getAt(level, p) !== undefined) ??
    paths.find((p) => shapeAt(vocabulary.level, level, p, { vocabulary })) ??
    (mark.scope === 'task' ? ['tasks', mark.task ?? 0] : [])
  )
}

export function addField(level, path, index, playedTask) {
  const list = getAt(level, path) ?? []
  if (!Array.isArray(list)) return { level, path }
  const at = index == null ? list.length : Math.min(index + 1, list.length)
  const item = list[Math.max(0, at - 1)]
  let next = item
  if (path[0] === 'tasks' && path.length === 1) {
    let n = list.length + 1
    const key = () => level.id + '-task-' + n
    while (list.some((t) => t.id === key())) n++
    next = copyTask(list[playedTask] ?? item ?? {}, key())
  } else if (path.at(-1) === 'intro') next = { t: { zh: '新的一页', en: 'New page' } }
  else if (['hint', 'hints'].includes(path.at(-1))) next = { zh: '新提示', en: 'New hint' }
  if (next === undefined) return { level, path }
  return { level: setAt(level, path, [...list.slice(0, at), next, ...list.slice(at)]), path: [...path, at] }
}
