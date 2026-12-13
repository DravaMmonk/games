const taskHeight = (pane) => parseFloat(pane.style.getPropertyValue('--task-range')) || 0

// A held brief and the floating controls cover the edges of the scrollport.
// Neither edge is a drop target.
export function boardBounds(pane) {
  const { top, bottom, left, right } = pane.getBoundingClientRect()
  const deck = pane.nextElementSibling?.querySelector('.float-deck')
  const header = pane.hasAttribute('data-hold-task') ? taskHeight(pane) : 0
  return { top: top + header, bottom: deck?.getBoundingClientRect().top ?? bottom, left, right }
}

// Dragging a wire or part can pan the board, but never into the task's
// reserved scroll range. Clamp before writing so the drag and page agree.
export function scrollBoardBy(pane, delta) {
  const y = pane.scrollTop
  const height = taskHeight(pane)
  const floor = pane.hasAttribute('data-hold-task') ? 0 : height
  const limit = pane.scrollHeight - pane.clientHeight
  const next = Math.max(floor, Math.min(limit, y + delta))
  if (next === y) return 0
  pane.scrollTop = next
  return pane.scrollTop - y
}
