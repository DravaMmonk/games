// Build a one-lesson game from the ordinary course UI, then run only its
// downloaded file. No hub, source manifest or asset URL may be requested.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { base, launch, openPage } from './play-test.mjs'

const browser = await launch()
const errors = []
const create = async (local = true) => (await openPage(browser, 390, { height: 840, errors, local })).page
async function enter(p) {
  await p.locator('.level-name, .brief-head h1').first().waitFor()
  const button = p.locator('.dialog.is-intro .is-primary')
  if (await button.isVisible()) await button.tap()
  const intro = p.locator('.intro-close')
  if (await intro.isVisible()) await intro.tap()
  await p.getByRole('button', { name: '设置', exact: true }).tap()
  await p.getByRole('switch', { name: '开发者模式' }).tap()
  await p.locator('[data-edit="title"]').first().waitFor()
}
async function check(id) {
  const p = await create()
  const click = async (name) => p.getByRole('button', { name, exact: true }).tap()
  const tab = async (name) => p.getByRole('tab', { name, exact: true }).tap()
  try {
    await p.goto(base + id + '/index.html')
    await enter(p)
    await click('编辑关卡')
    await tab('文件')
    await click('新建课程')
    await click('继续')
    const title = '观潮笔记 ' + id
    const input = p.locator('.dev-fields [aria-label=标题]').first()
    await input.fill(title)
    await tab('关卡')
    await input.fill('第一课')
    await click('保存并应用')
    await p.locator('[data-edit="title"]').filter({ hasText: '第一课' }).first().waitFor()
    await click('编辑关卡')
    await tab('文件')
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 40000 }), click('导出游戏')])
    const body = await readFile(await download.path())
    const copy = await create(false)
    const extra = []
    const url = 'http://127.0.0.1/lesson.html'
    await copy.route('**/*', (route) => {
      if (route.request().url() === url) return route.fulfill({ body, contentType: 'text/html; charset=utf-8' })
      extra.push(route.request().url().slice(0, 140))
      return route.abort()
    })
    await copy.goto(url)
    await enter(copy)
    assert.equal(await copy.locator('[data-edit="title"]').first().innerText(), '第一课')
    assert.ok((await copy.title()).includes(title))
    await copy.getByRole('button', { name: '编辑关卡', exact: true }).tap()
    await copy.getByRole('combobox', { name: '选择编辑的关卡' }).waitFor()
    assert.equal(await copy.locator('.de-location optgroup option').count(), 1)
    const offlineClick = (name) => copy.getByRole('button', { name, exact: true }).tap()
    const offlineTab = (name) => copy.getByRole('tab', { name, exact: true }).tap()
    await offlineTab('课程')
    await offlineClick('新建章节')
    await copy.locator('.dev-fields [aria-label=标题]').first().fill('第二章')
    await offlineTab('编排')
    await offlineClick('复制关卡')
    const move = copy.getByRole('combobox', { name: '移动到其他章节' })
    await move.selectOption({ index: 0 })
    await offlineTab('关卡')
    assert.equal(await copy.locator('.de-location optgroup').count(), 2)
    assert.equal(await copy.locator('.de-location optgroup').first().locator('option').count(), 2)
    const changed = '跨章练习'
    await copy.locator('.dev-fields [aria-label=标题]').first().fill(changed)
    await offlineClick('保存并应用')
    await copy.locator('[data-edit="title"]').filter({ hasText: changed }).first().waitFor()
    await offlineClick('编辑关卡')
    await offlineTab('课程')
    await copy.getByRole('combobox', { name: '课程与章节' }).selectOption({ label: '第二章' })
    await offlineClick('移除章节')
    await offlineClick('移除')
    await offlineClick('保存并应用')
    await copy.locator('[data-edit="title"]').filter({ hasText: changed }).first().waitFor()
    assert.deepEqual(extra, [])
    await copy.close()
    console.log(id, 'new game, saved play, exported HTML and offline re-edit passed')
  } catch (error) {
    console.error(id, (await p.locator('body').innerText()).slice(-395))
    throw error
  } finally {
    await p.close()
  }
}
try {
  for (const id of (process.env.ONLY || 'qed,state-graph,vision-complete').split(',')) await check(id)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
