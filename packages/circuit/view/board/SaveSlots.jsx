import { useContext, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowUpFromLine } from 'lucide-react'
import { CircuitMenu, CircuitToggle, Dialog, L, Sheet, SlotsContext, useOverlay } from 'kernel/view'

import { tr } from 'kernel/words'

import BlueprintDialog from './BlueprintDialog.jsx'
import { print } from '../../core/board/text.js'

/**
 * A level's saved boards (../shell/slots.js), handed to the board's editor by the shell around a level's screen:
 * { game, level, at, list: [{ no, name }], open(no), add({ copy, imported }), rename(no, name), drop(no), take? }. Outside a level (a bench in the parts
 * box, an intro) there is none, and the editors show no switcher. `take` ({ label, use(text) }) is there while the
 * studio edits one of the level's boards in the game (../studio): a button beside the switcher hands it the board on
 * screen as blueprint text.
 */

const labelOf = (slot) => slot.name || tr('电路 {no}', { no: slot.no })

/** Changes are saved automatically. Save as and Import open separate slots. */
export default function SaveSlots({ phone = false, board = null }) {
  const slots = useContext(SlotsContext)
  const [open, setOpen] = useState(false)
  const [naming, setNaming] = useState(null) // the slot being renamed
  const [dropping, setDropping] = useState(null) // the slot asked about before it goes
  const [text, setText] = useState(null)
  const root = useRef(null)
  const opener = useRef(null)
  const close = () => {
    setText(null)
    setOpen(false)
    setNaming(null)
  }
  const menu = useOverlay(
    () => {
      if (naming === null) close()
      else setNaming(null)
    },
    {
      active: Boolean(slots) && open && !phone,
      anchor: () => root.current,
      onOutside: () => {
        // Commit an active rename before unmounting its input.
        menu.current?.querySelector('form')?.requestSubmit()
        close()
      },
    },
  )
  if (!slots) return null

  const act = (f) => () => {
    close()
    f()
  }
  const current = slots.list[slots.at]
  const label = tr('这一关存下的电路')
  const buttonLabel = labelOf(current) + ' · ' + label
  // A phone's scrollport can be shorter than the menu with the monitor open.
  // The sheet shares the keyboard geometry and keeps its place under file dialogs.
  const popup = open && (
    <div ref={menu} className="slots-menu" role="menu" aria-label={label}>
      <CircuitMenu
        menu
        L={L}
        maxLength={40}
        items={slots.list.map((slot) => ({ id: slot.no, name: labelOf(slot) }))}
        active={current.no}
        editing={naming}
        onEdit={setNaming}
        onPick={(id) => {
          close()
          slots.open(id)
        }}
        onRename={(id, name) => slots.rename(id, name)}
        onRemove={(id) => setDropping(id)}
        onSave={act(() => slots.add({ copy: true }))}
        canImport={Boolean(board?.types)}
        canExport={Boolean(board)}
        onTransfer={(mode, button) => {
          opener.current = button
          setText(mode)
        }}
      />
    </div>
  )
  const pendingDrop = slots.list.find((slot) => slot.no === dropping)
  return (
    <div
      className={`slots ${phone ? 'is-phone' : ''} ${open ? 'is-open' : ''} ${slots.take ? 'has-take' : ''}`}
      ref={root}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <CircuitToggle
        className="slots-toggle"
        name={labelOf(current)}
        aria-label={buttonLabel}
        counter={slots.list.length > 1 ? slots.at + 1 + '/' + slots.list.length : null}
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-haspopup={phone ? 'dialog' : 'menu'}
        title={buttonLabel}
      />
      {open && (phone ? <Sheet title={label} onClose={close}>{popup}</Sheet> : popup)}
      {slots.take && board && (
        <button
          type="button"
          className="slots-toggle slots-take"
          aria-label={slots.take.label}
          title={slots.take.label}
          onClick={() => slots.take.use(print(board.graph, board.parts).split('\n').slice(1).join('\n'))}
        >
          <ArrowUpFromLine size={phone ? 15 : 14} aria-hidden="true" />
          <span>{slots.take.label}</span>
        </button>
      )}
      {text && board && (
        <BlueprintDialog
          board={board}
          head={{ game: slots.game, level: slots.level }}
          name={labelOf(current)}
          mode={text}
          onImport={(imported) => {
            close()
            slots.add({ imported })
          }}
          onClose={() => {
            setText(null)
            opener.current?.focus({ preventScroll: true })
          }}
        />
      )}
      {/* On the page itself: the tools' blurred backing would otherwise hold the dialog inside it. */}
      {pendingDrop &&
        createPortal(
          <Dialog
            title={tr('删除「{value}」？', { value: labelOf(pendingDrop) })}
            lines={[tr('删除后无法撤销。这一关的其他电路不受影响。')]}
            actions={[
              [tr('取消'), () => setDropping(null)],
              [
                tr('删除'),
                () => {
                  close()
                  slots.drop(dropping)
                  setDropping(null)
                },
              ],
            ]}
            onClose={() => setDropping(null)}
          />,
          document.body,
        )}
    </div>
  )
}
