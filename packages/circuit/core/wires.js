// A single symmetric cubic, even on return leads. Signed handles keep the
// curve inside the span of its sockets as one end moves past the other.
function controlPoints(from, to, { vertical = false } = {}) {
  const dx = to.x - from.x, dy = to.y - from.y
  // Tilt the tangents on wide spans so parallel branches fan out at the socket.
  const span = Math.abs(dx) + Math.abs(dy)
  const tilt = span ? .19 * Math.abs(vertical ? dx : dy) / span : 0
  const hx = dx * (vertical ? tilt : .45)
  const hy = dy * (vertical ? .45 : tilt)
  return [
    [from.x, from.y], [from.x + hx, from.y + hy],
    [to.x - hx, to.y - hy], [to.x, to.y],
  ]
}

export function wirePath(from, to, options) {
  const [a, b, c, d] = controlPoints(from, to, options)
  return `M${a} C${b} ${c} ${d}`
}

// Measure the same curve that the player sees.
export function sampleWire(from, to, options) {
  const [a, b, c, d] = controlPoints(from, to, options)
  return Array.from({ length: 33 }, (_, k) => {
    const t = k / 32, u = 1 - t
    return [0, 1].map((i) => u ** 3 * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t ** 3 * d[i])
  })
}

// Positions and radius are in CSS pixels. The optional rule runs only when a
// candidate could win, as checking the topology can be expensive.
export function wireTarget(sockets, port, p, accept, radius = 32) {
  let closest = null,
    distance = radius
  for (const s of sockets) {
    if ((s.j < 0) === (port.j < 0)) continue
    const d = Math.hypot(s.x - p.x, s.y - p.y)
    if (d < distance && (!accept || accept(s))) {
      distance = d
      closest = s
    }
  }
  return closest
}
