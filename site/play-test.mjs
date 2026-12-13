// Isolated Playwright pages. Load production files from disk unless the test
// supplies its own HTML (single-file export) or explicitly tests a dev server.
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { landscape, portrait } from '../games/kit/shell/viewport.js'

export const base = 'http://127.0.0.1/games/'
const root = fileURLToPath(new URL('./dist-games/', import.meta.url))
export const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined })

async function offline(route, only) {
  const url = new URL(route.request().url())
  if (!url.href.startsWith(base) || (only && url.href !== only)) return route.abort()
  const path = resolve(root, decodeURIComponent(url.pathname.slice('/games/'.length)))
  if (!path.startsWith(root)) return route.abort()
  return route.fulfill({ path }).catch(() => route.abort())
}

// Exercise both minimum layouts with touch. The tablet still uses desktop controls.
export const touchAt = width => width <= 760 || width === landscape.width
export async function openPage(browser, width, { height, errors = [], local = true, only } = {}) {
  const phone = width <= 760
  const touch = touchAt(width)
  const minimum = [portrait, landscape].find(size => size.width === width)
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: { width, height: height ?? minimum?.height ?? (phone ? 844 : 820) },
    isMobile: touch,
    hasTouch: touch,
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(18000)
  page.on('pageerror', (error) => errors.push(error.message))
  if (local) await page.route('**/*', (route) => offline(route, only))
  const press = (item) => (touch ? item.tap() : item.click())
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
  return { page, phone, touch, press, button, errors }
}
