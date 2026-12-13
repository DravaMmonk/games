import { usePlayOptions } from '../play/options.jsx'
import { AssemblyArt, useMissionText } from './AssemblyMission.jsx'
import { cue } from './sound.js'
import { rememberLevel, recentLevel, recommended } from './recent.js'
import { TaskPinScope, CourseSwitch, LevelStops } from '../play/Frame.jsx'
import { emblem } from '../art/scenery.js'
import { playId } from '../engine/plays.js'
import { Fragment, createElement, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, BookOpen, Check } from 'lucide-react'
import { applyTheme } from '../theme.js'
import { currentLang } from '../lang.js'
import { L, tr } from './i18n.js'
import { PHONE, useMedia } from './useMedia.js'
import { Dialog, FailDialog, SolvedDialog, TaskDoneDialog } from './Dialogs.jsx'
import IntroSheet from './IntroSheet.jsx'
import LevelMap from './LevelMap.jsx'
import LevelDrawer from './LevelDrawer.jsx'
import { setRefs } from './refs.js'
import { firstTask as openTask, nextRequiredTask } from './progress.js'
import { playedTask, taskContext } from './played-task.js'
import { addSlot, dropSlot, openSlot, renameSlot, slotsOf } from './slots.js'
import { SlotsContext } from './slots-context.js'
import { isTextField, playFrame } from './viewport.js'
import { SheetHost } from './Sheet.jsx'
import { EditContext } from './edit.js'
import { SettingsContext } from './useSetting.js'
import { useLevelRuns } from './useLevelRuns.js'
import TopBar, { GameBrand } from './TopBar.jsx'
import { settings } from './settings.js'

// Each game links back to its parent hub, on the standalone site and the local dev server.
const SITE = { games: '../index.html' }

/**
 * The game shell shared by every game: the top bar, the level map, the level drawer, a level's introduction, the first-run
 * dialog, the passed and failed dialogs, the components box and encyclopedia, settings and saved progress. A game (see
 * defineGame) brings only its content: chapters, levels, intro figures and, for each kind of level, the screen
 * that plays it. A level screen gets
 *
 *   { game, level, saved, save(data, { quiet }), solved, solve(result?, work?), fail(info), lastRun, keepRun(mark), flags,
 *     progress, theme, phone }
 *
 * `lastRun` is how the screen marked its board's last run (per task and slot, while the level stays open), or
 * undefined: the screen replays that run on the board when it opens, so a run outlives another task or slot, but not
 * leaving the level.
 * Screens bind those marks to their judged work through useRunHistory before saving or restoring them.
 *
 * The screen lays itself out with Workbench / PhonePage and Brief from Layout.jsx.
 *
 * A level is one or more tasks done in order (`tasks: [{ key, kind, step, … }]`, each what that task changes of the
 * level: its screen's kind, its name `step`, its brief, its `after`…). Each task is played as a level of its own kind: a task opens once the one before it is passed, passing it says what it taught and
 * goes on, and passing the last passes the level. Which tasks are passed and what each task's screen keeps (its board,
 * its other boards) go by the task's key, its id, so a task moved keeps them (progress.js). A task marked `carries` goes on with what
 * the task before it made: it opens on that task's board. A task holds the flags the tasks before it open (`opens`),
 * before the level unlocks them. A task may bring introduction pages of its own (`intro`): they open the first time the task is
 * played (the first task's after the level's), so its brief need only say what it asks.
 *
 * A task may keep several boards (slots.js): the board's editor switches between them (SaveSlots, through
 * SlotsContext), and the screen starts over on the one chosen, as it does when the level is entered.
 *
 * `store` is where the player's progress is kept (progress.js createProgress, made by the page for the content it
 * read). `author` can represent in-game editing or Studio. { level, take: { label, use(text) } } puts a
 * button beside the board switcher of that level that hands the board on screen to the studio as blueprint text;
 * `go` { task, n } goes to that task of the level played (again whenever n changes, or once the level has it); `edit` { picked, pick(mark), add(mark), start(mark), onTask(level, task) } makes the page
 * the active editor (edit.js): the fields on screen are marked and picked by a click, introductions open only when
 * asked (a level without one offers to add one), a port's view switched is the view it starts in, and the studio hears
 * which task is played.
 */

