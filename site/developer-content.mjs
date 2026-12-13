// A copied level must survive export, import and runtime registration.
import { runtimeOf } from '../games/kit/engine/runtime.js'
import { readFileSync } from 'node:fs'
import { readContent } from '../games/kit/engine/resolver.js'
import { contentSchemas } from '../games/kit/engine/content.js'
import { pageContent } from '../games/kit/app/page-content.js'
import { compileProject, projectOf } from '../games/kit/play/developer/runtime.js'
import { insertLevel, encodeProject, decodeFile } from '../games/kit/play/developer/project.js'

import assert from 'node:assert/strict'
for (const id of ['state-graph', 'vision-complete', 'qed']) {
  const root = new URL('./dist-games/' + id + '/', import.meta.url)
  const read = (url) => JSON.parse(readFileSync(url))
  const m = read(new URL('content.json', root))
  let source
  await pageContent(
    m,
    root,
    (url) => ({ ok: true, json: async () => read(url) }),
    contentSchemas.get(readContent(id)),
    (s) => (source = s),
  )
  const runtime = await runtimeOf(readContent(id))
  const original = projectOf(source)

  const first = original.chapters[original.game.chapters[0]].levels[0]
  const copy = insertLevel(
    original,
    original.levels.find((level) => level.id === first),
    first,
  )
  const restored = decodeFile(id, encodeProject(id, copy.project)).project
  const content = compileProject(source, restored)
  const spec = runtime.forContent(content).spec(content)
  assert.ok(
    spec.levels.some((level) => level.id === copy.id && level.tasks.length),
    id,
  )
}
