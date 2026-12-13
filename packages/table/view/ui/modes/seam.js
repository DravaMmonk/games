// Cut the seam: walk the cheapest seam back up the seam table by hand, cut it, then let the machine carve more, and
// compare the carved picture with one squeezed to the same width.
import { rejectMove } from './feedback.js'
import { useEffect, useState } from 'react'
import { E } from '../../../core/model/scene.js'
import { seamTable, seamPath, shade } from '../../../core/model/picture.js'
import { tr } from '../../../core/lang.js'
import { boardDrawing } from '../scene.js'
import { sceneSVG } from '../svg.js'
import { usePlayback, L as label } from 'kernel/view'
import { buzz, useVerdict } from 'kernel/view'

const rc = (id) => id.split(',').map(Number)
/** The picture with one pixel of each row taken out, along `path` ([r, c] a row). */
const cutOut = (img, path) => {
  const by = new Map(path.map(([r, c]) => [r, c]))
  return img.map((row, r) => row.filter((_, c) => c !== by.get(r)))
}

/** A small picture with its caption. */
function pictureFigure(img, label) {
  const px = 10
  const cells = img.flatMap((row, r) => row.map((v, c) => ({ id: `${r},${c}`, x: c * px, y: r * px, w: px, h: px, rx: 0, value: '', fill: shade(v), cls: 'px' })))
  return { label, drawing: { markup: sceneSVG({ cells, edges: [] }, { pad: 2, maxScale: 1.6, label }), className: 'sg-figure' } }
}

/** Trace frames hold the next seam on the image before it is removed. */
function cutting({ img, cuts, firstSeam }, count) {
  const steps = []
  for (let k = 0; k < count && img[0].length > 2; k++) {
    const path = seamPath(img)
    steps.push({ img, cuts, path })
    img = cutOut(img, path)
    cuts++
  }
  return { steps, end: { img, cuts, firstSeam } }
}

