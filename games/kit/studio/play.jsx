// The game as the studio plays and edits it (games/design/README.md 6.7): the page studio.html?play inside the studio's
// iframe. The studio posts it the content it edits — as the pending changeset leaves it, not as the files hold it — and
// the level to open; this page hands that content to its domain's game.js and plays it in the shell, as the game's own
// page does. Its saves are its own (saved as the game `studio.<game>`), every level open. It may open a level on one of its boards
// (the save the seed tool gives), and while the studio edits a board it puts a button by the board that sends the board
// on screen back as blueprint text. In edit mode the page is the studio's editor (../shell/edit.js): a click on a
// field on screen picks it, a + adds an item, and the studio hears which task is played.
//
//   studio → page  { type: 'load', content, level, task, seed?: { data, task }, take?: { path, label }, theme, lang }
//                    a level opened afresh, at that task;  { type: 'look', theme, lang } the studio's theme and language;
//                  { type: 'content', content } the content edited, the level staying open as it is;
//                  { type: 'edit', on, picked } edit mode and the field picked;  { type: 'go', task } go to a task;
//                  { type: 'object', content, kind, full, stage } an object rendered by its registered preview;
//                  { type: 'map-runtime', content } refreshes the route preview's game;
//                  { type: 'map-view', chapter, rows, compact, graph } draws the live route.
//   page → studio  { type: 'ready' } once it listens; { type: 'take', level, path, text };
//                  { type: 'pick' | 'add', level, task, at, scope, index? }; { type: 'task', level, task };
//                  { type: 'open-level', level, task } opens a linked level from a single-level preview;
//                  { type: 'start', level, task, port, view } the view a port's value starts in, switched on the page;
//                  { type: 'pick' | 'add', part | setting, path } a field of a part (or of a setting definition, shown
//                  as the part settings/<name>) picked, an item added to one;
//                  { type: 'pick', file, path } a field of game.json (file 'game', on the map) or of the glossary
//                  (file 'glossary', in the encyclopedia; an entry by its id) picked;
//                  { type: 'task-go', task } a step of a built part's upgrade chain clicked: go to that task
import '../shell/shell.css'
import '../views/views.css'
import { Component, useEffect, useMemo, useState } from 'react'
import { PlayOptions } from '../play/options.jsx'
import { GameShell, getLang, tr } from '../shell/index.js'
import { MapChapter } from '../shell/LevelMap.jsx'
import { useLang } from '../shell/useLang.js'
import { createProgress, openAt, saved } from '../shell/progress.js'
import { defineContent } from 'virtual:studio-domains'
import { editorForType } from './editors.js'
import { mapPreviewGame } from './map-preview.js'

const say = (message) => window.parent.postMessage(message, window.location.origin)

/** Keep unfinished drafts editable when a play cannot render them yet. */
class DraftPreview extends Component {
  state = { failed: false, stamp: null }

  static getDerivedStateFromProps({ stamp }, state) {
    return stamp !== state.stamp ? { failed: false, stamp } : null
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed
      ? <p className="board-loading">{tr("当前配置无法预览。请在配置区检查任务字段。")}</p>
      : this.props.children
  }
}

/** The studio's theme and language. */
function look({ theme, lang }) {
  if (theme) document.documentElement.dataset.theme = theme
  if (!lang) return
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  if (lang !== getLang()) window.dispatchEvent(new CustomEvent('langchange', { detail: lang }))
}

/** The game the shell plays, made of `content`, with saves of its own, kept across the author's edits (a board an
 *  edit no longer fits opens as the level's start); `stamp` tells one content from the next. */
async function gameOf(content, stamp) {
  const game = await defineContent(content)
  game.store = createProgress({ id: `studio.${content.id}`, persist: !content.standalone })
  game.stamp = stamp
  game.playOptions = content.playOptions
  return game
}

/** A save with every level open and `level` opened on a board (a level of tasks: at its task). */
function seeded(game, level, seed) {
  const at = game.byId[level]
  game.store.update((progress) => {
    const p = { ...progress, all: true, seenPower: true }
    return seed && at ? saved(openAt(game, p, level, seed.task), at, seed.task, seed.data) : p
  })
}

