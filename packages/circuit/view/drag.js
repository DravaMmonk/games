import { boardBounds, scrollBoardBy } from './assembly/viewport.js'
// Circuit kit: pointer dragging for a component board, shared by every game's circuit editor (packages/circuit).
// Framework-free; each app marks its DOM with data attributes and supplies handlers.
//
// Markup contract
//   [data-part="id"]  an element that can be moved; [data-drag] on it (or inside it) is the handle to grab it by
//   [data-p="id"]      a port: dragging it pulls a wire, and it is a target for wires
//   [data-tray="kind"] a palette item: dragging it brings a new part onto the board
//   [data-canvas]      where a new part can be dropped      [data-trash]  where a dragged part is removed
//   [data-phone-field] the space between the input and output banks, or inside a proof frame
//
// While a part moves it is translated (in its own, unscaled pixels) and never animated, so it stays under the
// pointer; the app commits the new position on drop. Touch drags start after a short hold, so a quick swipe still
// scrolls. A finished drag swallows the click that would follow it.
import { trackPointer } from 'kernel/view'

const HOLD = 170, SLOP = 6, EDGE = 56, DWELL = 300;
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* no haptics */ } };

// A drop can render before the browser dispatches its click. Suppress that gesture's click until the next press.
let draggedPointer = null;
document.addEventListener('pointerdown', e => {
  if (e.isPrimary || e.pointerId === draggedPointer) draggedPointer = null;
}, true);
document.addEventListener('click', e => {
  if (draggedPointer === null || e.detail === 0 || (e.pointerId >= 0 && e.pointerId !== draggedPointer)) return;
  draggedPointer = null;
  e.stopImmediatePropagation();
  e.preventDefault();
}, true);

/** The nearest ancestor that scrolls vertically (a page or a pane), for auto-scroll while dragging. */
function scrollParent(el) {
  for (let e = el.parentElement; e; e = e.parentElement) {
    const y = getComputedStyle(e).overflowY;
    if ((y === 'auto' || y === 'scroll') && e.scrollHeight > e.clientHeight) return e;
  }
  return document.scrollingElement;
}

/** How much an element is scaled on screen (a zoomed or fitted board), so client pixels convert to its own. */
export const scaleOf = el => el.getBoundingClientRect().width / el.offsetWidth || 1;

/** The card under a press, excluding its ports and controls. Nested cards own their presses. */
export const cardAt = el => el.closest('[data-p], button, a, input, select, textarea, label') ? null : el.closest('[data-part]');

/** Preview a move and return the element to its original inline position on release. */
export function dragOffset(el) {
  const { style } = el;
  if (el.matches('.node.is-frame')) {
    // A transformed frame traps its backdrop above the shared wire layer.
    const { marginLeft, marginTop } = style;
    return (dx, dy) => {
      style.marginLeft = dx === undefined ? marginLeft : `calc(${marginLeft || '0px'} + ${dx}px)`;
      style.marginTop = dy === undefined ? marginTop : `calc(${marginTop || '0px'} + ${dy}px)`;
    };
  }
  const { transform } = style;
  return (dx, dy) => { style.transform = dx === undefined ? transform : `${transform} translate(${dx}px, ${dy}px)`; };
}

/**
 * Enable dragging inside `root`. handlers() → { start?(g), move?(g), drop(g), end?(), scroller?, portAt? } | null, read at each
 * pointerdown; `scroller` names the pane to auto-scroll when it is not an ancestor of what is dragged (a board above a
 * docked palette).
 * g = { kind: 'part' | 'port' | 'tray', id, el, x, y, dx, dy, over }: x, y are client coordinates; dx, dy how far a
 * part moved in its own pixels; `over` the element under the pointer that can take the drop — a [data-phone-field]
 * or [data-trash] for a part, a field or [data-canvas] for a tray item, a port [data-p] or a part [data-part] for
 * a wire. Returns a function that disables dragging again.
 */
