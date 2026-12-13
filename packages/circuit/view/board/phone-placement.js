import { chipSize, phoneLayout, phonePoint } from '../../core/board/phone-field.js'
import { TILE_HEIGHT } from '../../core/board/slot-metrics.js'

// A proof frame owns a field of its own. Measure inside out so the parent
// always includes the full height of every frame, even after reflow.
const layouts = new WeakMap()
const fields = root => [...root.querySelectorAll('[data-phone-field]')]
const regionOf = field => field.dataset.region || null
const writePx = (el, key, value) => {
  const css = value + 'px'
  if (el.style[key] !== css) el.style[key] = css
}

export function syncPhoneFields(board, graph) {
  const nodes = new Map(graph.nodes.map(n => [n.id, n]))
  for (const field of fields(board).reverse()) {
    const { width } = field.getBoundingClientRect()
    if (!width) continue
    const cols = Number(field.dataset.cols)
    const items = []
    for (const el of field.children) {
      const header = el.classList.contains('pb-block-head')
      if (!header && !el.classList.contains('pb-cell')) continue
      const id = header ? el : el.querySelector(':scope > [data-part]').dataset.part
      const size = el.getBoundingClientRect()
      items.push({
        id, el, header, w: Math.min(size.width, width), h: size.height,
        slot: header ? Number(el.dataset.pickRow) * cols : Number(el.dataset.slot),
        span: header ? cols : Number(el.style.getPropertyValue('--piece-span')) || 1,
        phone: nodes.get(id)?.phone,
      })
    }
    items.sort((a,b) => a.slot - b.slot || Number(b.header) - Number(a.header))
    let extra = 0
    for (const item of items) {
      item.slot += extra
      if (item.header) extra += cols
    }
    const spare = Math.max(TILE_HEIGHT, Number(field.dataset.spare) || 0)
    const layout = phoneLayout(items, width, cols, spare)
    layouts.set(field, layout)
    for (const { id, el } of items) {
      const box = layout.boxes.get(id)
      writePx(el, 'left', box.x - box.w / 2)
      writePx(el, 'top', box.y - box.h / 2)
    }
    writePx(field, 'height', layout.height)
  }
}

// Freeze the visible positions when editing a legacy layout. In particular,
// filling a hole must not displace a neighbour that was added on the desktop.
export function positionPart(root, graph, id, region, point, frame = false) {
  const all = fields(root)
  const field = all.find(el => regionOf(el) === region)
  const layout = layouts.get(field)
  if (!layout) return graph
  const boxes = new Map()
  for (const el of all) {
    const local = layouts.get(el)
    if (local) for (const [key, b] of local.boxes) boxes.set(key, { ...b, width: local.width })
  }
  const box = boxes.get(id)
  // New parts have no DOM yet. Reconcile the measured footprint on mount.
  const size = box ? { ...box, w: Math.min(box.w, layout.width) } :
    { w: frame ? layout.width : chipSize(layout.width).w, h: layout.spare }
  const moved = box && layout.move(size, point, id, field.getBoundingClientRect().height)
  if (box && !moved) return
  const phone = box ? phonePoint(moved.get(id), layout.width, size.h) : layout.place(size, point, id)
  return { ...graph, nodes: graph.nodes.map(node => {
    if (node.id === id) return { ...node, phone }
    const current = boxes.get(node.id)
    if (moved?.has(node.id)) return { ...node, phone: phonePoint(moved.get(node.id), layout.width, current.h) }
    return current && !node.phone ? { ...node, phone: phonePoint(current, current.width) } : node
  }) }
}

export function startPhoneDrag(g) {
  if (g.kind !== 'part') return
  const field = g.el.closest('[data-phone-field]')
  const layout = layouts.get(field)
  const box = layout?.boxes.get(g.id)
  if (!box) return
  const rect = field.getBoundingClientRect()
  g.field = field
  g.box = box
  g.grab = { x: g.x0 - rect.left - box.x, y: g.y0 - rect.top - box.y }
}

export function constrainPhoneDrag(g, preview) {
  const field = g.field
  if (!field) return
  const r = field.getBoundingClientRect(), b = g.box
  const p = { x: g.x - r.left - g.grab.x, y: g.y - r.top - g.grab.y }
  const { point:pos, depth } = layouts.get(field).preview(g.id, p, r.height)
  g.dx = pos.x - b.x
  g.dy = pos.y - b.y
  g.point = pos
  // Nested frames grow on commit, within their parent's boundaries.
  if (preview && !regionOf(field)) writePx(field, 'height', depth)
}

export function phoneDestination(g) {
  const field = g.over?.closest('[data-phone-field]') ?? g.field
  if (!field || g.el.contains(field)) return
  const r = field.getBoundingClientRect()
  const point = field === g.field ? g.point : { x: g.x - r.left, y: g.y - r.top }
  return { region: regionOf(field), point }
}
