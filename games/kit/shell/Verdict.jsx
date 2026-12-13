import { CircleCheck, CircleHelp, CircleX } from 'lucide-react'
import { L, tr } from './i18n.js'
import { WORDS } from './words.js'

/** A check belongs to the answer it marks. A blank answer has no truth value yet. */
export default function Verdict({ pass, unanswered = false, corner = false }) {
  const Mark = unanswered ? CircleHelp : pass ? CircleCheck : CircleX
  const label = unanswered ? tr('未作答') : pass ? L(WORDS.passed) : tr('答错')
  return <Mark className={`verdict ${pass ? 'is-pass' : 'is-fail'}${corner ? ' is-corner' : ''}`} size={18} strokeWidth={2.6} role="img" aria-label={label} />
}
