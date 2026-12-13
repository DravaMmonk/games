import { revealField, useInputFrame } from '../TextInput.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileJson,
  FolderOpen,
  FolderInput,
  Gamepad2,
  History,
  Layers,
  ListOrdered,
  Pencil,
  Map as ChapterMap,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import { useOverlay } from '../../shell/useOverlay.js'
import { cue } from '../../shell/sound.js'
import { readConfigFile, downloadConfig } from './files.js'
import { encodeLevel, encodeProject, decodeFile, withSignals, insertLevel, moveLevel, removeLevel } from './project.js'
import { exportGame } from './portable.js'
import { addChapter, removeChapter, transferLevel } from './chapters.js'
import { starterProject } from './starter.js'
import { addField } from './runtime.js'
import { authorLabels } from './controls.jsx'
import SignalLibrary, { SignalFields } from './SignalLibrary.jsx'
import { Appearance } from './Appearance.jsx'
import { withOptions } from '../options.js'
import { Fields } from './Fields.jsx'
import './editor.css'

const first = (p) => p.chapters[p.game.chapters[0]].levels[0]
const replace = (p, level) => ({ ...p, levels: p.levels.map((l) => (l.id === level.id ? level : l)) })
const label = (t, lang = 'zh') => (typeof t === 'string' ? t : t?.[lang] || t?.zh || t?.en || '')
function templateName(level, vocabulary, lang) {
  const task = level.tasks[0]
  const name = task?.play ?? task?.kind ?? ''
  const about = vocabulary.kinds.play?.[name]?.about ?? vocabulary.kinds.kind?.[name]?.about
  const detail = label(about, lang) || name
  return [label(level.title, lang) || level.id, detail].filter(Boolean).join(' · ')
}

const tabs = [
  ['level', '关卡', Layers],
  ['order', '编排', ListOrdered],
  ['course', '课程', ChapterMap],
  ['files', '文件', FolderOpen],
]

function Action({ name, icon: Icon, action, disabled = false, danger = false }) {
  return (
    <button
      type="button"
      className="de-icon"
      title={name}
      aria-label={name}
      onClick={action}
      disabled={disabled}
      data-danger={danger || undefined}
    >
      <Icon size={18} />
    </button>
  )
}

function FileAction({ title, caption, icon: Icon, action }) {
  return (
    <button className="de-row" type="button" onClick={action} aria-label={title}>
      <span className="de-art">
        <Icon size={21} />
      </span>
      <span>
        <strong>{title}</strong>
        <small>{caption}</small>
      </span>
      <ChevronRight size={17} />
    </button>
  )
}
function Confirm({ title, body, action, accept, cancel }) {
  const ref = useOverlay(cancel, { modal: true })
  return (
    <div
      className="de-confirm-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel()
      }}
    >
      <section className="de-confirm" ref={ref} role="alertdialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <p>{body}</p>
        <div className="de-tools">
          <button type="button" onClick={cancel}>
            取消
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              cancel()
              action()
            }}
          >
            {accept}
          </button>
        </div>
      </section>
    </div>
  )
}

function prepare(project, initial) {
  const id = initial.id || first(project)
  if (!initial.add) return { project, id, path: initial.path }
  const added = addField(
    project.levels.find((l) => l.id === id),
    initial.path,
    initial.add.index,
    initial.task,
  )
  return { project: replace(project, added.level), id, path: added.path }
}

