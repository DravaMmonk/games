import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CircleHelp, Scan, XCircle } from 'lucide-react'
import { pixelText, readCell } from 'kernel/view'
import { GridView, GridPicture } from 'kernel/view'
import { useMark } from 'kernel/view'
import { L, keyOf } from "kernel/view"
import { tr } from 'kernel/words'
import './grid-probe.css'

/** Inspect the inputs and outputs of a black box, then identify its operation. */
export default function GridProbe({ resource, renderPlay, toast }) {
  const { examples, run, question, answers, judge, wrong, rangeFor } = resource
  const mark = useMark()
  const [active, setActive] = useState(0)
  const [answer, setAnswer] = useState(null)
  const [rejected, setRejected] = useState(null)
  const response = useRef(null)
  useLayoutEffect(() => {
    if (rejected !== null) response.current?.scrollIntoView({ block: 'nearest' })
  }, [rejected])
  const [point, setPoint] = useState(null)
  const { input } = examples[active]
  const output = useMemo(() => run(input), [run, input])
  const inputRead = point && readCell(point, point.source, input)
  const outputRead = point && readCell(point, point.source, output)
  const select = (index) => {
    setActive(index)
    setPoint(null)
    setRejected(null)
  }
  const choose = (choice) => {
    setAnswer(choice)
    setRejected(null)
  }
  const check = () => {
    if (answer === null) {
      toast(L({ zh: '先选一个答案。', en: 'Choose an answer first.' }))
      return false
    }
    const ok = judge(answer)
    setRejected(ok ? null : answer)
    return Boolean(ok)
  }
  const figure = (value, label, reading) => {
    const pick = (x, y) => setPoint({ x, y, source: value })
    return (
      <figure>
        <GridView value={value} range={rangeFor(value)} label={label} cell={176 / value.w} grid mark={reading} onPick={pick} onHover={pick} />
        <figcaption>{label}</figcaption>
      </figure>
    )
  }

  return renderPlay(
    <div className="probe">
      <div className="probe-inputs" role="radiogroup" aria-label={tr('测试图')}>
        {examples.map(({ label, input }, index) => (
          <button key={keyOf(label)} type="button" role="radio" aria-checked={active === index} className={`probe-choice ${active === index ? 'is-active' : ''}`} {...mark(`probes[${index}]`, 'task', () => select(index))} onClick={() => select(index)}>
            <GridPicture value={input} range={rangeFor(input)} scale={56 / input.w} />
            <span>{L(label)}</span>
          </button>
        ))}
      </div>
      <div className="probe-machine">
        {figure(input, tr("输入"), inputRead)}
        <div className="probe-box" aria-hidden="true"><ArrowRight /><CircleHelp /><ArrowRight /></div>
        {figure(output, tr("输出"), outputRead)}
      </div>
      <p className="pixel-probe" aria-live="polite">
        <Scan size={17} aria-hidden="true" /><span>
        {point ? <>{tr("第 {value} 列、第 {value2} 行：", {value: point.x + 1, value2: point.y + 1})}{tr('输入 ')}<b>{pixelText(inputRead.value, 3)}</b>{tr('，输出 ')}<b>{pixelText(outputRead.value, 3)}</b></>
          : L({ zh: '点选像素，比较前后的数值', en: 'Select a pixel to compare values' })}</span>
      </p>
      <div className="probe-question">
        <p {...mark('question')}>{L(question)}</p>
        <div className="probe-answers">
          {answers.map((choice, index) => (
            <button key={keyOf(choice)} type="button" {...mark(`answers[${index}]`)} aria-pressed={choice === answer} aria-invalid={rejected === choice || undefined} onClick={() => choose(choice)}>{L(choice)}</button>
          ))}
        </div>
        <p ref={response} className="probe-feedback" aria-live="polite">{rejected !== null && <><XCircle size={18} aria-hidden="true" /><span>{`${tr("不是 {value}。", {value: L(rejected)})}${L(wrong)}`}</span></>}</p>
      </div>
    </div>,
    { check },
  )
}
