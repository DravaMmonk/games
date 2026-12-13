// After npm run build:games, run node assembly-play.mjs in site/.
// Each check uses an isolated browser context and the actual HTML and assets from dist-games.
import assert from 'node:assert/strict'
import { base, launch, openPage } from './play-test.mjs'

async function qed(page, touch, press) {
  // Unlock the course in this profile only. Place the gate and connect it through the normal player controls.
  await page.addInitScript(() => {
    localStorage.setItem('qed.v3', JSON.stringify({ all: true, stamps: {}, seenPower: true }))
  })
  await page.goto(base + 'qed/index.html?level=proof-logic%2Fg-not')
  await press(page.locator('.intro-close'))
  await press(page.locator(touch ? '.pb-tray [data-tray]' : '.palette [data-tray]').first())
  const board = page.locator(touch ? '.pb-board' : '.kit-board')
  const target = board.locator(touch ? '.pb-term.is-output .pb-dot.is-in' : '.is-sink .port-in')
  return {
    source: board.locator(touch ? '.pb-tile .pb-dot.is-out' : '.node:not([data-io]) .port-out'),
    target,
    wire: board.locator('.kw:not(.is-draft) .kw-line'),
    picked: board.locator('[data-p].is-picked'),
    undo: board.getByRole('button', { name: '撤销', exact: true }),
    connected: () => target.evaluate((el) => el.classList.contains('is-wired')),
  }
}

// A curve's bounding-box centre can be nowhere near its stroke. Sample the rendered path in
// viewport coordinates, away from the two sockets and any controls behind the line.
async function pressWire(page, wire, touch) {
  await wire.scrollIntoViewIfNeeded()
  const point = await wire.evaluate((path) => {
    const matrix = path.getScreenCTM()
    const length = path.getTotalLength()
    for (const part of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
      const { x, y } = path.getPointAtLength(length * part).matrixTransform(matrix)
      const hit = document.elementFromPoint(x, y)
      if (!hit || hit.closest('button,[role=button],.node,.pb-tile,.pb-term,.fixture,.gate')) continue
      return { x, y, hitWire: !!hit.closest('.cord,.kw,.wires,.board-wires,.pb-wires') }
    }
    return null
  })
  assert.ok(point, 'a section of the lead is visible away from its sockets')
  assert.equal(point.hitWire, false, 'a wire must not intercept the pointer')
  if (touch) await page.touchscreen.tap(point.x, point.y)
  else await page.mouse.click(point.x, point.y)
}

async function exercise(browser, width) {
  const { page, errors, touch, press } = await openPage(browser, width)
  const label = 'qed ' + width
  try {
    const { source, target, wire, picked, undo, connected } = await qed(page, touch, press)
    async function check(wired, action) {
      await wire.waitFor({ state: wired ? 'attached' : 'detached' })
      assert.equal(await connected(), wired, label + ' endpoint after ' + action)
      assert.equal(await picked.count(), 0, label + ' no picked socket after ' + action)
    }
    await check(false, 'entry')
    await press(source)
    await press(target)
    await check(true, 'forward connection')
    await pressWire(page, wire, touch)
    await check(true, 'clicking wire')
    assert.equal(await page.locator('.ph-scrim,dialog[open]').count(), 0, label + ' tapping the lane must not open a slot')
    await press(source)
    assert.ok(await connected(), label + ' pressing the source must not disconnect it')
    if (await picked.count()) await press(source)
    await check(true, 'releasing source')
    await press(target)
    await check(false, 'disconnecting with one press')
    await press(undo)
    await check(true, 'undo')
    await press(target)
    await check(false, 'disconnecting again')
    await press(target)
    await press(source)
    await check(true, 'reverse connection')
    // The gate's input is still empty. Its failed case must fit in the same monitor.
    const cases = page.locator('.cs-cases')
    const height = () => cases.evaluate(el => el.offsetHeight)
    const before = await height()
    await press(page.locator('.run-go'))
    await cases.locator('.beat.miss').first().waitFor()
    assert.equal(await height(), before, label + ' stable monitor height')
    assert.deepEqual(errors, [])
    console.log(label, 'connect, inert wire, unplug, undo and reverse connect passed')
  } finally {
    await page.close()
  }
}

const browser = await launch()
try {
  for (const width of (process.env.WIDTHS || '390,1366').split(',').map(Number)) {
    await exercise(browser, width)
  }
} finally {
  await browser.close()
}
