import { createRoot } from 'react-dom/client'
import { Maximize2, Monitor, RotateCcw, Smartphone } from 'lucide-react'
import { currentLang, tr } from '../lang.js'
import { isTextField, landscape, portrait, screenAdvice } from '../shell/viewport.js'
import './screen-notice.css'

function ScreenNotice({ rotate }) {
  return (
    <div>
      <span className="screen-symbol" aria-hidden="true">
        {rotate ? <Smartphone /> : <Monitor />}
        {rotate ? <RotateCcw /> : <Maximize2 />}
      </span>
      <h1 id="screen-title">{rotate ? tr('请旋转至竖屏') : tr('请换用更大的屏幕')}</h1>
      <p id="screen-help">
        {rotate
          ? tr('将设备竖起来，或调大浏览器窗口，即可继续。')
          : tr('也可以放大浏览器窗口，至少留出以下空间。')}
      </p>
      {!rotate && (
        <div className="screen-sizes">
          <span>{tr('竖屏 {width} × {height}', portrait)}</span>
          <span>{tr('横屏 {width} × {height}', landscape)}</span>
        </div>
      )}
    </div>
  )
}

// Wait before the first mount so an unusable visit never opens a level or
// writes a save. Later resizes keep the page, its editors and dialogs alive.
export function startWhenReady(start) {
  let started = false
  let allowedWidth
  let notice
  let root
  const afterTyping = () => requestAnimationFrame(update)
  const stopShortcut = (event) => {
    // Repeated Escape can trigger a non-cancelable native dialog dismissal.
    if (event.key === 'Escape') event.preventDefault()
    event.stopImmediatePropagation()
  }
  function update() {
    const { innerWidth: width, innerHeight: height } = window
    const touch = navigator.maxTouchPoints > 0
    // Use the layout viewport, not visualViewport (pinch zoom / keyboard).
    // Some touch browsers also resize the layout while a field is focused.
    const advice = screenAdvice(width, height, touch ? window.screen : null)
    if (advice && touch && width === allowedWidth && isTextField(document.activeElement)) {
      document.activeElement.addEventListener('blur', afterTyping, { once: true })
      return
    }
    if (!advice) {
      allowedWidth = width
      if (notice?.open) {
        document.documentElement.classList.remove('screen-limited')
        window.removeEventListener('keydown', stopShortcut, true)
        notice.close()
      }
      if (!started) {
        started = true
        start()
      }
      return
    }
    allowedWidth = undefined
    if (!notice) {
      notice = document.createElement('dialog')
      notice.className = 'screen-notice'
      notice.setAttribute('closedby', 'none')
      notice.setAttribute('aria-labelledby', 'screen-title')
      notice.setAttribute('aria-describedby', 'screen-help')
      notice.addEventListener('cancel', (event) => event.preventDefault())
      notice.addEventListener('close', update)
      document.body.append(notice)
      root = createRoot(notice)
    }
    notice.lang = currentLang()
    root.render(<ScreenNotice rotate={advice === 'rotate'} />)
    if (!notice.open) {
      window.addEventListener('keydown', stopShortcut, true)
      notice.showModal()
      document.documentElement.classList.add('screen-limited')
    }
  }
  window.addEventListener('resize', update)
  window.addEventListener('pageshow', update)
  window.addEventListener('langchange', update)
  update()
}
