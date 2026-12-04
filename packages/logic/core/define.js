// Defining a function (《证明完毕》 chapter 12, the definition board): one row for each constructor of the argument it
// takes apart (the cases its type's declaration gives), or one for each value of a condition (true, false); the
// player picks each row's right side from a few. The kernel accepts a definition when it computes what it should and
// when every call of the function on a right side takes apart a smaller argument: one built inside the constructor of
// that row's left side. Such a definition is one use of the recursor, so it always stops.
//
// A level: { kind: 'logic/define', fn, on: the index of the argument taken apart (none for a definition by a condition),
// rows: [{ lhs, when?, choices: [rhs] }], tests: [{ term, value }], solution: [rhs], naive?: [rhs], defs?: the
// definitions it uses (by name, course.js) }; terms are written
// as everywhere (u … z, xs, ys, zs variables; schematic.js). The equations (`equations`) are what later levels get by
// the function's name (course.js).
import { cases, failureReason, hidden, inOrder, property, sameAs, sideOf } from 'kernel'
import { all, imp, same, sameTerm, showTerm, subst } from './formula.js'
import { say as sayFormula, sayTerm } from './notation.js'
import { parseS, parseSide } from './schematic.js'
import { T } from 'kernel/words'

const shown = value => ({ zh: String(sideOf(value, 'zh')), en: String(sideOf(value, 'en')) })

/** Most rewrites one test may take before it counts as never stopping. */
export const BUDGET = 200

/** The definition as equations, written as a level's definitions are: 'c ⟹ l = r' or 'l = r'. */
export const equations = (level, picks) => level.rows.map((row, k) => `${row.when ? `${row.when} ⟹ ` : ''}${row.lhs} = ${picks[k]}`)

const isVar = (t) => t.t === 'var'
// σ extended so that the pattern (its variables standing for anything) is t; null when it cannot be.
function match(p, t, σ) {
  if (isVar(p)) {
    if (!Object.hasOwn(σ, p.name)) return { ...σ, [p.name]: t }
    return sameTerm(σ[p.name], t) ? σ : null
  }
  if (isVar(t) || p.f !== t.f || p.args.length !== t.args.length) return null
  let cur = σ
  for (let k = 0; k < p.args.length && cur; k++) cur = match(p.args[k], t.args[k], cur)
  return cur
}
const fill = (t, σ) => (isVar(t) ? (Object.hasOwn(σ, t.name) ? σ[t.name] : t) : { ...t, args: t.args.map((a) => fill(a, σ)) })
// A row as a rule: its left and right sides, and its condition (an equation) if it has one.
const ruleOf = (text) => {
  const [cond, eq] = text.includes('⟹') ? text.split('⟹').map((x) => x.trim()) : [null, text]
  const [lhs, rhs] = parseS(eq).args
  const c = cond ? parseS(cond) : null
  return { lhs, rhs, when: c && { l: c.args[0], r: c.args[1] } }
}

class Loops extends Error {}
/** A term worked out with the equations, innermost first, the first that fits; throws Loops past the budget. */
function normal(t, rules, spent) {
  if (isVar(t)) return t
  const inner = { ...t, args: t.args.map((a) => normal(a, rules, spent)) }
  for (const r of rules) {
    const σ = match(r.lhs, inner, {})
    if (!σ) continue
    if (r.when && !sameTerm(normal(fill(r.when.l, σ), rules, spent), normal(fill(r.when.r, σ), rules, spent))) continue
    if (++spent.n > BUDGET) throw new Loops()
    return normal(fill(r.rhs, σ), rules, spent)
  }
  return inner
}

/** What a term works out to with these equations: { value } or { loops: true }. */
export function evaluate(text, eqs) {
  const rules = eqs.map(ruleOf)
  try {
    return { value: normal(parseSide(text), rules, { n: 0 }) }
  } catch (e) {
    if (e instanceof Loops) return { loops: true }
    throw e
  }
}

// The calls of fn in a term.
const callsIn = (t, fn) => (isVar(t) ? [] : [...(t.f === fn ? [t] : []), ...t.args.flatMap((a) => callsIn(a, fn))])
// The variables strictly inside a pattern (not the pattern itself).
const inside = (p) => (isVar(p) ? [] : p.args.flatMap((a) => (isVar(a) ? [a.name] : [...inside(a)])))
/** The first recursive row whose call does not take apart a smaller argument. */
function nondecreasingRow(level, picks) {
  return level.rows.findIndex((row, k) => {
    const lhs = parseSide(row.lhs)
    const calls = callsIn(parseSide(picks[k]), level.fn)
    if (level.on == null) return calls.length > 0
    const room = inside(lhs.args[level.on])
    return calls.some((c) => !isVar(c.args[level.on]) || !room.includes(c.args[level.on].name))
  })
}

/**
 * The tower a term is: one-argument constructors stacked on a base (s(s(zero)) is two blocks on zero), the base and the
 * terms from it up, or null for any other term.
 */
