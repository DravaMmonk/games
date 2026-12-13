import { contentRoot, contentTargets, gameDirectory, hubOrder } from '../games/kit/engine/resolver.js'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { gameApp } from '../games/kit/app/vite.js'
import { studioApp } from '../games/kit/app/studio.js'

// On the dev server the games sit where the published site puts them: the hub at /game/index.html (straight from
// games/, with its kit), each game at /game/<id>/index.html (game.html, every game's page, which picks the game from
// the address: games/kit/app/vite.js). /game.html leads to the first game, so every link works the same locally as
// on the site.
const GAMES_DIR = gameDirectory()
const IDS = new Set(contentTargets([], undefined, { game: true }).map(game => game.id))
const localPaths = (studio) => ({
  name: 'local-paths',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://localhost')
      const path = url.pathname
      if (path === '/') {
        res.statusCode = 302
        res.setHeader('Location', `${studio ? '/studio.html' : '/game/index.html'}${url.search}`)
        return res.end()
      }
      const moved = path === '/game.html' ? hubOrder().find(id => IDS.has(id)) ?? [...IDS][0] : null
      if (moved || path === '/game' || path === '/game/') {
        res.statusCode = 302
        res.setHeader('Location', `${moved ? `/game/${moved}` : '/game'}/index.html${url.search}`)
        return res.end()
      }
      if (path === '/game/index.html') {
        const html = readFileSync(resolve(GAMES_DIR, 'index.html'), 'utf8')
        res.setHeader('Content-Type', 'text/html')
        res.end(await server.transformIndexHtml(path, html))
        return
      }
      const game = path.match(/^\/game\/([^/]+)\/(?:index\.html)?$/)
      if (game && IDS.has(game[1])) {
        req.url = `/game.html${url.search}`
        return next()
      }
      if (path.startsWith('/game/')) {
        const file = resolve(GAMES_DIR, `.${path.slice('/game'.length)}`)
        if (file.startsWith(GAMES_DIR + sep) && existsSync(file) && statSync(file).isFile()) req.url = `/@fs${file}${url.search}`
      }
      return next()
    })
  },
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  cacheDir: mode === 'studio' ? 'node_modules/.vite-studio' : 'node_modules/.vite',
  // The hub is served by middleware, outside Vite's HTML entry scan.
  optimizeDeps: { include: ['react-dom/client', 'lucide-react', 'dompurify', 'katex', 'marked', 'marked-katex-extension'] },
  // The shared game shell lives outside this project (games/kit/shell); resolve its React from here.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react', 'katex'] },
  plugins: [react(), localPaths(mode === 'studio'), gameApp(), studioApp()],
  server: {
    ...(mode === 'studio' && { host: '127.0.0.1', port: 5274, strictPort: true }),
    // Let Node's watcher restart the process for native dependencies before Vite sends a browser reload.
    watch: { awaitWriteFinish: { stabilityThreshold: 500 } },
    fs: {
      allow: ['..', contentRoot()],
    },
  },
}))
