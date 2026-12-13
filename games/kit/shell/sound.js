// One tiny synthesizer per page. It never loads a sample, requests a microphone, or
// starts before an interaction. Short envelopes make quick edits distinct even on phones.
const KEY = 'games.audio.v1'
export const defaults = { volume: 48, muted: false }
export function parseSound(input) {
  let value
  try {
    value = JSON.parse(input)
  } catch {
    return defaults
  }
  if (!value || !Number.isFinite(value.volume)) return defaults
  return { volume: Math.min(100, Math.max(0, Math.round(value.volume))), muted: value.muted === true }
}
function load() {
  try {
    return parseSound(localStorage.getItem(KEY))
  } catch {
    return defaults
  }
}
let options = load()
const listeners = new Set()
const notify = () => listeners.forEach((update) => update())
export const soundSettings = {
  read: () => options,
  subscribe: (fn) => {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
  set(update) {
    options = parseSound(JSON.stringify({ ...options, ...update }))
    try {
      localStorage.setItem(KEY, JSON.stringify(options))
    } catch {
      /* per page */
    }
    adjust()
    notify()
  },
}
export const audible = (settings) => !settings.muted && settings.volume > 0
export function toggleAudio() {
  const muted = audible(options)
  soundSettings.set({ muted, volume: options.volume || defaults.volume })
  if (!muted) cue('connect')
}
let ctx, master, normal
function adjust() {
  if (!master) return
  const enabled = audible(options) && !document.hidden
  master.gain.setTargetAtTime(enabled ? (options.volume / 100) ** 1.45 : 0, ctx.currentTime, 0.008)
}
function unlock() {
  if (!audible(options) || document.hidden) return
  try {
    const Engine = window.AudioContext || window.webkitAudioContext
    if (!Engine) return
    if (!ctx) {
      ctx = new Engine()
      master = ctx.createGain()
      master.gain.value = 0
      normal = ctx.createGain()
      normal.connect(master)
      master.connect(ctx.destination)
      adjust()
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
  } catch {
    /* a denied audio context must not affect play */
  }
}
// Note sequence, spacing, decay and a subtle bend (a springier attack for the cartoon skin).
const score = {
  tap: [[620], 0, 0.055, 0.76],
  place: [[294, 440], 0.035, 0.13, 0.86],
  connect: [[660, 988], 0.057, 0.17, 1.04],
  undo: [[440, 294], 0.04, 0.09, 0.9],
  hint: [[659, 880, 1319], 0.075, 0.26, 1],
  enter: [[392, 587, 784], 0.065, 0.21, 1],
  play: [[330, 494, 659], 0.05, 0.18, 1.05],
  fast: [[587, 784, 988], 0.026, 0.09, 1.07],
  task: [[523, 659, 784], 0.096, 0.31, 1],
  win: [[392, 523, 659, 784, 1047], 0.095, 0.43, 1],
}
function note(frequency, start, duration, bend, type, amplitude, bus = normal, hold = 0) {
  const osc = ctx.createOscillator(),
    env = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  osc.frequency.exponentialRampToValueAtTime(frequency * bend, start + duration * 0.68)
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(amplitude, start + 0.006)
  if (hold) env.gain.setValueAtTime(amplitude * 0.76, start + hold)
  env.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(env)
  env.connect(bus)
  osc.onended = () => {
    osc.disconnect()
    env.disconnect()
  }
  osc.start(start)
  osc.stop(start + duration + 0.01)
}
// A brief double knock for a blocked gesture. A failed answer gets a longer, falling
// two-note buzzer. Both keep harmonics in the range of a small phone speaker.
let lastError = -1
function rejection(kind, now, toy) {
  if (now - lastError < 0.105) return
  lastError = now
  const failed = kind === 'miss'
  const pattern = failed
    ? [
        [0, 330, 0.125, 0.79],
        [0.146, 226, 0.23, 0.66],
      ]
    : [
        [0, 290, 0.079, 0.85],
        [0.093, 245, 0.103, 0.76],
      ]
  // A synchronous failure can follow a submit click in the same frame.
  // Duck the positive bus, keeping the errors independent of event order.
  normal.gain.cancelScheduledValues(now)
  normal.gain.setTargetAtTime(0.025, now, 0.003)
  normal.gain.setTargetAtTime(1, now + (failed ? 0.275 : 0.142), 0.023)
  for (const [offset, pitch, duration, fall] of pattern) {
    const at = now + 0.006 + offset
    const drop = toy ? fall : 0.38 + 0.62 * fall
    const hold = duration * (failed ? 0.46 : 0.32)
    note(pitch, at, duration, drop, 'triangle', 0.21, master, hold)
    note(pitch * (failed ? 1.052 : 1.46), at, duration * 0.91, drop, 'triangle', 0.097, master, hold)
    note(pitch * 2, at, duration * 0.7, drop, 'sine', toy ? 0.073 : 0.047, master, hold * 0.7)
  }
}
let last = -1
export function cue(kind) {
  if (!audible(options) || typeof document === 'undefined' || document.hidden) return
  if (!ctx && globalThis.navigator?.userActivation?.hasBeenActive) unlock()
  if (!master) return
  try {
    const now = ctx.currentTime
    const toy = document.documentElement.dataset.theme === 'cartoon'
    if (kind === 'miss' || kind === 'blocked') return rejection(kind, now, toy)
    if (!score[kind]) return
    if ((kind === 'tap' || kind === 'place') && now - last < 0.045) return
    last = now
    const [notes, space, decay, bend] = score[kind]
    const volume = kind === 'tap' ? 0.14 : 0.24
    notes.forEach((f, i) => {
      const start = now + 0.006 + i * space
      note(f, start, decay * (toy ? 1 : 0.72), bend, toy ? 'triangle' : 'sine', volume)
      if (toy) note(f * 2.003, start, decay * 0.63, 1, 'sine', volume * 0.24)
    })
    if (kind === 'win') [262, 392, 523].forEach((f) => note(f, now + 0.37, 0.64, 1, 'sine', 0.068))
  } catch {
    /* audio is an enhancement */
  }
}

function activate(event) {
  const button = event.target.closest?.('button,a[href],[role="button"]')
  if (!button || button.disabled || button.closest('[data-silent],.pb-dot,.port')) return
  if (button.matches('.map-node.is-locked,.maprow[aria-disabled=true],[data-blocked]')) cue('blocked')
  else if (button.matches('.run-go.is-busy,.run-fast')) cue('fast')
  else if (button.matches('.run-go,.run-action')) cue('play')
  else if (button.matches('.map-continue,.map-node:not(.is-locked),.game-body,.routes button')) cue('enter')
  else if (button.matches('.hint-toggle,.brief-tip')) cue('hint')
  else if (button.matches('.pb-part,.tray-item,.run-sec')) cue('place')
  else if (button.matches('.vt-cell,.vt-mark-pick button,.cell.tap,.lg-shelf-item,.lg-card,.fr-add button,.fr-toggles button')) cue('place')
  else cue('tap')
}
export function bindSound() {
  const sync = (e) => {
    if (e.key === KEY || !e.key) {
      options = load()
      adjust()
      notify()
    }
  }
  const handlers = [
    [window, 'storage', sync],
    [document, 'visibilitychange', adjust],
    [window, 'pointerdown', unlock],
    [window, 'keydown', unlock],
    [document, 'click', activate],
  ]
  handlers.forEach(([node, event, fn]) => node.addEventListener(event, fn, true))
  return () => handlers.forEach(([node, event, fn]) => node.removeEventListener(event, fn, true))
}
