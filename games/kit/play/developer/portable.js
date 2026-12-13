import { currentLang, tr } from '../../lang.js'
import { downloadConfig } from './files.js'
import { readTheme } from '../appearance.js'

const element = id => document.getElementById(id)
const data = id => JSON.parse(element(id).textContent)
const safeJSON = object => JSON.stringify(object).replaceAll('<', '\\u003c')
const escapeTitle = title => title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const paths = manifest => [...new Set(Object.values(manifest.locales).flatMap(scope => Object.values(scope)))]

// This is the sole difference between an exported game's language reader and
// the site. Do not intercept any other fetch or persist anything from the player.
export function embeddedGame() {
  if (!element('game-base')) return null
  document.documentElement.dataset.theme = readTheme()
  const { manifest, catalogs } = data('game-base')
  const lookup = new Map(paths(manifest).map(path => [new URL(path, document.baseURI).href, path]))
  const fetcher = async url => {
    const path = lookup.get(String(url))
    if (!path || !Object.hasOwn(catalogs, path)) throw Error(tr('缺少语言文件 {url}', { url: String(url) }))
    return { ok: true, json: async () => catalogs[path] }
  }
  return { manifest, fetcher, project: data('game-project') }
}

async function load(path) {
  const url = new URL(path, document.baseURI)
  if (url.origin !== location.origin) throw Error(tr('素材必须来自当前游戏。'))
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw Error(tr('无法读取游戏资源 {path}，请检查网络或刷新页面。', { path }))
  return response.json()
}

async function resources(gameId) {
  // Re-exporting from a single HTML file works even with the network disabled.
  if (element('game-base')) {
    return {
      base: data('game-base'),
      css: element('game-style').textContent,
      js: element('game-runtime').textContent,
    }
  }
  // The development server reads sources but a file export must never include
  // its HMR client. Use the last local production build for this adapter.
  const runtime = import.meta.env?.DEV
    ? load('/dist-games/' + encodeURIComponent(gameId) + '/portable-runtime.json').catch(() => {
        throw Error(tr('本地开发服务器需要先运行 npm run build:games 生成离线模板。'))
      })
    : load('portable-runtime.json')
  const [manifest, { css, js, notices }] = await Promise.all([load('content.json'), runtime])
  const catalogs = Object.fromEntries(await Promise.all(paths(manifest).map(async path => [path, await load(path)])))
  return { base: { manifest, catalogs, notices }, css, js }
}

// Serialize only trusted build artifacts as executable code. Both the base
// course and the authored project stay inert, even when a title contains HTML.
export function gameHTML({ base, css, js }, project, title) {
  return [
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    '<meta name="theme-color" content="#fff7e6"><title>', escapeTitle(title), '</title>',
    '<style id="game-style">', css.replace(/<\/style/gi, '<\\/style'), '</style></head>',
    '<body><div id="root"></div>',
    '<script type="application/json" id="game-base">', safeJSON(base), '</script>',
    '<script type="application/json" id="game-project">', safeJSON(project), '</script>',
    '<script type="module" id="game-runtime">', js.replace(/<\/script/gi, '<\\/script'), '</script>',
    '</body></html>',
  ].join('')
}

export async function exportGame({ gameId, project, title }) {
  const bundle = await resources(gameId)
  if (bundle.base.manifest.id !== gameId) throw Error(tr('课程与当前游戏不匹配。'))
  const name = (typeof title === 'string' ? title : title?.[currentLang()] || title?.en || title?.zh)?.trim() || gameId
  downloadConfig(name.slice(0, 64) + '.html', gameHTML(bundle, project, name), 'text/html')
}
