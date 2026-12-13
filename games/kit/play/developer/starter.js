import { T } from 'kernel/words'
import { ProjectError } from './project.js'
// The first playable level comes from the chapter list, never alphabetical
// storage. Keep the other definitions as library records: authored boards,
// prerequisites, glossary entries and unlocks may still refer to them.
export function starterProject(template) {
  const project = JSON.parse(JSON.stringify(template))
  const { game, chapters, levels } = project
  const first = game.chapters?.[0]
  const chapter = chapters[first]
  const id = chapter?.levels[0]
  if (!id || !levels.some((level) => level.id === id)) throw new ProjectError(T('模板的第一章缺少起始关卡。'))
  chapter.levels = [id]
  if (chapter.rows) chapter.rows = [[id]]
  project.chapters = { [first]: chapter }
  game.chapters = [first]
  delete game.volumes

  // Leave a credit for the source instead of assigning its author to a new work.
  const title = game.title
  const original = typeof title === 'string' ? title : title.zh || title.en
  const author = game.author ? ' · ' + game.author : ''
  game.title = { zh: '新作品', en: 'New game' }
  game.author = ''
  game.description = {
    zh: '关卡模板来自《' + (title.zh || original) + '》' + author,
    en: 'Level template from ' + (title.en || original) + author,
  }
  game.lede = game.description
  return { project, id }
}
