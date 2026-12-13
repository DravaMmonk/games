import { L, T, tr } from '../../shell/i18n.js'
import { Component, lazy, Suspense, useCallback, useRef, useState } from 'react'
import GameShell from '../../shell/GameShell.jsx'
import { cue } from '../../shell/sound.js'
import { createProgress, current } from '../../shell/progress.js'
import { taskStamps } from '../../engine/stamp.js'
import { useLang } from '../../shell/useLang.js'
import { DeveloperContext, DraftTextContext } from './controls.jsx'
import { withSignals } from './project.js'
import { readDraft, saveDraft } from './drafts.js'
import { compileProject, fieldAt, projectOf } from './runtime.js'
import './player.css'

import { PlayOptions } from '../options.jsx'

const Editor = lazy(() => import('./Editor.jsx'))

export function createPlayable(source, define, project, mode, previous) {
  const content = compileProject(source, project)
  const game = define(content)
  const tasks = taskStamps(source.schemas, content)
  const workspace = makeKey(source.id, project)
  const options = { content: { ...content, id: workspace }, tasks }
  if (mode === 'player') {
    const store = game.openProgress?.(options) ?? createProgress({ id: workspace, tasks })
    return { game, store }
  }
  // Keep compatible work in the test session. Progress in author mode stays
  // in memory, and never unlocks a level or changes a player's selected slot.
  game.partDefs = content.partDefs
  const store = createProgress({ id: workspace, tasks, persist: false })
  store.update((blank) => {
    const last = previous && current(previous.load(), tasks)
    return { ...blank, ...last, stamps: blank.stamps, seenPower: true, all: true }
  })
  return { game, store }
}

export function makeKey(id, project) {
  if (!project) return id
  let hash = 2166136261
  const text = JSON.stringify(project)
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  return 'work.' + id + '.' + (hash >>> 0).toString(36)
}

class ScreenGuard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="dev-recovery" role="alert">
        <strong>{tr('这个关卡暂时无法显示')}</strong>
        <button type="button" onClick={this.props.repair}>
          {tr('检查配置')}
        </button>
        <button type="button" onClick={this.props.leave}>
          {tr('退出开发者模式')}
        </button>
      </div>
    )
  }
}

