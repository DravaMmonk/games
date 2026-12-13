import { Check, FastForward } from 'lucide-react'
import RunDock from './RunDock.jsx'

import { tr } from './i18n.js'


const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
/** The number keypad above the run bar while a cell is typed into. extra: { key, label }. */
export function Keypad({ ref, title, note, value, extra, onKey }) {
  const key = (k, cls, label = k, aria) => <button key={k} className={`key ${cls ?? ''}`} type="button" aria-label={aria} onClick={() => onKey(k)}>{label}</button>
  return (
    <div ref={ref} className="pad">
      <div className="pad-top">
        <span><b>{title}</b>{note && <><br /><small role="status">{note}</small></>}</span>
        <div className="pad-val" aria-live="polite">{value || '_'}</div>
      </div>
      <div className="keys">
        {DIGITS.map((k) => key(k))}
        {key('del', 'wide del', tr("删除"))}
        {key('close', 'close-pad', tr("收起"), tr("收起键盘"))}
        {key('ok', 'wide ok', tr("确定"))}
        {extra && key(extra.key, 'full', extra.label)}
      </div>
    </div>
  )
}

/** The run bar's own pictures: a check (检查, 检验) and a double arrow (剪到够). */
export const CheckIcon = () => <Check size={18} aria-hidden="true"/>
export const SkipIcon = () => <FastForward size={18} aria-hidden="true"/>

/** The run bar (the kit's RunDock), with an optional keypad while a number is typed: pad = { title, value, note?, extra?, onKey }. */
export function Dock({ pad, ...dock }) {
  return <div className="dock">{pad && <Keypad {...pad} />}<RunDock {...dock} /></div>
}
