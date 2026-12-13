// A truth-circuit level (《证明完毕》, ../gates.js) as the kernel's circuit screen plays it (../../../shell/CircuitScreen.jsx):
// a card for each letter on the left, the sentence's output on the right, gates as parts. The tests are the rows of the
// sentence's truth table, picked in the table itself, its target column as the play says (../plays.js), and a run goes
// down the table a row at a time, stopping on the first row it gets wrong. Blind puzzles hide the translated formula. A gate
// the player built opens to show the board it runs.
import { T } from 'kernel/words'
import { runGates } from '../../core/gates.js'
import { gatesPlayFor } from '../../core/plays.js'
import { translationStatements } from './translation.js'

const TF = (v) => (v === undefined || v === null ? '—' : v ? T("真") : T("假"))

export const gatesScreen = {
  course: (game) => game.logic.truthCircuits,
  play: { runLevel: runGates, show: TF },
  table: gatesPlayFor,
  told: (level, _test, { progress }) => translationStatements(level, progress),
  readouts: (level, _circuit, { score }) => [{ value: score.steps, label: T('门') }, level.budget !== undefined && { value: level.budget, label: T('最多') }],
  says: {
    go: T('逐行运行'),
    done: T('真值表全部正确'),
    pass: T('全部通过，电路在每组输入下都给出了正确的真值。'),
    fail: T('这一行的结果错误，运行停在这里。板上每个元件显示它在这一行算出的值。'),
  },
  canvas: { height: 110 },
}
