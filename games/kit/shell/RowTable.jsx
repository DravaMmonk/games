import { T as catalogText } from 'kernel/words'
import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { L, tr } from './i18n.js'

// A table the player fills in, row by row, the same in every game (a 填表格 level: the test cases of a declaration, …).
// On a desktop the rows are edited in place: each column that can be changed gives its editor (`edit`), a × at the row's
// end deletes it, and a small button under the table adds a blank row. On a phone the table only shows the rows, in a window of its own that scrolls sideways: each column is as wide as its text up
// to a limit (then the text wraps), and each row is tall enough to tap; and tapping one opens it in a sheet, like another editable object:
// what is changed there is changed at once, a Delete under the fields removes the row, and the sheet just closes. A
// large button under the table adds a blank row and opens it. The game gives the columns and the form's fields
// (FormFields.jsx has the shared ones).
//
//   rows            [row]                          onChange(rows)   the rows saved (absent: the table is read only)
//   columns         [{ key, label, cell(row, k), edit?(row, set, k) the in-place editor on a desktop, align?: 'start'
//                    (default centred), className?, span?(k) how many rows row k's cell spans (0: one above spans it) }]
//   phone           edit through the form
//   form(row, set, k) → the fields editing row k (set(next) replaces it)      blank() → a new row
//   max?            how many rows at most          addLabel, formTitle(k)   { zh, en } pairs or a function
//   rowClass?(k), onPick?(k) (a row picked, also when it is opened), empty? what the table says with no rows
//   fixed           the rows are set out beforehand: none added, none deleted, each only filled in
//   tip             on a phone, a line under the table saying a row opens when tapped (a default unless it says)

export default function RowTable({ rows, columns, onChange = null, form, blank, max = Infinity, addLabel, formTitle, rowClass = () => '', onPick, empty = null, phone = false, fixed = false, tip = null }) {
  const [open, setOpen] = useState(null) // the row open in the sheet
  const editable = Boolean(onChange)
  // On a desktop rows are changed in place; on a phone, in the sheet.
  const inPlace = editable && !phone
  const formOnPick = editable && !inPlace
  const selectable = Boolean(onPick) || formOnPick
  const pick = (index) => {
    onPick?.(index)
    if (formOnPick) setOpen(index)
  }
  const deleteColumn = inPlace && !fixed
  const setRow = (k, row) => onChange(rows.map((r, j) => (j === k ? row : r)))
  const add = () => {
    onChange([...rows, blank()])
    pick(rows.length)
  }
  const remove = (k) => {
    onChange(rows.filter((_, j) => j !== k))
    setOpen(null)
  }
  const cellClass = (c) => `${c.align === 'start' ? 'is-start' : ''} ${c.className ?? ''}`
  const text = (x) => L(typeof x === 'function' ? x(open) : x)
  return (
    <div className="rt">
      <div className="kit-table-scroll">
        <table className="rt-table">
          <thead>
            <tr>
              {columns.map((c) => <th key={c.key} scope="col" className={cellClass(c)}><div className="rt-cell">{c.head ?? L(c.label)}</div></th>)}
              {deleteColumn && <th className="rt-actions" scope="col" aria-label={tr("删除")} />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, k) => (
              <tr
                key={k}
                className={`rt-row ${selectable ? 'is-selectable' : ''} ${rowClass(k)}`}
                onClick={selectable ? () => pick(k) : undefined}
                tabIndex={selectable ? 0 : undefined}
                onKeyDown={(event) => {
                  if (!selectable || event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
                  event.preventDefault()
                  pick(k)
                }}
              >
                {columns.map((c) => {
                  const span = c.span?.(k) ?? 1
                  return span > 0 && <td key={c.key} rowSpan={span > 1 ? span : undefined} className={cellClass(c)}><div className="rt-cell">{c.edit && inPlace ? c.edit(row, (next) => setRow(k, next), k) : c.cell(row, k)}</div></td>
                })}
                {deleteColumn && (
                  <td className="rt-actions">
                    <button type="button" className="rt-drop" aria-label={tr("删除这一行")} onClick={(e) => { e.stopPropagation(); remove(k) }}><X size={14} /></button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && empty && <p className="rt-empty">{L(empty)}</p>}
      </div>
      {editable && !inPlace && rows.length > 0 && <p className="rt-tip">{L(tip ?? catalogText("点按任意一行即可修改。"))}</p>}
      {editable && !fixed && rows.length < max && (
        <button type="button" className="rt-add" onClick={add}>
          <Plus size={18} /> {L(addLabel)}
        </button>
      )}
      {open !== null && rows[open] && (
        <Sheet title={text(formTitle)} onClose={() => setOpen(null)}>
          <div className="rt-form">
            {form(rows[open], (row) => setRow(open, row), open)}
            {!fixed && <div className="sheet-actions"><button type="button" className="sheet-remove" onClick={() => remove(open)}><Trash2 size={15} />{tr("删除")}</button></div>}
          </div>
        </Sheet>
      )}
    </div>
  )
}
