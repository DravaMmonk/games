import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const site = resolve(import.meta.dirname, '../../../site')
const read = path => readFileSync(path, 'utf8')
const { build } = createRequire(resolve(site, 'package.json'))('esbuild')

// Keep the regular Vite entry and its lazy chunks intact. This second, standalone
// entry runs from a file URL with neither module requests nor stylesheet preloads.
async function runtime(entry) {
  const { outputFiles, metafile } = await build({
    entryPoints: [entry],
    write: false,
    bundle: true,
    format: 'esm',
    minify: true,
    metafile: true,
    target: 'es2022',
    plugins: [{
      name: 'local-chunks',
      setup(builder) {
        builder.onLoad({ filter: /\.js$/ }, ({ path }) => ({
          // Dynamic imports are folded by esbuild. Their Vite-generated companion
          // dependency lists would otherwise still request the original assets.
          contents: read(path).replace(/__vite__mapDeps\(\[[\d,\s]*\]\)/g, '[]'),
          loader: 'js',
          resolveDir: dirname(path),
        }))
      },
    }],
  })
  if (Object.values(metafile.outputs).some(output => output.imports.length)) throw Error('External portable dependency')
  return outputFiles[0].text
}

const formats = new Map(Object.entries({
  font: ['woff2', 'ttf', 'woff'],
  image: ['svg', 'png', 'jpg', 'jpeg', 'webp'],
}).flatMap(([type, extensions]) => extensions.map(ext => {
  const subtype = { svg: 'svg+xml', jpg: 'jpeg' }[ext] ?? ext
  return [ext, type + '/' + subtype]
})))
function stylesheet(file) {
  return read(file)
    // KaTeX supplies three copies of each font. The offline worker also uses WOFF2.
    .replace(/(url\([^)]+\.woff2\) format\("woff2"\))(?:,url\([^)]+\) format\("[^"]+"\))+/g, '$1')
    .replace(/url\((["']?)([^)"']+)\1\)/g, (match, _, url) => {
      if (url.startsWith('data:') || url.startsWith('#')) return match
      const mime = formats.get(url.split('.').at(-1))
      if (!mime || !url.startsWith('./')) throw Error('Unsupported portable asset ' + url)
      const bytes = readFileSync(resolve(dirname(file), url))
      return 'url(data:' + mime + ';base64,' + bytes.toString('base64') + ')'
    })
}

// Content is still read from the independent manifest when the author exports.
// A content-only update therefore does not need to rebuild the runtime.
export async function portableRuntime(dir) {
  const page = read(resolve(dir, 'index.html'))
  const src = page.match(/<script [^>]*type="module"[^>]*src="([^"]+)"/)?.[1]
  if (!src) throw Error('No module entry on the game page')
  const css = new Set(Array.from(page.matchAll(/<link [^>]*rel="stylesheet"[^>]*href="([^"]+)"/g), m => resolve(dir, m[1])))
  const assets = resolve(dir, 'assets')
  for (const name of readdirSync(assets).filter(f => f.endsWith('.css')).sort()) css.add(resolve(assets, name))
  const notices = ['../LICENSE', '../LICENSE-CONTENT', ...['react', 'react-dom', 'scheduler', 'lucide-react', 'katex']
    .map(name => 'node_modules/' + name + '/LICENSE')]
  return {
    css: Array.from(css, stylesheet).join('\n'),
    js: await runtime(resolve(dir, src)),
    notices: notices.map(name => name + '\n' + read(resolve(site, name))).join('\n'),
  }
}

export async function writePortableRuntime(dir) {
  const data = await portableRuntime(dir)
  writeFileSync(resolve(dir, 'portable-runtime.json'), JSON.stringify(data))
}
