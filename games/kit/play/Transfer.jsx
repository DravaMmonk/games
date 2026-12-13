import { useRef, useState } from 'react'
import { Check, ChevronDown, Copy, Download, Layers, Pencil, Save, Trash2, Upload } from 'lucide-react'
import { PlayDialog } from './Frame.jsx'
import { cue } from '../shell/sound.js'
import './transfer.css'

export function CircuitToggle({ name, counter, className, ...props }) {
  return (
    <button type="button" className={'circuit-toggle ' + className} aria-label={name} title={name} {...props}>
      <Layers size={16} aria-hidden="true" />
      <span>{name}</span>
      {counter && <small>{counter}</small>}
      <ChevronDown size={14} aria-hidden="true" />
    </button>
  )
}

// The host owns dismissal and persistence. Both menu presentations share the
// same list, inline editor and actions in the same order.
export function CircuitMenu({
  items,
  active,
  editing,
  onEdit,
  onPick,
  onRename,
  onRemove,
  onSave,
  onTransfer,
  canImport = true,
  canExport = true,
  menu = false,
  maxLength = 24,
  L,
}) {
  const [draft, write] = useState('')
  const choose = (mode) => (event) => onTransfer(mode, event.currentTarget)
  const role = menu ? 'menuitem' : undefined
  return (
    <div className="circuit-menu">
      <ul className="plan-list">
        {items.map(({ id, name, detail }) => {
          const current = active === id
          const rename = L({ zh: '重命名' + name, en: 'Rename “' + name + '”' })
          const remove = L({ zh: '删除' + name, en: 'Delete “' + name + '”' })
          return (
            <li key={id} className={'plan-row' + (current ? ' is-current' : '')}>
              {editing === id ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!draft.trim()) return
                    onRename(id, draft.trim())
                    onEdit(null)
                  }}
                >
                  <input
                    className="slots-name"
                    type="text"
                    required
                    autoFocus
                    aria-label={L({ zh: '电路名称', en: 'Circuit name' })}
                    value={draft}
                    maxLength={maxLength}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => write(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        onEdit(null)
                      }
                    }}
                  />
                  <button type="submit" disabled={!draft.trim()}>
                    {L({ zh: '保存', en: 'Save' })}
                  </button>
                  <button type="button" onClick={() => onEdit(null)}>
                    {L({ zh: '取消', en: 'Cancel' })}
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="plan-pick slots-pick"
                    role={menu ? 'menuitemradio' : undefined}
                    aria-current={!menu && current ? 'true' : undefined}
                    aria-checked={menu ? current : undefined}
                    onClick={() => onPick(id)}
                  >
                    {current ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <Layers size={16} aria-hidden="true" />
                    )}
                    <span>
                      <strong>{name}</strong>
                      {detail && <small>{detail}</small>}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="slots-icon"
                    aria-label={rename}
                    title={rename}
                    onClick={() => {
                      write(name)
                      onEdit(id)
                    }}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  {items.length > 1 && (
                    <button
                      type="button"
                      className="slots-icon is-danger"
                      aria-label={remove}
                      title={remove}
                      onClick={() => onRemove(id)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
            </li>
          )
        })}
      </ul>
      <div className="slots-add">
        <button type="button" role={role} onClick={onSave}>
          <Save size={17} aria-hidden="true" />
          {L({ zh: '另存为', en: 'Save as' })}
        </button>
        {canImport && (
          <button type="button" role={role} aria-haspopup="dialog" onClick={choose('import')}>
            <Upload size={17} aria-hidden="true" />
            {L({ zh: '导入电路', en: 'Import circuit' })}
          </button>
        )}
        {canExport && (
          <button type="button" role={role} aria-haspopup="dialog" onClick={choose('export')}>
            <Download size={17} aria-hidden="true" />
            {L({ zh: '导出电路', en: 'Export circuit' })}
          </button>
        )}
      </div>
    </div>
  )
}

const maxBytes = 2_000_000

