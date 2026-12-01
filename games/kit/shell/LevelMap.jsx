import { Markup } from './Markup.jsx'
import { usePlainProse } from './useSetting.js'
import { GAMES } from 'virtual:game-catalog'
import { mapRows } from '../course.js'
import { fileMark } from './edit.js'
import { createElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useOverlay } from './useOverlay.js'
import { ArrowRight, Check, Lock, LockOpen, Package, RotateCcw, X } from 'lucide-react'
import { L, tr } from './i18n.js'
import { useMedia } from './useMedia.js'
import ChapterRail, { chapterIndexText } from './ChapterRail.jsx'
import { groupMapRoutes } from './map-routes.js'

// The player's map draws chapter-local prerequisite wires. Cross-chapter gates appear in the prerequisite prompt.
// Tree geometry in px: node size, the gap between columns, and the gap under a level: `gap` when a chip sits on its
// wire (its reward badges, UnlockChip), `plain` when none does. A level that is not a
// milestone (game.core) is drawn smaller, `minor`, centred on its column.
const SIZE = { full: { w: 224, h: 52, col: 28, gap: 34, plain: 16, minor: { w: 180, h: 40 } }, compact: { w: 114, h: 62, col: 12, gap: 30, plain: 12, minor: { w: 100, h: 50 } } }
const R = 8
const CLEAR = 6 // how far a wire's turn keeps from a level it passes

function plot(track, byId, saved) {
  const ids = track.filter((id) => byId.has(id))
  const requires = new Map(ids.map((id) => [id, (byId.get(id).requires ?? []).filter((from) => byId.has(from))]))
  const { at } = mapRows(ids, requires, { rows: saved })
  const edges = [...requires].flatMap(([to, from]) => from.map((id) => ({ from: id, to, join: from.length > 1 })))
  return { at, ...groupMapRoutes(at, edges) }
}

/**
 * Heights on the tree. Rows order the levels, but each level goes only as low as it has to: below the levels its wires
 * come from and the level above it in its column, each with its own gap under it, and clear of the turns of wires
 * that cross its column. So a column with no chips stays tight however many chips the next column has.
 * Shared routes reserve room for the horizontal rail and its branches above the destination row.
 */
function stack({ at, edges, joined, box, below, centre, join }) {
  const top = new Map(), turn = new Map(), junctions = []
  const bottom = (id) => top.get(id) + box(id).h
  const overlaps = (id, left, right) => centre(id) + box(id).w / 2 > left && centre(id) - box(id).w / 2 < right
  const crosses = (id, e) => {
    const [a, b] = [centre(e.from), centre(e.to)].sort((p, q) => p - q)
    return e.from !== id && e.to !== id && overlaps(id, a, b)
  }
  const turns = (e) => centre(e.from) !== centre(e.to)
  // A wire that joins branches, or skips rows, turns just above its target; any other just below its source.
  const late = (e) => e.join || at.get(e.to).row - at.get(e.from).row > 1
  const into = (id) => edges.filter((e) => e.to === id)
  const rows = [...new Set([...at.values()].map((p) => p.row))].sort((a, b) => a - b)
  for (const row of rows) {
    for (const route of joined.filter((route) => route.row === row)) {
      const xs = [...route.from, ...route.to].map(centre)
      const left = Math.min(...xs), right = Math.max(...xs)
      const y = Math.max(...[...top.keys()].filter((id) => overlaps(id, left, right)).map((id) => bottom(id) + below(id)))
      junctions.push({ ...route, left, right, y })
    }
    // Levels whose wires turn just above them go first, so the others in the row keep clear of those turns.
    const ids = [...at.keys()].filter((id) => at.get(id).row === row).sort((a, b) => Number(into(b).some(late)) - Number(into(a).some(late)))
    // Early turns into this row: below their source's gap, and below any level they run across.
    for (const e of edges.filter((e) => ids.includes(e.to) && turns(e) && !late(e) && top.has(e.from))) {
      let ty = bottom(e.from) + below(e.from) / 2
      // A level it crosses with a chip under it: the turn runs through that chip's middle, as its own wires do.
      for (const o of top.keys()) if (crosses(o, e)) ty = Math.max(ty, bottom(o) + (below.chip(o) ? below(o) / 2 : CLEAR))
      turn.set(e, ty)
    }
    for (const id of ids) {
      const p = at.get(id)
      let y = 0
      for (const route of junctions) if (overlaps(id, route.left, route.right)) y = Math.max(y, route.y + join)
      for (const e of into(id).filter((e) => top.has(e.from))) {
        y = Math.max(y, bottom(e.from) + below(e.from))
        if (turn.has(e)) y = Math.max(y, turn.get(e) + join)
      }
      // The level above it in its column, and every turn already placed that runs across it.
      for (const [o, t] of top) if (Math.abs(at.get(o).col - p.col) < 1) y = Math.max(y, t + box(o).h + below(o))
      for (const [e, ty] of turn) if (crosses(id, e)) y = Math.max(y, ty + CLEAR)
      // Its own late turns run above it, clear of the levels they cross.
      const mine = into(id).filter((e) => turns(e) && late(e))
      for (const e of mine) for (const o of top.keys()) if (crosses(o, e)) y = Math.max(y, bottom(o) + (below.chip(o) ? below(o) : CLEAR) + join)
      top.set(id, y)
      for (const e of mine) turn.set(e, y - join)
    }
  }
  const ids = [...at.keys()]
  const height = Math.max(0, ...ids.map((id) => bottom(id) + (below.chip(id) ? below(id) : 0)))
  return { top, turn, junctions, height }
}

