import { T, L } from './shell/i18n.js'
import { appearances, normalizeTheme } from './play/appearance.js'
export { applyTheme, readTheme } from './play/appearance.js'

const labels = { cartoon: T('卡通'), paper: T('简约'), night: T('夜间') }
export const THEMES = appearances.map((id) => [id, labels[id]])
export const currentTheme = () => normalizeTheme(document.documentElement.dataset.theme)
export const nextTheme = (value) => appearances[(appearances.indexOf(normalizeTheme(value)) + 1) % appearances.length]
export const themeLabel = (value) => L(labels[normalizeTheme(value)])
