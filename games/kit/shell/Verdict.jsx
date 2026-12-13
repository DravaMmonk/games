import { CircleAlert, CircleCheck } from 'lucide-react'
import { failureText } from '../engine/failure-text.js'
import { L } from './i18n.js'

// What a check or a run came to, in a line under the play area, the same in every game: green when it passed, red
// with the reason when it did not.
export default function Verdict({ pass, failure, compact = false, children }) {
  const Status = pass ? CircleCheck : CircleAlert
  return <p className={`verdict ${pass ? 'is-pass' : 'is-fail'}${compact ? ' is-compact' : ''}`} role="status">
    <Status size={19} strokeWidth={2.2} aria-hidden="true" />
    <span>{failure ? L(failureText(failure)) : children}</span>
  </p>
}
