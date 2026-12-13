import { SignalFields, localName, InsertSignal, isProseField } from './SignalLibrary.jsx'
import { signalWords, signalRefs } from '../signals/text.js'
import { TextInput, revealField } from '../TextInput.jsx'
import CircuitOptions from './CircuitOptions.jsx'
import { copyTask } from './project.js'
import { shapeAt } from '../../engine/schema.js'
import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronRight, Copy, Ellipsis, LockKeyhole, Plus, Trash2, X } from 'lucide-react'
import './fields.css'

// Unknown properties remain editable. A new gameplay package can add content
// without first registering an editor for its particular shape.
// prettier-ignore
const labels = {
  title: '标题', author: '作者', short: '短标题', lede: '导语', description: '简介', topic: '主题', art: '插画', icon: '图标',
  mission: '任务说明', goal: '目标', how: '操作方法', tasks: '任务', step: '步骤名', ask: '提问', say: '题目', brief: '题面', briefNote: '补充说明',
  intro: '引言', after: '完成后', hint: '提示', hints: '分步提示', hintText: '提示文字', debrief: '过关总结', body: '正文', t: '文字',
  desc: '说明', fig: '配图', label: '名称', caption: '图注', question: '问题', text: '文本', value: '数值', name: '名称',
  target: '目标', tests: '测试', hidden: '隐藏测试', solution: '参考解', expected: '预期结果', check: '验证规则', want: '目标值',
  cases: '示例', inputs: '输入', outputs: '输出', inputLabels: '输入名称', outputLabel: '输出命题', outputLabels: '输出名称', in: '输入', out: '输出',
  tray: '元件托盘', tools: '可用元件', parts: '元件', adds: '新增元件', unlocks: '解锁内容', awards: '奖励', award: '奖励',
  levels: '关卡', chapters: '章节', chapter: '章节', volumes: '系列', machine: '机器', encyclopedia: '百科', from: '起始章节',
  setup: '初始设置', scene: '场景', facts: '已知条件', world: '环境', words: '词汇', consts: '常量', defs: '定义',
  robot: '机器人', naive: '初步解法', publishes: '发布', sentences: '命题', decoys: '干扰项', types: '类型', answer: '答案', answers: '答案',
  diagnose: '错误说明', alsoFails: '其他失败条件', views: '视图', rows: '行', boards: '电路', boardOpt: '电路设置', ports: '端口',
  premise: '前提', premises: '前提', rule: '规则', rules: '规则', testLabel: '测试名称', given: '已知条件', budget: '用量限制', rounds: '轮数',
  panel: '面板', trace: '轨迹', start: '起点', end: '终点', cells: '格子', edges: '边', rocks: '石块坐标', R: '行数', C: '列数',
  id: '标识', kind: '类型', play: '玩法', preset: '预设', samples: '样例', constraints: '限制条件', requires: '先决条件',
  truth: '真值表', summary: '通关总结', color: '颜色', nodes: '元件', links: '连线', type: '类型', x: '横坐标', y: '纵坐标',
  license: '许可与署名', hero: '封面', dev: '开发信息', carries: '沿用内容', carry: '继承内容', withholds: '暂不开放', without: '禁用元件',
  opens: '开放内容', opensViews: '开放视图', gives: '奖励', backtrack: '回退', translationFrom: '来源任务', ruleFrom: '来源规则',
  slots: '空位', binder: '绑定变量', test: '测试', checkAll: '检查全部', local: '本关可用', declare: '声明',
  things: '对象', map: '地图', grid: '网格', dirs: '方向', guide: '指引', thing: '对象', explain: '解释', tip: '提示', answerAt: '答案位置',
  trainRate: '学习率', trainRates: '学习率', scan: '扫描', fail: '失败', onFail: '失败反馈', wrong: '错误选项', fn: '函数',
  inputDescriptions: '输入说明', formulas: '公式', viewsAt: '视图', optional: '可选', constraint: '约束', part: '元件', max: '最大值', min: '最小值',
}
// Labels are display-only. The installed package schema supplies the legal
// choices and their order, including choices added by third-party packages.
const optionLabels = {
  ask: { fill: '逐行填表', valid: '判断是否永真', counter: '找出反例', sat: '找出满足条件的一行' },
  answerAt: { start: '起点', end: '终点' },
  scan: {
    rowTL: '逐行，从上往下',
    rowBR: '逐行，从下往上',
    colL: '逐列，从左往右',
    colR: '逐列，从右往左',
    colRB: '逐列，从右下往上',
    colLB: '逐列，每列从下往上',
    len: '按长度，从短到长',
  },
}
const SchemaContext = createContext(null)
const fieldLabel = (key) => (Object.hasOwn(labels, key) ? labels[key] : String(key ?? '内容'))
const priorities = [
  'title',
  'short',
  'author',
  'lede',
  'chapter',
  'mission',
  'goal',
  'how',
  'step',
  'brief',
  'say',
  'ask',
  'outputLabel',
  'target',
  'tasks',
  'hint',
  'hints',
  'intro',
  'tests',
  'expected',
  'hidden',
  'solution',
]
const priority = (key) => (priorities.includes(key) ? priorities.indexOf(key) : priorities.length)
const reserved = new Set(['__proto__', 'constructor', 'prototype', '$key'])
const locked = (key) => ['id', 'kind', 'play'].includes(key)
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const localized = (value) =>
  object(value) &&
  ('zh' in value || 'en' in value || '$key' in value) &&
  Object.entries(value).every(
    ([k, v]) => (k === '$key' || /^[a-z]{2,3}(-[a-z0-9]+)*$/i.test(k)) && typeof v === 'string',
  )
