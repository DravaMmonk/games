/** At native zoom, CSS sizes the play surface and the browser pans it. */
export function playFrame(viewport, layoutHeight, editing) {
  if (viewport.scale !== 1) return null
  const height = Math.min(layoutHeight, Math.max(1, viewport.height))
  // Let keyboard panning move the surface within the layout viewport.
  const top = editing ? Math.max(0, Math.min(viewport.offsetTop, layoutHeight - height)) : 0
  return { height, top }
}

/** Controls which can bring up the native keyboard. */
export const isTextField = (element) => Boolean(element?.matches(
  'input:is(:not([type]), [type="text"], [type="search"], [type="email"], [type="url"], [type="tel"], [type="password"], [type="number"]):not([readonly]), textarea:not([readonly]), [contenteditable]:not([contenteditable="false"])',
))

// CSS pixels available to the page, allowing for the browser bars on a
// portrait iPhone 13 Pro and a landscape iPad mini (6th generation).
export const portrait = { width: 390, height: 650 }
export const landscape = { width: 1133, height: 640 }

export function screenAdvice(width, height, touchScreen) {
  const min = width > height ? landscape : portrait
  if (width >= min.width && height >= min.height) return null

  // A landscape phone can lose some of its short side to browser controls.
  // Use the physical screen only to advise rotation, never to admit a small
  // window or split view. Some browsers report screen dimensions in portrait.
  let rotatedWidth = height
  if (touchScreen && width === Math.max(touchScreen.width, touchScreen.height)) {
    rotatedWidth = Math.max(height, Math.min(touchScreen.width, touchScreen.height))
  }
  return width > height && width >= portrait.height && rotatedWidth >= portrait.width ? 'rotate' : 'larger'
}
