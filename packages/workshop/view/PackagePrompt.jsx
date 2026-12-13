import { useState } from 'react'
import { Sheet, L, isPair, sideOf } from 'kernel/view'
import { tr } from 'kernel/words'
import { configureWorkshop, featureWorkshop, publishWorkshop, workshopEntries, workshopInTray } from '../core/workshop.js'

const normal = name => String(L(name) ?? '').normalize('NFKC').trim().toLowerCase()

export function nameCheck(game, slot, base, labels) {
  const catalog = game.partDefs?.parts ?? {}
  const reserved = new Set([
    ...[...base].map(type => catalog[type]?.name), ...labels,
    '输入', '输出', 'Input', 'Output',
  ].flatMap(label => isPair(label) ? ['zh', 'en'].map(lang => normal(sideOf(label, lang))) : [normal(label)]))
  return (name, book, except) => reserved.has(normal(name)) || workshopEntries(book)
    .some(part => part.id !== except && workshopInTray(part, slot, base) && normal(part.name) === normal(name))
}

// Check the latest book when writing, including changes made in a second tab.
export function savePersonal(update, taken, slot, part, pin, editing = false) {
  let problem
  const saved = update(book => {
    const { id, name } = part
    if (editing && (!book.parts[id] || book.parts[id].deleted || book.parts[id].lineage)) problem = tr('元件已移除。')
    else if (taken(name, book, editing ? id : null)) problem = tr('同一托盘已有这个名称的元件。')
    if (problem) return book
    const next = editing ? configureWorkshop(book, id, part) : publishWorkshop(book, part, { id })
    return featureWorkshop(next, slot, id, pin)
  })
  return problem || (!saved && tr('未能保存，浏览器存储不可用。'))
}

export function labelError(sides) {
  for (const labels of sides) {
    const keys = labels.map(normal)
    if (keys.some(key => !key) || new Set(keys).size !== keys.length) return tr('同一侧的端口标签必须非空且互不重复。')
    if (keys.some(key => key.includes('|') || key.startsWith('__'))) return tr('端口标签不能包含 | 或以 __ 开头。')
  }
  return null
}

// Labels are display metadata. A rename never rewrites a port key referenced by a saved circuit.
export default function PackagePrompt({ part, pins, featured, onClose, onSave, onCopy }) {
  const [error, setError] = useState(null)
  const sides = pins ? ['inputs', 'outputs'] : []
  const submit = event => {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const name = fields.get('partTitle').trim()
    const description = fields.get('description').trim()
    if (!name) return setError(tr('请输入元件名称。'))
    const labels = Object.fromEntries(sides.map(side => [side, Object.fromEntries(
      pins[side].map(({ name }, index) => [name, fields.get(side + index).trim()]),
    )]))
    const problem = labelError(Object.values(labels).map(side => Object.values(side)))
    setError(problem || onSave({ name, description, ...(pins && { labels }) }, fields.has('featured')))
  }
  return (
    <Sheet title={part ? tr('配置元件') : pins ? tr('封装选区') : tr('封装为元件')} onClose={onClose}
      initialFocus={part ? undefined : '[name="partTitle"]'}>
      <form className="ws-fields" autoComplete="off" onSubmit={submit} onChange={() => setError(null)}>
        <label>{tr('元件名称')}<input name="partTitle" autoComplete="off" required maxLength={80} defaultValue={part?.name} /></label>
        {sides.map(side => pins[side].length > 0 && <fieldset key={side} className="ws-pins">
          <legend>{side === 'inputs' ? tr('输入') : tr('输出')}</legend>
          {pins[side].map(({ name, hint }, index) => <label key={name}>
            <span title={hint}>{index + 1}{hint && ' · ' + hint}</span>
            <input name={side + index} required maxLength={24} defaultValue={part ? part.labels?.[side]?.[name] ?? name : (side === 'inputs' ? tr('输入') : tr('输出')) + (index + 1)} />
          </label>)}
        </fieldset>)}
        <label>{tr('描述')}<textarea name="description" rows={2} maxLength={320} defaultValue={part?.description} /></label>
        <label className="ws-feature"><input type="checkbox" name="featured" defaultChecked={featured} />{tr('固定在托盘主区')}</label>
        {error && <p role="alert" className="ws-notice is-fail">{error}</p>}
        <div className="ws-prompt-actions">
          {onCopy && <button type="button" className="kit-btn is-label" onClick={onCopy}>{tr('改造副本')}</button>}
          <button type="submit" className="run-go">{part ? tr('保存配置') : pins ? tr('折叠并收藏') : tr('确认封装')}</button>
        </div>
      </form>
    </Sheet>
  )
}