const scalar = (value) => value == null || typeof value !== 'object' || localized(value)
const startsWith = (path, prefix) => prefix.length <= path.length && prefix.every((item, index) => path[index] === item)
const replaceAt = (items, index, value) => items.map((old, i) => (i === index ? value : old))
const types = { text: '文本', translation: '多语言文本', number: '数字', boolean: '开关', list: '列表', object: '对象' }
const initial = (type, lang) =>
  ({ text: '', translation: { [lang]: '' }, number: 0, boolean: false, list: [], object: {} })[type]
const singular = {
  tasks: '任务',
  tests: '测试',
  hidden: '隐藏测试',
  hints: '提示',
  intro: '引言页',
  levels: '关卡',
  inputs: '输入',
  outputs: '输出',
  solution: '步骤',
}

function summary(value, lang) {
  if (localized(value)) return value[lang] ?? value.zh ?? value.en
  if (scalar(value)) return String(value ?? '')
  if (Array.isArray(value)) return ''
  const first =
    value.title ??
    value.step ??
    value.label ??
    value.t ??
    value.brief ??
    value.goal ??
    value.name ??
    value.play ??
    value.kind
  return first && scalar(first) ? summary(first, lang) : ''
}

function copyItem(items, item, key) {
  // Content is immutable. Later changes copy only the affected branch.
  if (typeof item?.id !== 'string') return item
  const ids = new Set(items.map((row) => row?.id))
  const stem = item.id.replace(/-copy[0-9]+$/, '') + '-copy'
  let n = 1
  while (ids.has(stem + n)) n++
  const id = stem + n
  return key === 'tasks' ? copyTask(item, id) : { ...item, id }
}

function Action({ name, icon: Icon, onClick, disabled, danger, children }) {
  return (
    <button
      type="button"
      title={name}
      aria-label={name}
      disabled={disabled}
      className={danger ? 'df-danger' : undefined}
      onClick={onClick}
    >
      <Icon size={16} aria-hidden="true" />
      {children}
    </button>
  )
}

function Remove({ name, onRemove }) {
  const [armed, setArmed] = useState(false)
  if (!armed) return <Action name={'删除' + name} icon={Trash2} danger onClick={() => setArmed(true)} />
  return (
    <>
      <Action name={'确认删除' + name} icon={Check} danger onClick={onRemove}>
        删除
      </Action>
      <Action name="取消删除" icon={X} onClick={() => setArmed(false)} />
    </>
  )
}

function TypeSelect({ label, type, change }) {
  return (
    <select aria-label={label} value={type} onChange={(event) => change(event.target.value)}>
      {Object.entries(types).map(([key, text]) => (
        <option key={key} value={key}>
          {text}
        </option>
      ))}
    </select>
  )
}

