import { T } from 'kernel/words'
import { checkPlayOptions } from '../../engine/play-options.js'

// The portable file identifies the host game, not a particular author's copy.
// This module deliberately has no DOM, storage, Studio or course dependencies.
// Domain checks (play rules, schemas, solvability) still run before applying it.
const FORMAT = 'learning-engine'
const VERSION = 1
export const MAX_FILE_BYTES = 8 * 1024 * 1024
const MAX_DEPTH = 64
const reserved = new Set(['__proto__', 'prototype', 'constructor'])
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const word = (value) => typeof value === 'string' && !!value.trim()
const idPattern = /^(?:@?[a-z][a-z0-9-]*\/)?[A-Za-z0-9][A-Za-z0-9-]*$/
const validId = (value) => typeof value === 'string' && idPattern.test(value) && !reserved.has(value)
const validTitle = (value) =>
  word(value) ||
  (object(value) &&
    Object.entries(value).some(([key, text]) => key !== '$key' && word(text)) &&
    Object.values(value).every((text) => typeof text === 'string'))
// Keep validation independent of the current UI language. A draft can
// outlive the language that was active when validation failed.
export class ProjectError extends Error {
  constructor(localized) {
    super(localized.zh)
    this.localized = localized
  }
}

const errors = {
  fileSize: T('文件太大，单个文件最多 8 MiB。'),
  depth: T('配置嵌套太深，请拆分关卡。'),
  number: T('配置中的数值超出有效范围。'),
  jsonData: T('配置中只能使用 JSON 数据。'),
  unsafeKey: T('配置中包含不安全的字段名。'),
  boolean: T('拼装预览和监视目标必须使用布尔值。'),
  levelTitle: T('请填写有效的关卡编号和标题。'),
  emptyTasks: T('每个关卡至少需要一个任务。'),
  taskId: T('任务的编号无效或重复。'),
  project: T('作品需要标题、章节配置和至少一个关卡。'),
  duplicateLevel: T('作品中有重复的关卡编号。'),
  taskConflict: T('任务编号与其他关卡或任务冲突。'),
  chapterOrder: T('请检查章节列表和顺序。'),
  chapter: T('每一章都需要编号和至少一个关卡。'),
  missingLevel: T('章节引用了作品中不存在的关卡。'),
  repeatedLevel: T('同一关卡不能在地图上出现两次。'),
  chapterMap: T('请检查章节地图。'),
  rowWidth: T('地图每行最多三个位置。'),
  misplacedLevel: T('地图含有重复或不属于本章的关卡。'),
  gameId: T('缺少游戏标识。'),
  emptyFile: T('文件为空，请选择 JSON 文件。'),
  invalidJSON: T('文件不是有效的 JSON，请检查括号、逗号和引号。'),
  file: T('请选择一个关卡或作品文件。'),
  format: T('不支持此文件的格式或版本。'),
  wrongGame: T('此文件属于其他游戏，请到对应的游戏中导入。'),
  fileType: T('未知的配置文件类型。'),
  missingSelection: T('找不到这个关卡，请重新选择。'),
  unmapped: T('请先选择地图上的关卡。'),
  lastLevel: T('作品至少保留一个关卡。'),
  lastInChapter: T('本章至少保留一个关卡。'),
}

function check(ok, message) {
  if (!ok) throw new ProjectError(message)
}

function checkSize(text) {
  check(
    text.length <= MAX_FILE_BYTES && new TextEncoder().encode(text).length <= MAX_FILE_BYTES,
    errors.fileSize,
  )
}

function checkTree(value, depth = 0) {
  check(depth <= MAX_DEPTH, errors.depth)
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return
  if (typeof value === 'number') return check(Number.isFinite(value), errors.number)
  if (Array.isArray(value)) {
    for (const child of value) checkTree(child, depth + 1)
    return
  }
  check(object(value), errors.jsonData)
  for (const [key, child] of Object.entries(value)) {
    check(!reserved.has(key), errors.unsafeKey)
    // The built-in course has optional properties that are absent in JSON.
    if (child !== undefined) checkTree(child, depth + 1)
  }
}

function checkCircuitOptions(value) {
  for (const key of ['previewCase', 'showTarget'])
    check(value[key] === undefined || typeof value[key] === 'boolean', errors.boolean)
}

