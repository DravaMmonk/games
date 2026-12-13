import { T as catalogText } from 'kernel/words'
import { useMemo, useState } from 'react'
import { ArrowDownFromLine, ArrowUpFromLine, Check, CircuitBoard, Boxes, Layers, Pencil, Pin, Plus, Trash2, X } from 'lucide-react'
import { CircuitEditor as CircuitLevel, Glyph } from 'circuit/view'
import { RunDock } from 'kernel/view'

import { Popover } from 'kernel/view'

import PackagePrompt, { labelError, nameCheck, savePersonal } from './PackagePrompt.jsx'

import { boardFits } from 'circuit'
import { L } from "kernel/view"
import { tr } from 'kernel/words'

import {
  draftWorkshop, featureWorkshop, removeWorkshopPart, trayKey, trayTypes, workshopEntries, workshopInTray,
} from "../core/workshop.js"
import { sourceOf } from 'circuit'
import {
  addTerminalPort, addWorkshopTerminal, editWorkshopTerminal, flattenWorkshopTerminals, MAX_TERMINAL_PORTS, sideLabels,
  terminalPorts, terminalRole, workshopTerminalParts, WORKSHOP_INPUT, WORKSHOP_OUTPUT,
} from "../core/workshop-terminals.js"
import "./workshop.css"

const silent = { tests: [], states: [] }

function TrayPicker({ tray, trays, choices, onPick }) {
  const [anchor, setAnchor] = useState(null)
  const nameOf = (id) => id ? L(trays[id].name) : tr("元件托盘")
  const label = tr("切换托盘")
  const close = () => {
    setAnchor(null)
    anchor.focus({ preventScroll: true })
  }
  return (
    <div className="ws-tray-picker">
      <button type="button" className="ws-tray-toggle" title={`${label} · ${nameOf(tray)}`} aria-label={`${label} · ${nameOf(tray)}`}
        aria-expanded={Boolean(anchor)} aria-haspopup="dialog" onClick={(event) => anchor ? close() : setAnchor(event.currentTarget)}>
        <Layers size={17} aria-hidden="true" />
      </button>
      {anchor && <Popover anchor={anchor} title={label} onClose={close} placement="above" className="ws-tray-menu" initialFocus='[aria-pressed="true"]'>
        {[...new Set([...choices, tray])].map((id) => {
          const desc = L(trays[id]?.desc)
          return <button key={id} type="button" className="ws-tray-option" aria-pressed={id === tray} onClick={() => {
            close()
            if (id !== tray) onPick(id)
          }}>
            <span><strong>{nameOf(id)}</strong>{desc && <small>{desc}</small>}</span>
            {id === tray && <Check size={15} aria-hidden="true" />}
          </button>
        })}
      </Popover>}
    </div>
  )
}

