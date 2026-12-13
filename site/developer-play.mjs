// Run after npm run build:games. Every request is fulfilled from dist-games,
// including the portable game runtime, in a fresh profile per game and size.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { base, launch, openPage } from './play-test.mjs'
import english from '../games/kit/i18n/en.json' with { type: 'json' }

const courses = [
  ['qed', 'proof-logic/table'],
  ['state-graph', 'state-graph/trace'],
  ['vision-complete', 'vision-complete/0-1'],
]

async function exercise(browser, width, gameId, levelId) {
  const { page, errors, press, button } = await openPage(browser, width)
  const title = page.locator('[data-edit="title"]:visible').first()
  const heading = page.locator('.level-name:visible, .brief-head h1:visible').first()
  const editor = button('编辑关卡')
  const apply = button('保存并应用')
  const upload = page.locator('input[aria-label="导入关卡或课程"]')
  const save = () => page.evaluate((key) => localStorage.getItem(key), gameId + '.v3')
  const shot = async (stage) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + width + '-' + gameId + '-' + stage + '.png' })
  }
  async function toggle(enabled) {
    await press(button('设置'))
    const control = page.getByRole('switch', { name: '开发者模式' })
    await control.waitFor()
    assert.equal(await control.getAttribute('aria-checked'), String(!enabled))
    await press(control)
    await control.waitFor({ state: 'hidden' })
  }
  async function openFiles() {
    await press(editor)
    await press(page.getByRole('tab', { name: '文件', exact: true }))
    await upload.waitFor({ state: 'attached' })
    await shot('files')
  }
  async function download(name, suffix) {
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 45000 }), press(button(name))])
    assert.ok(file.suggestedFilename().endsWith(suffix), file.suggestedFilename())
    assert.equal(await file.failure(), null)
    return readFile(await file.path(), 'utf8')
  }
  const importText = (text) =>
    upload.setInputFiles({
      name: 'level.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    })
  async function savedTitle(name) {
    await apply.waitFor({ state: 'hidden' })
    await page.locator('[data-edit="title"]:visible').filter({ hasText: name }).first().waitFor()
    assert.equal((await title.innerText()).trim(), name)
  }

  try {
    const url = base + gameId + '/index.html?level=' + encodeURIComponent(levelId)
    await page.goto(url)
    await heading.waitFor()
    const power = page.locator('.dialog.is-intro .is-primary')
    if (await power.isVisible()) await press(power)
    await press(page.locator('.intro-close'))
    await page.locator('.intro-card').waitFor({ state: 'hidden' })
    const original = (await heading.innerText()).trim()
    const progress = await save()
    assert.ok(progress, 'Expected a player save after closing the introduction')

    await toggle(true)
    // The game language drives the tools. The editor's own language picker
    // only changes which translation is being written.
    const en = english.ui
    await press(button('设置'))
    await press(button('English'))
    await page.getByRole('switch', { name: en['开发者模式'] }).waitFor()
    await page.keyboard.press('Escape')
    await press(button(en['编辑关卡']))
    const language = page.getByRole('combobox', { name: en['编辑语言'], exact: true })
    const translation = page.getByRole('textbox', { name: en['标题'], exact: true }).first()
    assert.equal(await language.inputValue(), 'en')
    const englishTitle = 'Lighthouse ' + width
    await translation.fill(englishTitle)
    await language.selectOption('zh')
    assert.equal(await translation.inputValue(), original)
    await language.selectOption('en')
    assert.equal(await translation.inputValue(), englishTitle)
    await page.keyboard.press('Control+s')
    await savedTitle(englishTitle)
    await press(button(en['设置']))
    await press(button('简体中文'))
    await page.keyboard.press('Escape')
    await press(title)
    const input = page.locator('.dev-fields [aria-label="标题"]').first()
    const edited = '灯塔练习' + width
    assert.equal(await input.inputValue(), original)
    await input.fill(edited)
    if (gameId === 'qed') {
      const pick = page.locator('.df-choice[aria-label="提问"]').first()
      assert.equal(await pick.inputValue(), 'fill')
      assert.equal(await pick.locator('option:checked').innerText(), '逐行填表')
      await pick.selectOption('counter')
      await press(button('撤销编辑'))
      assert.equal(await pick.inputValue(), 'fill')
    }
    await shot('edit')
    await press(apply)
    await savedTitle(edited)
    await openFiles()
    const data = JSON.parse(await download('导出关卡', '.json'))
    assert.equal(data.format, 'learning-engine')
    assert.equal(data.version, 1)
    assert.equal(data.type, 'level')
    assert.equal(data.gameId, gameId)
    assert.equal(data.level.id, levelId)
    assert.equal(data.level.title.zh, edited)
    assert.equal(data.level.title.en, englishTitle)
    assert.ok(data.level.tasks.length)

    // A failed import has no side effects. A valid file of the same name can
    // immediately follow it and must insert a separate playable lesson.
    await importText('{ broken')
    await page
      .getByText(/不是有效的 JSON/)
      .first()
      .waitFor()
    assert.equal(await button('确认导入').count(), 0)
    const imported = '课堂练习' + width
    data.level.title.zh = imported
    await importText(JSON.stringify(data))
    await press(button('确认导入'))
    await press(apply)
    await savedTitle(imported)
    await press(button('试玩本关'))
    await button('返回编辑').waitFor()
    if (await page.locator('.intro-close').isVisible()) await press(page.locator('.intro-close'))
    assert.equal((await heading.innerText()).trim(), imported)
    assert.equal(await title.count(), 0)
    await shot('preview')
    await press(button('返回编辑'))
    await savedTitle(imported)
    await openFiles()
    const copy = JSON.parse(await download('导出关卡', '.json')).level
    assert.notEqual(copy.id, levelId)
    assert.equal(copy.title.zh, imported)
    assert.notEqual(copy.tasks[0].id, data.level.tasks[0].id)
    const course = JSON.parse(await download('导出课程', '.json'))
    assert.equal(course.type, 'project')
    assert.equal(course.gameId, gameId)
    assert.equal(course.project.levels.find((level) => level.id === levelId)?.title.zh, edited)
    assert.equal(course.project.levels.find((level) => level.id === copy.id)?.title.zh, imported)
    const html = await download('导出游戏', '.html')
    const payload = html.match(/<script[^>]+id="game-project"[^>]*>([\s\S]*?)<\/script>/)
    assert.ok(payload, 'Expected embedded game data')
    assert.ok(
      isDeepStrictEqual(JSON.parse(payload[1]), course.project),
      'The HTML should include the full saved course',
    )
    assert.match(html, /<script[^>]+id="game-runtime"/)

    await page.keyboard.press('Escape')
    await upload.waitFor({ state: 'detached' })
    await toggle(false)
    await title.waitFor({ state: 'hidden' })
    assert.equal(await save(), progress, 'Editing should leave the player save untouched')
    await page.reload()
    await heading.waitFor()
    assert.equal((await heading.innerText()).trim(), original)
    assert.equal(await save(), progress)
    await toggle(true)
    await savedTitle(imported)
    await toggle(false)
    await title.waitFor({ state: 'hidden' })
    assert.equal(await save(), progress)
    assert.deepEqual(errors, [])
    console.log(gameId, width, 'edit, JSON round trip, invalid import, preview, HTML and save isolation passed')
  } catch (error) {
    await shot('error').catch(() => {})
    console.error(gameId, width, errors, (await page.locator('body').innerText()).slice(-500))
    throw error
  } finally {
    await page.close()
  }
}

const browser = await launch()
try {
  const selected = process.env.ONLY ? courses.filter(([id]) => process.env.ONLY.split(',').includes(id)) : courses
  assert.ok(selected.length, 'No course selected')
  for (const width of (process.env.WIDTHS || '390,1366').split(',').map(Number)) {
    for (const [game, level] of selected) await exercise(browser, width, game, level)
  }
} finally {
  await browser.close()
}