// The original game, editing surface and test player are three views of the
// same shell. The content adapter is the only part that knows a game's rules.
export default function Player({ source, define, original, published }) {
  const lang = useLang()
  const [session, setSession] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [textDraft, previewText] = useState(null)
  const [notice, say] = useState('')
  const [loading, setLoading] = useState(false)
  const lastLocation = useRef({ level: null, task: 0 })
  const track = useCallback((level, task) => {
    lastLocation.current = { level, task }
  }, [])
  const originalURL = useRef(null)
  const originalPosition = useRef(null)
  const template = useRef(published)
  const history = useRef(null)
  const key = published ? original.store.key : source.id
  const [serial, refresh] = useState(0)
  const [back, setBack] = useState(null)
  function leave() {
    if (originalURL.current && location.protocol !== 'file:') window.history.replaceState({}, '', originalURL.current)
    setBack(originalPosition.current)
    setSession(null)
    setDialog(null)
    say('')
    refresh((k) => k + 1)
  }
  const launch = (project, compiled, target, mode = 'edit') => {
    const level = compiled.game.byId[target.level] ?? compiled.game.levels[0]
    const task = Math.min(target.task ?? 0, level.tasks.length - 1)
    setSession({ project, ...compiled, mode, level: level.id, task })
    setDialog(null)
    refresh((k) => k + 1)
  }
  const begin = async () => {
    if (loading) return
    originalURL.current = location.href
    originalPosition.current = lastLocation.current
    setLoading(true)
    try {
      template.current ??= projectOf(source)
      let draft
      try {
        draft = await readDraft(key)
      } catch {
        say(T('此浏览器无法读取本地作品，请及时导出课程。'))
      }
      history.current = draft
      if (draft?.project) {
        try {
          const project = draft.project.game.playOptions?.signals
            ? draft.project
            : withSignals(draft.project, source.game.playOptions?.signals)
          const compiled = createPlayable(source, define, project, 'edit')
          launch(project, compiled, { level: draft.level })
          return
        } catch {
          say(T('本地作品需要修复。已打开原版，可在文件页取回之前的配置。'))
        }
      }
      const compiled = createPlayable(source, define, template.current, 'edit', original.store)
      launch(template.current, compiled, lastLocation.current)
    } catch (e) {
      say(e.localized ?? e.message)
      cue('blocked')
    } finally {
      setLoading(false)
    }
  }
  const active = session?.mode === 'edit'
  const selected = () => lastLocation.current.level ?? session.level
  const openEditor = (info = {}) => {
    say('')
    setDialog({ id: selected(), task: lastLocation.current.task, ...info })
  }
  const play = () => {
    // A mode change must not reset the camera, scroll position or an answer in progress.
    setSession({ ...session, mode: active ? 'preview' : 'edit' })
  }
  const focus = (mark, add = false) => {
    const level = session.project.levels.find((l) => l.id === mark.level)
    if (!level) return
    const path = fieldAt(level, source.schemas, mark)
    openEditor({ id: level.id, path, task: mark.task, add: add ? mark : null })
  }
  const author = session
    ? {
        local: true,
        edit: active
          ? {
              pick: (mark) => focus(mark),
              add: (mark) => focus(mark, true),
              start: (mark) => focus({ ...mark, at: 'views' }),
              pickFile: (_file, path) =>
                path[0] === 'eras'
                  ? openEditor({ tab: 'course', chapter: session.project.game.chapters[path[1]], path: ['chapter'] })
                  : openEditor({ tab: 'course', path }),
            }
          : null,
      }
    : undefined
  const apply = async (project, level, task, preview) => {
    const compiled =
      project === session.project ? session : createPlayable(source, define, project, 'edit', session.store)
    if (!compiled.game.byId[level]) throw new Error(tr('请把所选关卡加入课程地图。'))
    if (project !== history.current?.project) {
      try {
        history.current = await saveDraft(key, project, level)
      } catch {
        say(T('存储空间不足或不可用。修改已在本页应用，请在离开前导出课程。'))
      }
    }
    if (project === session.project && lastLocation.current.level === level && task === lastLocation.current.task) {
      setDialog(null)
      setSession({ ...session, mode: preview ? 'preview' : 'edit' })
    } else launch(project, compiled, { level, task }, preview ? 'preview' : 'edit')
    cue('place')
  }
  const controls = {
    enabled: !!session,
    loading,
    active,
    onChange: (enabled) => (enabled ? begin() : leave()),
    edit: () => openEditor(),
    editSignal: (signal) => openEditor({ tab: 'course', signal }),
    play,
  }
  const view = session ?? original
  const position = session ?? back
  const manifest = session?.project.game ?? published?.game ?? source.game
  const draft = dialog && textDraft?.level.id === dialog.id && textDraft.task === (dialog.task ?? 0) ? textDraft : null
  const playOptions =
    draft?.signals && draft.signals !== manifest.playOptions?.signals
      ? { ...manifest.playOptions, signals: draft.signals }
      : manifest.playOptions
  const shell = (
    <GameShell
      key={serial}
      game={view.game}
      store={view.store}
      illustration={manifest.art ?? view.game.art}
      author={author}
      startAt={position}
      track={track}
      standalone={!!published}
    />
  )
  return (
    <PlayOptions value={playOptions}>
      <DeveloperContext.Provider value={controls}>
        {session ? (
          <ScreenGuard key={serial} repair={() => openEditor()} leave={leave}>
            <DraftTextContext.Provider value={draft}>{shell}</DraftTextContext.Provider>
          </ScreenGuard>
        ) : (
          shell
        )}
        {notice && (
          <button type="button" className="dev-notice" role="alert" onClick={() => say('')}>
            {L(notice)} ×
          </button>
        )}
        {dialog && session && (
          <Suspense fallback={<div className="dev-notice">{tr('正在打开编辑工具…')}</div>}>
            <Editor
              initial={dialog}
              gameView={session.game}
              project={session.project}
              source={source}
              template={template.current}
              earlier={history.current?.project !== session.project ? history.current : history.current?.previous}
              lang={lang}
              apply={apply}
              previewText={previewText}
              close={() => setDialog(null)}
              leave={leave}
              validate={(project) => createPlayable(source, define, project, 'edit')}
            />
          </Suspense>
        )}
      </DeveloperContext.Provider>
    </PlayOptions>
  )
}