function useShellExtensions(hooks, context) {
  // The mounted shell is keyed by the registration sequence, which fixes the hook order.
  const extensions = hooks.map(([name, useShell]) => ({ name, ...useShell(context) }))
  const render = slot => extensions.map(extension => <Fragment key={extension.name}>{slot(extension)}</Fragment>)
  return {
    mapActions: render(extension => extension.mapActions),
    levelActions: render(extension => extension.levelActions),
    panel: props => render(extension => extension.panel?.(props)),
    reference: (kind, id, context) => {
      for (const extension of extensions) {
        const target = extension.reference?.(kind, id, context)
        if (target) return target
      }
      return null
    },
    progressText: Object.assign({}, ...extensions.map(extension => extension.progressText)),
    taskProps: Object.assign({}, ...extensions.map(extension => extension.taskProps)),
    area: extensions.find(extension => extension.area)?.area,
    close: url => extensions.forEach(extension => extension.close?.(url)),
  }
}

export default function GameShell(props) {
  const key = (props.game.shellExtensions ?? []).map(([name]) => name).join(',')
  return <GameShellInstance key={key} {...props} />
}

function GameShellInstance({ game, store, author = null, illustration = game.art, track, startAt, standalone }) {
  const [viewportRoot, setViewportRoot] = useState(null)
  const liveTitle = useMissionText()
  const progress = useSyncExternalStore(store.subscribe, store.load)
  const update = store.update
  const [, refreshExternalPasses] = useState(0)
  const [levelId, setLevelId] = useState(() => {
    if (startAt && (startAt.level == null || game.byId[startAt.level])) return startAt.level
    if (standalone) return game.levels[0]?.id ?? null
    const query = new URLSearchParams(window.location.search)
    const id = query.get('level')
    const completed = new Set(progress.solved)
    const canOpen = item => item && (author || game.isOpen(item, completed, progress.all))
    if (id) return canOpen(game.byId[id]) ? id : null
    // Preserve explicit overview, studio and workshop routes. Ordinary game links open a playable task.
    if (author || query.has('map') || (game.shellExtensions ?? []).some(([, hook]) => hook.route && query.has(hook.route))) return null
    const recent = recentLevel(game.id)
    const last = recent?.game === game.id && game.byId[recent.level]
    return (canOpen(last) ? last : recommended(game, game.levels, completed, progress.all)
      ?? game.levels.find(canOpen))?.id ?? null
  })
  // The tasks of a level passed so far (all of them once it is solved), and the one played: the first not yet passed.
  const firstTask = (id) => openTask(game, progress, id)
  const [taskAt, setTaskAt] = useState(() => (levelId && game.byId[levelId] ? (startAt?.task ?? firstTask(levelId)) : 0))
  useEffect(() => track?.(levelId, taskAt), [track, levelId, taskAt])
  const [taskWon, setTaskWon] = useState(null) // the task just passed, on a level with several
  // A level's introduction opens by itself the first time the level is entered (after the game's first-run dialog), a task's
  // the first time the task is played, and either again whenever the player asks for it from the bar.
  const [introFor, setIntroFor] = useState(null)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme)
  // The reading language, shared with every other page (games/kit/lang.js). Changing it re-renders the whole game in
  // place: boards and progress live in state and storage that do not depend on it, so nothing is lost.
  const [lang, setLang] = useState(currentLang)
  useEffect(() => {
    const onLang = (event) => setLang(event.detail === 'en' ? 'en' : 'zh')
    window.addEventListener('langchange', onLang)
    return () => window.removeEventListener('langchange', onLang)
  }, [])
  const phone = useMedia(PHONE)
  const solved = useMemo(() => new Set(progress.solved), [progress.solved])
  const [won, setWon] = useState(null) // the level just passed and the course rewards it opened
  const [failure, setFailure] = useState(null) // { info, fails } of the last run that missed
  const [fails, setFails] = useState(0) // misses on the current level this visit
  const [sheet, setSheet] = useState(null) // registered panel name

  // The level drawer, pulled out from the left over a level.
  const [drawer, setDrawer] = useState(false)

  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
    document.title = tr("{zh} — {en}", {zh: game.title.zh, en: game.title.en})
  }, [game, lang])
  const [left, setLeft] = useState(null) // the level last left for the map, which the map opens at
  const open = (id, task) => {
    if (!id) setLeft(levelId)
    if (id !== levelId) clearRuns()
    setLevelId(id)
    setTaskAt(id && game.byId[id] ? task ?? firstTask(id) : 0)
    setTaskWon(null)
    setWon(null)
    setFailure(null)
    setFails(0)
    const url = new URL(window.location.href)
    if (id) {
      url.searchParams.set('level', id)
      url.searchParams.delete('map')
    } else {
      url.searchParams.delete('level')
      url.searchParams.set('map', '1')
    }
    extension.close?.(url)
    if (!standalone && !author?.local) window.history.replaceState({}, '', url)
    if (id || !levelId) window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const level = levelId ? game.byId[levelId] : null
  useEffect(() => {
    if (level && !author && !standalone) rememberLevel(game.id, level.id)
  }, [author, game.id, level?.id])
  const chapterId = level?.chapter
  const extension = useShellExtensions(game.shellExtensions ?? [], { game, progress, level, author, solved, phone, theme, setSheet, authoring: author?.edit ?? null })
  const area = extension.area
  // Safari's software keyboard resizes the visual viewport without resizing the layout viewport.
  useEffect(() => {
    const viewport = window.visualViewport
    const root = viewportRoot
    if (!phone || !(levelId || Boolean(area)) || !viewport || !root) return undefined
    document.documentElement.classList.add('is-game-playing')
    window.scrollTo(0, 0)
    const update = () => {
      const editing = isTextField(document.activeElement)
      const frame = playFrame(viewport, Math.max(window.innerHeight, document.documentElement.clientHeight), editing)
      root.style.setProperty('--play-height', frame ? `${frame.height}px` : '')
      root.style.setProperty('--play-top', frame ? `${frame.top}px` : '')
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
      document.documentElement.classList.remove('is-game-playing')
      root.style.removeProperty('--play-height')
      root.style.removeProperty('--play-top')
    }
  }, [phone, levelId, Boolean(area), viewportRoot])


  // The task played, as a level of its own: the level with what the task changes, and its steps for the brief.
  const tasks = level?.tasks ?? []
  const goTask = (k) => {
    setTaskAt(k)
    setTaskWon(null)
    setFailure(null)
    setFails(0)
  }
  const context = useMemo(() => level && taskContext(game, progress, level, taskAt), [game, progress, level, taskAt])
  const task = context && playedTask(context, { go: goTask, update })
  const key = task?.key ?? null
  const played = task && { ...task.screen.level, skipLevel: level.skippable && !solved.has(level.id) ? () => open(null) : undefined }

  // What a level screen can do to the shell.
  // Keep each passed board; out-of-order play can finish a level on any task.
  const solve = (result, work) => {
    const before = store.load()
    const done = task.screen.solve(result, work)
    if (!done) return
    cue(done.solved.includes(level.id) ? 'win' : 'task')
    setFailure(null)
    // What the level opens, measured from the progress without it, so passing it again shows the same as the first time.
    const without = { ...before, solved: before.solved.filter((id) => id !== level.id) }
    if (done.solved.includes(level.id)) {
      const wasSolved = new Set(without.solved), solvedNow = new Set(done.solved)
      const levels = game.levels.filter(next => next.id !== level.id && !game.isOpen(next, wasSolved) && game.isOpen(next, solvedNow))
      const rewards = [...(game.pluginKernel?.tables.unlocks.values() ?? [])].flatMap(unlocks => unlocks(game, level, without, done))
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      const next = author?.local
        ? game.levels[game.levels.findIndex(item=>item.id===level.id)+1]
        : recommended(game, levels, solvedNow, done.all) ?? recommended(game, game.levels, solvedNow, done.all)
      if (!author && !standalone && next) rememberLevel(game.id, next.id)
      setWon({ id: level.id, levels, rewards, next })
    }
    else setTaskWon({ index: taskAt, next: nextRequiredTask(game, done, level.id, taskAt) })
  }
  const fail = (info) => {
    cue('miss')
    const count = fails + 1
    setFails(count)
    setFailure({ info, fails: count })
  }
  // A reference in any text (refs.js): a level shows its number and title and asks before going there; an
  // encyclopedia entry opens the box or the encyclopedia at it, or says where it opens while it is still locked.
  const [goTo, setGoTo] = useState(null)
  const [sheetAt, setSheetAt] = useState(null) // { id } the box or the encyclopedia opens at
  const [locked, setLocked] = useState(null) // { title, at } an object the player cannot open yet
  const plain = game.plainProse ?? L
  const reference = extension.reference
  const refName = (kind, id) => {
    if (kind !== 'level') return reference(kind, id)
    const target = game.byId[id]
    if (target) return { label: game.levelLabel(target), title: target.title }
    const title = game.libraryLevelTitles?.get(id)
    return title ? { title } : null
  }
  const refOpen = (kind, id, context) => {
    if (kind === 'level') {
      if (game.byId[id]) {
        if (!game.isOpen(game.byId[id], solved, progress.all)) cue('blocked')
        return setGoTo({ id, task: context })
      }
      if (game.libraryLevelTitles?.has(id)) return author?.openLevel?.(id, context)
      return
    }
    const value = reference(kind, id, context)
    if (!value) return
    if (!value.open) {
      cue('blocked')
      return setLocked({ title: value.title, at: value.at })
    }
    setSheetAt({ id, ...value.start })
    setSheet(value.panel)
  }
  useEffect(() => setRefs({ name: (kind, id) => {
    const ref = refName(kind, id)
    return ref && { ...ref, title: plain(ref.title) }
  }, open: refOpen, displays: [...game.pluginKernel?.tables.display.values() ?? []] }))
  const target = goTo && game.byId[goTo.id]
  const atTarget = target?.id === level?.id && (goTo?.task === undefined || goTo.task === taskAt)
  const go = () => {
    setGoTo(null)
    setSheet(null)
    setIntroFor(null)
    setDrawer(false)
    open(target.id, goTo.task)
  }

  // The task's saved boards. Choosing one reopens the screen on its own board and last run.
  const slots = task?.slots
  const { runAt, run, dropRun, clearRuns } = useLevelRuns(key, task?.slot)
  const changeSlot = (change) => {
    update(change)
    setWon(null)
    setFailure(null)
    setFails(0)
  }
  const atSlot = (no, change, ...args) => (p) => {
    const index = slotsOf(p, key).list.findIndex((slot) => slot.no === no)
    return index < 0 ? p : change(p, key, index, ...args)
  }
  const slotsCtl = slots && {
    ...slots,
    game: game.id,
    level: level.id,
    open: (no) => changeSlot(atSlot(no, openSlot)),
    add: (options) => changeSlot((p) => addSlot(p, key, { ...options, from: task.slot })),
    rename: (no, name) => update(atSlot(no, renameSlot, name)),
    take: author?.level === level.id ? author.take : null,
    drop: (no) => {
      dropRun(no)
      changeSlot(atSlot(no, dropSlot))
    },
  }

  // The introduction of what is played: the level's and its first task's, or a later task's own; seen once per task.
  const own = !level ? [] : taskAt === 0 ? game.intro(level) ?? [] : []
  const pages = !level ? [] : [...own, ...(tasks[taskAt].intro ?? [])]
  // Each page's field, for the editor: the level's pages, then the task's own.
  const pageMarks = pages.map((_, k) => (k < own.length ? { at: `intro[${k}]`, scope: 'level' } : { at: `intro[${k - own.length}]`, scope: 'task' }))
  const introKey = level && (taskAt === 0 ? level.id : key)
  const intro = pages.length > 0
  const play = level && playId(played)
  const kind = play && game.kinds[play]

  // Both authoring adapters: what is picked, and every pick or + said with the level and the task played.
  const authoring = author?.edit ?? null
  const edit = useMemo(() => (authoring && level ? {
    level: level.id,
    task: taskAt,
    local: author?.local,
    picked: authoring.picked?.level === level.id ? authoring.picked : null,
    pick: (mark) => authoring.pick({ ...mark, level: level.id, task: taskAt }),
    add: (mark) => authoring.add({ ...mark, level: level.id, task: taskAt }),
    start: (mark) => authoring.start({ ...mark, level: level.id, task: taskAt }),
  } : null), [authoring, author?.local, level, taskAt])
  useEffect(() => {
    if (authoring && level) authoring.onTask?.(level.id, taskAt)
  }, [authoring, level?.id, taskAt]) // eslint-disable-line react-hooks/exhaustive-deps
  // The studio's `go`: taken once, as soon as the level has the task.
  const wanted = author?.go
  const [gone, setGone] = useState(null)
  if (wanted && wanted.task < tasks.length && wanted.n !== gone) {
    setGone(wanted.n)
    if (wanted.task !== taskAt) goTask(wanted.task)
  }
  useEffect(() => {
    const refresh = (event) => {
      settings.notify(event)
      if (event.key?.endsWith('.v3') && event.key !== store.key) refreshExternalPasses((value) => value + 1)
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [store.key])
  const stops = useMemo(() => chapterId != null ? game.levels.filter(item => item.chapter === chapterId).map((item, index) => ({
    id: item.id, label: game.levelLabel(item) + ' · ' + plain(item.title),
    done: solved.has(item.id), blocked: !game.isOpen(item,solved,progress.all),
    badge: index + 1,
  })) : [], [game, chapterId, solved, progress.all, lang])
  const playOptions = usePlayOptions()
  const preferences = useMemo(() => ({ ...game, playOptions }), [game, playOptions])
  const mapLabel = L({ zh: '关卡地图', en: 'Levels' })
  const phoneLevel = phone && level ? {
    number: game.levelLabel(level), name: plain(liveTitle('title', level.title)),
    emblem: <span dangerouslySetInnerHTML={{__html:emblem(illustration)}} />,
    mapLabel, mapOpen: drawer, onMap: () => setDrawer(!drawer),
    titleMark: edit ? { 'data-edit': 'title', onClick: event => {
      event.stopPropagation()
      edit.pick({ at: 'title', scope: 'level' })
    }} : undefined,
  } : null
  return (
    <SettingsContext.Provider value={preferences}><SheetHost.Provider value={level || area ? viewportRoot : null}>
      <div ref={setViewportRoot} className={`game ${level || area ? 'is-playing' : 'is-mapping'}`} data-game={game.id} data-art={illustration} data-motion={playOptions.motion}>
        {/* The kit's top bar (games/kit/ui.css), shared with the games hub. */}
        <TopBar phoneLevel={phoneLevel} references={level && extension.levelActions} home={!standalone && level ? SITE.games : null} className="game-bar" game={preferences} theme={theme} onTheme={setTheme}>
          {phoneLevel ? null : level ? (
            <>
              <CourseSwitch name={L(game.title)} label={mapLabel} expanded={drawer} onClick={() => setDrawer(!drawer)}
                emblem={<span dangerouslySetInnerHTML={{__html:emblem(illustration)}} />} />
              <LevelStops current={level.id} items={stops} onPick={id => open(id)}
                onLocked={() => setDrawer(true)} check={<Check size={15} />} />
              <div className="play-spacer" />
            </>
          ) : (
            <>
              {area ? <button className="kit-btn is-label bar-button" onClick={() => open(null)} aria-label={area.leaveLabel}><ArrowLeft size={16} /><span>{tr('地图')}</span></button>
                : !standalone && <a className="kit-btn is-label bar-button" href={SITE.games} aria-label={tr('返回游戏列表')}><ArrowLeft size={16} /><span>{tr('游戏')}</span></a>}
              <GameBrand game={game} showInfo={!area} edit={authoring} />
            </>
          )}
          {area && <span className="game-level-title bench-title"><span>{area.title}</span></span>}
          {intro && <button className="kit-btn is-label bar-button intro-button" onClick={() => setIntroFor(introKey)} aria-label={tr('引言')} title={tr('引言')}><BookOpen size={16} /><span>{tr('引言')}</span></button>}
          {edit && !author?.local && !intro && <button className="kit-btn is-label bar-button intro-button" aria-label={tr('+ 引言')} title={tr('+ 引言')} onClick={() => edit.add({ at: 'intro', scope: taskAt === 0 ? 'level' : 'task' })}><BookOpen size={16} /><span>{tr('+ 引言')}</span></button>}
        </TopBar>

        {!level && !area && (
          <LevelMap illustration={illustration}
            game={game}
            progress={progress}
            solved={solved}
            onAll={() => update((p) => ({ ...p, all: true }))}
            onOpen={open}
            focus={left}
            onReset={() => update(store.blank)}
            actions={extension.mapActions}
            progressText={extension.progressText}
            theme={theme}
            edit={authoring}
          />
        )}
        {level && (
          <div className="level-shell">
            {drawer && <div className="drawer-scrim" onClick={() => setDrawer(false)} />}
            {drawer && (
              <LevelDrawer
                onOverview={() => { setDrawer(false); open(null) }}
                game={game}
                current={level.id}
                solved={solved}
                all={progress.all}
                onClose={() => setDrawer(false)}
                onOpen={(id) => {
                  open(id)
                  setDrawer(false)
                }}
              />
            )}
            <EditContext.Provider value={edit}>
              <TaskPinScope key={level.id}>
                <AssemblyArt.Provider value={illustration}>
                  {kind
                    ? <SlotsContext.Provider value={slotsCtl}>{createElement(kind.Screen, { ...task.screen, key: `${level.id}#${runAt}#${game.stamp ?? ''}`, level: played, solve, fail, ...run, theme, phone, ...extension.taskProps })}</SlotsContext.Provider>
                    : <div className="board-loading">{tr('这类关卡尚在制作中。')}</div>}
                </AssemblyArt.Provider>
              </TaskPinScope>
            </EditContext.Provider>
          </div>
        )}
        {area && <div className="level-shell">{area.content}</div>}
        {intro && (introFor === introKey || (!edit && (progress.seenPower || !game.power) && !progress.introSeen?.[introKey])) && (
          <EditContext.Provider value={edit}>
          <IntroSheet
            key={introKey}
            game={game}
            level={level}
            pages={pages}
            marks={pageMarks}
            step={taskAt > 0 ? tasks[taskAt].step : null}
            theme={theme}
            onClose={() => {
              setIntroFor(null)
              update((p) => ({ ...p, introSeen: { ...p.introSeen, [introKey]: true } }))
            }}
          />
          </EditContext.Provider>
        )}
        {taskWon !== null && (
          <TaskDoneDialog game={game} level={level} task={tasks[taskWon.index]} index={taskWon.index} next={tasks[taskWon.next]} revisit={taskWon.next >= 0 && taskWon.next < taskWon.index} onStay={() => setTaskWon(null)} onNext={taskWon.next >= 0 ? () => goTask(taskWon.next) : () => open(null)} />
        )}
        {won && level && won.id === level.id && (
          <SolvedDialog onNext={won.next ? () => open(won.next.id) : null} game={game} level={level} unlocked={won} onStay={() => setWon(null)} onExit={() => open(null)} />
        )}
        {failure && level && <FailDialog fail={failure.info} fails={failure.fails} onClose={() => setFailure(null)} />}
        {extension.panel?.({ sheet, start: sheetAt, close: () => { setSheet(null); setSheetAt(null) } })}
        {locked && <Dialog top title={tr("「{title}」尚未解锁", {title: locked.title})} lines={[locked.at && locked.at.id === level?.id ? tr('通过这一关后解锁。') : locked.at ? tr("进行到 {value}「{value2}」时解锁。", {value: game.levelLabel(locked.at), value2: L(locked.at.title)}) : tr('继续推进后解锁。')]} actions={[[tr('确定'), () => setLocked(null)]]} onClose={() => setLocked(null)} />}
        {target && (game.isOpen(target, solved, progress.all)
          ? <Dialog top title={tr("前往 {value}「{value2}」？", {value: game.levelLabel(target), value2: L(target.title)})} lines={[atTarget ? tr('你正在这里。') : extension.progressText?.leave ?? tr("作品和进度都会保存，可以随时返回。")]} actions={atTarget ? [[tr('确定'), () => setGoTo(null)]] : [[tr('取消'), () => setGoTo(null)], [tr('前往'), go]]} onClose={() => setGoTo(null)} />
          : <Dialog top title={tr("{value}「{value2}」尚未解锁", {value: game.levelLabel(target), value2: L(target.title)})} lines={[tr('请先通过它的前置关卡。')]} actions={[[tr('确定'), () => setGoTo(null)]]} onClose={() => setGoTo(null)} />)}
        {game.power && !progress.seenPower && (
          <Dialog title={L(game.power.title)} lines={game.power.lines.map(L)} actions={[[tr('开始'), () => update((p) => ({ ...p, seenPower: true }))]]} intro />
        )}
      </div>
    </SheetHost.Provider></SettingsContext.Provider>
  )
}

// Switches the reading language for this game and every other page. It shows the language it switches to.
