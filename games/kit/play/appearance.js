// The hub, games and exported HTML share the same theme preferences.
const KEY = 'games.theme'
export const appearances = ['cartoon', 'paper', 'night']

export function normalizeTheme(value) {
  if (value === 'blueprint' || value === 'dark') return 'night'
  return appearances.includes(value) ? value : 'cartoon'
}

export function readTheme() {
  try {
    return normalizeTheme(localStorage.getItem(KEY))
  } catch {
    return normalizeTheme(document.documentElement.dataset.theme)
  }
}

export function applyTheme(value) {
  const id = normalizeTheme(value)
  const root = document.documentElement
  root.dataset.theme = id
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* Still applied for this visit. */
  }
  const bar = document.querySelector('meta[name="theme-color"]')
  if (bar) {
    const style = getComputedStyle(root)
    bar.content = (style.getPropertyValue('--play-canvas') || style.getPropertyValue('--canvas')).trim()
  }
}