function NumberInput({ value, onChange, label }) {
  const [draft, setDraft] = useState(null)
  return (
    <input
      type="number"
      step="any"
      aria-label={label}
      value={draft ?? value}
      onChange={(event) => {
        setDraft(event.target.value)
        if (Number.isFinite(event.target.valueAsNumber)) onChange(event.target.valueAsNumber)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

function Input({ value, onChange, path, label, lang }) {
  const definitions = useContext(SignalFields)
  const signals = isProseField(path) ? definitions : null
  const read = (value) => localName(value, lang)
  const [type, change] = useState('text')
  const doc = useContext(SchemaContext)
  const shape =
    doc?.vocabulary && typeof value === 'string'
      ? shapeAt(doc.vocabulary.level, doc.value, path, { vocabulary: doc.vocabulary })
      : null
  if (shape?.type === 'oneOf' && shape.values.every((v) => typeof v === 'string')) {
    const key = path.at(-1)
    const options = Object.hasOwn(optionLabels, key) ? optionLabels[key] : {}
    return (
      <select className="df-choice" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {!shape.values.includes(value) && (
          <option value={value} disabled>
            {value} · 请选择
          </option>
        )}
        {shape.values.map((v) => (
          <option key={v} value={v}>
            {Object.hasOwn(options, v) ? options[v] : v}
          </option>
        ))}
      </select>
    )
  }
  if (value == null)
    return (
      <div className="df-controls">
        <TypeSelect type={type} label={label + '类型'} change={change} />
        <Action icon={Plus} name={'填写' + label} onClick={() => onChange(initial(type, lang))}>
          填写
        </Action>
      </div>
    )
  if (typeof value === 'boolean')
    return (
      <input
        type="checkbox"
        role="switch"
        checked={value}
        aria-label={label}
        onChange={(event) => onChange(event.target.checked)}
      />
    )
  if (typeof value === 'number') return <NumberInput {...{ value, onChange, label }} />
  const translated = localized(value)
  const text = signalWords(translated ? (value[lang] ?? '') : value, signals, read, true)
  const key = path.at(-1)
  const long =
    text.length > 50 ||
    text.includes('\n') ||
    ['t', 'body', 'brief', 'goal', 'how', 'say', 'description', 'lede', 'hint', 'after', 'ask', 'outputLabel'].includes(key)
  const props = {
    'aria-label': label,
    value: text,
    placeholder: translated && !text ? summary(value, lang === 'zh' ? 'en' : 'zh') : undefined,
    onChange: (event) => {
      const next = signalRefs(event.target.value, signals, read)
      onChange(translated ? { ...value, [lang]: next } : next)
    },
  }
  // Pick a control by field name, never by current length, to preserve IME composition.
  if (['title', 'short', 'author', 'step', 'label', 'name'].includes(key))
    return <TextInput {...props} type="text" spellCheck={translated} />
  return (
    <TextInput
      as="textarea"
      {...props}
      rows={long ? Math.min(7, Math.max(2, text.split('\n').length, Math.ceil(text.length / 28))) : 1}
      spellCheck={translated}
    />
  )
}

function AddField({ value, path, lang, add, close }) {
  const doc = useContext(SchemaContext)
  const [key, setKey] = useState('')
  const [type, change] = useState('text')
  const name = key.trim()
  const invalid =
    reserved.has(name) || locked(name) ? '这个字段名已保留' : Object.hasOwn(value, name) ? '字段名已存在' : ''
  const presets = value.tasks
    ? { intro: 'list', after: 'translation', short: 'translation' }
    : value.play || value.kind
      ? { brief: 'translation', intro: 'list', hint: 'translation', hints: 'list', tests: 'list', solution: 'list' }
      : {}
  if (doc?.vocabulary && shapeAt(doc.vocabulary.level, doc.value, [...path, 'outputLabel'], doc)?.type === 'text')
    presets.outputLabel = 'translation'
  return (
    <div className="df-manager">
      <div className="df-presets">
        {Object.entries(presets)
          .filter(([k]) => !Object.hasOwn(value, k))
          .map(([k, kind]) => (
            <button
              key={k}
              type="button"
              aria-pressed={key === k}
              onClick={() => {
                setKey(k)
                change(kind)
              }}
            >
              {fieldLabel(k)} · {k}
            </button>
          ))}
      </div>
      <div className="df-controls">
        <input
          aria-label="字段名"
          placeholder="字段名"
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
        />
        <TypeSelect label="字段类型" type={type} change={change} />
      </div>
      {invalid && (
        <span className="df-danger" role="alert">
          {invalid}
        </span>
      )}
      <div className="df-controls">
        <Action name="取消新增" icon={X} onClick={close}>
          取消
        </Action>
        <Action
          icon={Check}
          name="确认新增字段"
          disabled={!name || !!invalid}
          onClick={() => add(name, initial(type, lang))}
        >
          新增
        </Action>
      </div>
    </div>
  )
}

function ObjectFields({ value, path, onChange, focus, lang, root }) {
  const [editing, setEditing] = useState(false)
  const keys = Object.keys(value).filter((k) => !reserved.has(k))
  const fixed = keys.filter((k) => locked(k) && scalar(value[k]))
  const fields = keys.filter((k) => !fixed.includes(k)).sort((a, b) => priority(a) - priority(b))
  const doc = useContext(SchemaContext)
  const lesson = root && doc.lesson
  const task = doc.lesson && path.length === 2 && path[0] === 'tasks'
  const primary = new Set([
    'title',
    'step',
    'goal',
    'how',
    'brief',
    'outputLabel',
    'tip',
    'say',
    'ask',
    'hint',
    'hints',
    'mission',
    'intro',
    'after',
    'tasks',
  ])
  // Mixed levels can have different circuit defaults on each step. A single
  // board saves its switches on the level unless the step already overrides it.
  const steps = doc.value?.tasks ?? []
  const step = task ? value : steps[0]
  const circuit = (lesson || task) && doc.kinds?.[step?.play ?? step?.kind ?? doc.value.play ?? doc.value.kind]?.Screen?.assemblyOptions
  const perStep = steps.length > 1 || step?.previewCase !== undefined || step?.showTarget !== undefined
  const editCircuit = circuit && (task ? perStep : !perStep)
  const optionsAt = task ? doc.value : {}
  const defaults = {
    previewCase: optionsAt.previewCase ?? circuit?.previewCase ?? false,
    showTarget: optionsAt.showTarget ?? (!(step?.blind ?? doc.value?.blind) && (
      (step?.hideTarget ?? doc.value?.hideTarget) === false || circuit?.target === 'shown')),
  }
  const secondary = lesson || task ? fields.filter((key) => !primary.has(key)
    && !((lesson || circuit) && ['previewCase', 'showTarget', 'hideTarget'].includes(key))) : []
  const field = (k) => {
    if (lesson && k === 'tasks')
      return (
        <ListFields
          key={k}
          value={value.tasks}
          path={['tasks']}
          lang={lang}
          focus={focus}
          onChange={(tasks, index) => doc.changeTasks(tasks, index ?? doc.task)}
        />
      )
    return (
      <Field
        key={k}
        value={value[k]}
        label={fieldLabel(k)}
        path={[...path, k]}
        focus={focus}
        lang={lang}
        expand={(root && ['tasks', 'chapter', 'mission'].includes(k)) || fields.length === 1}
        controls={
          editing &&
          k !== 'tasks' && (
            <Remove
              name={fieldLabel(k)}
              onRemove={() => {
                const copy = { ...value }
                delete copy[k]
                onChange(copy)
              }}
            />
          )
        }
        onChange={(next) => onChange({ ...value, [k]: next })}
      />
    )
  }
  const options = (
    <>
      {fixed.length > 0 && (
        <div className="df-identity">
          <LockKeyhole size={13} aria-hidden="true" />
          {fixed.map((k) => (
            <span key={k} title={fieldLabel(k)}>
              {summary(value[k], lang)}
            </span>
          ))}
        </div>
      )}
      {editing && (
        <AddField
          {...{ value, path, lang }}
          close={() => setEditing(false)}
          add={(key, empty) => {
            onChange({ ...value, [key]: empty })
            setEditing(false)
          }}
        />
      )}
      <button className="df-manage" type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}>
        {editing ? (
          <>
            <Check size={15} />
            完成字段管理
          </>
        ) : (
          <>
            <Plus size={15} />
            增删字段
          </>
        )}
      </button>
    </>
  )
  if (!lesson && !task)
    return (
      <div className="df-group">
        {fields.map(field)}
        {options}
      </div>
    )
  return (
    <div className="df-group df-lesson">
      {fields.filter((k) => primary.has(k)).map(field)}
      {editCircuit && <CircuitOptions value={value} defaults={defaults} onChange={onChange} />}
      <details className="df-more" open={secondary.includes(focus[path.length]) || undefined}>
        <summary>
          <ChevronRight size={16} />
          {lesson ? '关卡设置' : '玩法与测试'}
        </summary>
        <div className="df-group">
          {secondary.map(field)}
          {options}
        </div>
      </details>
    </div>
  )
}

function ListFields({ value, path, onChange, focus, lang }) {
  const [tools, setTools] = useState(null)
  const [type, change] = useState('text')
  const doc = useContext(SchemaContext)
  const key = path.at(-1)
  const tasks = doc.lesson && key === 'tasks' && path.length === 1
  const selected = doc.task
  const name = Object.hasOwn(singular, key) ? singular[key] : key === 'hint' ? '提示' : '项'
  const [inserted, setInserted] = useState(null)
  const insert = (next, index = value.length) => {
    const copy = [...value]
    copy.splice(index, 0, next)
    onChange(copy, index)
    setTools(null)
    setInserted(index)
  }
  const add = () => {
    const sample = value.at(-1)
    if (key === 'intro' && typeof sample !== 'string') return insert({ t: { [lang]: '' } })
    if (typeof sample === 'string') return insert('')
    if (key === 'hints' || key === 'hint' || localized(sample)) return insert({ [lang]: '' })
    if (typeof sample === 'number') return insert(0)
    if (typeof sample === 'boolean') return insert(false)
    insert(sample == null ? initial(type, lang) : copyItem(value, sample, key))
  }
  const move = (from, to) => {
    setInserted(null)
    const copy = [...value]
    copy.splice(to, 0, ...copy.splice(from, 1))
    onChange(copy, to)
    setTools(to)
  }
  return (
    <div className="df-group">
      {value.map((item, index) => {
        const label = name + ' ' + (index + 1)
        if (tasks && index !== selected) return null
        const controls = (
          <button
            type="button"
            aria-label={label + '操作'}
            aria-expanded={tools === index}
            onClick={() => setTools(tools === index ? null : index)}
          >
            <Ellipsis size={18} />
          </button>
        )
        const actions = tools === index && (
          <div className="df-controls df-actions">
            <Action
              icon={ArrowUp}
              name={'上移' + label}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            />
            <Action
              icon={ArrowDown}
              name={'下移' + label}
              disabled={index === value.length - 1}
              onClick={() => move(index, index + 1)}
            />
            <Action icon={Copy} name={'复制' + label} onClick={() => insert(copyItem(value, item, key), index + 1)} />
            {(key !== 'tasks' || value.length > 1) && (
              <Remove
                name={label}
                onRemove={() => {
                  onChange(
                    value.filter((_, i) => i !== index),
                    Math.min(index, value.length - 2),
                  )
                  setTools(null)
                  setInserted(null)
                }}
              />
            )}
          </div>
        )
        if (tasks)
          return (
            <div key={item.id} className="df-group df-current-task">
              <div className="df-task-switch">
                {value.length > 1 ? (
                  <select
                    aria-label="编辑任务"
                    value={index}
                    onChange={(e) => {
                      setTools(null)
                      doc.selectTask(Number(e.target.value))
                    }}
                  >
                    {value.map((entry, i) => (
                      <option key={entry.id} value={i}>
                        {'任务 ' + (i + 1) + (entry.step ? ' · ' + summary(entry.step, lang) : '')}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>本关任务</strong>
                )}
                <Action name="添加任务" icon={Plus} onClick={() => insert(copyItem(value, item, key), index + 1)} />
                {controls}
              </div>
              {actions}
              <ObjectFields
                value={item}
                path={[...path, index]}
                focus={focus}
                lang={lang}
                onChange={(next) => onChange(replaceAt(value, index, next), index)}
              />
            </div>
          )
        return (
          <div key={item?.id ?? index} className="df-row">
            <Field
              path={[...path, index]}
              {...{ lang, focus, label }}
              value={item}
              expand={value.length === 1 && key === 'tasks'}
              inserted={inserted === index}
              onChange={(next) => onChange(replaceAt(value, index, next))}
              actions={actions}
              controls={controls}
            />
          </div>
        )
      })}
      {!tasks && (
        <div className="df-controls">
          {!value.length && !['intro', 'hint', 'hints', 'solution'].includes(key) && (
            <TypeSelect label="新增项类型" type={type} change={change} />
          )}
          <Action name={'添加' + name} icon={Plus} onClick={add}>
            添加{name}
          </Action>
        </div>
      )}
    </div>
  )
}

function Field({ value, path, focus, lang, label, onChange, controls, actions, expand = false, inserted = false }) {
  const selected = focus.length > 0 && startsWith(focus, path)
  const el = useRef(null)
  const [open, setOpen] = useState(expand || selected)
  const exact = selected && (path.length === focus.length || scalar(value))
  const preview = summary(value, lang)
  const id = useId()
  useLayoutEffect(() => {
    if (selected || inserted) setOpen(true)
    if (inserted) revealField(el.current?.querySelector('.df-heading'))
  }, [selected, inserted])
  return (
    <div ref={el} className="df-field" data-dev-path={JSON.stringify(path)} data-dev-target={exact || undefined}>
      {scalar(value) ? (
        <>
          <div className="df-heading">
            <span title={String(path.at(-1) ?? '')}>{label}</span>
            {isProseField(path) && (localized(value) || typeof value === 'string') && (
              <InsertSignal {...{ lang, value, label, onChange }} />
            )}
            {controls}
          </div>
          {actions}
          <Input {...{ value, path, lang, label, onChange }} />
        </>
      ) : (
        <>
          <div className="df-heading">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={open ? id : undefined}
              className="df-disclose"
              onClick={() => setOpen(!open)}
            >
              <ChevronRight size={16} aria-hidden="true" />
              <strong title={String(path.at(-1) ?? '')}>{label}</strong>
              {Array.isArray(value) ? (
                <span className="df-count">{value.length}</span>
              ) : (
                <span className="df-summary">{preview}</span>
              )}
            </button>
            {controls}
          </div>
          {actions}
          {open && (
            <div id={id} className="df-nested">
              {Array.isArray(value) ? (
                <ListFields {...{ value, path, lang, focus, onChange }} />
              ) : (
                <ObjectFields {...{ value, path, lang, focus, onChange }} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function Fields({
  value,
  vocabulary,
  kinds,
  onChange,
  task,
  selectTask,
  changeTasks,
  path = [],
  focus = [],
  lang = 'zh',
  root = false,
}) {
  const host = useRef(null)
  if (!Array.isArray(focus)) focus = []
  const target = JSON.stringify(focus)
  useLayoutEffect(() => {
    if (!focus.length) return
    const frame = requestAnimationFrame(() => {
      const field = host.current?.querySelector('[data-dev-target]')
      if (!field) return
      for (let parent = field.parentElement; parent && parent !== host.current; parent = parent.parentElement) {
        if (parent.tagName === 'DETAILS') parent.open = true
      }
      if (host.current.contains(document.activeElement)) return
      revealField(field)
      if (!navigator.maxTouchPoints && matchMedia('(pointer:fine)').matches)
        field.querySelector('input[type=text],textarea')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  const props = { value, onChange, path, focus, lang }
  return (
    <SchemaContext.Provider value={{ value, vocabulary, kinds, lesson: !!changeTasks, task, selectTask, changeTasks }}>
      <div className="dev-fields" ref={host}>
        {scalar(value) ? (
          <Field {...props} label={fieldLabel(path.at(-1))} />
        ) : Array.isArray(value) ? (
          <ListFields {...props} />
        ) : (
          <ObjectFields key={value.id ?? JSON.stringify(path)} {...props} root={root} />
        )}
      </div>
    </SchemaContext.Provider>
  )
}
