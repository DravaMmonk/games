import { scenery, airship } from './kit/art/scenery.js'
import { recentLevel } from './kit/shell/recent.js'

import { GAMES } from 'virtual:game-catalog'
import { currentLang, tr } from './kit/lang.js'
import { paintText } from './kit/bar.js'
import { mountHubBar } from './hub-bar.jsx'
import { applyTheme, currentTheme } from './kit/theme.js'
import { solvedCount } from './kit/shell/progress.js'
import { startWhenReady } from './kit/app/ScreenNotice.jsx'
import { registerOffline } from './kit/app/offline.js'

function render() {
  const safe = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')
  const en = currentLang() === 'en',
    pick = (x) => (typeof x === 'string' ? x : en ? x.en : x.zh)
  const catalog = GAMES.filter((g) => !g.hidden)
  const recent = recentLevel()
  const play = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2q0-1 1.5 0L14 7q1.5 1 0 2l-8.5 5Q4 15 4 14Z"/></svg>'
  const last = catalog.find((g) => g.id === recent?.game)
  document.querySelector('.hub-hero').classList.toggle('has-recent', Boolean(last))
  document.querySelector('.hub-copy h1').textContent = last
    ? pick(last.title)
    : en ? 'Choose a game' : '选择游戏'
  document.querySelector('.hub-sky').innerHTML = airship()
  document.querySelector('#recent').innerHTML = last
    ? `<a href="${last.id}/index.html${recent.level ? '?level=' + encodeURIComponent(recent.level) : ''}">${play}${en ? 'Continue' : '继续游玩'}<span class="recent-name"> · ${safe(pick(last.title))}</span></a>`
    : ''
  document.querySelector('#games').innerHTML = catalog
    .map((g) => {
      const done = Math.min(solvedCount(g.id), g.levels)
      const count = tr('已通过 {done} / {length} 关', { done, length: g.levels })
      return `<article class="game">
      ${scenery(g.art)}
      <a class="game-body" href="${g.id}/index.html" aria-labelledby="game-title-${g.id}" aria-describedby="game-count-${g.id}">
        <p class="game-meta">${safe(pick(g.topic))}${g.dev ? `<em class="dev-tag">${tr('开发中')}</em>` : ''}${g.author ? `<span class="game-author">${tr('作者')} <b>${safe(g.author)}</b></span>` : ''}</p>
        <h2 class="game-title"><span id="game-title-${g.id}">${safe(pick(g.title))}</span></h2>
        <p class="game-desc">${safe(pick(g.lede))}</p>
        <div class="game-foot">
          <span class="meter" aria-hidden="true"><i style="width:${(done / Math.max(1, g.levels)) * 100}%"></i></span>
          <span class="game-count" id="game-count-${g.id}"><span>${count}</span><b aria-hidden="true">${done} / ${g.levels}</b></span>
          <b class="game-go"><em>${tr('进入游戏')}</em><span>${play}</span></b>
        </div>
      </a></article>`
    })
    .join('')
}

function paintPage() {
  document.title = tr('图灵模拟器 · Turing Simulator')
  document.querySelector('meta[name="description"]').content = tr(
    '图灵模拟器：把所有知识地图变成图灵完备风格的游戏。视觉完备（计算机视觉）、状态之图（动态规划）、证明完毕（形式化证明）。',
  )
}

document.body.hidden = false
startWhenReady(() => {
  mountHubBar(document.querySelector('#hub-bar'))
  addEventListener('langchange', () => {
    paintText()
    paintPage()
    render()
  })
  applyTheme(currentTheme())
  paintText()
  paintPage()
  render()
  // Progress may change in another tab.
  addEventListener('pageshow', (e) => {
    if (e.persisted) render()
  })
  addEventListener('themechange', render)
  addEventListener('storage', (e) => {
    if (e.key === 'games.lastPlayed') render()
  })
})
registerOffline(new URL('./', location.href))