function wireStyle(lit, optional) {
  return `${optional ? 'is-optional' : ''} ${lit ? 'is-lit' : ''}`
}

const turnFromVertical = (x, y, dx) => `Q${x} ${y} ${x + dx} ${y}`

function JoinedRoute({ route, centre, top, bottom, solved, byId }) {
  const { from, to, left, right, y } = route
  const lit = from.every((id) => solved.has(id))
  const optional = (id) => byId.get(id)?.optional
  const sharedOptional = to.every(optional)
  const branches = [
    ...from.map((id) => ({ id, x: centre(id), end: bottom(id), lit: solved.has(id), optional: sharedOptional })),
    ...to.map((id) => ({ id, x: centre(id), end: top.get(id), lit, optional: optional(id) })),
  ]
  // Branches in the same outside column curve into the same endpoint of the rail.
  const radius = (x) => Math.min(R, ...branches.filter((branch) => branch.x === x)
    .map((branch) => Math.abs(branch.end - y)))
  const leftRadius = radius(left), rightRadius = radius(right)
  const arm = ({ x, end }) => {
    const dx = x === left ? leftRadius : x === right ? -rightRadius : 0
    const direction = Math.sign(end - y)
    const turning = y + direction * Math.abs(dx)
    return `M${x} ${end}V${turning}${dx ? turnFromVertical(x, y, dx) : ''}`
  }
  return (
    <g className="map-wire-join">
      <path className={wireStyle(lit, sharedOptional)} d={`M${left + leftRadius} ${y}H${right - rightRadius}`} />
      {branches.map((branch) => <path key={branch.id} className={wireStyle(branch.lit, branch.optional)} d={arm(branch)} />)}
    </g>
  )
}

