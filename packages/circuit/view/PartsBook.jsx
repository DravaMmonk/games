import { PartArt, Markup } from 'kernel/view'
import { T as catalogText } from 'kernel/words'
import { punctuation } from 'kernel'
import { createElement, useEffect, useState } from 'react'
import { FormulaText, L, sideOf } from "kernel/view"
import { tr } from 'kernel/words'

import { Lock } from 'lucide-react'
import { Library, libraryStore as store, useSeen } from 'kernel/view'
import { editorFor } from "./parts/previews.js"

// The components box (元件箱), laid out like the encyclopedia: every part the game has, in the order it is earned,
// each with what it does and a bench to try it on. A game's `parts` brings
// { all: [{ key, part?, name, desc?, icon?, family?, rules? }], preview?(part, { progress }) → { sample?, experiment?, inside? },
//   filters?(progress) → [{ key, name, icon?, lock?, keys }] }: a part's article shows the detail its editor draws
// (parts/previews.js, by its part of parts.json); the circuit editor draws the supplied example,
// simulation or built board on desktop and phone. A filter narrows the box to `keys` (a Set), such as the parts one robot can use; `icon` is SVG markup
// for a 32 × 32 box, and `lock` the label of the level that opens it (null once open). The level that earns a part is the
// one whose `unlocks` lists its key, or for a primitive the first level that brings it in (`at`). `rules` lists what a
// part gives as rules ([{ text, form? }], a game whose parts are rules), in a list of their own; a row with a `form`
// shows once the part's text has that form (revisions' `forms`).

/** Which parts are earned and which are new, for the components box and its button. */
export function useParts(game, progress) {
  const { seen, markSeen } = useSeen(`${game.id}.parts.seen`)
  const earned = new Set(game.parts?.earned(progress) ?? [])
  // A part's text uses the player's unlocked stage.
  const all = (game.parts?.all ?? []).map((part) => game.textFor(part, progress))
  const unread = all.filter((part) => earned.has(part.key) && !seen.has(part.key))
  const filters = game.parts?.filters?.(progress) ?? []
  return { all, earned, seen, markSeen, unread, filters, progress }
}

/** The level that earns a part: the one that unlocks it, or for a primitive the first that brings it in. */
export const levelOf = (game, part) => game.levels.find((level) => level.unlocks?.includes(part.key) || part.at?.includes(level.id))

