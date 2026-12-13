// Run after build:games with CHROME=/usr/bin/chromium WIDTHS=390,430 node phone-panels.mjs
// The isolated mobile browser only sees local production files. No server or saved player data is used.
import assert from 'node:assert/strict'
import { base, launch, openPage } from './play-test.mjs'

const browser = await launch()

async function checkPhone(width) {
  const { page, errors } = await openPage(browser, width)
  const { height } = page.viewportSize()
  const pane = page.locator('.pl-scroll')
  const mission = page.locator('.play-mission')
  const pin = page.locator('.task-pin')
  const monitor = page.locator('.monitor-key')
  const tray = page.locator('.tray-key')
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + width + '-' + name + '.png' })
  }
  async function open(game, level) {
    await page.goto(base + game + '/index.html?level=' + encodeURIComponent(level))
    await page.locator('.pb-board').waitFor()
    await mission.waitFor()
    await monitor.waitFor()
    assert.ok(await mission.isVisible())
  }
  const scrollTo = async (fraction) => {
    const box = await pane.boundingBox()
    const delta = await pane.evaluate((el, part) => (el.scrollHeight - el.clientHeight) * part - el.scrollTop, fraction)
    await page.mouse.move(6, box.y + box.height / 3)
    await page.mouse.wheel(0, delta)
    await page.waitForTimeout(450)
  }
  async function active(name) {
    const cards = page.locator('.float-card[data-open]')
    assert.equal(await cards.count(), name ? 1 : 0)
    if (name) assert.ok(await cards.evaluate((card, name) => card.classList.contains(name + '-card'), name))
    assert.equal(await monitor.getAttribute('aria-expanded'), String(name === 'monitor'))
  }
  // A brush must not consume the only scroll distance on a short board.
  async function shortBoard() {
    const touch = await page.context().newCDPSession(page)
    const swipe = async (distance) => {
      for (let i = 0; i <= 4; i++) {
        await touch.send('Input.dispatchTouchEvent', {
          type: i ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: 8, y: height / 2 - distance * i / 4 }],
        })
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(400)
    }
    await swipe(44)
    assert.ok(await mission.isVisible())
    assert.equal(await pane.evaluate(el => el.scrollTop), 0)
    await swipe(162)
    assert.ok(await mission.isHidden())
    await swipe(-162)
    assert.ok(await mission.isVisible())
    await touch.detach()
  }
  async function checkLongCircuit(game, level) {
    await open(game, level)
    if (game === 'qed') await shortBoard()
    await active('tray')
    const add = page.locator('.pb-tray [data-tray]').first()
    for (let i = 0; i < 20 && (await page.locator('.pb-board').boundingBox()).height < height + 120; i++) {
      await add.tap()
    }
    await scrollTo(0)
    await active('tray')
    assert.ok(await mission.isVisible())
    await shot(game + '-top')
    await scrollTo(1)
    await active('tray')
    assert.ok(await mission.isHidden())

    const canvas = () => pane.evaluate(el => ({
      height: el.clientHeight,
      extent: el.scrollHeight,
      offset: el.scrollTop,
      boardBottom: el.querySelector('.pb-board').getBoundingClientRect().bottom,
    }))
    const bottom = await canvas()
    assert.ok(Math.abs(bottom.extent - bottom.height - bottom.offset) <= 1)
    assert.equal(await pane.evaluate(el => getComputedStyle(el).maskImage), 'none')
    for (const [key, name] of [[monitor, 'monitor'], [monitor, null], [tray, 'tray']]) {
      await key.tap()
      await active(name)
      await page.waitForTimeout(250)
      assert.deepEqual(await canvas(), bottom, 'Floating controls moved the canvas at the bottom')
      await shot(game + '-bottom-' + (name ?? 'closed'))
    }
    await pane.locator('.pb-tile').last().tap()
    const cancel = page.locator('.selection-tools [data-action=cancel]')
    await cancel.waitFor()
    assert.deepEqual(await canvas(), bottom, 'Selection tools moved the canvas')
    await cancel.tap()
    await cancel.waitFor({ state: 'hidden' })
    assert.deepEqual(await canvas(), bottom)
    await scrollTo(0)
    await pin.tap()
    assert.equal(await pin.getAttribute('aria-pressed'), 'true')
    await monitor.tap()
    await scrollTo(.5)
    await active('monitor')
    assert.ok(await mission.isVisible())
    await shot(game + '-monitor')
    await tray.tap()
    await active('tray')
    await tray.tap()
    await scrollTo(0)
    await active(null)
    await page.locator('.run-go').tap()
    await page.locator('.monitor-card[data-open]').waitFor()
    await active('monitor')
    console.log(width, level, 'tray, monitor, task pin and submission OK')
  }

  try {
    await page.addInitScript(() => {
      for (const [game, level] of [
        ['state-graph', 'state-graph/rocks'],
        ['qed', 'proof-logic/g-not'],
        ['vision-complete', 'vision-complete/0-1'],
      ]) {
        localStorage.setItem(
          game + '.v3',
          JSON.stringify({ all: true, stamps: {}, seenPower: true, introSeen: { [level]: true } }),
        )
      }
    })
    await checkLongCircuit('state-graph', 'state-graph/rocks')
    await checkLongCircuit('qed', 'proof-logic/g-not')
    // The short straight-through puzzle provides a live run, unlike a missing output that fails immediately.
    await open('vision-complete', 'vision-complete/0-1')
    for (const port of ['.is-out', '.is-in']) {
      const dot = page.locator('.pb-dot' + port + '[data-p]').first()
      await dot.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
      await dot.tap()
    }
    await scrollTo(0)
    assert.equal(await tray.count(), 0)
    await active(null)
    await page.locator('.run-go').tap()
    await page.locator('.run-go.is-busy').waitFor()
    await active('monitor')
    assert.ok(
      (await monitor.isDisabled()) || !(await monitor.isVisible()),
      'folding must be unavailable during verification',
    )
    await scrollTo(1)
    await scrollTo(0)
    await page.waitForTimeout(100)
    assert.equal(await monitor.getAttribute('aria-expanded'), 'true')
    await shot('verification')
    await page.locator('.is-solved').waitFor()
    assert.deepEqual(errors, [])
    console.log(width, 'vision-complete/0-1 locked monitor and completed verification OK')
  } catch (error) {
    console.error(
      page.url(),
      await pane.evaluate((el) => [el.scrollTop, el.clientHeight, el.scrollHeight]).catch(() => null),
      errors,
    )
    await shot('issue')
    throw error
  } finally {
    await page.close()
  }
}

try {
  for (const width of (process.env.WIDTHS || '390').split(',').map(Number)) await checkPhone(width)
} finally {
  await browser.close()
}
