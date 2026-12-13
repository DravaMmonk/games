import { wireTarget } from '../../core/wires.js'

// Keep snapping in screen coordinates, even when zoomed. A keyed output
// (o|node#key) is distinct from every other dot on the same card.
const direction = (key) => key.startsWith('o|') ? -1 : 0
export function socketAt(ports, x, y, from, accept) {
  const source = { j: direction(from) }
  const sockets = []
  for (const el of ports) {
    const j = direction(el.dataset.p)
    if (j === source.j) continue
    const box = el.getBoundingClientRect()
    if (!box.width || !box.height) continue
    sockets.push({ el, j, x: box.left + box.width / 2, y: box.top + box.height / 2 })
  }
  return wireTarget(sockets, source, { x, y }, ({ el }) => accept(el.dataset.p))?.el ?? null
}