function checkLevel(level) {
  check(object(level) && validId(level.id) && validTitle(level.title), errors.levelTitle)
  checkCircuitOptions(level)
  check(Array.isArray(level.tasks) && level.tasks.length, errors.emptyTasks)
  const ids = new Set()
  for (const task of level.tasks) {
    check(object(task) && validId(task.id) && !ids.has(task.id), errors.taskId)
    checkCircuitOptions(task)
    ids.add(task.id)
  }
}

function checkProject(project) {
  check(
    object(project) &&
      object(project.game) &&
      validTitle(project.game.title) &&
      object(project.chapters) &&
      Array.isArray(project.levels) &&
      project.levels.length,
    errors.project,
  )
  const { game, chapters, levels } = project
  checkPlayOptions(game.playOptions)
  const ids = new Set()
  for (const level of levels) {
    checkLevel(level)
    check(!ids.has(level.id), errors.duplicateLevel)
    ids.add(level.id)
  }
  const tasks = new Set()
  for (const level of levels)
    for (const task of level.tasks) {
      check(!tasks.has(task.id) && (!ids.has(task.id) || task.id === level.id), errors.taskConflict)
      tasks.add(task.id)
    }
  const order = game.chapters ?? Object.keys(chapters)
  check(
    Array.isArray(order) &&
      order.length &&
      new Set(order).size === order.length &&
      order.every((key) => validId(key) && Object.hasOwn(chapters, key)),
    errors.chapterOrder,
  )
  // Some courses include a library of levels outside the active map.
  const placed = new Set()
  const active = new Set(order)
  for (const [key, chapter] of Object.entries(chapters)) {
    check(
      validId(key) && object(chapter) && Array.isArray(chapter.levels) && chapter.levels.length,
      errors.chapter,
    )
    for (const id of chapter.levels) {
      check(ids.has(id), errors.missingLevel)
      if (!active.has(key)) continue
      check(!placed.has(id), errors.repeatedLevel)
      placed.add(id)
    }
    if (chapter.rows !== undefined) {
      const own = new Set(chapter.levels)
      const drawn = new Set()
      check(Array.isArray(chapter.rows), errors.chapterMap)
      for (const row of chapter.rows) {
        check(Array.isArray(row) && row.length <= 3, errors.rowWidth)
        for (const id of row)
          if (id !== null) {
            check(own.has(id) && !drawn.has(id), errors.misplacedLevel)
            drawn.add(id)
          }
      }
    }
  }
}

function validate(gameId, type, data) {
  check(word(gameId), errors.gameId)
  if (type === 'project') checkProject(data)
  else checkLevel(data)
}

function encode(gameId, type, data, signals) {
  const file = { format: FORMAT, version: VERSION, gameId, type, [type]: data }
  if (signals && Object.keys(signals).length) {
    checkPlayOptions({ signals })
    file.signals = signals
  }
  checkTree(file)
  validate(gameId, type, data)
  const text = JSON.stringify(file, null, 2)
  checkSize(text)
  return text
}

export const encodeProject = (gameId, project) => encode(gameId, 'project', project)
export function encodeLevel(gameId, level, definitions) {
  if (!definitions) return encode(gameId, 'level', level)
  const keys = new Set(JSON.stringify(level).match(/[A-Za-z][A-Za-z0-9_-]*/g))
  const signals = Object.fromEntries(Object.entries(definitions).filter(([id]) => keys.has(id)))
  return encode(gameId, 'level', level, signals)
}

// Level files can bring new symbols. A single import never renames inputs in other lessons.
export function withSignals(project, signals) {
  const { game } = project
  const old = game.playOptions?.signals
  if (!signals || (old && Object.keys(signals).every((k) => Object.hasOwn(old, k)))) return project
  return { ...project, game: { ...game, playOptions: { ...game.playOptions, signals: { ...signals, ...old } } } }
}