/** One saved draft per tray, starting from the circuit task's terminal cards. */
export default function Workshop({ screen, tray = '', board, parts, packed, cards, defined, defaults, types, library, available, capture, update, tileSettings, phoneRegionLabel }) {
  const { game, phone } = screen
  const trays = game.course?.trays ?? {}
  const slot = trayKey(game.id, tray)
  const base = tray ? trayTypes(trays, tray) : new Set(types)
  const belongs = (part) => workshopInTray(part, slot, base)
  const offered = workshopEntries(library).filter((part) => belongs(part) && available(part))
  const allowed = new Set([...types.filter((type) => base.has(type)), ...offered.map(({ id }) => id)])
  const drawn = useMemo(() => workshopTerminalParts(parts), [parts])
  const isPart = (node) => terminalRole(parts, node) === 'part'
  const ends = new Set([WORKSHOP_INPUT, WORKSHOP_OUTPUT, ...board.nodes.filter((node) => !isPart(node)).map(({ type }) => type)])
  const keptPart = (type) => {
    const part = library.parts[type]
    return allowed.has(type) || Boolean(part?.deleted && belongs(part) && available(part))
  }
  const fits = (graph) => boardFits(graph, drawn, (type) => ends.has(type) || keptPart(type))
    && graph.nodes.every((node) => isPart(node) ? keptPart(node.type) : ends.has(node.type))

  const blank = useMemo(() => unlockDraft({ ...board, nodes: board.nodes.filter((node) => !isPart(node)), wires: [] }), [board, parts])
  const [scratch, setScratch] = useState(() => {
    const kept = library.drafts[slot]
    if (kept && fits(kept.graph)) return unlockDraft(kept.graph, parts, kept.names)
    return blank
  })
  const [edited, setEdited] = useState(false)
  const [configId, configure] = useState(null)
  const [copy, setCopy] = useState(null)
  const draft = copy?.graph ?? scratch
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState(null)
  const keep = (graph, { automatic } = {}) => {
    if (!automatic) setNotice(null)
    if (copy) return setCopy({ ...copy, graph })
    setScratch(graph)
    // Measuring the canvas on entry or after closing a copy must not overwrite the tray draft.
    if (automatic && !edited) return
    setEdited(graph !== blank)
    update((current) => draftWorkshop(current, slot, graph === blank ? null : { graph }))
  }

  const featured = new Set(library.featured[slot])
  const items = [...allowed].map((type) => library.parts[type]
    ? { type, label: library.parts[type].name, desc: library.parts[type].description, family: 'built', icon: CircuitBoard, packed: true }
    : cards(type))
  const own = (item) => Boolean(library.parts[item.type])
  const made = workshopEntries(library).filter((part) => belongs(part) && !part.lineage)

  const remove = (part) => {
    const saved = update((current) => removeWorkshopPart(current, part.id))
    setNotice(saved
      ? { text: tr("已删除「{name}」。", {name: part.name}) }
      : { fail: true, text: tr("未能删除，浏览器存储不可用。") })
  }

  const nameTaken = nameCheck(game, slot, base, items.filter(item => !own(item)).map(item => item.label))
  const config = made.find(part => part.id === configId)
  const pins = config && Object.fromEntries(['inputs', 'outputs'].map(side => [side, config[side].map(name => ({ name }))]))
  const saveConfig = (details, pin) => {
    const issue = savePersonal(update, nameTaken, slot, { ...details, id: configId }, pin, true)
    if (issue) return issue
    configure(null)
    setNotice({ text: tr('已保存「{name}」的配置。', { name: details.name }) })
    return null
  }
  // Redesign a copy independently; the tray draft and all published instances stay intact.
  const startCopy = () => {
    const nodes = config.graph.nodes.map(node => {
      const input = node.type === WORKSHOP_INPUT
      if (!input && !config.terminals.includes(node.type)) return { ...node, ...config.children?.[node.type]?.original }
      const name = node.params.name
      const text = config.labels?.[input ? 'inputs' : 'outputs']?.[name] ?? name
      const key = input ? null : 'in'
      return { ...node, type: input ? WORKSHOP_INPUT : WORKSHOP_OUTPUT, terminal: { text, ports: [{ key, native: key, label: text }] } }
    })
    const sinks = new Set(nodes.filter(node => node.type === WORKSHOP_OUTPUT).map(node => node.id))
    const graph = unlockDraft({ nodes, wires: config.graph.wires.map(wire => sinks.has(wire.to) ? { ...wire, port: 'in' } : wire) })
    configure(null)
    if (!fits(graph)) return setNotice({ fail: true, text: tr('当前托盘缺少副本中的元件。') })
    setNotice(null)
    setEdited(false)
    setCopy({ id: config.id, graph })
  }
  const beginPack = () => {
    const { graph, names, order, missing } = flattenWorkshopTerminals(draft, parts, (text) => String(L(text)).trim())
    if (!Object.keys(names.outputs).length || missing.length) {
      setNotice({ fail: true, text: tr("请至少放置一个输出，并接上所有输出端口。") })
      return
    }
    const wired = new Set(graph.wires.map(({ from }) => from))
    const inputs = order.filter((ref) => wired.has(ref)).map((ref) => names.inputs[ref])
    const outputs = Object.values(names.outputs)
    const problem = labelError([inputs, outputs])
    if (problem) return setNotice({ fail: true, text: problem })
    setNotice(null)
    setConfirm({ graph, names, order })
  }
  const pack = ({ name, description }, pin) => {
    const part = capture(confirm.graph, {
      name, description, tray: slot, names: confirm.names, order: confirm.order, parts: drawn,
    })
    if (!part) return tr("板上有不能封装的元件。")
    const issue = savePersonal(update, nameTaken, slot, part, pin)
    if (issue) return issue
    setConfirm(false)
    setCopy(null)
    setNotice({ text: tr("「{name}」已放入托盘。", {name: part.name}) })
    return null
  }
  const addTerminal = (role, label) => {
    keep(addWorkshopTerminal(draft, parts, role, String(L(label)), (text) => String(L(text))))
  }
  const picker = <TrayPicker tray={tray} trays={trays} choices={screen.workshopTrays} onPick={screen.onWorkshopTray} />
  const terminals = [
    { type: WORKSHOP_INPUT, label: INPUT_LABEL, icon: ArrowDownFromLine, role: 'source' },
    { type: WORKSHOP_OUTPUT, label: OUTPUT_LABEL, icon: ArrowUpFromLine, role: 'sink' },
  ]
  const shelf = made.length > 0 && (
    <section className="ws-shelf">
      <header><h2>{tr("我的元件")}</h2></header>
      <ul>
        {made.map((part) => {
          const on = featured.has(part.id)
          return (
            <li key={part.id} data-family="built">
              <i className="family-chip"><Glyph icon={CircuitBoard} size={12} /></i>
              <span title={part.description || undefined}>{part.name}</span>
              <small>{part.inputs.length} → {part.outputs.length}</small>
              <button type="button" className="ws-tool" title={tr('配置元件')} aria-label={tr('配置 {name}', { name: part.name })} onClick={() => configure(part.id)}><Pencil size={15} /></button>
              <button type="button" className={`ws-tool ${on ? 'is-on' : ''}`} aria-pressed={on} aria-label={tr("把 {name} 固定在托盘主区", {name: part.name})} title={tr("固定在托盘主区")} onClick={() => update((current) => featureWorkshop(current, slot, part.id, !on))}><Pin size={13} /></button>
              <button type="button" className="ws-tool ws-remove" aria-label={tr("删除元件 {name}", {name: part.name})} title={tr("删除元件")} onClick={() => remove(part)}><Trash2 size={13} /></button>
            </li>
          )
        })}
      </ul>
    </section>
  )
  const dock = <RunDock meta={<>
    {copy && <button type="button" className="kit-btn is-label" onClick={() => { setNotice(null); setCopy(null) }}><X size={16} />{tr('退出改造')}</button>}
    {notice && <p role="status" className={`ws-notice ${notice.fail ? 'is-fail' : ''}`}>{notice.text}</p>}
  </>}
    go={{ submit: false, label: copy ? tr('另存为新元件') : tr("封装为元件"), icon: <CircuitBoard size={16} />, attrs: { onClick: beginPack } }} />

  return (
    <>
      <CircuitLevel
        key={copy?.id ?? slot} className="ws-level"
        screen={screen} trayNames={tray ? [tray] : []} trayControl={picker}
        trayActions={terminals.map(({ role, ...item }) => ({ ...item, onPick: () => addTerminal(role, item.label) }))}
        board={{ circuit: draft, change: keep, clear: () => keep(blank), clearable: () => draft !== blank }}
        parts={drawn} defaults={defaults} defined={defined} packed={packed} run={silent}
        tileSettings={tileSettings} card={{ phoneRegionLabel }}
        monitorControl={{ label: tr("我的元件"), icon: Boxes }}
        brief={phone ? null : shelf} results={phone ? shelf : null} scope={`workshop:${slot}`}
        items={items.filter((item) => !own(item) || featured.has(item.type))} folded={items.filter((item) => own(item) && !featured.has(item.type))}
        types={[...allowed]} tabs={false} pad={dock}
        describe={(node) => library.parts[node.type]?.description ?? null}
        terminalTitle={(node) => L(terminalRole(parts, node) === 'source' ? INPUT_LABEL : OUTPUT_LABEL)}
        terminalDetail={(node, { graph, change, close }) => <TerminalFields node={node} parts={parts} graph={graph} title={drawn.label(node)} family={drawn.family?.(node)}
          change={(terminal) => change(editWorkshopTerminal(graph, parts, node.id, terminal))}
          remove={() => { change(editWorkshopTerminal(graph, parts, node.id, null)); close() }} />}
      />
      {confirm && <PackagePrompt onClose={() => setConfirm(false)} onSave={pack} />}
      {config && <PackagePrompt part={config} pins={pins} featured={featured.has(configId)}
        onClose={() => configure(null)} onSave={saveConfig} onCopy={!copy && available(config) ? startCopy : null} />}
    </>
  )
}