export default function PartsBook({ game, box, phone, start, onClose }) {
  const { all: every, earned, seen, markSeen, filters } = box
  const lastKey = `${game.id}.parts.last`
  const filterKey = `${game.id}.parts.filter`
  // Opened at a part (a reference in a text): no filter that would hide it.
  const [filter, setFilter] = useState(() => (start ? null : filters.find((f) => f.key === store.read(filterKey, null) && !f.lock)?.key ?? null))
  const narrow = filters.find((f) => f.key === filter)
  const all = narrow ? every.filter((part) => narrow.keys.has(part.key)) : every
  const pickFilter = (key) => {
    setFilter(key)
    store.write(filterKey, key)
  }
  const initial = (last) => {
    const open = all.filter((part) => earned.has(part.key))
    return (open.find((part) => !seen.has(part.key)) ?? open.find((part) => part.key === last) ?? open[0])?.key ?? null
  }
  // Opening a part reference from another panel selects that part directly.
  useEffect(() => {
    if (start) setFilter(null)
  }, [start])

  const chip = (part, size) => (part.part || part.icon) && <i className="family-chip" data-family={part.family}>
    {part.part ? <PartArt part={part.part} size={size} /> : createElement(part.icon, { size, strokeWidth: 1.7 })}
  </i>
  // One group per chapter, headed as on the map, each in the order its parts are earned.
  const order = (part) => game.levels.indexOf(levelOf(game, part))
  const heading = (chapter) => {
    const kicker = (lang) => (chapter.kicker ? chapter.kicker[lang] ?? chapter.kicker : lang === 'zh' ? `第 ${chapter.number ?? chapter.id} 章` : `Chapter ${chapter.number ?? chapter.id}`)
    return { zh: `${kicker('zh')} · ${sideOf(chapter.title, 'zh')}`, en: `${kicker('en')} · ${sideOf(chapter.title, 'en')}` }
  }
  const listItem = (part) => {
    const level = levelOf(game, part)
    return { id: part.key, title: part.name, lead: chip(part, 22), open: earned.has(part.key), unread: !seen.has(part.key), lock: level ? game.levelLabel(level) : null }
  }
  const groups = game.chapters.map((chapter) => ({
    id: String(chapter.id),
    title: heading(chapter),
    items: all.filter((part) => levelOf(game, part)?.chapter === chapter.id).sort((a, b) => order(a) - order(b)).map(listItem),
  })).filter((group) => group.items.length)
  const placed = new Set(groups.flatMap(({ items }) => items.map(({ id }) => id)))
  const unplaced = all.filter(({ key }) => !placed.has(key))
  if (unplaced.length) groups.push({ id: 'unplaced', items: unplaced.map(listItem) })

  const article = (key, back) => {
    const part = all.find((p) => p.key === key)
    const level = levelOf(game, part)
    // What the part's editor draws of it (parts/previews.js): a part of parts.json by its own editor.
    const definition = { type: part.part, ...game.partDefs?.parts?.[part.part] }
    const demo = editorFor(definition).preview(definition, { game, scene: 'detail', entry: part, phone, progress: box.progress })
    // A rule a shape gives shows once the part has that shape.
    const rulesOpen = !part.rulesAt || box.progress.all || box.progress.solved.includes(part.rulesAt)
    const rules = rulesOpen ? (part.rules ?? []).filter((r) => !r.form || part.forms?.includes(r.form)) : []
    const settings = game.parts?.settings?.(part, box.progress, narrow?.key) ?? []
    return (
      <article className="wiki-article parts-article" key={key} data-family={part.family}>
        {back}
        {level && <span className="panel-label">{tr("第 {value} 关 · {value2}", {value: game.levelLabel(level), value2: L(level.title)})}</span>}
        <h2>{chip(part, 33)}<Markup text={part.name} /></h2>
        {part.desc && <p><Markup text={part.desc} /></p>}
        {rules.length > 0 && (
          <section className="parts-rules">
            <h3>{tr("给出的规则")}</h3>
            <ul className="parts-rule-list">
              {rules.map((r) => <li key={r.text}><FormulaText text={r.text} /></li>)}
            </ul>
          </section>
        )}
        {settings.length > 0 && (
          <section className="parts-rules">
            <h3>{tr("已解锁的设置")}</h3>
            <div className="kit-table-scroll">
              <table><tbody>{settings.map(({ key, label, values }) => (
                <tr key={key}><td>{L(label)}</td><td>{values.map(({ value, label }) => <span className="parts-setting" key={value}>{L(label)}</span>)}</td></tr>
              ))}</tbody></table>
            </div>
          </section>
        )}
        {demo}
      </article>
    )
  }

  return (
    <Library
      title={tr('元件箱')}
      subtitle={tr("{length} / {length2} 个元件", {length: all.filter((part) => earned.has(part.key)).length, length2: all.length})}
      label={tr("元件")}
      searchLabel={tr('查找元件')}
      filters={filters.length > 0 && <Filters filters={filters} current={filter} onPick={pickFilter} />}
      groups={groups}
      initial={initial}
      lastKey={lastKey}
      markSeen={markSeen}
      article={article}
      phone={phone}
      onClose={onClose}
      start={start}
    />
  )
}

// The box narrowed to what one robot (or other filter) can use; a filter still locked shows where it opens.
function Filters({ filters, current, onPick }) {
  const chip = (key, name, icon, lock) => (
    <button key={key ?? 'all'} type="button" className="parts-filter" aria-pressed={current === key} disabled={Boolean(lock)} onClick={() => onPick(key)}
      title={lock ? tr("进行到第 {lock} 关时解锁", {lock}) : undefined}>
      {lock ? <Lock size={12} aria-hidden="true" /> : icon && <svg className="parts-filter-icon" viewBox="0 0 32 32" aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon }} />}
      <span>{lock ? punctuation("？？？") : L(name)}</span>
      {lock && <small>{lock}</small>}
    </button>
  )
  return (
    <div className="parts-filters" role="group" aria-label={tr('筛选元件')}>
      {chip(null, catalogText("全部"))}
      {filters.map((f) => chip(f.key, f.name, f.icon, f.lock))}
    </div>
  )
}
