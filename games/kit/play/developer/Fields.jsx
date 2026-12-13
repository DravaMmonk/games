import { L, T, tr } from '../../shell/i18n.js'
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
  title: T('标题'), author: T('作者', {}, 'developer'), short: T('短标题'), lede: T('导语'), description: T('简介'), topic: T('主题', {}, 'developer'), art: T('插画'), icon: T('图标'),
  mission: T('任务说明'), goal: T('目标', {}, 'developer'), how: T('操作方法'), tasks: T('任务'), step: T('步骤名'), ask: T('提问'), say: T('题目'), brief: T('题面'), briefNote: T('补充说明'),
  intro: T('引言'), after: T('完成后'), hint: T('提示'), hints: T('分步提示'), hintText: T('提示文字'), debrief: T('过关总结'), body: T('正文'), t: T('文字'),
  desc: T('说明'), fig: T('配图'), label: T('名称'), caption: T('图注'), question: T('问题'), text: T('文本'), value: T('数值'), name: T('名称'),
  target: T('目标', {}, 'developer'), tests: T('测试'), hidden: T('隐藏测试'), solution: T('参考解'), expected: T('预期结果'), check: T('验证规则'), want: T('目标值'),
  cases: T('示例'), inputs: T('输入'), outputs: T('输出'), inputLabels: T('输入名称'), outputLabel: T('输出命题'), outputLabels: T('输出名称'), in: T('输入'), out: T('输出'),
  tray: T('元件托盘'), tools: T('可用元件'), parts: T('元件'), adds: T('新增元件'), unlocks: T('解锁内容'), awards: T('奖励'), award: T('奖励'),
  levels: T('关卡'), chapters: T('章节'), chapter: T('章节', {}, 'developer'), volumes: T('系列'), machine: T('机器'), encyclopedia: T('百科'), from: T('起始章节'),
  setup: T('初始设置'), scene: T('场景'), facts: T('已知条件'), world: T('环境'), words: T('词汇'), consts: T('常量'), defs: T('定义'),
  robot: T('机器人'), naive: T('初步解法'), publishes: T('发布'), sentences: T('命题'), decoys: T('干扰项'), types: T('类型', {}, 'developer'), answer: T('答案'), answers: T('答案'),
  diagnose: T('错误说明'), alsoFails: T('其他失败条件'), views: T('视图'), rows: T('行', {}, 'developer'), boards: T('电路'), boardOpt: T('电路设置'), ports: T('端口'),
  premise: T('前提'), premises: T('前提'), rule: T('规则'), rules: T('规则'), testLabel: T('测试名称'), given: T('已知条件'), budget: T('用量限制'), rounds: T('轮数'),
  panel: T('面板'), trace: T('轨迹'), start: T('起点'), end: T('终点'), cells: T('格子'), edges: T('边'), rocks: T('石块坐标'), R: T('行数'), C: T('列数'),
  id: T('标识'), kind: T('类型', {}, 'developer'), play: T('玩法', {}, 'developer'), preset: T('预设'), samples: T('样例'), constraints: T('限制条件'), requires: T('先决条件'),
  truth: T('真值表'), summary: T('通关总结'), color: T('颜色'), nodes: T('元件'), links: T('连线'), type: T('类型', {}, 'developer'), x: T('横坐标'), y: T('纵坐标'),
  license: T('许可与署名'), hero: T('封面'), dev: T('开发信息'), carries: T('沿用内容'), carry: T('继承内容'), withholds: T('暂不开放'), without: T('禁用元件'),
  opens: T('开放内容'), opensViews: T('开放视图'), gives: T('奖励'), backtrack: T('回退'), translationFrom: T('来源任务'), ruleFrom: T('来源规则'),
  slots: T('空位'), binder: T('绑定变量'), test: T('测试', {}, 'developer'), checkAll: T('检查全部'), local: T('本关可用'), declare: T('声明'),
  things: T('对象', {}, 'developer'), map: T('地图'), grid: T('网格'), dirs: T('方向'), guide: T('指引'), thing: T('对象', {}, 'developer'), explain: T('解释'), tip: T('提示'), answerAt: T('答案位置'),
  trainRate: T('学习率'), trainRates: T('学习率'), scan: T('扫描'), fail: T('失败'), onFail: T('失败反馈'), wrong: T('错误选项'), fn: T('函数'),
  inputDescriptions: T('输入说明'), formulas: T('公式'), viewsAt: T('视图'), optional: T('可选', {}, 'developer'), constraint: T('约束'), part: T('元件'), max: T('最大值'), min: T('最小值'),
  partRulesAt: T('规则解锁关卡'), power: T('开场说明'), box: T('预览框'), number: T('编号'),
  on: T('递归参数'), blocks: T('积木'), upto: T('数值上限'), datatype: T('数据类型'),
  ways: T('构造方式'), motive: T('归纳命题'), meant: T('原意'), take: T('选用规则'),
  caseGoal: T('分支目标'), symbolicWords: T('符号表'), blind: T('隐藏答案'), hideTarget: T('隐藏目标'),
  propertyWords: T('性质名称'), worlds: T('情形'), fixedPremises: T('固定前提数'), fixedConclusion: T('固定结论'),
  ruleAudit: T('检查规则'), starts: T('起点列表'), maze: T('迷宫'), img: T('图像', {}, 'developer'),
  cuts: T('切割次数'), done: T('完成反馈'), border0: T('边界补零'), noTrace: T('隐藏首个错误格'),
  remember: T('记忆项'), prob: T('概率模式'), arrows: T('方向箭头'), diag: T('对角线初值'),
  empty0: T('空区间取零'), noArm: T('禁用机械臂'), filter: T('筛选条件'), unlockToast: T('解锁提示'),
  landmarks: T('地标'), probes: T('探针'), bench: T('实验台'),
}
// Labels are display-only. The installed package schema supplies the legal
// choices and their order, including choices added by third-party packages.
const optionLabels = {
  ask: { fill: T('逐行填表'), valid: T('判断是否永真'), counter: T('找出反例'), sat: T('找出满足条件的一行') },
  answerAt: { start: T('起点'), end: T('终点') },
  scan: {
    rowTL: T('逐行，从上往下'),
    rowBR: T('逐行，从下往上'),
    colL: T('逐列，从左往右'),
    colR: T('逐列，从右往左'),
    colRB: T('逐列，从右下往上'),
    colLB: T('逐列，每列从下往上'),
    len: T('按长度，从短到长'),
  },
}
const SchemaContext = createContext(null)
const fieldLabel = (key) => (Object.hasOwn(labels, key) ? L(labels[key]) : String(key ?? tr('内容')))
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
const types = { text: T('文本'), translation: T('多语言文本'), number: T('数字'), boolean: T('开关'), list: T('列表', {}, 'developer'), object: T('对象', {}, 'developer') }
const initial = (type, lang) =>
  ({ text: '', translation: { [lang]: '' }, number: 0, boolean: false, list: [], object: {} })[type]
