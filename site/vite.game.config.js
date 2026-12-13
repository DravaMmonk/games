import { existsSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { gameApp } from '../games/kit/app/vite.js'
import { writePortableRuntime } from '../games/kit/app/portable.mjs'

// `GAME=<id> npm run build:game` writes dist-games/<id>/ with relative paths, under the standalone games hub.
// Every game's page is game.html and its entry games/kit/app; the game itself is games/<id>.
const game = process.env.GAME
if (!game) throw new Error('GAME=<id> names the game to build (an installed game id)')
const outDir = resolve(import.meta.dirname, 'dist-games', game)

export default defineConfig({
  base: './',
  publicDir: false,
  mode: 'game',
  // The shared kit lives outside this project (games/kit); resolve its React from here.
  resolve: { dedupe: ['react', 'react-dom', 'lucide-react', 'katex'] },
  plugins: [
    react(),
    gameApp({ game }),
    {
      name: 'game-as-index',
      async closeBundle() {
        // Also runs after a failed build, which writes no page; the build's own error is the one to read then.
        if (!existsSync(resolve(outDir, 'game.html'))) return
        renameSync(resolve(outDir, 'game.html'), resolve(outDir, 'index.html'))
        await writePortableRuntime(outDir)
      },
    },
  ],
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: {
      input: { game: resolve(import.meta.dirname, 'game.html') },
      output: {
        // Async game adapters must not share a chunk with helpers their display loaders import.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes('virtual:game/')) return 'game-adapter'
          const adapter = /\/games\/kit\/modules\/([^/]+)\/game\.js$/.exec(id)
          return adapter ? 'game-adapter' : undefined
        },
      },
    },
  },
})