export function towerOf(t) {
  const layers = [t]
  while (!isVar(layers[0]) && layers[0].args.length === 1) layers.unshift(layers[0].args[0])
  return isVar(layers[0]) || layers[0].args.length ? null : layers
}

/**
 * A test worked out layer by layer, from the bottom block up: the call on each tower under the argument the function
 * takes apart, the row of the definition it takes and what it works out to. Null when that argument is no tower.
 */
export function unwind(level, picks, test) {
  const call = parseSide(test.term)
  const tower = level.on == null ? null : towerOf(call.args[level.on])
  if (!tower) return null
  const written = picks.map(Boolean)
  const eqs = [...(level.defs ?? []), ...equations(level, picks).filter((_, k) => written[k])]
  return tower.map((layer) => {
    const here = { ...call, args: call.args.map((a, k) => (k === level.on ? layer : a)) }
    const row = level.rows.findIndex((r) => match(parseSide(r.lhs), here, {}))
    const got = written[row] ? evaluate(showTerm(here), eqs) : null
    return { layer, call: here, row, value: got?.value ?? null, loops: Boolean(got?.loops) }
  })
}

/*
 * The output that depends on the input (a level's `motive`: { base, step, choices }): the machine's 0 slot gives a proof
 * of `base`, its S slot turns a proof for x into one for S x (`step`, ∀x. A → B). The player writes P(x), what the output
 * says about the input x; the machine fits when the 0 slot gives P(0) and the S slot takes P(x) to P(S x): then it gives
 * a proof of P(n) for every tower n, which is what induction says.
 */
const X = 'x'
const motiveOf = (pick) => (pick ? parseS(pick) : null)
const stepOf = (level) => parseS(level.motive.step)
const suc = (t) => ({ t: 'fn', f: 's', args: [t] })

/** Each layer of a tower with the motive P: what it should give (P of the layer), what the slot gives, and whether they agree. */
export function motiveTrace(level, pick, test) {
  const P = motiveOf(pick)
  const tower = towerOf(parseSide(test.term))
  if (!tower) return null
  const step = stepOf(level)
  const base = parseS(level.motive.base)
  return tower.map((layer, k) => {
    const wants = P && subst(P, X, layer)
    if (k === 0) return { layer, row: 0, wants, gives: base, takes: null, fits: Boolean(P) && same(wants, base) }
    const below = tower[k - 1]
    const takes = subst(step.body.a, step.v, below)
    const gives = subst(step.body.b, step.v, below)
    return { layer, row: 1, wants, gives, takes, fits: Boolean(P) && same(gives, wants) && same(takes, subst(P, X, below)) }
  })
}

function checkMotive(level) {
  const say = (f) => sayFormula(f, level.notation)
  return inOrder(
    property(([pick]) => Boolean(pick), () => ({ why: T("先写出 P(x)") })),
    ([pick]) => {
      const P = motiveOf(pick)
      const base = parseS(level.motive.base)
      if (!same(subst(P, X, { t: 'fn', f: 'zero', args: [] }), base)) {
        return { at: { row: 0, slot: 0 }, why: T('0 槽交出的是 {got}，可 P(0) 是 {want}。', { got: say(base), want: say(subst(P, X, { t: 'fn', f: 'zero', args: [] })) }) }
      }
      const wanted = all(X, imp(P, subst(P, X, suc({ t: 'var', name: X }))))
      if (!same(stepOf(level), wanted)) {
        const step = stepOf(level)
        return { at: { row: 0, slot: 0 }, why: T('S 槽从 {takes} 造出 {gives}，可要的是从 P(x) 造出 P(S x)：{want}。', { takes: say(step.body.a), gives: say(step.body.b), want: say(wanted) }) }
      }
      return null
    },
  )
}

export function checkDefine(level) {
  if (level.motive) return checkMotive(level)
  const complete = property(
    (picks) => picks.every(Boolean) && picks.length === level.rows.length,
    () => ({ why: T("每一行的右边都须写完") }),
  )
  const say = (term) => sayTerm(term, level.notation)
  const examples = hidden(cases(level.tests, (eqs, test) => {
    const got = evaluate(test.term, eqs)
    const term = say(parseSide(test.term))
    if (got.loops) return {
      why: T("算 {zh}，{BUDGET} 步还没算完", {BUDGET, zh: { zh: String(term.zh), en: String(term.en) }}),
    }
    return sameAs(parseSide(test.value), {
      same: sameTerm,
      why: () => failureReason({ subject: term, relation: 'evaluates', show: say }, ({ want, got }) =>
        T('{value} 应当算出 {value2}，现在算出 {value3}', {
          value: shown(term), value2: shown(say(want)), value3: shown(say(got)),
        })),
    })(got.value)
  }))
  const termination = property((row) => row < 0, (row) => ({
    at: { row, slot: 0 },
    why: T("第 {row} 行的右边又用到了这个函数，可拆的那个参数没有变小：这样的定义可能永远算不完", {row: row + 1}),
  }))
  return inOrder(
    complete,
    (picks) => examples([...(level.defs ?? []), ...equations(level, picks)]),
    (picks) => termination(nondecreasingRow(level, picks)),
  )
}
