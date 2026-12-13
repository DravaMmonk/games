// Compact labels, prose and the editor share stable, language-neutral references.
export function resolveSignalWords(text, lookup) {
  return text.replace(/\{\{([A-Za-z][A-Za-z0-9_-]*)\}\}/g, (token, id) => lookup(id) ?? token)
}

// The saved reference is language-independent. Only explicitly linked words change.
// Plain text remains the author's own prose even when it matches an input's name.
export function signalWords(text, signals, read, editing = false) {
  if (!signals || typeof text !== 'string' || !text.includes('{{')) return text
  return resolveSignalWords(text, id => {
    if (!Object.hasOwn(signals, id)) return
    const word = read(signals[id].label) || id
    if (!editing) return word
    const duplicate = Object.values(signals).filter((item) => read(item.label) === word).length > 1
    return '【' + (duplicate ? id : word) + '】'
  })
}

export function signalRefs(text, signals, read) {
  if (!signals || !text.includes('【')) return text
  return text.replace(/【([^【】\n]+)】/g, (word, name) => {
    const keys = Object.keys(signals).filter((id) => read(signals[id].label) === name)
    const id = keys.length === 1 ? keys[0] : Object.hasOwn(signals, name) ? name : null
    return id ? '{{' + id + '}}' : word
  })
}
