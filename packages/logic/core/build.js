// A definition built from blocks (the take-apart machines of 《数系》, after its blocks level): each row's right side is
// a stack — one base piece (0, the tower x, the machine's result on the tower below …: the row's `choices`) with S
// blocks on it — and a motive's one row is a card picked from a few, a sentence with a hole the tower goes in. Right
// sides are written as everywhere (define.js), so the judge, the trace and the functions later levels get are the
// definition's own.
import { T } from 'kernel/words'
import { subst } from './formula.js'
import { say, sayTerm } from './notation.js'
import { parseS, parseSide } from './schematic.js'
import { checkDefine } from './define.js'
import { traceOf } from './rowValues.js'

const SUCC = 's'
const ups = (n, text) => `${'s('.repeat(n)}${text}${')'.repeat(n)}`

/** A right side as a stack on one of the row's bases: { base, ups }; null when it is none. */
export function stackOf(text, bases) {
  let rest = text
  let n = 0
  while (!bases.includes(rest) && rest.startsWith('s(') && rest.endsWith(')')) { rest = rest.slice(2, -1); n += 1 }
  return bases.includes(rest) ? { base: rest, ups: n } : null
}

/** The right side a stack writes. */
export const stacked = (stack) => (stack ? ups(stack.ups, stack.base) : null)

const trim = (said) => ({ zh: said.zh.trim(), en: said.en.trim() })

export function buildDefinition(level) {
  const judge = checkDefine(level)
  const term = (t) => sayTerm(t, level.notation)
  // A piece: 0 is a block; anything else (x, the machine's result on x) is a tower of unknown height.
  const piece = (t) => ({ label: term(t), tall: !(t.t === 'fn' && t.args.length === 0) })
  const block = trim(term({ t: 'fn', f: SUCC, args: [{ t: 'var', name: '' }] }))
  // The argument a row takes apart, as a stack: S blocks on its bottom piece (0, or the tower x).
  const inputOf = (lhs) => {
    let t = parseSide(lhs).args[level.on]
    let n = 0
    while (t.t === 'fn' && t.f === SUCC && t.args.length === 1) { t = t.args[0]; n += 1 }
    return { base: piece(t), ups: n }
  }
  const at = (picks) => picks.map((pick) => pick ?? '')
  const common = {
    initial: (saved) => (Array.isArray(saved) && saved.length === level.rows.length ? saved : level.rows.map(() => null)),
    keep: (picks) => picks,
    judge: (picks) => judge(at(picks)),
    tabs: level.tests.map((test) => ({ label: term(parseSide(test.term)) })),
    trace: (picks, k = 0) => traceOf(level, at(picks), level.tests[k]),
    block,
  }
  if (level.motive) {
    const hole = { t: 'var', name: '□' }
    return {
      ...common,
      rows: (picks, change) => [{
        kind: 'cards',
        cards: level.motive.choices.map((choice) => ({
          text: say(subst(parseS(choice), 'x', hole), level.notation), on: picks[0] === choice, pick: () => change([choice]),
        })),
      }],
      passed: T('0 槽交出 P(0)，S 槽把 P(x) 变成 P(S x)：每一座塔都得到一个 P 的证明。'),
    }
  }
  return {
    ...common,
    rows: (picks, change) => level.rows.map((row, k) => {
      const stack = picks[k] ? stackOf(picks[k], row.choices) : null
      const set = (next) => change(picks.map((pick, j) => (j === k ? stacked(next) : pick)))
      return {
        kind: 'stack',
        head: term(parseSide(row.lhs)),
        input: inputOf(row.lhs),
        output: stack && { base: piece(parseSide(stack.base)), ups: stack.ups },
        pieces: row.choices.map((base) => ({ ...piece(parseSide(base)), on: stack?.base === base, pick: () => set({ base, ups: stack?.ups ?? 0 }) })),
        up: stack && (() => set({ ...stack, ups: stack.ups + 1 })),
        down: stack && (() => set(stack.ups ? { ...stack, ups: stack.ups - 1 } : null)),
      }
    }),
    passed: T('每个值都正确，每次递归调用的参数都更小，因此这条定义必定终止。'),
  }
}
