const EDGE = 1
const clamp = (n) => Math.min(1, Math.max(0, n))

// The browser pans the brief and board as a single surface. Only the landing
// needs a decision: a brush returns to its starting side, a held pan can
// cross with less travel. Don't let momentum turn a brush into a command.
function deliberate(finger, height) {
  const held = clamp((finger.duration - 160) / 240)
  // A long brief must still be reachable with one thumb stroke.
  const distance = Math.min(112 - 44 * held, Math.max(72 - 26 * held, height * (.59 - .18 * held)))
  return Math.abs(finger.dy) >= distance
}

export function trackPanels(pane, { pinned, motion }) {
  const band = pane.querySelector(':scope > .play-mission')
  if (!band) return
  const shell = pane.closest('.game')
  const bar = shell.querySelector(':scope > .phone-level-bar')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const position = () => Math.max(0, pane.scrollTop)
  let range = 0, closed = false
  let finger, pan, timer, frame
  let last = position()

  function measure(height) {
    const next = Math.round(height)
    if (!next || next === range) return
    const delta = next - range
    range = next
    pane.style.setProperty('--task-range', range + 'px')
    if (closed && !pan) pane.scrollTop = Math.max(range, position() + delta)
    last = position()
  }

  // Unpinning or dragging may leave the brief held open halfway down the
  // board. Only in that case do we need to move the two sticky surfaces
  // relative to the new starting point. Keep their sizes and layout fixed.
  function shiftHeld(pixels) {
    if (!pan?.held || pan.shift === pixels) return
    pan.shift = pixels
    const translate = pixels ? '0 -' + pixels + 'px' : ''
    band.style.translate = translate
    if (pan.tools) pan.tools.style.translate = translate
  }

  function commit(compact) {
    shiftHeld(0)
    clearTimeout(timer)
    pan = null
    pane.removeAttribute('data-pan-task')
    pane.removeAttribute('data-task-snap')
    pane.toggleAttribute('data-hold-task', !compact)
    shell.toggleAttribute('data-compact-bar', compact)
    if (closed === compact) return
    closed = compact
    // The DOM owns this scroll state. Committing an endpoint never renders
    // the game or re-mounts an action while the player is interacting.
    band.inert = compact
    if (compact) band.setAttribute('aria-hidden', 'true')
    else band.removeAttribute('aria-hidden')
  }

  // Animate only the untravelled part after release. The range is constant,
  // so neither a measurement nor a compensating padding change is needed.
  function land(compact, to = compact ? range : 0) {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    const from = position()
    const shift = pan.shift
    const target = compact ? range : 0
    const remaining = Math.max(Math.abs(to - from), pan.held ? Math.abs(target - shift) : 0)
    const start = performance.now()
    const animate = motion === 'full' && !reduced.matches && remaining > EDGE
    const duration = 95 + 105 * Math.min(1, remaining / range)
    pan.landing = { compact, to }
    // Stop residual touch inertia before settling. A new finger releases
    // the lock immediately, including during the very first frame.
    pane.setAttribute('data-task-snap', '')
    let settling = false
    function step(time) {
      const t = animate ? clamp((time - start) / duration) : 1
      const tail = (1 - t) ** 3
      pane.scrollTop = to + (from - to) * tail
      shiftHeld(target + (shift - target) * tail)
      if (t === 1 && settling) return commit(compact)
      settling = t === 1
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }

  function releaseHeld(change) {
    const y = position()
    if (y < pan.origin || (!change && !pan.shift)) return commit(false)
    if (change && pan.shift >= range) return commit(true)
    land(change, change ? Math.max(y, range) : pan.origin)
  }

  function settle() {
    if (!pan || pan.landing || finger) return
    const y = position()
    if (pan.held) return releaseHeld(pan.shift > range / 2)
    if (y >= range) return commit(true)
    if (pan.keep) return land(true)
    const compact = y > range * (pan.returning ? .68 : closed ? .55 : .62)
    land(compact)
  }

  function idle() {
    clearTimeout(timer)
    if (!finger && !pan.landing) timer = setTimeout(settle, 95)
  }

  function begin(origin) {
    if (pinned) return
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    // Edge drags and focus changes can leave a held-open brief above a
    // scrolled board. Keep that anchor until a real page pan takes over.
    const held = !closed && pane.hasAttribute('data-hold-task') && origin > EDGE
    const anchor = held && pan?.held ? pan.origin : origin
    pan = { origin: anchor, held, shift: pan?.shift || 0, tools: held && pane.querySelector('.assembly-float') }
    pane.removeAttribute('data-task-snap')
    pane.setAttribute('data-pan-task', '')
    if (!held) pane.removeAttribute('data-hold-task')
    idle()
  }

  function scroll() {
    last = position()
    if (pan && !pan.landing) {
      if (last !== pan.origin) pan.moved = true
      if (pan.held) shiftHeld(Math.min(range, Math.max(0, last - pan.origin)))
      if (pan.keep && last <= range) return land(true)
      idle()
    } else if (!pan && closed && last < range - EDGE && !finger) {
      // A programmatic reveal or a drag must not reveal the hidden brief.
      pane.scrollTop = range
    }
  }

  function down(event) {
    if (event.touches.length !== 1) return cancel()
    if (pinned) return
    const copy = event.target.closest?.('.mission-copy')
    const point = event.touches[0]
    // A touch interrupts a landing in place, even if it later becomes a tap.
    clearTimeout(timer)
    const interrupted = pan?.landing
    if (interrupted) {
      cancelAnimationFrame(frame)
      pane.removeAttribute('data-task-snap')
    }
    finger = {
      x: point.clientX, y: point.clientY, origin: position(), time: event.timeStamp,
      dy: 0, interrupted, bar: event.currentTarget === bar,
      copy: copy && copy.scrollHeight > copy.clientHeight + EDGE ? copy : null,
    }
  }

  function move(event) {
    if (!finger || finger.bar !== (event.currentTarget === bar)) return
    // The assembly package consumes part/wire drags before the page sees them.
    if (event.defaultPrevented || event.touches.length !== 1) return cancel()
    const point = event.touches[0]
    finger.dy = finger.y - point.clientY
    if (!finger.active) {
      const dx = Math.abs(point.clientX - finger.x)
      if (Math.max(Math.abs(finger.dy), dx) < 5) return
      if (dx > Math.abs(finger.dy)) return cancel()
      const { copy, dy } = finger
      if (copy && (dy > 0 ? copy.scrollTop + copy.clientHeight < copy.scrollHeight - EDGE : copy.scrollTop > EDGE)) {
        // Reading a long task must not also fold it.
        return cancel()
      }
      finger.active = true
      begin(finger.origin)
    }
    if (finger.bar) {
      // The title sits outside the scrollport. Forward a drag there onto the
      // same scroll axis, leaving taps on the map and settings untouched.
      if (event.cancelable) event.preventDefault()
      pane.scrollTop = Math.max(0, finger.origin + finger.dy)
    }
  }

  function cancel() {
    const interrupted = finger?.interrupted
    finger = null
    // A tap or a part drag did not take ownership of the scroll.
    if (interrupted && interrupted === pan?.landing) land(interrupted.compact, interrupted.to)
    else if (pan && !pan.landing) idle()
  }

  function release(event) {
    if (!finger?.active || !pan) return cancel()
    const touch = finger
    finger = null
    touch.duration = event.timeStamp - touch.time
    const y = position()
    const change = deliberate(touch, range)
    if (pan.held) return releaseHeld(touch.dy > 0 && change)
    if (!pan.moved && y === touch.origin && !touch.bar) {
      if (!closed && y === 0) return land(false)
      if (closed && y === range) return land(true)
    }
    if (!closed) {
      if (!change || touch.dy <= 0) return land(false)
      if (y >= range) return commit(true)
      return land(true)
    }
    // Keep native deceleration for a long return from deep inside the board.
    // A small gesture partway down the page never jumps to the top.
    if (touch.dy >= 0 && y >= range) return commit(true)
    if (touch.dy >= 0 || !change) {
      if (y <= range + EDGE) return land(true)
      pan.keep = true
      return idle()
    }
    if (y <= range * .68 || (touch.origin <= range + EDGE && y < range - EDGE)) return land(false)
    pan.returning = true
    idle()
  }

  function wheel(event) {
    if (!event.deltaY || event.ctrlKey || event.defaultPrevented) return
    if (!pan || pan.landing) begin(last)
    else idle()
  }
  function key(event) {
    if (!event.defaultPrevented && /^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(event.key))
      begin(position())
  }
  function pointer(event) {
    if (event.pointerType === 'mouse' && event.target === pane && event.offsetX >= pane.clientWidth) begin(position())
  }

  pane.setAttribute('data-panel-scroll', '')
  pane.setAttribute('data-hold-task', '')
  measure(band.getBoundingClientRect().height)
  const observer = new ResizeObserver(([entry]) => {
    measure(entry.borderBoxSize?.[0]?.blockSize ?? band.getBoundingClientRect().height)
  })
  observer.observe(band, { box: 'border-box' })
  const controller = new AbortController()
  const listen = (on, name, fn) => on.addEventListener(name, fn, { passive: true, signal: controller.signal })
  listen(pane, 'pointerdown', pointer)
  listen(pane, 'touchstart', down)
  if (bar) {
    listen(bar, 'touchstart', down)
    bar.addEventListener('touchmove', move, { passive: false, signal: controller.signal })
  }
  listen(window, 'touchmove', move)
  listen(window, 'touchend', release)
  listen(window, 'touchcancel', cancel)
  listen(pane, 'scroll', scroll)
  listen(pane, 'wheel', wheel)
  listen(pane, 'keydown', key)
  return () => {
    shiftHeld(0)
    observer.disconnect()
    controller.abort()
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    band.inert = false
    band.removeAttribute('aria-hidden')
    shell.removeAttribute('data-compact-bar')
    pane.removeAttribute('data-task-snap')
    pane.style.removeProperty('--task-range')
    pane.removeAttribute('data-panel-scroll')
    pane.removeAttribute('data-pan-task')
    pane.removeAttribute('data-hold-task')
  }
}
