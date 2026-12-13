// A pointer only. The course still controls which level can open.
const KEY = 'games.lastPlayed'
export function rememberLevel(game, level) {
  try {
    const item = JSON.stringify({ game, level })
    localStorage.setItem(KEY, item)
    localStorage.setItem(KEY + '.' + game, item)
  } catch {
    /* storage disabled */
  }
}
export function recentLevel(game) {
  try {
    const item = JSON.parse((game && localStorage.getItem(KEY + '.' + game)) || localStorage.getItem(KEY))
    if (typeof item?.game === 'string' && typeof item.level === 'string') return item
  } catch {
    /* private browsing */
  }
  return null
}
export function recommended(game, levels, solved, all) {
  const available = (level) => !solved.has(level.id) && game.isOpen(level, solved, all)
  return levels.find((level) => !level.optional && available(level)) ?? levels.find(available)
}