export function enableDrag(root, handlers) {
  let g = null;

  const target = (el, pickedPort) => {
    const port = pickedPort || el.closest('[data-p]'), handle = el.closest('[data-drag]'), tray = el.closest('[data-tray]');
    if (port) return { kind: 'port', id: port.dataset.p, el: port };
    const part = cardAt(el);
    if (part && part.closest('[data-phone-field]') === el.closest('[data-phone-field]') && handle?.closest('[data-part]') === part) return { kind: 'part', id: part.dataset.part, el: part };
    if (tray) return { kind: 'tray', id: tray.dataset.tray, el: tray };
    return null;
  };
  const overAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    if (g.kind === 'port') return g.h.portAt?.(el, x, y) || g.h.socketAt?.(x,y,g.id) || el.closest('[data-p]') || el.closest('[data-part]');
    return el.closest('[data-phone-field]') || el.closest(g.kind === 'part' ? '[data-trash]' : '[data-canvas]');
  };

  function start() {
    g.on = true;
    draggedPointer = g.pointerId;
    root.classList.add('dragging', `drag-${g.kind}`);
    if (g.kind === 'part') {
      g.offset = dragOffset(g.el);
      g.transition = g.el.style.transition;
      g.el.classList.add('lift');
      g.el.style.transition = 'none';
    }
    if (g.kind === 'tray') {
      g.ghost = g.el.cloneNode(true);
      g.ghost.classList.add('ghost');
      document.body.append(g.ghost);
    }
    buzz(8);
    if (g.h.start) g.h.start(g);
    tick();
  }

  function update(preview = true) {
    const over = overAt(g.x, g.y);
    if (over !== g.over) { if (g.over) g.over.classList.remove('over'); if (over) over.classList.add('over'); g.over = over; }
    g.dx = (g.x - g.x0) / g.sc;
    g.dy = (g.y - g.y0 + g.scroller.scrollTop - g.st0) / g.sc;
    g.h.constrain?.(g, preview);
    if (!preview) return;
    g.offset?.(g.dx, g.dy);
    if (g.ghost) g.ghost.style.transform = `translate(${g.x - 40}px, ${g.y - 26}px)`;
    if (g.h.move) g.h.move(g);
  }

  /**
   * Scroll while the pointer rests in the strip just inside the top or bottom edge of the scrolling pane. It has to
   * rest there a moment first: a drag from a palette docked under the pane crosses the bottom strip on its way up,
   * and must not scroll the cell it is heading for away. Outside the pane nothing scrolls.
   */
  function tick() {
    if (!g || !g.on) return;
    const r = boardBounds(g.scroller), top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight);
    const dy = g.y > top && g.y < top + EDGE ? -9 : g.y < bottom && g.y > bottom - EDGE ? 9 : 0;
    const now = performance.now();
    if (g.field) {
      // Delay until the finger settles, including on high-refresh screens.
      if (g.edge !== dy || Math.abs(g.y - g.edgeY) > SLOP) {
        g.edge = dy;
        g.edgeY = g.y;
        g.since = now;
      }
    } else g.dwell = dy ? (g.dwell || 0) + 1 : 0;
    if (dy && (g.field ? now - g.since >= DWELL : g.dwell > 18)) {
      if (scrollBoardBy(g.scroller, dy)) update();
    }
    g.frame = requestAnimationFrame(tick);
  }

  function finish(drop, event) {
    if (drop && g.on && event) {
      g.x = event.clientX;
      g.y = event.clientY;
      update(false);
    }
    clearTimeout(g.timer);
    cancelAnimationFrame(g.frame);
    const done = g;
    g = null;
    root.classList.remove('dragging', 'armed', `drag-${done.kind}`);
    done.el.classList.remove('lift', 'armed');
    if (done.offset) {
      done.offset();
      done.el.style.transition = done.transition;
    }
    if (done.ghost) done.ghost.remove();
    if (done.over) done.over.classList.remove('over');
    if (done.on) {
      if (drop) done.h.drop(done);
      else if (done.h.end) done.h.end();
    }
  }

  function onMove(e) {
    g.x = e.clientX;
    g.y = e.clientY;
    const far = Math.hypot(g.x - g.x0, g.y - g.y0) > SLOP;
    if (!g.on) {
      if (!g.armed) { if (far) g.cancel(); return; }
      if (!far) return;
      start();
    }
    update();
  }
  const onDown = e => {
    const h = handlers();
    if (g || e.button > 0 || !h) return;
    // A touch browser may retarget a press on artwork to a neighbouring
    // button outside its bounds. The touched face still owns the drag.
    const hit = h.hitAt?.(e) ?? e.target;
    const t = target(hit, h.portAt?.(hit, e.clientX, e.clientY));
    if (!t || !root.contains(t.el)) return;
    const touch = e.pointerType !== 'mouse', scroller = h.scroller || scrollParent(t.el);
    g = { ...t, h, scroller, pointerId: e.pointerId, sc: scaleOf(t.el), dx: 0, dy: 0, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, st0: scroller.scrollTop, armed: !touch, on: false, over: null };
    if (!touch && t.kind !== 'tray') e.preventDefault();
    if (touch) g.timer = setTimeout(() => { if (g && !g.on) { g.armed = true; root.classList.add('armed'); g.el.classList.add('armed'); buzz(6); } }, HOLD);
    g.cancel = trackPointer(e.pointerId, { move: onMove, finish, escape: true });
  };
  // Once a touch drag is armed, the finger moves the part instead of the page.
  const onTouch = e => { if (g && g.armed) e.preventDefault(); };
  const onMenu = e => { if (g) e.preventDefault(); };
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('touchmove', onTouch, { passive: false });
  root.addEventListener('contextmenu', onMenu);
  return () => {
    g?.cancel();
    root.removeEventListener('pointerdown', onDown);
    root.removeEventListener('touchmove', onTouch);
    root.removeEventListener('contextmenu', onMenu);
  };
}
