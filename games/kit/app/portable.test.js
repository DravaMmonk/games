import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { gameHTML, embeddedGame } from '../play/developer/portable.js'
import { portableRuntime } from './portable.mjs'

test('single-file runtime folds lazy ES modules, companion styles and fonts into the document', async t => {
  const dir = mkdtempSync(resolve(tmpdir(), 'portable-runtime-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  mkdirSync(resolve(dir, 'assets'))
  const write = (path, text) => writeFileSync(resolve(dir, path), text)
  write('index.html', '<script type="module" crossorigin src="./assets/play.js"></script><link rel="stylesheet" href="./assets/main.css">')
  write('assets/play.js', 'const __vite__mapDeps = () => ["late.css"]; const load = () => import("./late.js"); export const run = async () => [(await load()).value,__vite__mapDeps([1,2])]')
  write('assets/late.js', 'export const value = await Promise.resolve(17)')
  write('assets/main.css', '.title{display:flex}')
  write('assets/late.css', '@font-face{src:url(./sample.woff2) format("woff2"),url(./old.ttf) format("truetype")}')
  write('assets/sample.woff2', 'test')
  const { js, css, notices } = await portableRuntime(dir)
  const { run } = await import('data:text/javascript,' + encodeURIComponent(js))
  assert.deepEqual(await run(), [17, []])
  assert.match(css, /^\.title.+\n@font-face/)
  assert.match(css, /data:font\/woff2;base64,dGVzdA==/)
  assert.doesNotMatch(css, /old.ttf/)
  assert.match(notices, /DravaMmonk/)
})

test('HTML exports keep text inert, support non-ASCII paths, and only resolve their bundled catalogs', async t => {
  const title = '作品 </title><script>window.bad=true</script>'
  const project = { game: { title }, levels: [{ answer: '</SCRIPT><script>alert(1)</script>' }] }
  const path = 'i18n/course/zh.abc.json'
  const base = { manifest: { locales: { course: { zh: path } } }, catalogs: { [path]: { title } } }
  const html = gameHTML({ base, css: '', js: 'globalThis.tag="</script>"' }, project, title)
  assert.equal(html.match(/<script/gi).length, 3)
  assert.equal(html.match(/<\/script>/gi).length, 3)
  const elements = Object.fromEntries([...html.matchAll(/<script[^>]* id="([^"]+)">([^<]*)<\/script>/g)]
    .map(([, key, textContent]) => [key, { textContent }]))
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const baseURI = 'file:///tmp/我的 课程.html?level=a'
  globalThis.document = { baseURI, getElementById: key => elements[key], documentElement: { dataset: {} } }
  const embedded = embeddedGame()
  assert.deepEqual(embedded.project, project)
  assert.deepEqual(embedded.manifest, base.manifest)
  assert.deepEqual(await (await embedded.fetcher(new URL(path, baseURI))).json(), { title })
  await assert.rejects(embedded.fetcher('https://example.org/unknown.json'))
  delete elements['game-base']
  assert.equal(embeddedGame(), null)
})
