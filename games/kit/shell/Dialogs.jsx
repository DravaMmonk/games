import Verdict from './Verdict.jsx'
import { PartArt } from '../play/parts/PartArt.jsx'
import { createElement, isValidElement } from 'react'
import { L, tr } from './i18n.js'
import { Markup } from './Markup.jsx'
import { readShow } from '../engine/views.js'
import Show from '../views/Show.jsx'
import { useOverlay } from './useOverlay.js'
import { usePlainProse } from './useSetting.js'

// Content text: bilingual pairs or a list of them; blank lines separate explanation and formula paragraphs.
function Paragraphs({ text }) {
  const list = Array.isArray(text) ? text : [text]
  return list.filter(Boolean).flatMap(part => String(L(part)).split(/\n\s*\n/)).map((part, i) => <p key={i}><Markup text={part} /></p>)
}

/** A plain dialog: a mono title, lines of text, buttons; the last button is the primary one. `top`: over every other
 *  overlay (a reference clicked inside one). */
export function Dialog({ title, lines, actions, intro, top, onClose }) {
  const overlay = useOverlay(onClose, { modal: true, focus: '.dialog-actions .is-primary' })
  const plain = usePlainProse()
  return (
    <div ref={overlay} className={`dialog-scrim ${top ? 'is-top' : ''}`}>
      <div className={`dialog ${intro ? 'is-intro' : ''}`} role="dialog" aria-modal="true" aria-label={plain(title)}>
        <h2><Markup text={title} /></h2>
        {lines.map((line, index) => <p key={index} style={{ '--line': index }}>{typeof line === 'string' ? <Markup text={line} /> : line}</p>)}
        <div className="dialog-actions">
          {actions.map(([label, action], index) => (
            <button key={label} className={index === actions.length - 1 ? 'is-primary' : ''} onClick={action}>{label}</button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** A task of a level passed (GameShell tasks): what it taught, and the way on to the next task. */
export function TaskDoneDialog({ game, level, task, index, next, revisit, onStay, onNext }) {
  const overlay = useOverlay(onStay, { modal: true, focus: '.dialog-actions .is-primary' })
  return (
    <div ref={overlay} className="dialog-scrim">
      <div className="dialog is-solved" role="dialog" aria-modal="true" aria-label={tr('任务完成')}>
        <div className="solved-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" /><path d="M12 20.5l5.5 5.5L28.5 14" /></svg></div>
        <h2>{game.levelLabel(level)} <Markup text={level.title} /> · {L({ zh: `任务 ${index + 1}`, en: `Task ${index + 1}` })}</h2>
        <Paragraphs text={task.after} />
        {revisit && <p>{tr('本关还有未完成的必做任务，完成后才能通过整关。')}</p>}
        <div className="dialog-actions">
          <button onClick={onStay}>{tr('留在这里')}</button>
          <button className="is-primary" onClick={onNext}><Markup text={!next ? tr('返回关卡地图') : revisit ? (next.step ? tr("返回未完成任务：{value}", {value: L(next.step)}) : tr('返回未完成任务')) : (next.step ? tr("下一个任务：{value}", {value: L(next.step)}) : tr('下一个任务'))} /></button>
        </div>
      </div>
    </div>
  )
}

/** A level passed: what it taught, what it unlocked, its key idea, and the way back to the map. */
export function SolvedDialog({ game, level, unlocked, onStay, onExit, onNext }) {
  const overlay = useOverlay(onStay, { modal: true, focus: '.dialog-actions .is-primary' })
  const note = game.note(level)
  // What else passing it gives, as the game says it: a label and rendered lines.
  const passed = game.passed(level)
  const opened = [
    ...unlocked.levels.map((next) => ({ key: `level:${next.id}`, kind: 'level', chip: game.levelLabel(next), label: next.title })),
    ...unlocked.rewards.map(item => ({ ...item, key: `${item.kind}:${item.key}` })),
  ]
  return (
    <div ref={overlay} className="dialog-scrim">
      <div className="dialog is-solved" role="dialog" aria-modal="true" aria-label={tr("通过")}>
        <div className="solved-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" /><path d="M12 20.5l5.5 5.5L28.5 14" /></svg></div>
        <h2>{game.levelLabel(level)} <Markup text={level.title} /></h2>
        {level.afterTitle && <h3 className="dialog-title"><Markup text={level.afterTitle} /></h3>}
        <Paragraphs text={level.after} />
        {level.afterShow && <Show {...readShow(level.afterShow)} scene="figure" />}
        {note && note !== level.after && <p className="dialog-note"><span className="panel-label">{tr('要点')}</span><span><Markup text={note} /></span></p>}
        {passed && (
          <div className="dialog-note">
            <span className="panel-label">{L(passed.label)}</span>
            <div className="dialog-lines">{passed.lines.map((line, k) => <div key={k}>{line}</div>)}</div>
          </div>
        )}
        {opened.length > 0 && (
          <div className="unlocked">
            <span className="panel-label">{tr("解锁")}</span>
            <ul className="unlocked-list">
              {opened.map(({ key, kind, label, chip, family, icon, caption, part }) => (
                <li key={key} className="unlocked-item" data-kind={kind} data-family={family}>
                  {chip && <span className="map-node-id">{chip}</span>}
                  {(part || icon) && <i className="family-chip">
                    {part ? <PartArt part={part} state="pass" size={23} /> : createElement(icon, { size: 14, strokeWidth: 1.7 })}
                  </i>}
                  <Markup text={label} />{caption && <small className="unlocked-caption">{L(caption)}</small>}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="dialog-actions">
          <button onClick={onStay}>{tr('留在这里')}</button>
          <button className={!onNext ? 'is-primary' : undefined} onClick={onExit}>{tr('返回关卡地图')}</button>
          {onNext && <button className="is-primary" onClick={onNext}>{L({ zh: '下一关', en: 'Next level' })} · {game.levelLabel(unlocked.next)}</button>}
        </div>
      </div>
    </div>
  )
}

/** A run that did not pass: what went wrong (`extra`, more to show under it, is markup or a React element), and from
 *  the second miss on, the level's hint. */
export function FailDialog({ fail, fails, onClose }) {
  const overlay = useOverlay(onClose, { modal: true, focus: '.dialog-actions .is-primary' })
  const hint = fail.hint
  return (
    <div ref={overlay} className="dialog-scrim">
      <div className="dialog is-failed" role="dialog" aria-modal="true" aria-label={tr("未通过")}>
        <h2><Verdict pass={false} /></h2>
        {fail.head && <h3 className="dialog-title"><Markup text={fail.head} /></h3>}
        <Paragraphs text={fail.body} />
        {fail.extra && (isValidElement(fail.extra) ? <div className="dialog-extra">{fail.extra}</div> : <div className="dialog-extra"><Markup text={fail.extra} /></div>)}
        {hint && (fails >= 2
          ? <p className="dialog-note"><span className="panel-label">{tr('提示')}</span><span><Markup text={hint} /></span></p>
          : <p className="dialog-quiet">{tr('再失败一次后，这里将给出提示。')}</p>)}
        <div className="dialog-actions">
          {fail.cta && <button onClick={() => { onClose(); fail.cta.fn() }}>{L(fail.cta.label)}</button>}
          <button className="is-primary" onClick={onClose}>{tr('返回修改')}</button>
        </div>
      </div>
    </div>
  )
}