/** A level's button on the map: its number, title and kind (or best score), how it stands, and opening it. */
function LevelButton({ game, level, style, solved, all, best, current, next, needed = null, compact, onOpen }) {
  const open = game.isOpen(level, solved, all)
  const won = solved.has(level.id)
  const state = won ? 'is-solved' : open ? 'is-open' : 'is-locked'
  const kind = game.kinds[level.kind]
  const score = won && best(level)
  const here = level.id === current
  return (
    <button data-level={level.id} style={style} title={(game.plainProse ?? L)(level.title)} aria-current={here ? 'page' : undefined} className={`map-node ${state} ${game.core(level) ? '' : 'is-minor'} ${level.optional ? 'is-optional' : ''} ${next?.id === level.id ? 'is-next' : ''} ${here ? 'is-here' : ''} ${needed?.ids.has(level.id) ? 'is-needed' : ''} ${needed?.asked === level.id ? 'is-asked' : ''}`} aria-disabled={!open} onClick={() => (open ? onOpen(level.id) : needed?.ask(level.id))}>
      <span className="map-pad" aria-hidden="true">{won ? <Check size={11} strokeWidth={2.6} /> : open ? null : <Lock size={9} />}</span>
      <span className="map-node-number">
        <span className="map-node-id">{game.levelLabel(level)}</span>
      </span>
      <span className="map-node-title"><Markup text={level.title} /></span>
      {score ? <span className="map-node-best">{score}</span> : kind?.icon && !compact && <span className="map-node-kind" aria-label={L(kind.label)}>{createElement(kind.icon, { size: game.core(level) ? 13 : 12 })}</span>}
      {/* An optional level shows as one by its look (is-optional), without a word for it. */}
      {level.skippable && <span className="map-node-tags">
        <span className="map-node-tag">{tr("可跳过")}</span>
      </span>}
    </button>
  )
}

