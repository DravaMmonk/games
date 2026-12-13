import { signalRefs, signalWords } from '../signals/text.js'
import { TextInput } from '../TextInput.jsx'
import { createContext, useContext, useState } from 'react'
import { ChevronDown, Plus, Check, X, Trash2, Shapes } from 'lucide-react'
import { signalIcons, signalStates, validSignalId } from '../../engine/play-options.js'
import { SignalArt } from '../signals/SignalArt.jsx'
import { stateWords } from '../signals/Signal.jsx'
import './signal-library.css'

export const SignalFields = createContext(null)
export const localName = (label, lang) =>
  typeof label === 'string' ? label : label?.[lang] || label?.zh || label?.en || ''
const names = {
  rain: '下雨',
  wind: '刮风',
  wet: '地湿',
  sun: '晴天',
  cloud: '云层',
  snow: '下雪',
  umbrella: '雨伞',
  door: '门',
  light: '灯泡',
  mail: '信件',
  flag: '旗帜',
  signal: '信号灯',
}

export const isProseField = (path) =>
  ['brief', 'outputLabel', 'tip', 'hint', 'hints', 'after', 'goal', 'say', 'mission', 't'].includes(
    path.filter((p) => typeof p === 'string').at(-1),
  )
export function InsertSignal({ lang, value, label, onChange }) {
  const signals = useContext(SignalFields)
  if (!signals || !Object.keys(signals).length) return null
  const read = (name) => localName(name, lang)
  const insert = (e) => {
    const key = e.currentTarget.value
    const field = e.currentTarget.closest('.df-field').querySelector('textarea')
    if (!field || !key) return
    const start = field.selectionStart,
      end = field.selectionEnd
    const ref = signalWords('{{' + key + '}}', signals, read, true)
    const next = signalRefs(field.value.slice(0, start) + ref + field.value.slice(end), signals, read)
    onChange(typeof value === 'string' ? next : { ...value, [lang]: next })
    field.focus({ preventScroll: true })
    requestAnimationFrame(() => field.setSelectionRange(start + ref.length, start + ref.length))
  }
  return (
    <label className="ds-insert" title="插入共享状态">
      <Shapes size={14} />
      插入状态
      <select value="" aria-label={'插入状态 · ' + label} onChange={insert}>
        <option value="" disabled>
          插入状态
        </option>
        {Object.entries(signals).map(([key, def]) => (
          <option key={key} value={key}>
            {read(def.label)} · {key}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function SignalLibrary({ value = {}, onChange, initial, lang, levels, motion, confirm }) {
  const [choice, setChoice] = useState(initial)
  const [adding, setAdding] = useState(false)
  const [newId, setId] = useState('')
  const [newName, setName] = useState('')
  const [problem, report] = useState('')
  const keys = Object.keys(value)
  const id = keys.includes(choice) ? choice : keys[0]
  const entry = id ? value[id] : undefined
  const read = (label) => localName(label, lang)
  const update = (patch) => onChange({ ...value, [id]: { ...entry, ...patch } })
  function add() {
    const key = newId.trim()
    if (!validSignalId(key)) return report('用字母开头，可加数字、短横线或下划线。')
    if (Object.hasOwn(value, key)) return report('标识已在使用。')
    if (!newName.trim()) return report('请填写显示名称。')
    onChange({ ...value, [key]: { label: { [lang]: newName.trim() }, icon: 'signal', state: 'truth' } })
    setChoice(key)
    setAdding(false)
    report('')
  }
  function drop() {
    const token = '{{' + id + '}}'
    if (levels.some((level) => JSON.stringify(level).includes(token)))
      return report('题面仍引用这个状态。请先移除引用，或直接修改名称和图标。')
    confirm({
      title: '移除「' + read(entry.label) + '」？',
      body: '引用这个输入的关卡将恢复默认显示。',
      accept: '移除',
      action: () => {
        const next = { ...value }
        delete next[id]
        onChange(next)
        report('')
      },
    })
  }
  return (
    <details className="ds-library" open={initial ? true : undefined}>
      <summary>
        <Shapes size={17} />
        状态库<span>{keys.length || ''}</span>
        <ChevronDown size={16} />
      </summary>
      <div className="ds-body">
        {adding || !entry ? (
          <>
            <div className="ds-row">
              <input
                type="text"
                placeholder="输入标识，如 Rain"
                aria-label="输入标识"
                autoCapitalize="none"
                autoCorrect="off"
                value={newId}
                onChange={(e) => setId(e.target.value)}
              />
              <input
                type="text"
                aria-label="新状态名称"
                placeholder="显示名称"
                value={newName}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="ds-row">
              {entry && (
                <button
                  type="button"
                  onClick={() => {
                    setAdding(false)
                    report('')
                  }}
                >
                  <X size={16} />
                  取消
                </button>
              )}
              <button type="button" onClick={add}>
                <Check size={16} />
                添加状态
              </button>
            </div>
            <small>标识与关卡输入同名。更换显示名称不会改变接线。</small>
          </>
        ) : (
          <>
            <div className="ds-row">
              <select
                aria-label="选择共享状态"
                value={id}
                onChange={(e) => {
                  setChoice(e.target.value)
                  report('')
                }}
              >
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {read(value[k].label)} · {k}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label="新增共享状态"
                title="新增共享状态"
                onClick={() => {
                  setAdding(true)
                  setId('')
                  setName('')
                  report('')
                }}
              >
                <Plus size={18} />
              </button>
              <button type="button" aria-label="移除共享状态" title="移除共享状态" onClick={drop}>
                <Trash2 size={17} />
              </button>
            </div>
            <div className="ds-preview" data-motion={motion}>
              {[1, 0].map((v) => (
                <div key={v}>
                  <SignalArt
                    icon={entry.icon}
                    size={35}
                    active={Boolean(v)}
                    still={motion === 'off' || motion === 'reduced'}
                  />
                  <span>
                    {read(entry.label)}
                    <b>{read(stateWords[entry.state][v])}</b>
                  </span>
                </div>
              ))}
            </div>
            <div className="ds-row">
              <label>
                名称
                <TextInput
                  type="text"
                  aria-label="共享状态名称"
                  value={typeof entry.label === 'string' ? entry.label : (entry.label?.[lang] ?? '')}
                  placeholder={read(entry.label)}
                  onChange={(e) =>
                    update({
                      label: { ...(typeof entry.label === 'string' ? {} : entry.label), [lang]: e.target.value },
                    })
                  }
                />
              </label>
              <label>
                状态类型
                <select aria-label="状态类型" value={entry.state} onChange={(e) => update({ state: e.target.value })}>
                  {signalStates.map((state) => (
                    <option key={state} value={state}>
                      {read(stateWords[state][1])} / {read(stateWords[state][0])}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ds-art" role="group" aria-label="状态图标">
              {signalIcons.map((icon) => (
                <button
                  type="button"
                  key={icon}
                  title={names[icon]}
                  aria-label={names[icon]}
                  aria-pressed={entry.icon === icon}
                  onClick={() => update({ icon })}
                >
                  <SignalArt icon={icon} size={28} active still />
                </button>
              ))}
            </div>
            <small>修改会同步到所有引用它的关卡。题面中用「插入状态」引用。</small>
          </>
        )}
        {problem && <small role="alert">{problem}</small>}
      </div>
    </details>
  )
}