export default function useSeam({ level, solve, fail, toast, revealBoard }) {
  const L = level.source
  const [work, setWork] = useState(() => ({ img: L.img, cuts: 0 }))
  const [handPath, setPath] = useState([])
  const [msg, setMsg] = useState(null) // { cls, body() }
  const [batch, setBatch] = useState(null)
  const verdict = useVerdict({ hints: L.hints, solve, fail })
  const playback = usePlayback({
    count: 1,
    board: batch,
    stepsOf: () => batch.steps,
    check: () => '',
    immediate: true,
    onSolve: () => {
      setWork(batch.end)
      setBatch(null)
    },
  })
  useEffect(() => {
    if (batch) playback.play()
  }, [batch])

  const framed = playback.shown(0).list.at(-1)
  const { img, cuts } = framed ?? work
  const path = framed?.path ?? handPath
  const auto = cuts > 0
  const running = batch !== null
  const W = img[0].length, H = img.length
  const { e, f } = seamTable(img)
  const top = path.length === H
  /** Squeeze the original to `w` columns by dropping evenly spaced columns, as plain resizing would. */
  const squeeze = (w) => {
    const C = L.img[0].length, keep = Array.from({ length: w }, (_, k) => Math.round((k * (C - 1)) / Math.max(1, w - 1)))
    return L.img.map((row) => keep.map((c) => row[c]))
  }
  const carve = (count) => {
    const next = cutting(work, count)
    if (!next.steps.length) return
    setBatch(next)
    revealBoard()
  }

  const onCell = (id) => {
    if (running || auto || top) return
    const [r, c] = rc(id)
    if (!path.length) {
      const min = Math.min(...f[H - 1])
      if (f[r][c] !== min) {
        const v = f[r][c]
        setMsg({ cls: 'bad', body: () => tr("这一格是 <b>{v}</b>，最底一行最小的是 <b>{min}</b>。缝要花的能量越少越好。", {v, min}) })
        rejectMove()
        return
      }
      setPath([[r, c]])
      setMsg(null)
      buzz(8)
      return
    }
    const [r0, c0] = path.at(-1), need = f[r0][c0] - e[r0][c0]
    if (f[r][c] !== need) {
      const a = f[r][c], b = e[r0][c0], cur = f[r0][c0]
      setMsg({ cls: 'bad', body: () => tr("{a} + {b} = <b>{a2}</b>，不等于当前格子的 <b>{cur}</b>。缝不是从这里来的。", {a, b, a2: a + b, cur}) })
      rejectMove()
      return
    }
    const next = [...path, [r, c]]
    setPath(next)
    setMsg(next.length === H ? { cls: 'good', body: () => tr("一直退到了顶行：这就是能量最小的那条缝。") } : null)
    buzz(8)
  }
  const cutIt = () => {
    setWork({ img: cutOut(img, path), cuts: cuts + 1, firstSeam: path })
    setPath([])
    setMsg({ cls: 'good', body: () => tr("剪掉了！图片窄了一列。") })
    buzz(15)
  }

  // The picture on top, its seam table underneath, column for column.
  const on = new Set(path.map((p) => p.join())), cells = [], sp = 40, y0 = H * sp + 34
  const now = path.at(-1)
  const opts = now && !top ? [now[1] - 1, now[1], now[1] + 1].filter((c) => c >= 0 && c < W).map((c) => `${now[0] - 1},${c}`) : !path.length && !auto ? f[H - 1].map((_, c) => `${H - 1},${c}`) : []
  img.forEach((row, r) => row.forEach((v, c) => cells.push({ id: `p${r},${c}`, x: c * sp, y: r * sp, w: sp, h: sp, rx: 0, value: '', fill: shade(v), cls: on.has(`${r},${c}`) ? 'cut' : 'px' })))
  f.forEach((row, r) => row.forEach((v, c) => {
    const id = `${r},${c}`
    cells.push({ id, x: c * sp, y: y0 + r * sp, w: sp - 4, h: sp - 4, rx: 7, value: v, corner: opts.includes(id) || (now && now.join() === id) ? `+${e[r][c]}` : '', cls: [on.has(id) ? 'path' : '', opts.includes(id) ? 'pred' : ''].filter(Boolean).join(' '), tap: opts.includes(id), aria: tr("第 {r} 行第 {c} 列", {r: r + 1, c: c + 1}) })
  }))
  const edges = []
  for (let q = 0; q + 1 < path.length; q++) edges.push(E(path[q].join(), path[q + 1].join(), 'good'))

  const note = auto
    ? cuts >= L.cuts ? tr("剪了 {cuts} 条缝，图片从 {length} 列变成了 {W} 列。", {cuts, length: L.img[0].length, W}) : tr("已经剪了 {cuts} 条缝，图片现在 {W} 列宽。", {cuts, W, value: cuts === 1 ? '' : 's'})
    : !path.length ? label({ zh: '从底行选出最小的数', en: 'Choose the smallest total in the bottom row' })
      : !top ? label({
        zh: `向上一行，找出 ? + ${e[now[0]][now[1]]} = ${f[now[0]][now[1]]}`,
        en: `One row up, find ? + ${e[now[0]][now[1]]} = ${f[now[0]][now[1]]}`,
      })
        : tr("这条缝找到了，图片上标红的就是它。点「剪掉」。")
  const goal = {
    ready: work.cuts >= L.cuts,
    onPass: () => verdict.pass(work),
    onMiss: () => toast(label({ zh: '先按目标宽度剪完图片。', en: 'Finish cutting to the target width first.' })),
  }
  const dock = running
    ? { meta: tr("剪了 <b>{cuts}</b> 条", {cuts}), go: { label: tr("跳过动画"), busy: true, onClick: playback.play } }
    : auto
      ? cuts >= L.cuts
        ? { meta: tr("剪完了") }
        : { meta: tr("剪了 <b>{cuts}</b> / {cuts2} 条", {cuts, cuts2: L.cuts}), controls: [{ key: 'one', label: tr("再剪一条"), icon: 'cut', onClick: () => carve(1) }], secondary: { label: tr("剪到够"), icon: 'skip', onClick: () => carve(L.cuts - cuts) } }
      : top
        ? { meta: tr("找到了一条缝"), secondary: { label: tr("剪掉"), icon: 'cut', onClick: cutIt } }
        : { meta: tr("已经倒推了 <b>{value}</b> 行", {value: Math.max(0, path.length - 1)}), secondary: path.length ? { label: tr("重新找"), icon: 'reset', onClick: () => { setPath([]); setMsg(null) } } : null }
  return {
    drawing: boardDrawing({ cells, edges }, { label: tr("棋盘"), maxScale: 1 }, onCell, 'sg-board seam-board'),
    // Only the selectable row needs full-size targets, even on a wide photograph.
    row: opts.map(id => {
      const [r, c] = rc(id)
      return { id, column: c + 1, value: f[r][c], label: tr("第 {r} 行第 {c} 列", {r: r + 1, c: c + 1}), pick: () => onCell(id) }
    }),
    feedback: msg,
    note,
    comparison: cuts >= L.cuts ? {
      title: tr("同样窄 {cuts} 列", {cuts}),
      figures: [
        pictureFigure(L.img, tr("原图")),
        pictureFigure(img, tr("剪缝")),
        pictureFigure(squeeze(W), tr("直接压扁")),
      ],
      caption: tr("剪缝只拿掉不起眼的背景，字母原样留着；直接压扁时，每个字母都被挤变形了。"),
    } : null,
    cards: [{
      title: tr("剪缝", {}, "seam"),
      badge: tr("{cuts} / {cuts2} 条", {cuts, cuts2: L.cuts}),
      body: auto ? tr("规则你已经会了：后面的缝交给机器去找、去剪。") : label({
        zh: '表中每格是从顶行走到这里所需的最少能量。角上的加数是这一格自己的能量。',
        en: 'Each cell shows the cheapest path from the top. The corner shows the cost of that pixel.',
      }),
    }],
    dock: running ? dock : { ...dock, goal },
  }
}