const INPUT_LABEL = catalogText("输入")
const OUTPUT_LABEL = catalogText("输出")

function unlockDraft(graph, parts, names) {
  return {
    ...graph, nodes: graph.nodes.map(({ locked, fixed, ...node }) => {
      if (!names || terminalRole(parts, node) === 'part' || node.terminal) return node
      const source = terminalRole(parts, node) === 'source'
      const ports = terminalPorts(parts, node).map((port) => ({
        ...port, label: (source ? names.inputs?.[sourceOf(node.id, port.key)] : names.outputs?.[node.id]) ?? port.label,
      }))
      return { ...node, terminal: { text: parts.label(node) ?? node.id, ports } }
    }),
    wires: graph.wires.map(({ locked, ...wire }) => wire),
  }
}

// A draft terminal's detail: its name, and the ports once they are named apart from it (several ports, or one called
// something else). A terminal with one port of its own name edits both as one.
function TerminalFields({ node, parts, graph, title, family, change, remove }) {
  const text = (label) => String(L(label) ?? '')
  const same = (label) => text(label).normalize('NFKC').trim().toLowerCase()
  const role = terminalRole(parts, node)
  const ports = terminalPorts(parts, node)
  const named = ports.length > 1 || text(ports[0].label).trim() !== text(title).trim()
  const others = sideLabels(graph, parts, role, node.id)
  const bad = (port) => {
    const own = same(port.label)
    return !own || own.includes('|') || own.startsWith('__')
      || [...others, ...ports.filter((item) => item !== port).map(({ label }) => label)].some((label) => same(label) === own)
  }
  const write = (next) => change({ text: title, ports, ...next })
  const add = () => write({
    ports: addTerminalPort(ports, text(title).trim() || text(ports[0].label), [...others, ...ports.map(({ label }) => label)].map(text)),
  })
  const enter = (event) => { if (event.key === 'Enter') event.currentTarget.blur() }
  return (
    <div className="ws-term" data-side={role} data-family={family}>
      <input className="ws-term-name" maxLength={named ? 80 : 24} value={text(title)} placeholder={tr("名称")} aria-label={tr("名称")}
        aria-invalid={(!named && bad(ports[0])) || undefined} onKeyDown={enter}
        onChange={(event) => write(named ? { text: event.target.value } : { text: event.target.value, ports: [{ ...ports[0], label: event.target.value }] })} />
      {named && <ul className="ws-term-ports">
        {ports.map((port, index) => <li key={port.key ?? ''}>
          <i className="ws-dot" />
          <input maxLength={24} value={text(port.label)} spellCheck={false} aria-label={tr("端口 {index}", {index: index + 1})} aria-invalid={bad(port) || undefined} onKeyDown={enter}
            onChange={(event) => write({ ports: ports.map((item) => item === port ? { ...item, label: event.target.value } : item) })} />
          {ports.length > 1 && <button type="button" className="ws-tool ws-remove" aria-label={tr("移除端口 {value}", {value: text(port.label)})} onClick={() => write({ ports: ports.filter((item) => item !== port) })}><X size={14} /></button>}
        </li>)}
      </ul>}
      <div className="ws-term-foot">
        <button type="button" className="kit-btn is-label" disabled={ports.length >= MAX_TERMINAL_PORTS} onClick={add}><Plus size={15} />{tr("端口")}</button>
        <button type="button" className="kit-btn is-label ws-remove" onClick={remove}><Trash2 size={15} />{tr("删除")}</button>
      </div>
    </div>
  )
}