const singular = {
  tasks: T('任务'),
  tests: T('测试', {}, 'developer'),
  hidden: T('隐藏测试'),
  hints: T('提示'),
  intro: T('引言页'),
  levels: T('关卡', {}, 'developer'),
  inputs: T('输入'),
  outputs: T('输出'),
  solution: T('步骤'),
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
  if (!armed) return <Action name={tr('删除{name}', { name })} icon={Trash2} danger onClick={() => setArmed(true)} />
  return (
    <>
      <Action name={tr('确认删除{name}', { name })} icon={Check} danger onClick={onRemove}>
        {tr('删除')}
      </Action>
      <Action name={tr('取消删除')} icon={X} onClick={() => setArmed(false)} />
    </>
  )
}

function TypeSelect({ label, type, change }) {
  return (
    <select aria-label={label} value={type} onChange={(event) => change(event.target.value)}>
      {Object.entries(types).map(([key, text]) => (
        <option key={key} value={key}>
          {L(text)}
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
            {tr('{value} · 请选择', { value })}
          </option>
        )}
        {shape.values.map((v) => (
          <option key={v} value={v}>
            {Object.hasOwn(options, v) ? L(options[v]) : v}
          </option>
        ))}
      </select>
    )
  }
  if (value == null)
    return (
      <div className="df-controls">
        <TypeSelect type={type} label={tr('{label}类型', { label })} change={change} />
        <Action icon={Plus} name={tr('填写{label}', { label })} onClick={() => onChange(initial(type, lang))}>
          {tr('填写')}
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
    reserved.has(name) || locked(name) ? tr('这个字段名已保留') : Object.hasOwn(value, name) ? tr('字段名已存在') : ''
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
          aria-label={tr('字段名')}
          placeholder={tr('字段名')}
          autoComplete="off"
          value={key}
          onChange={(event) => setKey(event.target.value)}
        />
        <TypeSelect label={tr('字段类型')} type={type} change={change} />
      </div>
      {invalid && (
        <span className="df-danger" role="alert">
          {invalid}
        </span>
      )}
      <div className="df-controls">
        <Action name={tr('取消新增')} icon={X} onClick={close}>
          {tr('取消')}
        </Action>
        <Action
          icon={Check}
          name={tr('确认新增字段')}
          disabled={!name || !!invalid}
          onClick={() => add(name, initial(type, lang))}
        >
          {tr('新增')}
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
            {tr('完成字段管理')}
          </>
        ) : (
          <>
            <Plus size={15} />
            {tr('增删字段')}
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
          {lesson ? tr('关卡设置') : tr('玩法与测试')}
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
  const name = Object.hasOwn(singular, key) ? L(singular[key]) : key === 'hint' ? tr('提示') : tr('项')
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
            aria-label={tr('{label}操作', { label })}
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
              name={tr('上移{label}', { label })}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            />
            <Action
              icon={ArrowDown}
              name={tr('下移{label}', { label })}
              disabled={index === value.length - 1}
              onClick={() => move(index, index + 1)}
            />
            <Action icon={Copy} name={tr('复制{label}', { label })} onClick={() => insert(copyItem(value, item, key), index + 1)} />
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
                    aria-label={tr('编辑任务')}
                    value={index}
                    onChange={(e) => {
                      setTools(null)
                      doc.selectTask(Number(e.target.value))
                    }}
                  >
                    {value.map((entry, i) => (
                      <option key={entry.id} value={i}>
                        {tr('任务 {k}', { k: i + 1 }) + (entry.step ? ' · ' + summary(entry.step, lang) : '')}
                      </option>
                    ))}
                  </select>
                ) : (
                  <strong>{tr('本关任务')}</strong>
                )}
                <Action name={tr('添加任务')} icon={Plus} onClick={() => insert(copyItem(value, item, key), index + 1)} />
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
            <TypeSelect label={tr('新增项类型')} type={type} change={change} />
          )}
          <Action name={tr('添加{name}', { name })} icon={Plus} onClick={add}>
            {tr('添加{name}', { name })}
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