export default function Play() {
  useLang()
  const [shown, setShown] = useState(null) // { game, level, take, no }
  const [edit, setEdit] = useState({ on: false, picked: null })
  const [go, setGo] = useState(null) // { task, n }
  const [part, setPart] = useState(null) // { game, type }: a part shown instead of a level
  const [map, setMap] = useState(null)
  const [mapView, setMapView] = useState(null)
  const [mapFailed, setMapFailed] = useState(false)
  useEffect(() => {
    let no = 0
    let stamp = 0
    let runtimeTimer
    let runtimeRequest = 0
    let runtimeLoaded = false
    const onMessage = async (event) => {
      if (event.source !== window.parent) return
      const m = event.data
      if (m?.type === 'edit') return setEdit({ on: m.on, picked: m.picked ?? null })
      if (m?.type === 'go') return setGo((g) => ({ task: m.task, n: (g?.n ?? 0) + 1 }))
      if (m?.type === 'look') return look(m)
      if (m?.type === 'map-view') return setMapView(m)
      if (m?.type === 'map-runtime') {
        const request = ++runtimeRequest
        window.clearTimeout(runtimeTimer)
        runtimeTimer = window.setTimeout(async () => {
          try {
            const game = await defineContent(m.content)
            if (request !== runtimeRequest) return
            runtimeLoaded = true
            setMap({ game, content: m.content })
            setMapFailed(false)
          } catch {
            if (request === runtimeRequest) setMapFailed(true)
          }
        }, runtimeLoaded ? 250 : 0)
        return undefined
      }
      if (m?.type === 'content') {
        const game = await gameOf(m.content, ++stamp)
        setPart((p) => (p ? { ...p, game } : p))
        return setShown((s) => (s ? { ...s, game } : s))
      }
      if (m?.type === 'object') {
        look(m)
        const game = await gameOf(m.content, ++stamp)
        return setPart({ game, type: m.full, kind: m.kind, stage: m.stage ?? null })
      }
      if (m?.type !== 'load') return
      const { content, level, task = 0, seed = null, take = null } = m
      look(m)
      const game = await gameOf(content, ++stamp)
      setPart(null)
      if (level) seeded(game, level, seed)
      const url = new URL(window.location.href)
      if (level) url.searchParams.set('level', level)
      else url.searchParams.delete('level')
      window.history.replaceState({}, '', url)
      no += 1
      setGo(task ? { task, n: no } : null)
      setShown({ game, level, take, no })
    }
    window.addEventListener('message', onMessage)
    say({ type: 'ready' })
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearTimeout(runtimeTimer)
      runtimeRequest++
    }
  }, [])
  const level = shown?.level
  const take = shown?.take
  const editing = useMemo(() => (edit.on ? {
    picked: edit.picked,
    pick: (mark) => say({ type: 'pick', ...mark }),
    pickFile: (file, path) => say({ type: 'pick', file, path }),
    add: (mark) => say({ type: 'add', ...mark }),
    start: (mark) => say({ type: 'start', ...mark }),
    onTask: (at, task) => say({ type: 'task', level: at, task }),
  } : null), [edit])
  const author = useMemo(() => ({
    level,
    openLevel: (target, task) => say({ type: 'open-level', level: target, task }),
    take: take && { label: take.label, use: (text) => say({ type: 'take', level, path: take.path, text }) },
    edit: editing,
    go,
  }), [level, take, editing, go])
  const mapStamp = useMemo(() => ({ map, mapView }), [map, mapView])
  if (mapView && map) return (
    <DraftPreview stamp={mapStamp}>
      <MapAlone runtime={map} view={mapView} />
    </DraftPreview>
  )
  if (mapFailed) return <p className="board-loading" role="status">{tr("当前配置无法预览。请在配置区检查任务字段。")}</p>
  if (part) {
    const Preview = editorForType(part.kind).preview
    return <Preview game={part.game} type={part.type} stage={part.stage} editing={edit} say={say} />
  }
  if (!shown) return null
  return <DraftPreview key={shown.no} stamp={shown.game.stamp}>
    <PlayOptions value={shown.game.playOptions}><GameShell game={shown.game} store={shown.game.store} author={author} /></PlayOptions>
  </DraftPreview>
}

/** One chapter of the map, every level open, for the route map's preview: what the player sees, nothing to click. */
function MapAlone({ runtime, view }) {
  const solved = useMemo(() => new Set(), [])
  const { graph } = view
  const game = useMemo(() => mapPreviewGame(runtime.game, runtime.content, JSON.parse(graph)), [runtime, graph])
  const k = runtime.content.eras.findIndex(era => era.id === view.chapter)
  const authored = game.chapters[k]
  const chapter = authored && { ...authored, rows: view.rows }
  if (!chapter) return null
  return (
    <main className="level-map is-preview">
      <div className="map-chapters">
        <MapChapter game={game} chapter={chapter} k={k} solved={solved} all next={null} compact={view.compact} onOpen={() => {}} />
      </div>
    </main>
  )
}
