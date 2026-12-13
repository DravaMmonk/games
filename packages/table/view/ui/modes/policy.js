// The arrows grow by themselves: on a map whose values have settled, walk the robot to the treasure by always stepping
// to the best neighbour; then every cell shows its arrow.
import { rejectMove } from './feedback.js'
import { useMemo, useState } from 'react'
import { signal } from '../../../core/model/format.js'
import { E } from '../../../core/model/scene.js'
import { rcName } from '../../../core/model/algo.js'
import { settle, policy, tileAt } from '../../../core/model/value.js'
import { robotOf } from '../../../core/model/robots.js'
import { T, tr } from '../../../core/lang.js'
import { boardDrawing } from '../scene.js'
import { buzz, useVerdict, L as text } from 'kernel/view'

const LABEL = { gold: T("宝藏"), trap: T("陷阱") }

export default function usePolicy({ level, solve, fail, toast }) {
  const L = level.source
  const t = L.map
  const table = useMemo(() => settle(t), [t])
  const [walks, setWalks] = useState([])
  const k = walks.length
  const [path, setPath] = useState(() => [L.starts[0].join()])
  const [msg, setMsg] = useState(null) // { cls, body() }
  const done = k === L.starts.length
  const verdict = useVerdict({ hints: L.hints, solve, fail })
  const val = (id) => table.get(id)
  const near = (id) => {
    const [r, c] = id.split(',').map(Number)
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, x]) => y >= 0 && x >= 0 && y < t.R && x < t.C && tileAt(t, y, x) !== 'wall').map((p) => p.join())
  }
  const here = path.at(-1)
  const best = (id) => Math.max(...near(id).map(val))

  const onCell = (id) => {
    if (done || !near(here).includes(id)) return
    if (val(id) < best(here)) {
      const v = val(id), top = best(here)
      setMsg({ cls: 'bad', body: () => tr("{value}的价值是 <b>{value2}</b>，可旁边还有 <b>{value3}</b> 的格子。走那一格离宝藏更近。", {value: rcName(id), value2: signal(v), value3: signal(top)}) })
      rejectMove()
      return
    }
    buzz(8)
    if (tileAt(t, ...id.split(',').map(Number)) !== 'gold') {
      setPath([...path, id])
      setMsg(null)
      return
    }
    const reached = [...path, id]
    const completed = [...walks, reached]
    const next = completed.length
    setWalks(completed)
    if (next < L.starts.length) {
      const n = path.length
      setMsg({ cls: 'good', body: () => tr("到了，走了 {n} 步。换一个起点。", {n}) })
      setPath([L.starts[next].join()])
      return
    }
    setPath(reached)
    setMsg({ cls: 'good', body: () => tr("三个起点都走到了宝藏。") })
  }

  const on = new Set(path), opts = done ? [] : near(here), cells = []
  for (let r = 0; r < t.R; r++) for (let c = 0; c < t.C; c++) {
    const id = `${r},${c}`, kind = tileAt(t, r, c)
    cells.push({ id, x: c * 64, y: r * 64, w: 56, h: 56, value: kind === 'wall' ? '' : signal(val(id)), label: LABEL[kind] || '', cls: [kind === 'wall' ? 'rock' : kind === 'floor' ? 'lit' : kind, on.has(id) ? 'path' : '', opts.includes(id) ? 'pred' : ''].filter(Boolean).join(' '), tap: opts.includes(id), aria: rcName(id) })
  }
  const edges = []
  for (let q = 0; q + 1 < path.length; q++) edges.push(E(path[q], path[q + 1], 'good'))
  if (done) policy(t, table).forEach(([a, b]) => edges.push(E(a, b, 'sel')))
  const scene = { cells, edges, robot: done ? null : here, look: robotOf('scout').look }
  const at = Math.min(k + 1, L.starts.length)
  return {
    drawing: boardDrawing(scene, { label: tr("棋盘"), minScale: 0.7, maxScale: 1.15 }, onCell),
    note: done ? tr("每一格都长出了一根箭头：指向四个邻居里价值最大的那一格。从任何一格出发，顺着箭头走，都能到宝藏。") : tr("起点 {k} / {length}：点一个虚线框的邻居，让机器人走过去。", {k: k + 1, length: L.starts.length}),
    cards: [{
      title: tr("怎么走"),
      badge: tr("起点 {at} / {length}", {at, length: L.starts.length}),
      body: tr("每一格的数，是站在这里有多好：离宝藏越近越大，每远一步打个九折。机器人每一步都走到<b>四个邻居里数最大</b>的那一格。"),
      feedback: msg,
    }],
    dock: {
      goal: {
        ready: done,
        onPass: () => verdict.pass({ walks }),
        onMiss: () => toast(text({ zh: '从每个起点走到宝藏。', en: 'Reach the treasure from every start.' })),
      },
      meta: done ? tr("全部走到了") : tr("已经走了 <b>{value}</b> 步", {value: path.length - 1}),
      secondary: done ? null : { label: tr("这个起点重走"), icon: 'reset', onClick: () => { setPath([L.starts[k].join()]); setMsg(null) } },
    },
  }
}
