import { useId } from 'react'
import { Inbox, Waves } from 'lucide-react'
import { PlayConsole, PlayDock } from './Frame.jsx'
import './floating-console.css'

// Keep both panels mounted. Switching views must preserve
// tray scroll position, the chosen test, focus and the board's drag sensors.
export default function FloatingConsole({ panels, tray, monitor, monitorControl, feedback, action, busy, translate }) {
  const label = (zh, en) => translate({ zh, en })
  const trayName = label('元件托盘', 'Parts tray')
  const screen = monitorControl?.label ?? label('监视区', 'Monitor')
  const labels = { tray: trayName, monitor: screen }
  const id = useId()
  const active = panels.tool

  function panel(name, body) {
    return body && (
      <section key={name} id={id + name} className={'float-card ' + name + '-card'}
        aria-label={labels[name]} data-open={active === name || undefined} inert={active !== name}>
        {body}
      </section>
    )
  }
  function toggle(name, Icon) {
    const open = active === name
    const caption = (open ? label('收起', 'Close ') : label('展开', 'Open ')) + labels[name]
    return (
      <button type="button" className={'float-key ' + name + '-key'} aria-label={caption} title={caption}
        aria-expanded={open} aria-controls={id + name} disabled={busy}
        onClick={() => panels.chooseTool(open ? null : name)}>
        <Icon size={24} strokeWidth={2.25} aria-hidden="true" />
      </button>
    )
  }
  return (
    <PlayConsole className="float-console" busy={busy}>
      <div className="float-deck" data-active={active}>
        {feedback}
        {panel('tray', tray)}
        {panel('monitor', monitor)}
      </div>
      <PlayDock className="float-keys">
        {tray && toggle('tray', Inbox)}
        {monitor && toggle('monitor', monitorControl?.icon ?? Waves)}
        {action}
      </PlayDock>
    </PlayConsole>
  )
}
