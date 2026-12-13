export { playDefaults } from '../engine/play-options.js'

// Keep explicit defaults out of author files. Existing courses therefore
// survive a round trip through the editor without a presentation edit.
export function withOptions(document, options) {
  const { playOptions: _options, ...base } = document
  return Object.keys(options).length ? { ...base, playOptions: options } : base
}

export function nextRate(rate) {
  return rate >= 4 ? Infinity : 4
}
