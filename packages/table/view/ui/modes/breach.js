import { rejectMove } from './feedback.js'
import { punctuation } from 'kernel'
// Draw two routes through a maze of a key and doors that make a counterexample: the same cell, one with the key and
// one without, a door next.
import { useState } from 'react'
import { rcName } from '../../../core/model/algo.js'
import { E } from '../../../core/model/scene.js'
import { W } from '../../../core/model/robot-scene.js'
import { tr } from '../../../core/lang.js'
import { boardDrawing } from '../scene.js'
import { buzz, useVerdict } from 'kernel/view'

const rc = (id) => id.split(',').map(Number)

export default function useBreach({ level, solve, fail, toast }) {
  const L = level.source
  const w = L.maze, kid = w.key.join(','), doors = new Set(w.doors.map((d) => d.join(',')))
  const [routes, setRoutes] = useState({ A: [], B: [] })
  const [active, setActive] = useState('A')
  const [failed, setFailed] = useState(false)
  const verdict = useVerdict({ hints: L.hints, solve, fail })
  const route = routes[active]
  const gotKey = (r) => r.includes(kid)
  const info = (r) => {
    const x = routes[r]
    return x.length ? tr("{value} 步 · 停在{value2} · {value3}", {value: x.length - 1, value2: rcName(x.at(-1)), value3: gotKey(x) ? '拿了钥匙' : '没拿钥匙', value4: x.length === 2 ? '' : 's', value5: gotKey(x) ? 'has the key' : 'no key'}) : tr("还没开始")
  }
  const setRoute = (r) => setRoutes({ ...routes, [active]: r })

  const onCell = (id) => {
    setFailed(false)
    if (!route.length) {
      if (id !== '0,0') {
        toast(tr("路线要从左上角的起点出发"))
        rejectMove()
        return
      }
      setRoute([id])
      buzz(6)
      return
    }
    const last = route.at(-1)
    if (id === last) {
      setRoute(route.slice(0, -1))
      return
    }
    const [r0, c0] = rc(last), [r, c] = rc(id)
    if (!((r === r0 && c === c0 + 1) || (r === r0 + 1 && c === c0))) {
      toast(tr("只能从路线的最后一格，往右或往下走一格"))
      rejectMove()
      return
    }
    if (doors.has(id) && !gotKey(route)) {
      toast(tr("没有钥匙，过不了这扇门"))
      rejectMove()
      return
    }
    setRoute([...route, id])
    buzz(6)
  }

  const besideDoor = id => {
    const [r, c] = rc(id)
    return doors.has(`${r},${c + 1}`) || doors.has(`${r + 1},${c}`)
  }
  const check = () => {
    const { A, B } = routes
    const end = A.at(-1)
    if (!end || end !== B.at(-1) || gotKey(A) === gotKey(B) || !besideDoor(end)) {
      setFailed(true)
      rejectMove(true)
      return
    }
    setFailed(false)
    buzz(15)
    verdict.pass({ routes })
  }

  const sp = 66, sz = 58, cells = [], edges = [], end = `${w.R - 1},${w.C - 1}`, tail = route.at(-1)
  for (let r = 0; r < w.R; r++) for (let c = 0; c < w.C; c++) {
    const id = `${r},${c}`, a = routes.A.includes(id), b = routes.B.includes(id)
    const cls = [id === kid ? 'key' : '', doors.has(id) ? 'door' : '', a && b ? 'rab' : a ? 'ra' : b ? 'rb' : '', id === tail ? 'sel' : '']
    cells.push({ id, x: c * sp, y: r * sp, w: sz, h: sz, value: a && b ? 'A B' : a ? 'A' : b ? 'B' : '', label: id === kid ? W.key : doors.has(id) ? W.door : '', corner: id === '0,0' ? W.start : id === end ? W.end : '', cls: cls.filter(Boolean).join(' '), tap: true, aria: rcName(id) })
    if (c + 1 < w.C) edges.push(E(id, `${r},${c + 1}`, 'dim'))
    if (r + 1 < w.R) edges.push(E(id, `${r + 1},${c}`, 'dim'))
  }
  routes.A.slice(1).forEach((id, q) => edges.push(E(routes.A[q], id, 'ra', 0, -4)))
  routes.B.slice(1).forEach((id, q) => edges.push(E(routes.B[q], id, 'rb', 0, 4)))

  return {
    drawing: boardDrawing({ cells, edges }, { label: tr("棋盘"), maxScale: 1.2 }, onCell),
    selector: {
        label: tr("正在画的路线"),
        items: ['A', 'B'].map((r) => ({ label: `${tr("路线")} ${r}`, className: `route-${r}`, current: active === r, select: () => setActive(r) })),
    },
    cards: [{
      title: tr("两条路线"),
      list: ['A', 'B'].map((r) => ({ text: `${r}${punctuation("：")}${info(r)}`, tone: `r${r.toLowerCase()}-line` })),
      action: { label: tr("清空路线 {active}", {active}), disabled: !route.length, run: () => { setRoute([]); setFailed(false) } },
    }, {
      title: tr("合格的反例"),
      body: [tr("1. 两条路线停在<b>同一格</b>：在计数器眼里，它们是同一个状态。"), tr("2. 一条<b>拿了钥匙</b>，一条<b>没拿</b>。"), tr("3. 从这一格往右或往下一步，<b>就是门</b>：它们的未来不同。")],
    }],
    dock: {
      meta: tr("正在画 <b>路线 {active}</b>", {active}),
      secondary: route.length ? { label: tr("撤销一步"), icon: 'undo', onClick: () => { setRoute(route.slice(0, -1)); setFailed(false) } } : null,
      go: { failed, label: tr("检验"), onClick: check },
    },
  }
}
