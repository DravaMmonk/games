// All coordinates are local to one canvas or frame, measured at card centres.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))

export function containPart(point, { w, h }, { width, height = Infinity }) {
  return {
    x: clamp(point.x, w / 2, width - w / 2),
    y: clamp(point.y, h / 2, height - h / 2),
  }
}

function clearance(box, size, { gapX, gapY }) {
  const dx = (box.w + size.w) / 2 + gapX, dy = (box.h + size.h) / 2 + gapY
  return { left: box.x - dx, right: box.x + dx, top: box.y - dy, bottom: box.y + dy }
}

const outside = (x, y, b) => x <= b.left + .01 || x >= b.right - .01 || y <= b.top + .01 || y >= b.bottom - .01

// A nearest opening lies on a card edge, a canvas edge or their intersection.
export function freePoint(point, size, occupied, bounds) {
  const { w, h } = size
  const { width, height = Infinity } = bounds
  if (w > width || h > height) return
  const at = containPart(point, size, bounds)
  const boxes = occupied.map(b => clearance(b, size, bounds))
  const fits = (x, y) => boxes.every(b => outside(x, y, b))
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

// Reserve the drop first. Only intersecting siblings give way, and the old
// position is available to them. Never commit a partially resolved collision.
export function moveBoxes(boxes, id, size, point, bounds) {
  const others = [...boxes].filter(([key]) => key !== id)
  const fixed = others.filter(([, box]) => box.fixed).map(([, box]) => box)
  const origin = boxes.get(id)
  // An incoming card can extend a frame. Its existing contents still have
  // to fit inside the original frame when they give way.
  const landing = origin ? bounds : { ...bounds, height: Infinity }
  const target = freePoint(point, size, fixed, landing)
  if (!target) return
  const changes = new Map([[id, target]])
  const placed = [{ ...size, ...target }]
  const displaced = []
  for (const [key, box] of others) {
    if (outside(target.x, target.y, clearance(box, size, bounds))) placed.push(box)
    else displaced.push([key, box])
  }
  displaced.sort(([, a], [, b]) => b.w * b.h - a.w * a.h)
  for (const [key, box] of displaced) {
    const next = freePoint(box, box, placed, bounds)
    if (!next) {
      // A tight row may have no room on either side of the exact tap.
      // Try the vacated space first, then fit the mover beside its neighbour.
      if (origin && displaced.length === 1) {
        const rest = placed.slice(1)
        const swap = freePoint(origin, box, rest, bounds)
        const beside = swap && freePoint(point, size, [...rest, { ...box, ...swap }], bounds)
        if (beside) return new Map([[id, beside], [key, swap]])
      }
      const nearby = freePoint(point, size, others.map(([, b]) => b), landing)
      return nearby && new Map([[id, nearby]])
    }
    changes.set(key, next)
    placed.push({ ...box, ...next })
  }
  return changes
}