// A codec supplies the text, filename and validation callback. The exact
// string shown here is also what gets copied and downloaded. File selection
// only stages text. Only the explicit import action may create a new slot.
export function CircuitTransfer({
  mode,
  filename,
  caption,
  initialText,
  onImport,
  close,
  L,
}) {
  const reading = mode === 'import'
  const [text, write] = useState(() => (reading ? '' : initialText()))
  const [errors, warn] = useState([])
  const [status, report] = useState('')
  const file = useRef(null)
  const area = useRef(null)
  const readingFile = useRef(0)
  const tooLarge = L({ zh: '电路文件请控制在 2 MB 内。', en: 'Use a circuit file of 2 MB or less.' })
  const fail = (errors) => {
    cue('blocked')
    warn(errors)
  }
  const edit = (value) => {
    readingFile.current++
    write(value)
    warn([])
  }
  async function open(event) {
    const picked = event.target.files?.[0]
    event.target.value = ''
    if (!picked) return
    edit('')
    const token = readingFile.current
    if (picked.size > maxBytes) return fail([tooLarge])
    try {
      const value = await picked.text()
      if (token === readingFile.current) edit(value)
    } catch {
      if (token === readingFile.current)
        fail([L({ zh: '文件读取失败，请重新选择。', en: 'Could not read this file. Choose it again.' })])
    }
  }
  function apply() {
    if (new Blob([text]).size > maxBytes) return fail([tooLarge])
    try {
      const problems = onImport(text)
      if (problems?.length) fail(problems)
    } catch (error) {
      fail([
        error instanceof SyntaxError
          ? L({
              zh: '电路文本无法解析，请检查是否复制完整。',
              en: 'Could not parse the circuit. Check that the text is complete.',
            })
          : error.message,
      ])
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      report(L({ zh: '已复制电路文本', en: 'Circuit text copied' }))
    } catch {
      area.current?.focus()
      area.current?.select()
      report(L({ zh: '请手动复制选中的电路文本', en: 'Copy the selected circuit text manually.' }))
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: filename.replace(/[\\/]/g, '-') })
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
  }
  return (
    <PlayDialog
      className="blueprint"
      title={L(reading ? { zh: '导入电路', en: 'Import circuit' } : { zh: '导出电路', en: 'Export circuit' })}
      close={close}
      closeLabel={L({ zh: '关闭', en: 'Close' })}
    >
      <div className="plan-transfer">
        <p>
          {reading
            ? L({
                zh: '导入后将新建一份电路，保留原方案。',
                en: 'Importing creates a new circuit and keeps the current one.',
              })
            : caption}
        </p>
        <textarea
          className="blueprint-text"
          ref={area}
          aria-label={L({ zh: '电路文本', en: 'Circuit text' })}
          readOnly={!reading}
          rows={6}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          dir="ltr"
          placeholder={
            reading ? L({ zh: '粘贴电路文本，或选择文件', en: 'Paste circuit text or choose a file' }) : undefined
          }
          value={text}
          onChange={(event) => edit(event.target.value)}
        />
        {errors.length > 0 && (
          <ul role="alert" className="blueprint-errors">
            {errors.slice(0, 6).map((error, i) => (
              <li key={i}>{error}</li>
            ))}
            {errors.length > 6 && (
              <li>{L({ zh: '另有 ' + (errors.length - 6) + ' 处', en: 'And ' + (errors.length - 6) + ' more' })}</li>
            )}
          </ul>
        )}
        {status && <p role="status">{status}</p>}
        <div className="transfer-buttons">
          {reading ? (
            <>
              <input
                type="file"
                hidden
                ref={file}
                accept=".txt,text/plain"
                onChange={open}
              />
              <button type="button" onClick={() => file.current?.click()}>
                <Upload size={17} aria-hidden="true" />
                {L({ zh: '选择文件', en: 'Choose file' })}
              </button>
              <button type="button" className="is-primary" disabled={!text.trim()} onClick={apply}>
                {L({ zh: '确认导入', en: 'Import' })}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="is-primary" onClick={copy}>
                <Copy size={17} aria-hidden="true" />
                {L({ zh: '复制文本', en: 'Copy text' })}
              </button>
              <button type="button" onClick={download}>
                <Download size={17} aria-hidden="true" />
                {L({ zh: '下载文件', en: 'Download file' })}
              </button>
            </>
          )}
        </div>
      </div>
    </PlayDialog>
  )
}