export function decodeFile(gameId, text) {
  check(typeof text === 'string' && text.trim(), errors.emptyFile)
  checkSize(text)
  let file
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new ProjectError(errors.invalidJSON)
  }
  checkTree(file)
  check(object(file), errors.file)
  let type, data
  if (
    file.format === undefined &&
    file.version === undefined &&
    file.type === undefined &&
    file.gameId === undefined
  ) {
    type = 'level'
    data = file
  } else {
    check(file.format === FORMAT && file.version === VERSION, errors.format)
    check(file.gameId === gameId, errors.wrongGame)
    type = file.type
    check(type === 'project' || type === 'level', errors.fileType)
    data = file[type]
  }
  validate(gameId, type, data)
  if (file.type === 'level' && file.signals) {
    checkPlayOptions({ signals: file.signals })
    return { type, level: data, signals: file.signals }
  }
  return { type, [type]: data }
}

const insertAt = (values, at, value) => [...values.slice(0, at), value, ...values.slice(at)]
const relocate = (values, from, to) => {
  const next = values.slice()
  next.splice(to, 0, next.splice(from, 1)[0])
  return next
}

function placement(project, id) {
  const index = project.levels.findIndex((level) => level.id === id)
  check(index >= 0, errors.missingSelection)
  const key = (project.game.chapters ?? Object.keys(project.chapters)).find((k) =>
    project.chapters[k].levels.includes(id),
  )
  check(key, errors.unmapped)
  const chapter = project.chapters[key]
  return { index, key, chapter, at: chapter.levels.indexOf(id) }
}

function updated(project, levels, key, chapter) {
  return { ...project, levels, chapters: { ...project.chapters, [key]: chapter } }
}

function availableId(seed, taken) {
  if (!taken.has(seed)) return seed
  for (let i = 2; ; i++) {
    const suffix = '-' + i
    const id = seed + suffix
    if (!taken.has(id)) return id
  }
}

// A definition and its examples must use the same symbol, without masking
// the original declaration for other puzzles later in the course.
const identities = new Set(['id', 'play', 'kind', 'words', 'part', 'requires', 'translationFrom', 'ruleFrom'])
function renameSymbols(value, names, field) {
  if (!names.size || identities.has(field)) return value
  if (Array.isArray(value)) return value.map((item) => renameSymbols(item, names, field))
  if (object(value))
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, renameSymbols(child, names, key)]))
  if (typeof value !== 'string' || (value.includes('/') && validId(value))) return value
  return value.replace(/[A-Za-z][A-Za-z0-9_]*/g, (word) => names.get(word) ?? word)
}

function symbols(task) {
  return [task.fn, task.datatype?.type].filter(
    (name) => typeof name === 'string' && /^[A-Za-z][A-Za-z0-9_]*$/.test(name),
  )
}

/** A duplicate exercise cannot grant a second copy of its owner's unlocks. */
export function copyTask(task, id) {
  const { publishes: _publishes, awards: _awards, opensViews: _opensViews, ...copy } = task
  const suffix = id.match(/\d+$/)?.[0] ?? ''
  const names = new Map(symbols(task).map((key) => [key, key + 'Copy' + suffix]))
  return renameSymbols({ ...copy, id }, names)
}

function copyTasks(level, id, taken, project, afterId) {
  const names = new Map(),
    aliases = new Map()
  const declared = new Set(),
    published = new Set(),
    awards = new Set()
  const suppliers = new Map()
  const variant = (entry) => JSON.stringify([entry.part, entry.variant])
  const supply = (part, owner) => {
    if (!suppliers.has(part)) suppliers.set(part, new Set())
    suppliers.get(part).add(owner)
  }
  for (const other of project.levels) {
    for (const task of other.tasks) {
      for (const key of symbols(task)) declared.add(key)
      for (const entry of task.publishes ?? []) {
        published.add(variant(entry))
        supply(entry.part, other.id)
      }
      for (const award of task.awards ?? []) {
        awards.add(award)
        supply(award, other.id)
      }
    }
  }
  for (const [i, task] of level.tasks.entries()) {
    const next = task.id === level.id ? id : availableId(id + '-' + (i + 1), taken)
    names.set(task.id, next)
    taken.add(next)
    for (const key of symbols(task))
      if (declared.has(key)) {
        let n = 2,
          alias = key + 'Copy'
        while (declared.has(alias)) alias = key + 'Copy' + n++
        aliases.set(key, alias)
        declared.add(alias)
      }
  }
  // When multiple earlier puzzles grant a resource, an exercise must retain
  // a route to the original provider. Leave ordinary copies freely movable.
  const usesPrior = (task) =>
    task.defs?.length ||
    task.types?.length ||
    (Array.isArray(task.solution) &&
      task.solution.some(
        (line) =>
          typeof line === 'string' &&
          line.match(/[@a-z][a-z0-9-]*\/[A-Za-z0-9-]+/g)?.some((part) => suppliers.get(part)?.size > 1),
      ))
  if (afterId === level.id && level.tasks.some(usesPrior)) {
    level.requires = [...new Set([...(level.requires ?? []), afterId])]
  }
  return level.tasks.map((task) => {
    const copy = renameSymbols({ ...task, id: names.get(task.id) }, aliases)
    for (const field of ['translationFrom', 'ruleFrom'])
      if (names.has(task[field])) copy[field] = names.get(task[field])
    // Keep grants that a separately authored import introduces.
    if (task.publishes) {
      copy.publishes = task.publishes.filter((entry) => !published.has(variant(entry)))
      if (!copy.publishes.length) delete copy.publishes
    }
    if (task.awards) {
      copy.awards = task.awards.filter((item) => !awards.has(item))
      if (!copy.awards.length) delete copy.awards
    }
    return copy
  })
}