// One transaction spans all the tabs. Nothing mutates the playable copy until
// the game's adapter has compiled and accepted the complete candidate.
export default function Editor({
  initial,
  project: published,
  gameView,
  source,
  template,
  earlier,
  lang: initialLang,
  apply,
  close,
  leave,
  validate,
  previewText,
}) {
  const [current, setCurrent] = useState(() => {
    const start = prepare(published, initial)
    const task = start.path?.[0] === 'tasks' && Number.isInteger(start.path[1]) ? start.path[1] : (initial.task ?? 0)
    return { ...start, task }
  })
  const { project, id } = current
  const { game, levels, chapters } = project
  const parts = useMemo(() => {
    const list = new Map()
    const partName = (name) => name && (gameView?.plainProse?.(name) || label(name))
    for (const item of gameView?.parts?.all ?? []) {
      const part = item.part ?? item.key
      if (typeof part === 'string') list.set(part, partName(item.name) || part)
    }
    for (const [id, def] of Object.entries(gameView?.partDefs?.parts ?? {}))
      if (!list.has(id)) list.set(id, partName(def.name) || id)
    return Array.from(list, ([id, label]) => ({ id, label }))
  }, [gameView])
  const [lang, language] = useState(initialLang)
  const [tab, switchTab] = useState(initial.tab ?? 'level')
  const [chapter, showChapter] = useState(initial.chapter ?? '')
  const [adding, setAdding] = useState(false)
  const [blueprint, choose] = useState(id)
  const [query, filter] = useState('')
  const [past, before] = useState([])
  const [future, after] = useState([])
  const [confirm, ask] = useState(null)
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [note, say] = useState('')
  const file = useRef(null)
  const scroll = useRef(null)
  const backdrop = useRef(null)
  useInputFrame(backdrop)
  const dirty = project !== published
  const level = levels.find((l) => l.id === id)
  const key = game.chapters.find((k) => chapters[k]?.levels.includes(id))
  const row = chapters[key]?.levels ?? []
  const at = row.indexOf(id)
  const txt = (value) => label(value, lang)
  const byId = useMemo(() => new Map(levels.map((l) => [l.id, l])), [levels])
  const focus = current.path ?? []
  const task = Math.max(0, Math.min(current.task ?? 0, level.tasks.length - 1))
  const typing = useRef(null)
  const changing = useRef(null)
  const selectLevel = (nextId) => {
    setCurrent({ project, id: nextId, path: [], task: nextId === id ? task : nextId === initial.id ? initial.task : 0 })
    fail('')
    say('')
  }
  const selectTask = (index) => setCurrent({ ...current, task: index, path: [] })
  // The board preview can be expensive. Keep editing synchronous and let
  // the preview catch up when typing pauses, without resetting it in between.
  useEffect(() => {
    const send = () => previewText({ level, task, lang, signals: game.playOptions?.signals })
    if (!typing.current) {
      send()
      return
    }
    const pending = setTimeout(send, 110)
    return () => clearTimeout(pending)
  }, [level, task, lang, previewText, game.playOptions?.signals])
  useEffect(() => () => previewText(null), [previewText])

  useEffect(() => {
    if (tab === 'order') revealField(scroll.current?.querySelector('[aria-current=step]'))
  }, [tab, id, at, key])

  const update = (next, id2 = id, path = focus, targetTask = id2 === id ? task : 0) => {
    if (next === project && id2 === id) return
    const group = changing.current
    if (!group || typing.current !== group) before([...past.slice(-39), current])
    typing.current = group
    after([])
    setCurrent({ project: next, id: id2, path, task: targetTask })
    fail('')
    say('')
  }
  const undo = () => {
    typing.current = null
    if (past.length) {
      after([current, ...future])
      setCurrent(past.at(-1))
      before(past.slice(0, -1))
      fail('')
      say('')
    }
  }
  const redo = () => {
    typing.current = null
    if (future.length) {
      before([...past, current])
      setCurrent(future[0])
      after(future.slice(1))
      fail('')
      say('')
    }
  }
  function changeTab(next) {
    typing.current = null
    switchTab(next)
    setAdding(false)
    showChapter('')
    filter('')
    fail('')
    say('')
    setCurrent((cur) => ({ ...cur, path: [] }))
    if (scroll.current) scroll.current.scrollTop = 0
  }
  function dismiss() {
    if (busy) return
    if (adding) return setAdding(false)
    if (!dirty) return close()
    ask({ title: '放弃这次修改？', body: '上次保存的课程会保留。', accept: '放弃修改', action: close })
  }
  const run = async (action) => {
    if (busy) return
    wait(true)
    fail('')
    say('')
    try {
      await action()
    } catch (error) {
      fail(error.message || '打开失败，请检查文件内容。')
      cue('blocked')
    } finally {
      wait(false)
    }
  }
  const save = (preview = false) => run(() => apply(project, id, task, preview))
  const root = useOverlay(dismiss, {
    modal: true,
    focus: '.de-close',
    onKey: (e) => {
      if (e.isComposing || (!e.ctrlKey && !e.metaKey)) return false
      if (e.key === 'Enter') {
        save(true)
        return true
      }
      if (e.key.toLowerCase() === 's') {
        save()
        return true
      }
      if (e.key.toLowerCase() === 'z' && !e.target.closest('input,textarea')) {
        e.shiftKey ? redo() : undo()
        return true
      }
      return false
    },
  })
  useEffect(() => {
    if (!dirty) return
    const guard = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [dirty])
  function adopt(result, mode = 'level') {
    const target = result.id ?? first(result.project)
    changeTab(mode)
    if (result.chapter) showChapter(result.chapter)
    update(result.project, target, result.chapter ? ['chapter', 'title'] : mode === 'course' ? ['title'] : [])
    cue('place')
  }
  function append(item, renamed = false) {
    const target = renamed ? { ...item, title: { zh: '新关卡', en: 'New level' } } : item
    adopt(insertLevel(project, target, id), tab === 'order' && !renamed ? 'order' : 'level')
  }
  function drop() {
    ask({
      title: '从本章移除关卡？',
      body: txt(level.title),
      accept: '移除',
      action: () =>
        run(() => {
          const next = removeLevel(project, id, { keepLibrary: source.levels.some(([name]) => name === id) })
          adopt({ project: next, id: row[at + 1] ?? row[at - 1] }, 'order')
        }),
    })
  }
  function dropChapter() {
    ask({
      title: '从地图移除本章？',
      body:
        '「' +
        txt(ch.chapter?.title) +
        '」包含 ' +
        ch.levels.length +
        ' 关。移除后仍可用作模板。如果后续关卡依赖本章，请先移走被引用的关卡。',
      accept: '移除',
      action: () =>
        run(() => {
          const next = removeChapter(project, chapter)
          adopt({ project: next, id: key === chapter ? first(next) : id }, 'course')
        }),
    })
  }
  function reset(next, title) {
    ask({
      title,
      body: '这会替换编辑中的课程。保存前可撤销，原游戏和玩家进度会保留。',
      accept: '继续',
      action: () => run(() => adopt(next, 'course')),
    })
  }
  function receive(event) {
    const input = event.target.files?.[0]
    event.target.value = ''
    if (!input) return
    run(async () => {
      const data = decodeFile(source.id, await readConfigFile(input))
      const one = data.type === 'level'
      const next = one
        ? insertLevel(withSignals(project, data.signals), data.level, id)
        : {
            project: data.project.game.playOptions?.signals
              ? data.project
              : withSignals(data.project, source.game.playOptions?.signals),
            id: first(data.project),
          }
      validate(next.project)
      const name = txt(one ? data.level.title : next.project.game.title)
      ask({
        title: '导入「' + name + '」？',
        body: one ? '作为新关卡插入当前关之后，保留原关卡。' : '替换编辑中的课程，保存前可撤销。',
        accept: '确认导入',
        action: () => adopt(next),
      })
    })
  }
  function send(type) {
    run(async () => {
      validate(project)
      if (type === 'play') await exportGame({ gameId: source.id, project, title: game.title })
      else if (type === 'level')
        downloadConfig(txt(level.title) + '.level.json', encodeLevel(source.id, level, game.playOptions?.signals))
      else downloadConfig(txt(game.title) + '.game.json', encodeProject(source.id, project))
      say('文件已生成')
      cue('place')
    })
  }
  const templates = useMemo(
    () =>
      !adding
        ? []
        : [...levels]
            .sort((a, b) => Number(b.id === id) - Number(a.id === id))
            .filter((l) =>
              (templateName(l, source.schemas, lang) + ' ' + l.id + ' ' + (l.tasks[0]?.play ?? l.tasks[0]?.kind ?? ''))
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
            ),
    [levels, id, lang, query, source.schemas, adding],
  )
  const chosen = templates.find((t) => t.id === blueprint) ?? templates[0]
  const ch = chapters[chapter]
  const count = game.chapters.reduce((n, k) => n + (chapters[k]?.levels.length ?? 0), 0)
  return (
    <div
      ref={backdrop}
      className="de-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <section
        ref={root}
        className="dev-editor"
        onCompositionEndCapture={({ target }) => {
          changing.current = target
        }}
        onCompositionEnd={() => {
          changing.current = null
        }}
        onChangeCapture={({ target }) => {
          changing.current = target.matches('textarea,input:not([type]),input[type=text]') ? target : null
        }}
        onChange={() => {
          changing.current = null
        }}
        onBlurCapture={() => {
          typing.current = null
        }}
        role="dialog"
        aria-modal="true"
        aria-label="关卡编辑器"
        aria-busy={busy}
        inert={!!confirm}
      >
        <header className="de-tools de-head">
          <div className="de-heading">
            <strong>{txt(game.title) || '新作品'}</strong>
            {dirty && <small>未保存</small>}
          </div>
          <Action name="撤销编辑" icon={Undo2} disabled={busy || !past.length} action={undo} />
          <Action name="重做编辑" icon={Redo2} disabled={busy || !future.length} action={redo} />
          <button type="button" aria-label="关闭编辑器" className="de-icon de-close" onClick={dismiss}>
            <X size={19} />
          </button>
        </header>
        <nav className="de-tabs" role="tablist" aria-label="编辑范围">
          {tabs.map(([key, text, Icon]) => (
            <button type="button" key={key} role="tab" aria-selected={tab === key} onClick={() => changeTab(key)}>
              <Icon size={17} />
              {text}
            </button>
          ))}
        </nav>
        <div ref={scroll} className="de-body" role="tabpanel">
          {tab === 'level' && !adding && (
            <>
              <div className="de-tools de-location">
                <select aria-label="选择编辑的关卡" value={id} onChange={(e) => selectLevel(e.target.value)}>
                  {game.chapters.map((k, n) => (
                    <optgroup key={k} label={txt(chapters[k]?.chapter?.title) || '章节 ' + (n + 1)}>
                      {chapters[k]?.levels.map((l, i) => (
                        <option key={l} value={l}>
                          {i + 1} · {txt(byId.get(l)?.title) || l}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <Language lang={lang} change={language} />
                <button
                  type="button"
                  className="de-icon"
                  title="新建关卡"
                  aria-label="新建关卡"
                  onClick={() => {
                    setAdding(true)
                    choose(id)
                  }}
                >
                  <Plus size={17} />
                </button>
              </div>
              <SignalFields.Provider value={game.playOptions?.signals}>
                <Fields
                  key={id}
                  root
                  value={level}
                  task={task}
                  selectTask={selectTask}
                  changeTasks={(tasks, index) =>
                    update(replace(project, { ...level, tasks }), id, index === task ? focus : [], index)
                  }
                  kinds={gameView?.kinds}
                  vocabulary={source.schemas}
                  lang={lang}
                  focus={focus}
                  onChange={(l) => update(replace(project, l))}
                />
              </SignalFields.Provider>
            </>
          )}
          {tab === 'level' && adding && (
            <>
              <h3>选择玩法模板</h3>
              <input
                className="de-query"
                type="search"
                aria-label="搜索关卡模板"
                placeholder="搜索关卡或玩法"
                value={query}
                onChange={(e) => filter(e.target.value)}
              />
              <select
                size={7}
                className="de-templates"
                value={chosen?.id ?? ''}
                aria-label="关卡模板"
                onChange={(e) => choose(e.target.value)}
              >
                {templates.map((l) => (
                  <option key={l.id} value={l.id}>
                    {templateName(l, source.schemas, lang)}
                  </option>
                ))}
              </select>
              <p>{chosen ? '沿用模板的规则、测试和元件，在本关后插入可修改的新关卡。' : '未找到关卡。'}</p>
              <div className="de-tools">
                <button type="button" onClick={() => setAdding(false)}>
                  取消
                </button>
                <button
                  className="primary"
                  type="button"
                  disabled={!chosen}
                  onClick={() => run(() => append(chosen, true))}
                >
                  创建关卡
                </button>
              </div>
            </>
          )}
          {tab === 'order' && (
            <div className="de-outline">
              <div className="de-order-head">
                <div className="de-tools de-location">
                  <select
                    aria-label="浏览章节"
                    value={key}
                    onChange={(e) => selectLevel(chapters[e.target.value].levels[0])}
                  >
                    {game.chapters.map((k, i) => (
                      <option key={k} value={k}>
                        {i + 1} · {txt(chapters[k]?.chapter?.title) || k}
                      </option>
                    ))}
                  </select>
                  <Action
                    name="编辑章节"
                    icon={Pencil}
                    action={() => {
                      changeTab('course')
                      showChapter(key)
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      changeTab('level')
                      choose(id)
                      setAdding(true)
                    }}
                  >
                    <Plus size={17} />
                    新建
                  </button>
                </div>
                <div className="de-selection">
                  <span>
                    {at + 1} / {row.length}
                  </span>
                  <b>{txt(level.title)}</b>
                </div>
                <div className="de-tools de-order">
                  <Action name="复制关卡" icon={Copy} action={() => run(() => append(level))} />
                  <Action
                    name="上移关卡"
                    disabled={at <= 0}
                    icon={ArrowUp}
                    action={() => update(moveLevel(project, id, -1))}
                  />
                  <Action
                    name="下移关卡"
                    disabled={at < 0 || at === row.length - 1}
                    icon={ArrowDown}
                    action={() => update(moveLevel(project, id, 1))}
                  />
                  {game.chapters.length > 1 && (
                    <label className="de-move" title={row.length <= 1 ? '每章至少保留一关' : '移动到其他章节'}>
                      <FolderInput size={18} aria-hidden="true" />
                      <select
                        aria-label="移动到其他章节"
                        value={key}
                        disabled={row.length <= 1}
                        onChange={(e) => {
                          const dest = e.target.value
                          run(() => {
                            update(transferLevel(project, id, dest))
                            say('已移至「' + (txt(chapters[dest]?.chapter?.title) || dest) + '」')
                            cue('place')
                          })
                        }}
                      >
                        {game.chapters.map((k, i) => (
                          <option key={k} disabled={k === key} value={k}>
                            {i + 1} · {txt(chapters[k]?.chapter?.title) || k}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <Action name="移除关卡" icon={Trash2} danger disabled={row.length <= 1} action={drop} />
                </div>
              </div>
              <ol>
                {row.map((entry, i) => (
                  <li key={entry} aria-current={entry === id ? 'step' : undefined}>
                    <button
                      type="button"
                      onClick={() => {
                        if (entry === id) changeTab('level')
                        else selectLevel(entry)
                      }}
                    >
                      <span>{i + 1}</span>
                      <b>{txt(byId.get(entry)?.title) || entry}</b>
                    </button>
                    <button
                      type="button"
                      aria-label={'编辑第 ' + (i + 1) + ' 关'}
                      onClick={() => {
                        selectLevel(entry)
                        changeTab('level')
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {tab === 'course' && (
            <>
              <div className="de-tools de-location">
                <select
                  value={ch ? chapter : ''}
                  aria-label="课程与章节"
                  onChange={(e) => {
                    showChapter(e.target.value)
                    setCurrent({ ...current, path: [] })
                  }}
                >
                  <option value="">作品信息</option>
                  {game.chapters.map((k) => (
                    <option key={k} value={k}>
                      {txt(chapters[k]?.chapter?.title) || k}
                    </option>
                  ))}
                </select>
                <Language lang={lang} change={language} />
              </div>
              <div className="de-tools de-sub">
                <span>
                  {game.chapters.length} 章 · {count} 关
                </span>
                <button
                  type="button"
                  onClick={() => run(() => adopt(addChapter(project, ch?.levels[0] ?? id), 'course'))}
                >
                  <Plus size={16} />
                  新建章节
                </button>
                {ch && (
                  <Action
                    name="移除章节"
                    icon={Trash2}
                    danger
                    disabled={game.chapters.length <= 1}
                    action={dropChapter}
                  />
                )}
              </div>
              {ch ? (
                <ChapterFields
                  key={chapter}
                  value={ch}
                  onChange={(v) => update({ ...project, chapters: { ...chapters, [chapter]: v } })}
                  focus={focus}
                  lang={lang}
                />
              ) : (
                <>
                  <SignalLibrary
                    value={game.playOptions?.signals}
                    motion={game.playOptions?.motion}
                    lang={lang}
                    initial={initial.signal}
                    levels={levels}
                    confirm={ask}
                    onChange={(signals) =>
                      update({ ...project, game: withOptions(game, { ...game.playOptions, signals }) })
                    }
                  />
                  <Appearance
                    value={game.playOptions}
                    parts={parts}
                    onChange={(options) => update({ ...project, game: withOptions(game, options) })}
                  />
                  <GameFields
                    value={game}
                    lang={lang}
                    focus={focus}
                    onChange={(v) => update({ ...project, game: v })}
                  />
                </>
              )}
            </>
          )}
          {tab === 'files' && (
            <>
              <h3>作品</h3>
              <FileAction
                title="新建课程"
                caption="从一关起步，逐关添加"
                icon={Plus}
                action={() => reset(starterProject(template), '新建课程？')}
              />
              <FileAction
                title="导入关卡或课程"
                caption="选择 JSON 文件"
                icon={Upload}
                action={() => file.current?.click()}
              />
              <input
                hidden
                ref={file}
                type="file"
                accept=".json,application/json"
                aria-label="导入关卡或课程"
                onChange={receive}
              />
              <h3>导出</h3>
              <FileAction
                title="导出关卡"
                icon={FileJson}
                caption={txt(level.title) + ' · JSON'}
                action={() => send('level')}
              />
              <FileAction
                title="导出课程"
                icon={Download}
                caption={count + ' 关 · JSON'}
                action={() => send('project')}
              />
              <FileAction title="导出游戏" icon={Gamepad2} caption="独立 HTML 网页" action={() => send('play')} />
              <h3>本机草稿</h3>
              {earlier && (
                <FileAction
                  title="恢复上次保存"
                  caption={txt(earlier.project.game.title)}
                  icon={History}
                  action={() => reset({ project: earlier.project, id: earlier.level }, '恢复上一版？')}
                />
              )}
              <FileAction
                title="恢复原始课程"
                caption={txt(template.game.title)}
                icon={RotateCcw}
                action={() => reset({ project: template }, '恢复原始课程？')}
              />
              <FileAction
                title="退出开发者模式"
                caption="回到玩家存档"
                icon={BookOpen}
                action={() =>
                  dirty
                    ? ask({
                        title: '放弃未保存的修改？',
                        body: '已保存作品仍可在本机打开。',
                        accept: '退出',
                        action: leave,
                      })
                    : leave()
                }
              />
            </>
          )}
        </div>
        {(error || note) && (
          <div className="de-feedback" data-error={!!error} role={error ? 'alert' : 'status'}>
            {error || note}
          </div>
        )}
        {!adding && (
          <footer className="de-tools de-foot">
            <button type="button" title="Ctrl / ⌘ + Enter" onClick={() => save(true)} disabled={busy}>
              <Play size={16} />
              {authorLabels.play.zh}
            </button>
            <button type="button" className="primary" title="Ctrl / ⌘ + S" onClick={() => save(false)} disabled={busy}>
              <Check size={18} />
              {busy ? '处理中…' : '保存并应用'}
            </button>
          </footer>
        )}
      </section>
      {confirm && <Confirm {...confirm} cancel={() => ask(null)} />}
    </div>
  )
}

function Language({ lang, change }) {
  return (
    <select className="de-language" value={lang} aria-label="编辑语言" onChange={(e) => change(e.target.value)}>
      <option value="zh">中文</option>
      <option value="en">EN</option>
    </select>
  )
}

function GameFields({ value, onChange, ...props }) {
  const { chapters, playOptions, ...data } = value
  return (
    <Fields
      {...props}
      root
      value={data}
      onChange={(next) => onChange({ ...next, chapters, ...(playOptions && { playOptions }) })}
    />
  )
}

function ChapterFields({ value, onChange, ...props }) {
  const { levels, rows, ...data } = value
  return (
    <Fields
      {...props}
      root
      value={data}
      onChange={(next) => onChange({ ...next, levels, ...(rows ? { rows } : {}) })}
    />
  )
}
