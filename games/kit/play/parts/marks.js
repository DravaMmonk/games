export const box = (x, y, w, h = w, radius = 2) => {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2))
  return `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} -${r} ${r}h${2 * r - w}q-${r} 0 -${r} -${r}v${2 * r - h}q0 -${r} ${r} -${r}Z`
}
export const dot = (x, y, r = 3) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 -${2 * r} 0Z`
export const spark = (x, y, r = 5) =>
  `M${x} ${y - r}q1 ${r - 1} ${r} ${r}q-${r - 1} 1 -${r} ${r}q-1 -${r - 1} -${r} -${r}q${r - 1} -1 ${r} -${r}Z`
