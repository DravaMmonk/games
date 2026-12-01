import { useEffect, useRef, useState } from 'react'
import { ChevronDown, PanelLeftClose } from 'lucide-react'
import { L, tr } from './i18n.js'
import { LevelTree, NeededNote, useNeeded, volumeOf } from './LevelMap.jsx'
import { useOverlay } from './useOverlay.js'

// The level drawer, pulled out from the left over a level: every chapter of the level's part as its level tree (the
// map's, compact), the current chapter open and the current level marked. Picking a level switches to it directly,
// without the map.
export default function LevelDrawer({ game, current, solved, all, onOpen, onClose }) {
  const at = volumeOf(game, game.byId[current])
  const volume = game.volumes[at]
  const levels = game.levels.filter((level) => volumeOf(game, level) === at)
  const chapterOf = game.byId[current]?.chapter
  const [openChapters, setOpenChapters] = useState(() => new Set([chapterOf]))
  const list = useRef(null)
  const overlay = useOverlay(onClose)
  // A locked level lights up what it waits for; the chapters holding those open.
  const needed = useNeeded(game, solved, all)
  useEffect(() => {
    if (!needed.asked) return
    const chapters = levels.filter((level) => needed.ids.has(level.id)).map((level) => level.chapter)
    setOpenChapters((open) => new Set([...open, ...chapters]))
  }, [needed.asked])
  useEffect(() => {
    list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'center' })
  }, [current])

  const toggle = (id) =>
    setOpenChapters((open) => {
      const next = new Set(open)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <nav ref={overlay} className="level-drawer" aria-label={tr('关卡')}>
      <header className="drawer-head">
        <span>{volume.title ? L(volume.title) : tr('关卡')}</span>
        <small>{levels.filter((level) => solved.has(level.id)).length} / {levels.length}</small>
        <button className="drawer-close" onClick={onClose} aria-label={tr('收起关卡')} title={tr('收起关卡')}><PanelLeftClose size={16} /></button>
      </header>
      <div className="drawer-list" ref={list}>
        {game.chapters.slice(volume.start, volume.end).map((chapter) => {
          const inChapter = levels.filter((level) => level.chapter === chapter.id)
          if (!inChapter.length) return null
          const finished = inChapter.filter((level) => solved.has(level.id)).length
          const expanded = openChapters.has(chapter.id)
          return (
            <section key={chapter.id} className={`drawer-chapter ${chapter.id === chapterOf ? 'is-current' : ''}`}>
              <button className="drawer-chapter-head" onClick={() => toggle(chapter.id)} aria-expanded={expanded}>
                <span className="drawer-chapter-index">{chapter.number ?? chapter.id}</span>
                <span className="drawer-chapter-title">{L(chapter.title)}</span>
                <span className="drawer-chapter-count">{finished}/{inChapter.length}</span>
                <ChevronDown size={14} className="drawer-chevron" />
              </button>
              {expanded && <LevelTree game={game} track={chapter.track} rows={chapter.rows} byId={new Map(inChapter.map((level) => [level.id, level]))} solved={solved} all={all} current={current} compact onOpen={onOpen} needed={needed} />}
            </section>
          )
        })}
      </div>
      <NeededNote game={game} needed={needed} onOpen={onOpen} />
    </nav>
  )
}
