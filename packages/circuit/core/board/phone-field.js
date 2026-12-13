import { ROW_GAP, TILE_HEIGHT } from './slot-metrics.js'

// Store a horizontal centre fraction and a top offset in CSS pixels.
// A growing picture or proof frame keeps its top anchored when it reflows.
export const validPhonePoint = p => Number.isFinite(p?.x) && p.x >= 0 && p.x <= 1 &&
  Number.isFinite(p.y) && p.y >= 0 && p.y <= 1000000

const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
export function phonePoint(p, width, h = p.h) {
  return { x: clamp(p.x / (width || 1), 0, 1), y: clamp(p.y - h / 2, 0, 1000000) }
}

export function containPart(point, { w, h }, width, height = Infinity) {
  return {
    x: clamp(point.x, w / 2, width - w / 2),
    y: clamp(point.y, h / 2, height - h / 2),
  }
}

// No snapping on an open patch. On overlap look for the closest clear edge,
// leaving room between opposed sockets for the two touch targets.
export function freePoint(point, size, width, occupied, height = Infinity) {
  const { w, h } = size
  const at = containPart(point, size, width, height)
  const boxes = occupied.map(b => {
    const dx = (b.w + w) / 2 + 8, dy = (b.h + h) / 2 + ROW_GAP
    return { left:b.x-dx, right:b.x+dx, top:b.y-dy, bottom:b.y+dy }
  })
  const fits = (x, y) => boxes.every(b => x <= b.left + .01 || x >= b.right - .01 || y <= b.top + .01 || y >= b.bottom - .01)
  if (fits(at.x, at.y)) return at
  const xs = new Set([at.x, w / 2, width - w / 2])
  const ys = new Set([at.y, h / 2])
  for (const b of boxes) {
    xs.add(b.left).add(b.right)
    ys.add(b.top).add(b.bottom)
  }
  let best, distance = Infinity
  for (const y of ys) {
    if (y < h / 2 || y > height - h / 2 || Math.abs(y-at.y) >= distance) continue
    for (const x of xs) {
      if (x < w / 2 || x > width - w / 2) continue
      const d = Math.hypot(x-at.x, y-at.y)
      if (d < distance && fits(x, y)) {
        best = { x, y }
        distance = d
      }
    }
  }
  return best
}

export function fieldHeight(boxes, spare = TILE_HEIGHT) {
  let bottom = 0
  for (const b of boxes) bottom = Math.max(bottom, b.y + b.h / 2)
  // The output bank already supplies the socket clearance. Reserve only
  // one part here, sharing that clearance until a placement extends the field.
  return bottom + spare
}

// A tray tap fills the first opening, starting at the upper left. Only the
// automatic layout uses lanes. A finger or keyboard always supplies a point.
function vacancy(boxes, size, width, columns) {
  const { w, h } = size
  const lanes = Math.max(1, Math.min(columns, Math.floor((width + 8) / (w + 8))))
  let top = 0
  const sorted = [...boxes].sort((a,b) => (a.y - a.h/2) - (b.y - b.h/2))
  for (let index = 0; index <= sorted.length;) {
    const y = top + h / 2
    const row = []
    while (index < sorted.length) {
      const b = sorted[index]
      if (b.y - b.h / 2 >= top + h + ROW_GAP - .01) break
      row.push(b)
      index++
    }
    for (let i = 0; i < lanes; i++) {
      const x = width * (i + .5) / lanes
      if (row.every(b => Math.abs(b.x - x) >= (b.w + w) / 2 + 8 - .01)) return { x, y }
    }
    top = Math.max(...row.map(b => b.y + b.h / 2 + ROW_GAP))
  }
}

export const chipSize = width => ({ w: Math.min(138, width * .355), h: 56 })

// Old saves, authored presets and parts added from the desktop have only
// logical slots. Use those for initial placement, never as drag targets.
export function phoneLayout(items, width, columns, spare = TILE_HEIGHT) {
  const rows = new Map()
  for (const item of items) {
    const row = Math.floor(item.slot / columns)
    rows.set(row, Math.max(rows.get(row) || 0, item.h))
  }
  const tops = new Map()
  let top = 0, next = 0
  for (const row of [...rows.keys()].sort((a, b) => a - b)) {
    top += (row - next) * (spare + ROW_GAP)
    tops.set(row, top)
    top += rows.get(row) + ROW_GAP
    next = row + 1
  }
  const boxes = new Map()
  for (const item of items) {
    const { id, slot, phone, span = 1, w, h } = item
    const desired = validPhonePoint(phone) ? { x: phone.x * width, y: phone.y + h / 2 } : {
      x: (slot % columns + span / 2) * width / columns,
      y: tops.get(Math.floor(slot / columns)) + h / 2,
    }
    const point = freePoint(desired, item, width, [...boxes.values()])
    boxes.set(id, { ...point, w, h })
  }
  const height = fieldHeight(boxes.values(), spare)

  // The same footprint controls the live position, the free strip below it
  // and the final drop for both measured cards and fixed-size gates.
  function preview(id, point, limit = height) {
    const box = boxes.get(id)
    const pos = containPart(point, box, width, limit)
    const depth = Math.max(height, pos.y + box.h / 2 + spare)
    return { point: pos, depth }
  }
  function place(size, point, id) {
    const occupied = []
    for (const [key, box] of boxes) if (key !== id) occupied.push(box)
    const target = point
      ? freePoint(point, size, width, occupied)
      : vacancy(occupied, size, width, columns)
    return target && phonePoint(target, width, size.h)
  }
  return { boxes, width, spare, height, preview, place }
}