export function LevelTree({ game, track, rows, byId, solved, all, best = () => null, current, next, compact, onOpen, needed = null }) {
  const { w, h, col, gap, plain, minor } = compact ? SIZE.compact : SIZE.full
  const { at, direct, joined } = useMemo(() => plot(track, byId, rows), [track, byId, rows])
  const scroll = useRef(null)
  const spots = [...at.values()]
  const half = Math.max(0, ...spots.map((p) => Math.abs(p.col)))
  const x = (c) => (c + half) * (w + col)
  const centre = (id) => x(at.get(id).col) + w / 2
  const width = x(half) + w
  // Each level's badges, worked out once per render: the layout asks for them again and again (stack below), and a
  // game's badges look back over every level before (mapBadges).
  const chips = useMemo(() => new Map([...byId.values()].map((level) => [level.id, game.mapBadges?.(level, { solved, all }) ?? []])), [game, byId, solved, all])
  const chipOf = (level) => chips.get(level.id) ?? []
  // A level's own box: full size, or smaller; and the gap under it. Whether a level is a milestone is asked once per
  // render: the layout asks for boxes inside its loops.
  const minorIds = useMemo(() => new Set([...byId.values()].filter((level) => !game.core(level)).map((level) => level.id)), [game, byId])
  const box = (id) => (minorIds.has(id) ? minor : { w, h })
  const chip = (id) => Boolean(byId.get(id) && chipOf(byId.get(id)).length)
  const below = Object.assign((id) => (chip(id) ? gap : plain), { chip })
  const { top, turn, junctions, height } = stack({ at, edges: direct, joined, box, below, centre, join: plain / 2 })
  const bottom = (id) => top.get(id) + box(id).h
  // Start a tree wider than the screen on its main path.
  useLayoutEffect(() => {
    const el = scroll.current
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [width])
  // The levels a vertical line at xl would run through between y1 and y2 (other than the wire's own two).
  const span = (id) => { const size = box(id), left = x(at.get(id).col) + (w - size.w) / 2; return { left, right: left + size.w, top: top.get(id), bottom: top.get(id) + size.h } }
  const through = (e, xl, y1, y2) => [...at.keys()].filter((o) => o !== e.from && o !== e.to).map(span).filter((r) => r.left < xl && r.right > xl && r.top < y2 && r.bottom > y1)
  // A wire leaves the bottom middle of one node and enters the top middle of the next, turning where stack() says.
  // One whose drop would run through a level steps aside first, into the nearest gap clear of every level on the way
  // (the side it is heading for first), and comes back in at its turn.
  const wire = (e) => {
    const x1 = centre(e.from), y1 = bottom(e.from), x2 = centre(e.to), y2 = top.get(e.to)
    const yb = x1 === x2 ? y2 - plain / 2 : turn.get(e)
    const hit = through(e, x1, y1, yb)
    if (hit.length) {
      const toward = Math.sign(x2 - x1) || 1
      const lanes = hit.flatMap((r) => [r.left - col / 2, r.right + col / 2]).filter((xl) => !through(e, xl, y1, yb).length)
      const lane = lanes.sort((p, q) => (Math.sign(q - x1) === toward) - (Math.sign(p - x1) === toward) || Math.abs(p - x1) - Math.abs(q - x1))[0]
      if (lane !== undefined) return `M${x1} ${y1}V${y1 + below(e.from) / 2}H${lane}V${yb}H${x2}V${y2}`
    }
    if (x1 === x2) return `M${x1} ${y1}V${y2}`
    const s = Math.sign(x2 - x1), r = Math.max(0, Math.min(R, yb - y1, y2 - yb))
    return `M${x1} ${y1}V${yb - r}${turnFromVertical(x1, yb, s * r)}H${x2 - s * r}Q${x2} ${yb} ${x2} ${yb + r}V${y2}`
  }
  const node = (level, p) => {
    if (!level) return null
    const size = box(level.id)
    const style = { left: x(p.col) + (w - size.w) / 2, top: top.get(level.id), width: size.w, height: size.h }
    return <LevelButton key={level.id} game={game} level={level} style={style} solved={solved} all={all} best={best} current={current} next={next} needed={needed} compact={compact} onOpen={onOpen} />
  }
  return (
    <div className="map-tree-scroll" ref={scroll}>
      <div className={`map-tree ${compact ? 'is-compact' : ''}`} style={{ width, height }}>
        <svg className="map-wires" width={width} height={height} aria-hidden="true">
          {direct.map((e) => <path key={`${e.from}-${e.to}`} className={wireStyle(solved.has(e.from), byId.get(e.to)?.optional)} d={wire(e)} />)}
          {junctions.map((route) => <JoinedRoute key={route.to[0]} route={route} centre={centre} top={top} bottom={bottom} solved={solved} byId={byId} />)}
        </svg>
        {[...at].map(([id, p]) => node(byId.get(id), p))}
        {[...at].map(([id, p]) => byId.get(id) && <UnlockChip key={`u-${id}`} items={chipOf(byId.get(id))} style={{ left: x(p.col) + w / 2, top: top.get(id) + box(id).h + gap / 2, maxWidth: w + col }} />)}
      </div>
    </div>
  )
}

/** One chapter of the map (the k-th): its head and its level tree; nothing when it has no level. The studio's route
 *  map preview (studio/MapPreview.jsx) draws a chapter with it as the player sees it. */
export function MapChapter({ game, chapter, k, solved, all, best, next, compact, onOpen, needed = null, edit = null }) {
  const inChapter = game.levels.filter((level) => level.chapter === chapter.id)
  if (!inChapter.length) return null
  const byId = new Map(inChapter.map((level) => [level.id, level]))
  const finished = inChapter.filter((level) => solved.has(level.id)).length
  return (
    <section tabIndex={-1} aria-label={L(chapter.title)} className={`map-chapter ${finished === inChapter.length ? 'is-complete' : ''}`}>
      <header {...fileMark(edit, 'game', ['eras', k])}>
        <span className="chapter-index">{chapterIndexText(chapter)}{chapter.label ? <> · {L(chapter.label)}</> : null}</span>
        <h2>{L(chapter.title)}</h2>
        {chapter.desc && <p>{L(chapter.desc)}</p>}
        <span className="chapter-meter"><i style={{ width: `${(finished / inChapter.length) * 100}%` }} /></span>
      </header>
      <LevelTree game={game} track={chapter.track} rows={chapter.rows} byId={byId} solved={solved} all={all} best={best} next={next} compact={compact} onOpen={onOpen} needed={needed} />
    </section>
  )
}

/** Rewards shown by the game, with names hidden until their reveal condition holds. */
function UnlockChip({ items, style }) {
  const plain = usePlainProse()
  if (!items.length) return null
  const firstName = items[0].open ? items[0].label : '？？？'
  const [first] = items
  const fresh = items.filter((item) => item.fresh && item.open).map((item) => plain(item.label))
  const built = items.filter((item) => !item.fresh && item.open).map((item) => plain(item.label))
  const title = [fresh.length && tr("这一关新带来：{value}", {value: { zh: String(fresh.join('、')), en: String(fresh.join(', ')) }}), built.length && tr("已解锁：{value}", {value: { zh: String(built.join('、')), en: String(built.join(', ')) }}), items.some((item) => !item.open) && tr('通关后解锁')].filter(Boolean).join('\n')
  return (
    <span className={`map-unlock ${first.open ? 'is-open' : 'is-locked'} ${first.fresh ? 'is-fresh' : ''}`} style={style} title={title}>
      {first.open ? <Package size={11} /> : <Lock size={10} />}
      <span><Markup text={firstName} /></span>
      {items.length > 1 && <b>+{items.length - 1}</b>}
    </span>
  )
}

/**
 * A locked level asks what it waits for: tapping it lights up every level still to pass before it (on every tree that
 * shows them) and says which of those can be played now. Returns { asked, ids, ask(id), clear(), first }.
 */
export function useNeeded(game, solved, all) {
  const [asked, setAsked] = useState(null)
  const ids = new Set(asked ? game.needed(game.byId[asked], solved).map((level) => level.id) : [])
  const ready = asked ? game.needed(game.byId[asked], solved).filter((level) => game.isOpen(level, solved, all)) : []
  const external = asked && !all ? game.externalNeeded?.(game.byId[asked], solved) ?? [] : []
  return { asked, ids, ready, external, ask: (id) => setAsked(id === asked ? null : id), clear: () => setAsked(null) }
}

/** What a locked level waits for, in a note over the trees: the levels to pass, and the ones open now, each a link. */
export function NeededNote({ game, needed, onOpen }) {
  useEffect(() => {
    if (!needed.asked) return undefined
    // The first level open now comes into view, so the player sees where to go.
    const first = needed.ready[0]
    document.querySelector(`.map-node[data-level="${first?.id ?? [...needed.ids][0]}"]`)?.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
    return undefined
  }, [needed.asked])
  if (!needed.asked) return null
  const level = game.byId[needed.asked]
  const count = needed.ids.size + needed.external.length
  return (
    <div className="map-needed" role="status">
      <p>
        <Markup text={tr("{value}「{value2}」还需先通过 {count} 关。", {value: game.levelLabel(level), value2: L(level.title), count, value3: count === 1 ? '' : 's'})} />
        {needed.ready.length > 0 && <>{tr('现在可以进行：')}{needed.ready.map((r) => <button key={r.id} type="button" onClick={() => { needed.clear(); onOpen(r.id) }}>{game.levelLabel(r)} <Markup text={r.title} /></button>)}</>}
        {needed.external.map(({ game: id, level }) => {
          const entry = GAMES.find(({ id: candidate }) => candidate === id)
          return <a key={`${id}:${level}`} href={`../${id}/index.html?level=${encodeURIComponent(level)}`}>{L(entry?.title ?? id)} · {level}</a>
        })}
      </p>
      <button type="button" className="map-needed-close" onClick={needed.clear} aria-label={tr('关闭')}><X size={14} /></button>
    </div>
  )
}

/** Where a level's chapter sits among the game's parts (game.volumes). */
export const volumeOf = (game, level) => {
  const k = game.chapters.findIndex((chapter) => chapter.id === level?.chapter)
  return Math.max(0, game.volumes.findIndex((volume) => k >= volume.start && k < volume.end))
}

/** The next level to play among `levels`: the first open one on the main path, else any open one. */
const nextOf = (game, levels, solved, all) => levels.find((level) => !level.optional && !solved.has(level.id) && game.isOpen(level, solved, all)) ?? levels.find((level) => !solved.has(level.id) && game.isOpen(level, solved, all))

export default function LevelMap({ game, progress, solved, onAll, onOpen, focus, onReset, actions, progressText, theme, edit = null }) {
  // A course in parts shows one part at a time: the one of the level just left, else the one to play next.
  const [volumeAt, setVolumeAt] = useState(() => volumeOf(game, game.byId[focus] ?? nextOf(game, game.levels, solved, progress.all)))
  const volume = game.volumes[volumeAt]
  const inVolume = (level) => volumeOf(game, level) === volumeAt
  const levels = game.levels.filter(inVolume)
  const done = levels.filter((level) => solved.has(level.id)).length
  const next = nextOf(game, levels, solved, progress.all)
  const [progressOpen, setProgressOpen] = useState(false)
  const stacked = useMedia('(max-width: 760px), (hover: none) and (pointer: coarse) and (max-height: 500px)')
  const compact = useMedia('(max-width: 1240px)')
  const needed = useNeeded(game, solved, progress.all)
  const root = useRef(null)
  const chapterList = useRef(null)
  const chapterIds = new Set(levels.map((level) => level.chapter))
  const volumeChapters = game.chapters.slice(volume.start, volume.end)
  const chapters = volumeChapters.filter((chapter) => chapterIds.has(chapter.id))
  // Back from a level, the map opens on that level's node, and keeps it there while the page above settles (the hero's
  // illustration loads late) until the player scrolls. It jumps there, whatever a game's page CSS says about smooth scrolling.
  useLayoutEffect(() => {
    const el = root.current.querySelector(`[data-level="${focus}"]`)
    if (!el) return undefined
    const keep = () => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
    keep()
    const resize = new ResizeObserver(keep)
    resize.observe(root.current)
    const stop = () => resize.disconnect()
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown']
    events.forEach((type) => window.addEventListener(type, stop, { once: true, passive: true }))
    const timer = window.setTimeout(stop, 2000)
    return () => {
      stop()
      window.clearTimeout(timer)
      events.forEach((type) => window.removeEventListener(type, stop))
    }
  }, [focus])
  // Another part starts at its first chapter.
  const pick = (k) => {
    if (k === volumeAt) return
    setVolumeAt(k)
    needed.clear()
    const map = root.current
    const top = stacked ? map.scrollTop + chapterList.current.getBoundingClientRect().top - map.getBoundingClientRect().top - map.querySelector('.map-volumes').offsetHeight : 0
    if (map.scrollTop > top) map.scrollTo({ top, behavior: 'instant' })
  }

  return (
    <main className={`level-map${stacked ? ' is-stacked' : ''}${game.volumes.length > 1 ? ' has-volumes' : ''}`} ref={root}>
      {game.volumes.length > 1 && <VolumeBar game={game} at={volumeAt} solved={solved} all={progress.all} onPick={pick} />}
      <header className="map-hero">
        <div className="map-hero-heading">
          {game.Hero && <div className="map-hero-art" aria-hidden="true">{createElement(game.Hero, { theme })}</div>}
          <div className="map-hero-title">
            {(volume.topic ?? game.topic) && <p className="map-topic" {...fileMark(edit, 'game', volume.topic ? ['volumes', volumeAt, 'topic'] : ['topic'])}>{L(volume.topic ?? game.topic)}</p>}
            <h1 {...fileMark(edit, 'game', ['title'])}>{L(game.title)}</h1>
            {game.author && <p className="map-author" {...fileMark(edit, 'game', ['author'])}>{tr("作者")} <span>{game.author}</span></p>}
          </div>
        </div>
        <div className="map-hero-actions">
          <div className="map-progress">
            <span className="map-progress-bar" aria-hidden="true"><i style={{ width: `${(done / levels.length) * 100}%` }} /></span>
            <span>{tr("已通过 {done} / {length} 关", {done, length: levels.length})}</span>
          </div>
          {next && (
            <button className="map-continue" onClick={() => onOpen(next.id)}>
              <span>{done ? tr('继续') : tr('开始')}</span>
              <b>{game.levelLabel(next)} · <Markup text={next.title} /></b>
              <ArrowRight size={16} />
            </button>
          )}
          <div className="map-tools">
            {actions}
            <button className={`kit-btn is-label map-reset ${progress.all ? 'is-all' : ''}`} onClick={() => setProgressOpen(true)} aria-haspopup="dialog">
              <RotateCcw size={14} /><span>{tr('清空进度')}</span>{progress.all && <b>{tr('已全部解锁')}</b>}
            </button>
          </div>
        </div>
      </header>

      {!stacked && <ChapterRail key={`rail-${volumeAt}`} chapters={chapters} list={chapterList} viewport={root} />}
      <div className="map-chapters" key={`chapters-${volumeAt}`} ref={chapterList}>
        {volumeChapters.map((chapter, k) => (
          <MapChapter key={chapter.id} game={game} chapter={chapter} k={volume.start + k} solved={solved} all={progress.all} best={(level) => game.completionLabel?.(progress, level.tasks)} next={next} compact={compact} onOpen={onOpen} needed={needed} edit={edit} />
        ))}
      </div>
      <NeededNote game={game} needed={needed} onOpen={onOpen} />
      {progressOpen && <ProgressDialog progressText={progressText} progress={progress} onAll={onAll} onReset={onReset} onClose={() => setProgressOpen(false)} />}
    </main>
  )
}

/**
 * The parts of a long course, as the level's tasks are shown in a level: each its number (a check once passed, a lock
 * while none of its levels is open) and title. A sideways swipe on the bar goes to the part beside.
 */
function VolumeBar({ game, at, solved, all, onPick }) {
  const bar = useRef(null)
  const swipe = useRef(null)
  useEffect(() => {
    bar.current.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [at])
  const end = (event) => {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
    start.swiped = true
    swipe.current = start
    onPick(Math.min(game.volumes.length - 1, Math.max(0, at + (dx < 0 ? 1 : -1))))
  }
  return (
    <nav className="map-volumes" ref={bar} aria-label={tr('分部')} onPointerDown={(event) => { swipe.current = { x: event.clientX, y: event.clientY } }} onPointerUp={end} onPointerCancel={() => { swipe.current = null }}>
      <ol className="task-steps">
        {game.volumes.map((volume, k) => {
          const levels = game.levels.filter((level) => volumeOf(game, level) === k)
          const passed = levels.filter((level) => !level.optional).every((level) => solved.has(level.id))
          const open = levels.some((level) => solved.has(level.id) || game.isOpen(level, solved, all))
          return (
            <li key={k}>
              <button type="button" className={`${k === at ? 'is-on' : ''} ${passed ? 'is-done' : ''}`} aria-current={k === at ? 'page' : undefined} onClick={() => { if (!swipe.current?.swiped) onPick(k); swipe.current = null }}>
                <i>{passed ? <Check size={12} strokeWidth={2.6} /> : open ? k + 1 : <Lock size={11} strokeWidth={2.2} />}</i>
                <span>{L(volume.title)}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** The progress dialog behind 清空进度: unlock every level (and with it every registered resource and encyclopedia entry), or clear
 *  all progress, which asks twice. */
function ProgressDialog({ progressText, progress, onAll, onReset, onClose }) {
  const [armed, setArmed] = useState(false)
  const overlay = useOverlay(onClose)
  return (
    <div ref={overlay} className="dialog-scrim" onClick={onClose}>
      <div className="dialog progress-dialog" role="dialog" aria-modal="true" aria-label={tr('进度')} onClick={(event) => event.stopPropagation()}>
        <h2>{tr('进度')}</h2>
        <div className="map-all">
          {progress.all
            ? <strong role="status"><LockOpen size={14} />{tr('已全部解锁')}</strong>
            : <button type="button" className="kit-btn is-label" onClick={onAll}><Lock size={14} />{tr('全部解锁')}</button>}
          <small>{progress.all
            ? progressText?.all ?? tr("所有关卡和任务均已开放，进度照常记录。")
            : progressText?.open ?? tr("开放所有关卡和任务。")}</small>
        </div>
        <div className="progress-clear">
          <p>{progressText?.clear ?? tr("清空会删除这台设备上的全部进度和作品，无法恢复。")}</p>
          <button
            type="button"
            className={`progress-clear-btn ${armed ? 'is-armed' : ''}`}
            onClick={() => {
              if (!armed) {
                setArmed(true)
                window.setTimeout(() => setArmed(false), 2600)
                return
              }
              onReset()
              onClose()
            }}
          >
            <RotateCcw size={14} />{armed ? tr('确认清空全部进度') : tr('清空全部进度')}
          </button>
        </div>
        <div className="dialog-actions">
          <button className="is-primary" onClick={onClose} autoFocus>{tr('关闭')}</button>
        </div>
      </div>
    </div>
  )
}
