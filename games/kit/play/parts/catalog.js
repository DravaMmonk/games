import { L } from '../../shell/i18n.js'
import { optic } from './optic.js'
import { reasoning } from './reasoning.js'
import { hardware } from './hardware.js'
import { captions } from './captions.js'

// A game's own IDs can resolve to the same symbol across different courses.
// The shape library is data only. An imported file can select a key, never
// provide SVG markup, path commands, CSS selectors or script.
export const drawings = Object.freeze({ ...hardware, ...reasoning, ...optic })
export const artKeys = Object.freeze(Object.keys(drawings))
export const shortPartName = (id) => (typeof id === 'string' ? id.substring(id.lastIndexOf('/') + 1) : '')
const direction = /^direct(Forward|Backward|Rewrite)-(.+)$/
export const partDirection = (id) => direction.exec(shortPartName(id))?.[1] ?? ''
function lookup(id) {
  const key = shortPartName(id)
  if (Object.hasOwn(drawings, key)) return key
  // An operation bound to a particular rule keeps the source rule's symbol.
  // Its direction is drawn separately, leaving the body recognisable.
  const match = direction.exec(key)
  if (match) {
    const source = match[2].slice(match[2].lastIndexOf('_') + 1)
    if (Object.hasOwn(drawings, source)) return source === 'merge' ? 'mergeRule' : source
    return 'axiom'
  }
  if (key === 'component') return 'chip'
  return null
}
export const hasPartArt = (id) => lookup(id) !== null
export const artKeyFor = (id) => lookup(id) ?? 'chip'
export const artLabel = (id) => L(captions[artKeyFor(id)]) ?? shortPartName(id)
