import Workshop from './Workshop.jsx'
import PackagePrompt, { nameCheck, savePersonal } from './PackagePrompt.jsx'
import { useMemo } from 'react'
import { partsFor, packedView } from 'circuit/view'
import { runtimeOf, workshopView, openWorkshopPart, workshopWiring } from "../core/workshop-view.js"
import { boardFits, splitSource, trayMembers } from 'circuit'
import { captureWorkshop, publishWorkshop, trayKey, trayTypes, workshopAvailable, workshopEntries, workshopIdentity } from "../core/workshop.js"
import { L } from "kernel/view"
import { tr } from 'kernel/words'

import { useWorkshop } from "./useWorkshop.js"
import { useToast } from 'kernel/view'

/** Project the independent player library onto the current task and its board rules. */
export function useCircuitWorkshop({ screen, course, base, cards, portLabels, defined, defaults, settings, ready, traySource }) {
  const { game, level: entry, flags, workshop: profile } = screen
  const level = entry.source
  const definition = base.defined ?? defined
  const { library, update } = useWorkshop()
  const [showNotice, notice] = useToast()
  const offers = useMemo(() => base.offerIn(level, flags), [base, level, flags])
  const has = useMemo(() => base.holdsIn(level, flags), [base, level, flags])
  const identity = (type) => workshopIdentity(game.partDefs, type)
  const runtime = runtimeOf(level, base)
  const controls = (type, params) => settings?.({ type, params }, { task: level }) ?? []
  const taskConstraints = (type, params) => controls(type, params)
    .every(({ key, options }) => !Object.hasOwn(params, key) || options.some(([value]) => Object.is(value, params[key])))
  const offeredTypes = new Set(offers.types)
  const available = (part) => Boolean(profile && workshopAvailable(part, {
    identity, types: offeredTypes, has, controls, allows: taskConstraints, resolve: runtime,
  }))
  const workshop = workshopView(base, library, available, runtime)
  const { known, view: circuit, resolve } = workshop
  const parts = partsFor(level, circuit, { cards, portLabels, defined, traySource })
  const packed = packedView(course, { cards, portLabels, defined, traySource }, (node, at) => {
    const opened = openWorkshopPart(node, at, workshop)
    return opened && { ...opened, parts: workshopWiring(at.parts, opened.workshop.resolve.definition(node.type).labels) }
  })
  const personal = workshopEntries(library).filter((part) => available(part)
    && !(part.tray && JSON.parse(part.tray)[0] === game.id && offers.types.includes(part.rewardType)))
  const pickedTrays = game.course?.tray(level) ?? []
  const main = new Set((pickedTrays.length ? pickedTrays : ['']).flatMap((tray) => library.featured[trayKey(game.id, tray)] ?? []))
  const palette = [...offers.shown, ...personal.filter(({ id }) => main.has(id)).map(({ id }) => id)]
  const folded = [...offers.folded, ...personal.filter(({ id }) => !main.has(id)).map(({ id }) => id)]
  const types = [...offers.types, ...personal.map(({ id }) => id)]
  const held = new Set(types)
  const hasPersonal = (graph) => graph.nodes.some((node) => Object.hasOwn(library.parts, node.type))
  const hold = (graph, before, projected = parts) => ready ? ready(graph, level, projected, before) : graph
  function openForCapture(node, at) {
    const opened = packed.open(node, at)
    return opened && { ...opened, open: (part) => openForCapture(part, opened) }
  }
  const capture = (graph, details) => {
    // Random bytes are available on local-network HTTP, where randomUUID requires a secure context.
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
    return captureWorkshop(graph, {
      scope: `user_${id}`,
      open: (node) => openForCapture(node, { level, circuit: graph, parts }),
      needsSnapshot: (type) => Boolean(game.partDefs?.parts?.[type]?.inside),
      ...details, parts: details.parts ?? parts, resolve: runtime, identity,
      defaults: (type) => definition?.of(type) ? definition.defaults(type) : defaults?.(type),
      book: library,
    })
  }
  const put = (part, lineage, rank, replaces) => update((current) => publishWorkshop(current, part, {
    id: part.id, lineage, rank, replaces,
  }))
  const tray = pickedTrays.find(name => profile?.trays?.[name]?.workshop !== false) ?? ''
  const slot = trayKey(game.id, tray)
  const packaging = profile && !screen.workshopOnly && (!pickedTrays.length || tray) ? {
    resolve, notify: showNotice,
    owned: type => {
      const part = library.parts[type]
      return part && !part.lineage ? part : null
    },
    allowed: type => held.has(type) || (known(type) && Object.hasOwn(library.parts, type)) || base.board.isFixed(type),
    prompt({ plan, close, finish }) {
      const scope = tray ? trayTypes(game.course.trays, tray) : offeredTypes
      const taken = nameCheck(game, slot, scope, offers.types.map(type => parts.label({ type, params: {} })))
      const pins = Object.fromEntries(['inputs', 'outputs'].map(side => [side, plan[side].map(pin => {
        const [id, key] = splitSource(pin.ref)
        const node = plan.original.nodes.find(item => item.id === id)
        const title = String(L(parts.label(node)))
        const port = key && parts.outputs(node)?.find(item => item.key === key)
        return { name: pin.name, hint: port ? title + ' · ' + L(port.label || key) : title }
      })]))
      const save = (details, featured) => {
        let problem
        const part = capture(plan.circuit, {
          ...details, tray: slot, parts: workshopWiring(parts),
          order: plan.inputs.map(pin => pin.node.id), why: reason => { problem = reason },
        })
        if (!part) return captureProblem(problem)
        // The virtual terminals do not have domain types. Keep the actual boundary signals.
        const signals = pins => Object.fromEntries(pins.filter(pin => pin.signal != null).map(pin => [pin.name, pin.signal]))
        Object.assign(part, {
          labels: details.labels, anchor: plan.anchor, origin: { game: game.id, task: entry.key },
          inputSignals: signals(plan.inputs), outputSignals: signals(plan.outputs),
        })
        if (!available(part)) return tr('本关不允许复用选区里的元件或设置。')
        const projected = workshopView(base, publishWorkshop(library, part, { id: part.id }), available, runtime)
        const nextParts = partsFor(level, projected.view, { cards, portLabels, defined, traySource })
        const next = plan.collapse(part.id)
        if (!boardFits(next, nextParts, () => true)) return tr('封装后会形成回路或不兼容的接线，请调整选区。')
        const issue = savePersonal(update, taken, slot, part, featured)
        if (issue) return issue
        finish(next, nextParts)
        showNotice(tr('已收藏「{name}」，可在元件工坊配置。', { name: part.name }))
        return null
      }
      return <PackagePrompt pins={pins} featured onClose={close} onSave={save} />
    },
  } : null
  const publish = (graph) => {
    if (!profile) return
    const lineage = (type) => JSON.stringify([game.id, type])
    for (const { part: type, variant } of profile.publications[entry.key] ?? []) {
      const part = game.partDefs.parts[type]
      const listed = Object.entries(game.course?.trays ?? {}).find(([, entries]) => trayMembers(entries).includes(type))?.[0]
      const tray = trayKey(game.id, listed ?? pickedTrays[0] ?? '')
      let why = null
      const reward = capture(graph, { name: L(part.name), description: L(part.desc), tray, rewardType: type, why: (problem) => { why = problem } })
      const rank = part.inside.findIndex(({ id }) => id === variant)
      const replaced = (profile.replaces[type] ?? []).map(lineage)
      // Say why, so a pass that cannot be kept can be traced: what on the board stopped it, or the browser's storage.
      if (!reward) showNotice(`${tr("这次通关未能写入工坊")}：${captureProblem(why)}`)
      else if (!put(reward, lineage(type), rank, replaced)) showNotice(tr("这次通关未能写入工坊：浏览器存储已满或不可用。"))
    }
  }
  return { offers, has, known, circuit, resolve, parts, packed, palette, folded, types, held, hasPersonal,
    hold, publish, library, notice, packaging,
    render: screen.workshopOnly ? ({ board, cards, defined, tileSettings, phoneRegionLabel }) =>
      <Workshop screen={screen} tray={screen.workshopTray} board={board} parts={parts} packed={packed} cards={cards}
        defined={defined} defaults={defaults} types={offers.types} library={library} tileSettings={tileSettings}
        phoneRegionLabel={phoneRegionLabel} available={available} capture={capture} update={update} /> : null,
  }
}

/** What stopped a board being kept as a part (captureWorkshop's `why`), in a sentence. */
function captureProblem(why) {
  const at = why?.node ? `「${why.node}」` : ''
  return {
    loop: tr("元件{at}在自己里面。", {at}),
    closed: tr("打不开元件{at}的电路。", {at}),
    ports: tr("元件{at}里的电路和它的接口对不上。", {at}),
    unknown: tr("这款游戏没有元件{at}。", {at}),
    unwired: tr("有输出没有接上。"),
  }[why?.reason] ?? tr("原因不明。")
}
