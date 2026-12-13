import { useState } from 'react'
import { cue, L, useWorkspaceKeys } from 'kernel/view'
import { tr } from 'kernel/words'
import { boardFits, byId } from '../../core/board/model.js'
import { expandPackage, packableCards, planPackage } from '../../core/board/packaging.js'

/** One selection session for both surfaces. Board edits, another save slot or a run retire the session. */
export function usePackaging({ service, graph, stored, parts, locked, change }) {
  const [session, setSession] = useState(null)
  const cancel = () => setSession(null)
  if (session && (session.stored !== stored || locked || !service)) cancel()
  useWorkspaceKeys(event => {
    if (event.key === 'Escape' && session && !session.plan) cancel()
  })
  if (!service || locked) return null

  const fail = (text) => {
    cue('blocked')
    service.notify(text)
  }
  const actions = (id, clear) => {
    const node = byId(graph, id)
    if (!node) return {}
    const part = service.owned(node.type)
    return {
      begin() {
        clear()
        setSession({ stored, region: node.in ?? null, ids: [id] })
      },
      expand: part && (() => {
        const next = expandPackage(graph, node, part, service.resolve)
        if (!next || !boardFits(next, parts, service.allowed)) {
          fail(tr('本关无法展开这个元件，原接线已保留。'))
          return
        }
        clear()
        change(next)
      }),
    }
  }
  if (!session || session.stored !== stored) return { actions }
  const { ids, region, plan } = session
  const eligible = new Set(packableCards(graph, parts, region).map(node => node.id))
  const toggle = id => {
    if (!eligible.has(id)) return fail(tr('请选择同一区域内未锁定的元件。'))
    setSession({ ...session, ids: ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id] })
  }
  const confirm = () => {
    const result = planPackage(graph, parts, ids, service.resolve)
    if (result.error === 'state') return fail(tr('请把共用同一状态的元件一起封装。'))
    if (result.error === 'unwired') return fail(tr('请先接好「{name}」的输入。', { name: L(parts.label(result.node)) }))
    if (result.error === 'no-output') return fail(tr('请把选区的输出接到外部元件或关卡输出。'))
    if (result.error) return fail(tr('请选择同一区域内未锁定的元件。'))
    setSession({ ...session, plan: result })
  }
  // Intercept only board cards. A swipe can still scroll or pan, and no tap can rewire the selection.
  const target = event => event.target.closest('[data-part], [data-p], .pb-term')
  function pick(event) {
    const card = target(event)
    if (!card) return
    event.stopPropagation()
    event.preventDefault()
    const id = card.closest('[data-part]')?.dataset.part
    if (id) toggle(id)
  }
  const events = {
    'data-pack-selecting': '',
    onClickCapture: pick,
    onPointerDownCapture: event => { if (target(event)) event.stopPropagation() },
    onKeyDownCapture: event => {
      if (event.key === 'Enter' || event.key === ' ') pick(event)
    },
  }
  return {
    events, ids, cancel, confirm,
    choice: id => eligible.has(id) ? ids.includes(id) : undefined,
    all: ids.length !== eligible.size ? () => setSession({ ...session, ids: [...eligible] }) : null,
    prompt: plan && service.prompt({
      plan,
      close: () => setSession({ ...session, plan: null }),
      finish: (next, projected) => { cancel(); change(next, { projected }) },
    }),
  }
}
