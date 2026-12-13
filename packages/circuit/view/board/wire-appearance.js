import { inPort, outPort, parsePort } from '../../core/board/model.js'
import { splitSource } from '../../core/wire-source.js'

export const DEFAULT_WIRE_PATTERN = 'solid'

export function portAppearance(parts, node, input, output = null, graph) {
  const type = node && parts.portAppearance && parts.portType?.(node, input, output, graph)
  const { shape, wire } = (node && parts.portAppearance?.(node, input, output, type)) ?? {}
  return {
    // Shape is a visual convention of the current game, never a global type rule.
    shape: shape ?? 'circle',
    wire: [DEFAULT_WIRE_PATTERN, 'dashed', 'double'].includes(wire) ? wire : undefined,
  }
}

export function appearanceAt(parts, find, port, graph) {
  const { side, id, port: input } = parsePort(port)
  if (side === 'in') return portAppearance(parts, find(id), input, null, graph)
  const [node, key] = splitSource(id)
  return portAppearance(parts, find(node), null, key, graph)
}

export function wirePattern(parts, find, wire, graph) {
  if (!parts.portAppearance) return DEFAULT_WIRE_PATTERN
  return appearanceAt(parts, find, inPort(wire.to, wire.port), graph).wire
    ?? appearanceAt(parts, find, outPort(wire.from), graph).wire ?? DEFAULT_WIRE_PATTERN
}

// The string renderers use the same SVG layers and CSS as the editable canvas.
export function wireMarkup(d, pattern, { family, style = {}, draft = false, casing = true, tracing = false } = {}) {
  const paint = Object.entries(style).map(([key, value]) => `${key}:${value}`).join(';')
  return `<g class="kw${draft ? ' is-draft' : ''}" ${tracing ? 'data-tracing="" ' : ''}data-wire-pattern="${pattern}" data-family="${family ?? ''}" style="${paint}">`
    + (casing ? `<path class="kw-halo" d="${d}"/>` : '')
    + `<path class="kw-line" d="${d}"/>`
    + (pattern === 'double' ? `<path class="kw-gap" d="${d}"/>` : '') + '</g>'
}