/** Insert a copy at the selected location. Imported IDs never overwrite an existing level or a player's saved board. */
export function insertLevel(project, level, afterId) {
  checkLevel(level)
  const { index, key, chapter, at } = placement(project, afterId)
  const taken = new Set(project.levels.flatMap((l) => [l.id, ...(l.tasks ?? []).map((t) => t.id)]))
  const prefix = afterId.slice(0, afterId.indexOf('/') + 1)
  const id = availableId(level.id.includes('/') ? level.id : prefix + level.id, taken)
  taken.add(id)
  const copy = JSON.parse(JSON.stringify(level))
  copy.tasks = copyTasks(copy, id, taken, project, afterId)
  // As with part variants, only the original puzzle unlocks each view.
  // Keep any new grants that a separately authored import may introduce.
  if (copy.opensViews) {
    const opened = new Set(project.levels.flatMap((item) => item.opensViews ?? []))
    copy.opensViews = copy.opensViews.filter((view) => !opened.has(view))
    if (!copy.opensViews.length) delete copy.opensViews
  }
  copy.id = id
  const levels = insertAt(project.levels, index + 1, copy)
  const next = { ...chapter, levels: insertAt(chapter.levels, at + 1, id) }
  if (chapter.rows) {
    const row = chapter.rows.findIndex((r) => r.includes(afterId))
    next.rows = insertAt(chapter.rows, row < 0 ? chapter.rows.length : row + 1, [id])
  }
  return { project: updated(project, levels, key, next), id }
}

/** On the map the chapter order is definitive. Storage may be sorted by ID. */
export function moveLevel(project, id, delta) {
  const { key, chapter, at } = placement(project, id)
  const order = chapter.levels
  const to = at + delta
  if (!Number.isInteger(delta) || to < 0 || to >= order.length || to === at) return project
  const levels = relocate(order, at, to)
  const next = { ...chapter, levels }
  if (chapter.rows) {
    const drawn = new Set(chapter.rows.flat())
    const arranged = levels.filter((k) => drawn.has(k))
    let i = 0
    next.rows = chapter.rows.map((row) => row.map((k) => (k === null ? null : arranged[i++])))
  }
  return updated(project, project.levels, key, next)
}

// A built-in puzzle can still be referenced by glossary entries or recipes.
// Unlisting it keeps those references intact without putting it on the map.
export function removeLevel(project, id, { keepLibrary = false } = {}) {
  const { index, key, chapter } = placement(project, id)
  check(project.levels.length > 1, errors.lastLevel)
  const levels = keepLibrary ? project.levels : project.levels.filter((_, at) => at !== index)
  check(chapter.levels.length > 1, errors.lastInChapter)
  const next = { ...chapter, levels: chapter.levels.filter((k) => k !== id) }
  if (chapter.rows)
    next.rows = chapter.rows.map((row) => row.map((k) => (k === id ? null : k))).filter((row) => row.some(Boolean))
  return updated(project, levels, key, next)
}
