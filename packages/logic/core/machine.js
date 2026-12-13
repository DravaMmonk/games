import { mark } from 'notation'
import { ruleImplementations } from './rule-implementations.js'
import { T as catalogText } from 'kernel/words'
import { workNodes } from 'circuit'
import { countMachineSteps, finishProof, machineEvents, proofStep, stopProof, traceFlow, traceProof } from './proof-tree.js'
// The machine board (《证明完毕》 chapter 8 on): a circuit whose wires carry proof states or
// clause sets instead of proved judgments. Its sources (`in` cards, one per input the level names) give the test's
// inputs, its sink `out` is checked against what the level wants. A part is a tactic, a frame
// that runs what it holds again and again (repeat, depth-first search, every goal), a junction for alternative
// routes, a rewrite, or a step on clauses (resolution.js); the level's parts come from the course as
// on every board. A part the player builds (auto, simp, the clause machines) runs the board that built it: the player's, as it last passed (builtMachine).
//
//   value   { kind: 'state', … } (tactics.js)
//           | { kind: 'clauses', set, from?, endless? } (resolution.js)
//   level   { kind: 'logic/machine', want, inputs?: [{ name, label }] (default one, `in`),
//             rules?: { key: { name, premises: [text], conclusion: text } }, backtrack?,
//             tests: [{ goal, hyps?, answers?, becomes?, clauses?, budget? }
//             | { clauses: [clause text], budget? }, want?] }
//
// Output checks include 'proved' (no goal left), 'becomes' (the results the test lists, each with its
// goals written '⋀a. h1; h2 ⊢ goal', its ?-letters named as the machine likes: none, for a step that must fail),
// 'answers' (every way of proving the goal, as a
// question's answers: the test's `answers`, the things its ?-letters become), 'fails' (the goal cannot be proved, and
// the machine says so, having stopped); on clauses (chapter 11), 'clauses' (the clause set the test lists, from a goal),
// 'refuted' (a clause set holding ⊥, within the test's `budget` of clauses when it has one) and 'decide' (⊥ when the
// clauses cannot all hold, saturated without it when they can).
//
// Rewriting (chapter 10, rewrite.js): the rewrite card uses one rule of the level's rewrite book (rewriteBookOf: laws
// proved both ways, the level's `defs`, the goal's hypotheses) once; simp, which the player builds, uses a list of
// them until none fits. Both rewrite the goal, or (chapter 11, the card's `at`) its hypotheses.
//
// A bound card gets its rule from a proof-board part, lemma, local axiom, or the book of math rules.
// A tactic normally gives its first result. When the level backtracks, it gives every result, and each
// downstream card works on each result in turn (tactics.js).
import { sameJson } from 'kernel'
import { OperationError } from 'kernel'
import { packed, runBoard } from 'circuit'
import { runOutputTests } from 'kernel'
import { FORMULA_TEXT, all, fn, subst, tvar } from './formula.js'
import { KERNEL, answerOf, asValue, canReadGivens, depthFirst, forward, hasUnresolvedSentence, resultsOf, rule, startState, uniqueForwardRules } from './tactics.js'
import { ASSUMPTION_RULE, inferenceText, instantiate, lemmaRules, parseS, ruleOf, ruleStatement, ruleText, sideText, stated } from './schematic.js'
import { lemmaRewrites, localRewrites, rewrite, rewriteBookOf, rewriteOptions, rewritesHyps, rewriteStatements, rewriteText, simplify, substitutionRewrites } from './rewrite.js'
import { datatypesRules } from './datatype.js'
import { clausesOfState, oracleRound, parseClause, refuted, replay, resolveRound, saturate } from './resolution.js'
import { T } from 'kernel/words'
import { circuitBoard } from 'circuit'
import { say, sayTerm } from './notation.js'

const fail = (zh, en) => new OperationError({ zh, en })
export const clausesValue = (set, extra = {}) => ({ kind: 'clauses', set, ...extra })

const books = new WeakMap()
/**
 * A level's rule book: every rule a card may name, by key: the kernel's, those its datatypes give (datatype.js), each
 * lemma's shapes, the equations proved it holds (`facts`, those in `proven`) and the level's own. A
 * level of a course (`holds`: the parts it can hold, `forms`: the shapes each lemma has there, course.js) has a kernel
 * rule once it holds its part, and a lemma once the lemma is built, in the shapes it has gained.
 */
export function ruleBookOf(level) {
  if (!books.has(level)) {
    const has = (p) => !level.holds || level.holds.includes(p)
    const own = Object.entries(level.rules ?? {}).map(([key, r]) => ({ ...ruleOf(key, r.name, r.premises ?? [], r.conclusion), own: true }))
    const lemmas = Object.entries(level.lemmas ?? {}).filter(([type]) => has(type))
      .flatMap(([type, lemma]) => lemmaRules(type, lemma, level.forms?.[type]))
    const facts = factsOf(level).map(([type, f]) => ({ ...ruleOf(type, f.name, f.rule?.premises ?? [], f.rule?.conclusion ?? f.statement), fact: true }))
    const contextRules = has(ASSUMPTION_RULE.part) && level.kind !== 'logic/script' ? [ASSUMPTION_RULE] : []
    books.set(level, Object.fromEntries([...contextRules, ...Object.values(KERNEL).map((r) => ({ ...r, part: level.ruleParts?.[`logic/${r.part}`] ?? r.part })).filter((r) => has(r.part)), ...datatypesRules(level.datatypes, (t) => sayTerm(t, level.notation)), ...lemmas, ...facts, ...own].map((r) => [r.key, r])))
  }
  return books.get(level)
}

/** The equations proved that a level holds: [type, fact], those in its `proven` (every one, outside a course). */
export const factsOf = (level) => Object.entries(level.facts ?? {}).filter(([type]) => !level.proven || level.proven.includes(type))
/** The source shared by the rules for numbers and lists in a level. */
const MATH = 'math'
function partOfRewrite(rule) {
  if (rule.group === 'hyp') return rule.source ?? 'logic/hyp'
  if (rule.group === 'law') return rule.source
  return rule.group === 'def' || rule.group === 'fact' ? MATH : rule.key
}
// The rule book of numbers lists the declarations' rules, then the definitions, then the equations proved.
const mathRank = (e) => (e.rule.datatype ? 0 : e.rule.group === 'def' ? 1 : 2)
/**
 * The level's local sources for bound cards: its axioms and the math book when it declares a datatype or definition.
 */
export const axiomPartsOf = (level) => [
  ...Object.keys(level.rules ?? {}),
  ...(level.datatypes || level.defs?.length ? [MATH] : []),
]
const stateIn = (v) => {
  if (v.kind !== 'state') throw fail('这里要一个证明状态（还没证完的目标）', 'This needs a proof state (the goals still open)')
  return v
}
const firstOf = (s) => ({ ...s, more: undefined })
// What a tactic did, for the step log (`did`, said of the card `didBy`): what it did (`op`), the rules it used (their
// keys; the log numbers them as the board does, R₁ R₂ …) and how many goals it was handed. ./circuit-readouts.js didText writes it.
const keysOf = (by) => [...new Set(by.map((b) => b.rule))]
const DID = {
  rule: (by) => {
    const rules = keysOf(by)
    return { op: rules.length === 1 && rules[0] === ASSUMPTION_RULE.key ? 'assumption' : 'rule', rules, ...(by[0]?.at > 0 && { goalIndex: by[0].at }) }
  },
  forward: (by) => ({ op: 'forward', rules: keysOf(by), givens: by[0]?.givens ?? [] }),
  rw: (by) => {
    const { at, goalIndex } = by[0] ?? {}
    return { op: rewritesHyps(at) ? 'rwHyps' : 'rw', rules: keysOf(by), ...(goalIndex > 0 && { goalIndex }) }
  },
}
// Candidate provenance lets a junction discard a skipped sibling of an actual application.
const ruleOrigin = Symbol('rule origin')
const unsaid = (s) => (s.did === undefined && s.didBy === undefined ? s : { ...s, did: undefined, didBy: undefined })
// A tactic card: on each result it is handed (only the first, until the level backtracks), every result it makes; a
// failure is the state with what went wrong (a frame reads it). An input that failed passes through.
const tactic = (t, say, { ruleCard = false, configure } = {}) => ({
  inputs: ['in'],
  eval: ({ in: v }, node, ctx) => {
    const s = stateIn(v)
    if (s.error) { traceFlow(ctx, node); return unsaid(s) }
    const out = []
    const unchanged = []
    let applied = 0
    let failed = null
    let attempted = false
    const skip = (one, reason) => proofStep(ctx, node, one, {
      ...unsaid(one), ...(one.goals.length && { [ruleOrigin]: { goals: one.goals, skipped: true } }),
    }, undefined, { status: 'skipped', reason })
    for (const one of ctx.backtrack ? resultsOf(s) : [firstOf(s)]) {
      const setup = configure?.(node, ctx)
      if (!setup?.fail && !one.goals.length) {
        out.push(ruleCard ? skip(one, 'proved') : unsaid(one))
        attempted ||= ruleCard
        continue
      }
      if (applied >= 24) continue
      const r = setup?.fail ? setup : t(one, ctx, node, setup?.rules)
      if (r.configurationError) {
        return proofStep(ctx, node, one, { ...unsaid(one), error: r.fail, configurationError: r.configurationError },
          undefined, { status: 'error', reason: r.configurationError })
      }
      if (r.unchanged) {
        unchanged.push(skip(one, r.unchanged))
        attempted = true
        continue
      }
      const note = (by) => say && { ...say(by ? [by] : [], node), goals: one.goals.length }
      for (const { by, state, error } of r.attempts ?? (r.fail ? [{ error: r.fail }] : r.results.map(state => ({ state })))) {
        if (error) {
          const bad = { ...unsaid(one), error }
          const value = by || ruleCard ? proofStep(ctx, node, one, bad, by && note(by), { status: 'error' }) : bad
          attempted ||= Boolean(by || ruleCard)
          failed ??= value
        } else {
          const { [ruleOrigin]: _origin, ...value } = unsaid(state)
          const next = ruleCard ? { ...value, [ruleOrigin]: { goals: one.goals, skipped: false } } : value
          out.push({ ...proofStep(ctx, node, one, next, note(by), ruleCard ? { status: 'applied', ...(by?.change && { change: by.change }) } : undefined), by })
          attempted = true
          applied++
          if (!ctx.backtrack) break
        }
      }
    }
    out.push(...unchanged)
    const by = out.map((x) => x.by).filter(Boolean)
    if (!attempted) traceFlow(ctx, node)
    const did = applied && say && { ...say(by, node), goals: s.goals.length }
    const made = asValue(out.map(({ by: _by, ...x }) => x), failed)
    const said = did && out.length ? { ...made, did, didBy: node.id } : made
    return s.endless ? { ...said, endless: true } : said
  },
})
// Try rules in order and stop on the first success unless the machine backtracks.
function firstThatApplies(rules, ctx, apply, at, goalIndex) {
  const attempts = []
  for (const r of rules) {
    const got = apply(r)
    const by = { rule: r.key, ...(at !== undefined && { at }), ...(goalIndex > 0 && { goalIndex }), ...(got.change && { change: { ...got.change, goalIndex: goalIndex ?? (typeof at === 'number' ? at : 0) } }) }
    if (got.fail) attempts.push({ error: got.fail, by })
    else {
      attempts.push(...got.results.map(state => ({ state, by })))
      if (!ctx.backtrack) break
    }
  }
  return attempts.length ? { attempts } : { fail: T('没有一条规则用得上') }
}
const unchangedIfInapplicable = (result) => (succeeds(result) || result.unchanged ? result : { unchanged: 'rule-mismatch' })
function backwardAt(s, ctx, rules, index) {
  return firstThatApplies(rules, ctx, r => rule(s, r, index), index)
}

function rewriteGoal(s, rule, at, index) {
  const result = rewrite({ ...s, goals: [s.goals[index]] }, rule, at)
  if (result.fail) return result
  return { ...result, results: result.results.map(state => ({ ...state, goals: [...s.goals.slice(0, index), ...state.goals, ...s.goals.slice(index + 1)] })) }
}
const succeeds = result => result.attempts?.some(attempt => attempt.state)
function applyRule(s, ctx, node, rules) {
  const at = node.params?.at
  if (at) {
    const index = Number(/^goal-(\d+)$/.exec(at)?.[1])
    const selected = s.goals[index] && backwardAt(s, ctx, rules, index)
    if (selected && succeeds(selected)) return selected
    const elsewhere = s.goals.some((_, i) => i !== index && succeeds(backwardAt(s, {}, rules, i)))
    return { unchanged: elsewhere ? 'position-missing' : 'rule-mismatch' }
  }
  const first = backwardAt(s, ctx, rules, 0)
  if (ctx.searchBody || succeeds(first)) return first
  for (let i = 1; i < s.goals.length; i++) {
    const attempt = backwardAt(s, ctx, rules, i)
    if (succeeds(attempt)) return attempt
  }
  return first
}
function applyForward(s, ctx, node, [rule]) {
  const { matches, reason } = forward(s, rule, { at: node.params?.at, first: !ctx.backtrack })
  return reason ? { unchanged: reason }
    : { attempts: matches.map(({ state, indices }) => ({ state, by: { rule: rule.key, givens: indices } })) }
}
const CONFIGURATION_ERRORS = {
  'rule-required': T('请先在元件上选一条规则。'),
  'position-required': T('请先在元件上选一处改写位置。'),
}
const configurationFailure = reason => ({ configurationError: reason, fail: CONFIGURATION_ERRORS[reason] })
const choiceRequired = (choices, autoFirst) => !autoFirst && choices.length > 1
const firstChoice = (choices, autoFirst) => choiceRequired(choices, autoFirst) ? undefined : choices[0]
const boundRuleRequired = (card, node, autoFirst) => !node.params?.use?.length && choiceRequired(card.entries, autoFirst)

/** The implicit rule key for a bound card when the player has made no selection. */
export const defaultBoundRule = (card, { autoFirst = false } = {}) => firstChoice(card.entries, autoFirst)?.key ?? null

function rewritePositionChoices(state, rules, goals) {
  return goals.flatMap((goal, goalIndex) => rewriteOptions({ ...state, goals: [goal] }, rules)
    .map(choice => ({ ...choice, goalIndex, value: goalIndex ? `g${goalIndex}:${choice.value}` : choice.value })))
}

function directRewriteAt(s, ctx, node, rules) {
  let at = node.params?.at
  if (!at) {
    const choices = rewritePositionChoices(s, rules, s.goals)
    if (choiceRequired(choices, ctx.autoFirst)) return configurationFailure('position-required')
    at = choices[0]?.value
    if (!at) return { unchanged: 'rule-mismatch' }
  }
  const target = /^(?:g([1-9]\d*):)?(goal(?:-\d+)?|hyps|hyp-\d+-\d+)$/.exec(at)
  const index = Number(target?.[1] ?? 0)
  if (target && s.goals[index]) {
    const result = firstThatApplies(rules, ctx, r => rewriteGoal(s, r, target[2], index), target[2], index)
    if (succeeds(result)) return result
  }
  const elsewhere = s.goals.some(goal => rules.some(rule =>
    ['goal', 'hyps'].some(at => !rewrite({ ...s, goals: [goal] }, rule, at).fail)))
  return { unchanged: elsewhere ? 'position-missing' : 'rule-mismatch' }
}

function directEntries(entries, use, autoFirst) {
  if (!use?.length) return choiceRequired(entries, autoFirst) ? [] : entries.slice(0, 1)
  return entries.filter(entry => entry.key === use[0])
}

function directRules(card, node, autoFirst) {
  return directEntries(card?.entries ?? [], node.params?.use, autoFirst).map(entry => entry.rule)
}

/** Run the rule bound to this card on the incoming proof state. */
const directCard = (apply, note) => tactic((s, ctx, node, rules) => {
  const result = apply(s, ctx, node, rules)
  return result.configurationError ? result : unchangedIfInapplicable(result)
}, note, {
  ruleCard: true,
  configure(node, ctx) {
    const card = ctx.directCards?.get(node.type)
    if (card && boundRuleRequired(card, node, ctx.autoFirst)) return configurationFailure('rule-required')
    const rules = directRules(card, node, ctx.autoFirst)
    return rules.length ? { rules } : { fail: CONFIGURATION_ERRORS['rule-required'] }
  },
})
// A step inside a part, for a traced run (../../engine/circuit.js): a round of it, or the card it applies (`sub`).
const inner = (ctx, node, value, extra) => ctx?.trace?.push({ id: node.id, key: null, inner: true, value, ...extra })
const clausesIn = (v) => {
  if (v.kind !== 'clauses') throw fail('这里要一组子句：先用析出子句把证明状态化为子句', 'This needs a clause set: split the proof state into clauses first')
  return v
}
/**
 * The repeat frame: what its region makes from the value it opens with is fed back in, again and again, until it
 * stops changing (or a clause set holds ⊥, no goal is left, or a tactic fails: then the round
 * before stands). On proof states it follows the first result only. Its region shows the first round; the frame gives
 * the last.
 */
const repeat = {
  inputs: ['in', 'body'],
  eval: ({ in: v, body }, node, ctx, key) => {
    traceFlow(ctx, node, key ?? null)
    if (key) return v
    const first = (x) => (x.kind === 'state' ? firstOf(x) : x)
    const over = (x) => (x.kind === 'clauses' && refuted(x.set)) || (x.kind === 'state' && (x.error || !x.goals.length))
    // Comparing states is a decision. Forwarding a completed or failed proof needs no comparison.
    const decide = (out, value, decision) => {
      const step = { inner: true, label: out ? OUT : AGAIN, transient: true, decision }
      if (ctx.proof) return proofStep(ctx, node, value, value, null, step)
      inner(ctx, node, value, step)
      return value
    }
    let cur = first(v)
    const done = value => value.kind === 'clauses' ? decide(true, value, 'refuted') : value
    if (over(cur)) return done(cur)
    const round = ctx.region('body')
    for (let k = 0; k < 60; k++) {
      // The board's own pass was the first round; the rest run here.
      const next = k === 0 ? first(body) : first(round(cur))
      // A round that fails, or changes nothing, ends it on what it had; one that finishes the work, on that.
      if (next.kind === 'state' && next.error) return next.configurationError ? next : cur
      if (over(next)) return done(next)
      if (sameJson(unsaid(next), unsaid(cur))) return decide(true, cur)
      cur = decide(false, next)
    }
    throw fail('转了 60 圈还没停下来', 'Still changing after 60 rounds')
  },
}

// The frame's two decisions, in marks (./tex.js): once more ↻, out ↪.
const AGAIN = '↻'
const OUT = '↪'

const LIMIT = 250
/**
 * Depth-first search: what the region makes of each result it is handed, and of each result of that, deeper and
 * deeper, every state with no goal left found, in order. Only rounds that settle sentence metavariables continue.
 * Unpinned backward cards work on the first goal in this region. A path stops at the card's depth, when it has one.
 */
const search = {
  inputs: ['in'],
  eval: ({ in: v }, node, ctx, key) => {
    traceFlow(ctx, node, key ?? null)
    if (key) return v
    const s = stateIn(v)
    if (s.error || (!s.goals.length && !s.more?.length)) return s
    const round = ctx.region('body', { searchBody: true })
    const depth = Number(node.params?.depth) || Infinity
    const onStop = ctx.proof ? (value, reason) => stopProof(ctx, value, reason) : undefined
    let configurationFailure
    const expand = (x) => {
      if (configurationFailure) return []
      const out = round(x)
      if (out.configurationError) configurationFailure = out
      if (out.error) return []
      return resultsOf(out).filter(value => {
        if (!value.goals.some(({ goal, hyps }) => [goal, ...hyps].some(formula => hasUnresolvedSentence(value, formula)))) return true
        if (onStop) {
          const checked = proofStep(ctx, node, value, value, null, { key: 'body', transient: true })
          onStop(checked, 'unresolved-sentence-meta')
        }
        return false
      })
    }
    const onCompare = (value, pruned) => proofStep(ctx, node, value, value, { op: 'searchCheck', pruned }, { key: 'body', transient: true })
    const { found, stopped } = depthFirst(resultsOf(s), expand, { depth, limit: LIMIT, most: 60, onStop, onCompare })
    if (configurationFailure) return configurationFailure
    // A search that has not stopped gives what it found so far (the first is enough to prove a goal), and says it goes
    // on: asking for every answer then never ends.
    const none = stopped ? T("搜了 {LIMIT} 步还没停下来：有一条路走不到头", {LIMIT})
      : depth < Infinity ? T("{depth} 层以内都搜遍了，也没有证完", {depth}) : T('都搜遍了，也没有证完')
    const out = asValue(found, { ...firstOf(s), error: none })
    return stopped ? { ...out, endless: true } : out
  },
}

/** Every goal: the region run on each goal of the state in turn, each on its own (Isabelle's ALLGOALS, Lean's <;>). */
const each = {
  inputs: ['in'],
  eval: ({ in: v }, node, ctx, key) => {
    traceFlow(ctx, node, key ?? null)
    if (key) return v
    const s = stateIn(v)
    if (s.error) return s
    const round = ctx.region('body')
    const put = (g, σ) => ({ ...g, hyps: g.hyps.map((h) => instantiate(h, σ ?? {})), goal: instantiate(g.goal, σ ?? {}) })
    // Partial results: the goals made so far, and what is known; each goal of the start is done on each of them.
    let partial = (ctx.backtrack ? resultsOf(s) : [firstOf(s)]).map((x) => ({ ...x, goals: [] }))
    let why = null
    for (const g of s.goals) {
      const next = []
      for (const p of partial) {
        const out = round({ ...p, goals: [put(g, p.inst)] })
        if (out.configurationError) return out
        if (out.error) { why ??= out.error; continue }
        for (const r of ctx.backtrack ? resultsOf(out) : [firstOf(out)]) next.push({ ...r, more: undefined, goals: [...p.goals.map((x) => put(x, r.inst)), ...r.goals] })
      }
      if (!next.length) return { ...firstOf(s), error: why }
      partial = next.slice(0, 24)
    }
    return asValue(partial)
  },
}

// Each incoming wire is a candidate route. The junction preserves input order and leaves each candidate's goals
// and substitutions together. A later step can continue every candidate when backtracking is open.
const WAYS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']
const append = {
  circuitPart: (settingsOf) => ({ inputs: (node) => WAYS.slice(0, Number(settingsOf(node).ways)) }),
  run(values, { ways }, ctx) {
    traceFlow(ctx, ctx.node)
    const routes = values.slice(0, Number(ways)).filter(value => value != null).map(stateIn)
    const configurationFailure = routes.find(state => state.configurationError)
    if (configurationFailure) return unsaid(configurationFailure)
    const open = routes.filter(state => !state.error)
    if (!open.length) return unsaid(routes[0])
    const results = ctx.backtrack ? open.flatMap(resultsOf) : open.map(firstOf)
    const progressed = new Set(results.filter(state => state[ruleOrigin] && !state[ruleOrigin].skipped)
      .map(state => state[ruleOrigin].goals))
    const passed = new Set()
    const selected = results.filter(state => {
      const origin = state[ruleOrigin]
      if (!origin?.skipped) return true
      if (progressed.has(origin.goals) || passed.has(origin.goals)) return false
      passed.add(origin.goals)
      return true
    })
    return asValue((ctx.backtrack ? selected : selected.slice(0, 1)).map(unsaid))
  },
}

// The machine board's parts, each as what it runs on: its inputs (a frame's own; repeat's region gives it its first
// round) and how it computes.
const forwardPart = part => ({
  ...part,
  eval(inputs, node, ctx, key) {
    traceFlow(ctx, node, key ?? null)
    return part.eval(inputs, node, ctx, key)
  },
})
const BODIES = {
  repeat,
  // Tactics (chapters 8 and 9).
  directBackward: directCard(applyRule, DID.rule),
  directForward: directCard(applyForward, DID.forward),
  search,
  each,
  // Rewriting (chapter 10): one rule once, on the goal or the hypotheses.
  directRewrite: directCard(directRewriteAt, DID.rw),
  // Clauses (chapter 11, resolution.js): ∃ out of the hypotheses, a state split into clauses, a round of resolution,
  // someone else's prover, and the certificate replayed in the kernel.
  skolem: tactic(skolemStep),
  toClauses: { inputs: ['in'], eval: ({ in: v }) => toClauses(v) },
  resolve: { inputs: ['in'], eval: ({ in: v }, node) => { const c = clausesIn(v); return { ...c, set: resolveRound(c.set, { unit: node.params?.unit === 'unit' }) } } },
  oracle: forwardPart({ inputs: ['in'], eval: ({ in: v }, node, ctx) => saturated(clausesIn(v), node, ctx, oracleRound) }),
  replay: { inputs: ['in'], eval: ({ in: v }) => replayed(clausesIn(v)) },
}
export const MACHINE_PARTS = { ...ruleImplementations(BODIES), append }

// The fixed things Skolem's ∃ out of a hypothesis may name, in order.
const FRESH = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'k', 'm', 'n']
const quantified = (f) => f.op === '∀' || f.op === '∃' || (f.op === '¬' ? quantified(f.a) : f.a ? quantified(f.a) || quantified(f.b) : false)
/**
 * Skolem: every ∃ in the first goal's hypotheses (in negation normal form) taken out; with none, the state as it is.
 * One under no ∀ is taken out as take the one there is does, its thing fixed (a name); one under a ∀ becomes a function of the
 * ∀'s variables (sk1(x) …), which does not follow from the hypotheses (the state is marked: replaying it would need the
 * axiom of choice).
 */
function skolemStep(s) {
  const g = s.goals[0]
  if (!g) return { fail: T('已经没有目标了') }
  const fixes = [...(g.fixes ?? [])]
  // Names already about: the fixed things and every name in the goal.
  const used = new Set([...fixes, ...[...JSON.stringify(g).matchAll(/"f":"([^"]+)"/g)].map((m) => m[1])])
  let n = 0
  let choice = false
  const go = (f, scope) => {
    if (f.op === '∃') {
      if (!scope.length) {
        const a = FRESH.find((x) => !used.has(x))
        used.add(a)
        fixes.push(a)
        return go(subst(f.body, f.v, fn(a)), scope)
      }
      choice = true
      return go(subst(f.body, f.v, fn(`sk${++n}`, scope.map(tvar))), scope)
    }
    if (f.op === '∀') return all(f.v, go(f.body, [...scope, f.v]))
    if (f.op === '∧' || f.op === '∨') return { ...f, a: go(f.a, scope), b: go(f.b, scope) }
    if (quantified(f)) throw fail('先把已知化成否定范式：¬ 和 → 挡住了量词', 'Bring the hypotheses to negation normal form first: ¬ and → stand in the quantifiers’ way')
    return f
  }
  const hyps = g.hyps.map((h) => go(h, []))
  return { results: [{ ...s, more: undefined, error: undefined, goals: [{ ...g, fixes, hyps }, ...s.goals.slice(1)], ...(choice || s.choice ? { choice: true } : {}) }] }
}
function toClauses(v) {
  const s = firstOf(stateIn(v))
  if (s.error) throw new OperationError(s.error)
  return clausesValue(clausesOfState(s, (t) => new OperationError(t)), { from: s })
}
// Rounds until ⊥ or nothing new (a traced run sees each round).
function saturated(c, node, ctx, round = resolveRound) {
  const r = saturate(c.set, { round, onRound: node ? (set, k) => inner(ctx, node, { ...c, set }, { round: k }) : null })
  return { ...c, set: r.set, ...(r.endless ? { endless: true } : {}) }
}
// The certificate replayed: the state it came from with its first goal proved, or with what the kernel would not take.
function replayed(c) {
  const r = replay(c)
  if (r.state) return r.state
  return { ...(c.from ?? { kind: 'state', goals: [] }), error: r.fail }
}
// The laws that bring hypotheses to conjunctive normal form, in order (those the level has).
const CNF_LAWS = ['iff.elim', 'arrow.elim', 'dneg.elim', 'dm.notOr', 'dm.notAnd', 'dm.notEx', 'dm.notAll', 'dist.orAndR', 'dist.orAndL']
/** Into clauses, as the player builds it: by contradiction, the hypotheses to CNF, ∃ out, split. */
function clausify(s0, ctx) {
  const step = (s, t) => {
    if (s.error) return s
    const r = t(firstOf(s))
    return r.fail ? { ...firstOf(s), error: r.fail } : r.results[0]
  }
  let s = step(step(s0, (x) => rule(x, KERNEL.raa)), (x) => rule(x, KERNEL.impI))
  const source = ctx.partForRule?.['logic/raa']
  const namespace = source?.slice(0, source.lastIndexOf('/') + 1) ?? ''
  s = step(s, (x) => simplify(x, CNF_LAWS.map((key) => ctx.rewrites?.[`${namespace}${key}`]).filter(Boolean), 'hyps'))
  s = step(s, skolemStep)
  if (s.error) throw new OperationError(s.error)
  return toClauses(s)
}

/** A test's inputs as values, by name. */
export function inputsOf(test) {
  if (test.goal) return { in: startState(parseS(test.goal), (test.hyps ?? []).map(parseS)) }
  return { in: clausesValue(clauseSetOf(test.clauses)) }
}
const clauseSetOf = (texts) => [...new Map(texts.map((c) => parseClause(c, parseS)).map((c) => [c.key, c])).values()]
/** The names and labels of a level's inputs. */
export const inputsOfLevel = (level) => level.inputs ?? [{ name: 'in', label: catalogText("目标") }]

/** A machine board: an `in` card for each of a level's inputs on the left, `out` on the right (it shows what is wanted). */
export const MACHINE_BOARD = circuitBoard({
  defaultPortType: 'logic/machine-value',
  text: FORMULA_TEXT,
  cards: [
    { type: 'in', side: 'left', of: (task) => inputsOfLevel(task) },
    { type: 'out', side: 'right', of: () => [{ name: 'out', label: T("预期") }] },
  ],
  right: 900,
  gap: 130,
})
/** The board a machine level starts from: its inputs and its result. */
export const startMachine = (level) => MACHINE_BOARD.startBoard(level)

/* ---------- bound rule cards ---------- */

// A sentence in the level's words, in each language, for names made of it.
const inWords = (level, write) => ({ zh: write(f => say(f, level.notation).zh), en: write(f => say(f, level.notation).en) })
// A definition as the level writes it, in the level's words: 'c ⟹ l = r'.
function defText(d, text) {
  const [cond, eq] = d.includes('⟹') ? d.split('⟹') : [null, d]
  const conclusion = text(parseS(eq.trim()))
  return cond ? inferenceText(cond.split(';').map((c) => text(parseS(c.trim()))), conclusion) : conclusion
}
const MATH_NAME = T('数理规则书')
/** The name of a bound card's source, from its part, lemma, or rule. */
function ruleSourceName(level, type, entries) {
  if (type === MATH) return MATH_NAME
  const r = entries[0].rule
  if (r.fromHypothesis) return r.name
  if (r.part || level.lemmas?.[type]) return level.lemmas?.[type]?.name ?? level.partDefs?.[type]?.name ?? { zh: type, en: type }
  return r.group === 'def' ? inWords(level, (text) => defText(r.text, text)) : r.name
}
/** Write a rule entry as an inference or a rewrite. */
export const ruleWritten = (e, text, term) => stated(e.book === 'rule' ? ruleText(e.rule, text) : rewriteText(e.rule, text, term))
/** Card face fields, rendered with the same notation as the rule picker when supplied. */
export function directRuleStatements({ book, rule }, text, term) {
  if (book === 'rule') {
    const { conclusion, premises, fixes } = ruleStatement(rule, text)
    return [{ conclusion: stated(conclusion), premises: premises.map(stated), fixes }]
  }
  return rewriteStatements(rule, text, term).map(({ left, right, conditions }) =>
    ({ left: stated(left), right: stated(right), conditions: conditions.map(stated) }))
}

const directCards = new WeakMap()
/** The card types a reference answer names when it uses a direction other than backward. */
export const DIRECTION_CARDS = { forward: 'logic/directForward-', rewrite: 'logic/directRewrite-' }
const REWRITE_AT = { key: 'at', control: 'select', from: 'logic/rewriteOccurrences(in)' }
const BACKWARD_AT = { key: 'at', control: 'select', from: 'logic/backwardPositions(in)' }
const FORWARD_AT = { key: 'at', control: 'select', from: 'logic/forwardPositions(in)' }
const POSITION_FACE = [{ show: 'settings', keys: ['at'] }, { show: 'value' }]

// The proof operation owns its kernel rules; the part declaring that operation supplies them to its direct cards.
const KERNEL_BY_OPERATION = new Map()
for (const rule of Object.values(KERNEL)) {
  const operation = `logic/${rule.part}`
  if (!KERNEL_BY_OPERATION.has(operation)) KERNEL_BY_OPERATION.set(operation, [])
  KERNEL_BY_OPERATION.get(operation).push(rule)
}

/** The rules a source part supports, including the task's local sources. */
function rulesForSource(level, source, taskRewrites) {
  const holds = !level.holds || level.holds.includes(source)
  const declared = Object.entries(level.ruleParts ?? {}).filter(([, part]) => part === source).map(([operation]) => operation)
  const operations = [...new Set(level.proofOperations?.[source] ?? (declared.length ? declared : [`logic/${source}`]))]
  const kernel = holds ? operations.flatMap((operation) => KERNEL_BY_OPERATION.get(operation) ?? []) : []
  const assumption = holds && source === ASSUMPTION_RULE.part ? [ASSUMPTION_RULE] : []
  const lemma = holds && level.lemmas?.[source]
  const lemmaRulesHeld = lemma ? lemmaRules(source, lemma, level.forms?.[source]) : []
  const own = level.rules?.[source]
  const local = own ? [{ ...ruleOf(source, own.name, own.premises ?? [], own.conclusion), own: true }] : []
  const math = source === MATH
    ? [...datatypesRules(level.datatypes, (t) => sayTerm(t, level.notation)), ...factsOf(level).map(([type, fact]) => ({ ...ruleOf(type, fact.name, fact.rule?.premises ?? [], fact.rule?.conclusion ?? fact.statement), fact: true }))]
    : []
  const substitution = holds && (operations.includes('logic/iffSubst') ? 'iff' : operations.includes('logic/rewrite') ? 'eq' : null)
  const contextual = substitution ? substitutionRewrites(substitution, source, level.partDefs[source].name) : []
  const rewrites = [
    ...(lemma ? lemmaRewrites(source, lemma, level.forms?.[source]) : []),
    ...contextual,
    ...taskRewrites.filter((rule) => !rule.substitution && partOfRewrite(rule) === source),
  ]
  const entries = [
    ...[...assumption, ...kernel, ...lemmaRulesHeld, ...local, ...math].map((rule) => ({ key: rule.key, book: 'rule', rule })),
    ...rewrites.map((rule) => ({ key: rule.key, book: 'rewrite', rule })),
  ]
  return source === MATH ? entries.sort((a, b) => mathRank(a) - mathRank(b)) : entries
}

// These kernel shapes are covered by the source's single forward inference.
const REDUNDANT_FORWARD = new Set(['impE', 'cut', 'conjunct1', 'conjunct2', 'allE'])
const forwardEntry = ({ rule }) => canReadGivens(rule) && !(rule.part && KERNEL[rule.key] && REDUNDANT_FORWARD.has(rule.key))

/** Project source parts into the operations they support on a proof state, in the directions the level has opened (`directions`). */
export function directCardsOf(level) {
  if (!directCards.has(level)) {
    const cards = new Map()
    if (level.directRuleCards) {
      const sources = new Set([
        ...Object.keys(level.partDefs ?? {}), ...Object.keys(level.lemmas ?? {}), ...Object.keys(level.rules ?? {}),
        ...Object.values(KERNEL).map((rule) => level.ruleParts?.[`logic/${rule.part}`] ?? rule.part),
        ASSUMPTION_RULE.part, MATH, 'logic/hyp',
      ])
      const taskRewrites = localRewrites(level)
      for (const source of sources) {
        const rules = rulesForSource(level, source, taskRewrites)
        if (!rules.length) continue
        const name = ruleSourceName(level, source, rules)
        for (const [book, direction, op, position] of [
          ['rule', 'backward', 'directBackward', BACKWARD_AT],
          ['rule', 'forward', 'directForward', FORWARD_AT],
          ['rewrite', 'rewrite', 'directRewrite', REWRITE_AT],
        ]) {
          if (level.directions && !level.directions.has(direction)) continue
          const bookEntries = rules.filter(entry => entry.book === book)
          const original = direction === 'forward' ? uniqueForwardRules(bookEntries.filter(forwardEntry)) : bookEntries
          const entries = original.filter(entry => direction === 'forward' || !level.withheldRuleChoices?.has(`${source}.use=${entry.key}`))
            .map(entry => ({ ...entry, statements: directRuleStatements(entry) }))
          if (!entries.length) continue
          const type = `logic/${op}-${source.replace('/', '_')}`
          const multiple = entries.length > 1
          const settings = [
            ...(original.length > 1 || direction === 'forward' ? [{
              key: 'use', control: 'list', formula: true, label: T('选择规则'), from: 'logic/ruleChoices()',
              single: true, default: multiple ? [] : [entries[0].key],
              ...(!multiple && { when: 'false' }),
            }] : []),
            position,
          ]
          const sign = mark(direction)
          const { icon = 'GitFork', family = 'logic/rule' } = level.partDefs?.[source] ?? {}
          cards.set(type, { entries, source, direction, defaultRule: multiple ? null : entries[0].key, definition: {
            name: { zh: `${sign} ${name.zh ?? name.en ?? name}`, en: `${sign} ${name.en ?? name.zh ?? name}` },
            icon, family,
            inputs: [{ name: 'in', type: 'logic/machine-value', label: '' }],
            outputType: 'logic/machine-value', settings, op: `logic/${op}`,
            ...(multiple && { rules: [{ on: 'use', set: { at: "''" } }] }),
            // The card's rule is drawn by the machine screen on every face, so the faces list only the position.
            views: { card: POSITION_FACE, tile: [{ show: 'value' }], detail: POSITION_FACE },
          } })
        }
      }
    }
    directCards.set(level, cards)
  }
  return directCards.get(level)
}
/** The match picker reads the same incoming state and rule priority as the rewrite card. */
export const REWRITE_CHOICES = {
  run: ([state], _named, { task, node, autoFirst = false }) => {
    if (state?.kind !== 'state' || !state.goals.length || state.error) return []
    const card = directCardsOf(task).get(node.type)
    if (!card) return []
    const choices = rewritePositionChoices(state, directRules(card, node, autoFirst), state.goals)
    return positionChoices(state.goals, choices, firstChoice(choices, autoFirst)?.value ?? null)
  },
}

// The given a goal is copied from: the first that matches, the one the run takes.
const copiedFrom = (state, index) => state.goals[index].hyps.findIndex(hyp =>
  !rule({ ...state, goals: [{ ...state.goals[index], hyps: [hyp] }] }, ASSUMPTION_RULE, 0).fail)

/** Preview the first result at each goal using the same rule order as the card's run; `hyps` the givens it reads. */
export const BACKWARD_POSITIONS = {
  run: ([state], _named, { task, node, autoFirst = false }) => {
    if (state?.kind !== 'state' || !state.goals.length || state.error) return []
    const card = directCardsOf(task).get(node.type)
    if (!card) return []
    const available = directRules(card, node, autoFirst)
    const choices = state.goals.flatMap((_, index) => {
      const attempt = backwardAt(state, {}, available, index).attempts?.find(attempt => attempt.state)
      if (!attempt) return []
      const hyps = attempt.by.rule === ASSUMPTION_RULE.key ? [copiedFrom(state, index)] : []
      return [{ value: `goal-${index}`, index, result: attempt.state.goals, hyps }]
    })
    return positionChoices(state.goals, choices, choices[0]?.value ?? null)
  },
}

/** Enumerate usable given groups, including groups that start on the same given. */
export const FORWARD_POSITIONS = {
  run: ([state], _named, { task, node, autoFirst = false }) => {
    if (state?.kind !== 'state' || !state.goals.length || state.error) return []
    const [rule] = directRules(directCardsOf(task).get(node.type), node, autoFirst)
    if (!rule) return []
    const choices = forward(state, rule).matches.map(({ indices, addedHyps, state: result }) => ({
      value: `hyp-${indices[0]}`, index: indices[0], goalIndex: 0, indices, addedHyps, result: result.goals,
    }))
    return [
      { sequents: state.goals, defaultAt: choices[0]?.value ?? null },
      ...choices.map((choice, index) => ({ ...choice, isDefault: index === 0 })),
    ]
  },
}

const positionChoices = (sequents, choices, defaultAt) => [
  { sequents, defaultAt },
  ...choices.map(choice => ({ ...choice, isDefault: choice.value === defaultAt })),
]

/**
 * Report missing configuration for each visible case, in input order. Each case supplies the
 * incoming values as the position resources do. A missing rule can be detected without an input.
 */
export function machineConfigurationCases(task, node, caseInputs, { autoFirst = false } = {}) {
  const card = directCardsOf(task).get(node.type)
  return caseInputs.map(inputs => {
    let reason = null
    if (card && boundRuleRequired(card, node, autoFirst)) reason = 'rule-required'
    else if (card?.direction === 'rewrite' && !node.params?.at) {
      const choices = REWRITE_CHOICES.run(inputs, {}, { task, node, autoFirst }).slice(1)
      if (choiceRequired(choices, autoFirst)) reason = 'position-required'
    }
    return { pending: reason !== null, reason }
  })
}

/** Compare the same card's selectable positions across the incoming values of visible cases. */
export function machinePositionCases(task, node, caseInputs, { autoFirst = false } = {}) {
  const card = directCardsOf(task).get(node.type)
  if (!card) return []
  const picker = { backward: BACKWARD_POSITIONS, forward: FORWARD_POSITIONS, rewrite: REWRITE_CHOICES }[card.direction]
  const byCase = caseInputs.map(inputs => {
    const groups = new Map()
    for (const choice of picker.run(inputs, {}, { task, node, autoFirst }).slice(1)) {
      if (!groups.has(choice.value)) groups.set(choice.value, [])
      groups.get(choice.value).push(choice)
    }
    return groups
  })
  const positions = new Set(byCase.flatMap(choices => [...choices.keys()]))
  if (node.params?.at) positions.add(node.params.at)
  return [...positions].map(value => ({
    value,
    cases: byCase.map(groups => {
      const choices = groups.get(value)
      const choice = choices?.[0]
      return { exists: Boolean(choice), isDefault: choice?.isDefault ?? false, ...(choice && { choice }),
        ...(choices && card.direction === 'forward' && { choices }) }
    }),
  }))
}

/** The rules a bound card can use, written in the test's notation. */
export const RULE_CHOICES = {
  args: [],
  run: (_v, _n, ctx) => {
    const entries = directCardsOf(ctx.task).get(ctx.node?.type)?.entries ?? []
    return [...new Set(entries.map(({ key }) => key))].map((key, index) => {
      const entry = entries.find(entry => entry.key === key)
      return {
        value: key,
        mark: ctx.ruleSlots ? ruleMark(key, ctx.ruleSlots, entry) : slotMark(index),
        label: ruleWritten(entry, ctx.text, ctx.term),
        statements: directRuleStatements(entry, ctx.text, ctx.term),
      }
    })
  },
}

/** A question's answers in a list of results: what its ?-letters become in each that has no goal left. */
export const answersIn = (out) => [...new Set(resultsOf(out).filter((s) => !s.error && !s.goals.length).map((s) => answerOf(s).map((side) => sideText(side)).join(', ')))].sort()

/** A goal written as a test writes it: '⋀a b. h1; h2 ⊢ goal', each part but the goal left out when empty. */
export function parseGoal(text) {
  const m = /^(?:⋀([a-z ]+)\.\s*)?(?:(.*)⊢\s*)?(.*)$/.exec(text.trim())
  return { fixes: m[1] ? m[1].trim().split(/\s+/) : [], hyps: m[2] ? m[2].split(';').map((h) => parseS(h)) : [], goal: parseS(m[3]) }
}
// A result's goals with its ?-letters named in the order they appear, so two results compare whatever names a step
// gave them.
const canonical = (goals) => {
  const names = new Map()
  return JSON.stringify(goals.map((g) => [g.fixes ?? [], g.hyps, g.goal])).replace(/"name":"(\?[^"]+)"/g, (_, n) => {
    if (!names.has(n)) names.set(n, `?${names.size}`)
    return `"name":"${names.get(n)}"`
  })
}

/** Is the output what the test wants? '' or why not. */
export function judge(want, test, out, level = {}) {
  const input = inputsOf(test).in
  if (!out) return T('还没有东西接到「结果」')
  if (out.configurationError) return out.error
  if (want === 'logic/proved') {
    if (out.kind !== 'state') return T('结果要一个证明状态')
    if (out.error) return out.error
    return out.goals.length ? T("还剩 {length} 个目标没证完", {length: out.goals.length, value: out.goals.length === 1 ? '' : 's'}) : ''
  }
  if (want === 'logic/becomes') {
    if (out.kind !== 'state') return T('结果要一个证明状态')
    if (!test.becomes.length) return out.error ? '' : T('这一步应该做不了，证明器却做了')
    if (out.error) return out.error
    const got = resultsOf(out).map((r) => canonical(r.goals))
    const wanted = test.becomes.map((r) => canonical(r.map(parseGoal)))
    if (got.length !== wanted.length) return T("要 {length} 种结果，得到 {length2} 种", {length: wanted.length, length2: got.length, value: wanted.length === 1 ? '' : 's'})
    const k = got.findIndex((g, i) => g !== wanted[i])
    return k < 0 ? '' : (wanted.length > 1 ? T('第 {n} 种结果的目标和要的不一样', { n: k + 1 }) : T('得到的目标和要的不一样'))
  }
  if (want === 'logic/fails') {
    if (out.kind !== 'state') return T('结果要一个证明状态')
    if (out.endless) return out.error ?? T('搜索停不下来')
    if (!out.error) return out.goals.length ? T('这一句证不出来，证明器却还没有说「证不出来」') : T('这一句不该证得出来')
    return ''
  }
  if (want === 'logic/answers') {
    if (out.kind !== 'state') return T('结果要一个证明状态')
    if (out.endless) return T('要找出所有答案，可搜索停不下来：有一条路走不到头')
    if (out.error) return out.error
    const got = answersIn(out)
    const wanted = [...new Set(test.answers)].sort()
    if (got.join(';') === wanted.join(';')) return ''
    const list = (xs) => (xs.length ? xs.join('、') : '没有')
    const listEn = (xs) => (xs.length ? xs.join(', ') : 'none')
    return T("找到的答案是 {value}，应该是 {value2}", {value: { zh: String(list(got)), en: String(listEn(got)) }, value2: { zh: String(list(wanted)), en: String(listEn(wanted)) }})
  }
  if (out.kind !== 'clauses') return T('结果要一组子句')
  if (want === 'logic/clauses') {
    const wanted = clauseSetOf(test.clauses).map((c) => c.key).sort()
    const got = out.set.map((c) => c.key).sort()
    return wanted.join(';') === got.join(';') ? '' : T('拆出的子句和要的不一样')
  }
  const has = refuted(out.set)
  if (want === 'logic/refuted') {
    if (!has) return T('结果里还没有空子句 ⊥')
    return test.budget && out.set.length > test.budget ? T("推出 ⊥ 用了 {length} 条子句，最多只能有 {budget} 条", {length: out.set.length, budget: test.budget}) : ''
  }
  // decide: ⊥ when the clauses cannot all hold; when they can, saturated without it.
  const start = input.kind === 'clauses' ? input.set : clausify(input, ctxOf(level, { nodes: [], wires: [] })).set
  const unsat = refuted(saturate(start).set)
  if (unsat) return has ? '' : T('结果里还没有空子句 ⊥')
  if (has) return T('结果里有 ⊥，可这组子句是可满足的：证明器「证」出了假话')
  if (out.endless) return T('一直推出新子句，停不下来')
  return resolveRound(out.set).length === out.set.length ? '' : T('结果还能再归结出新子句：还没饱和')
}

const merged = (a = new Map(), b = new Map()) => new Map([...a, ...b])
/** A packed machine part reads the work and rules of its selected builder; `settings` are the settings its part takes beyond
 *  its board's (simp works on the goal or the hypotheses). */
export function builtMachine(type, builder, reference, ownBoard, settings = []) {
  const defaults = Object.fromEntries(settings.filter(setting => setting.default !== undefined)
    .map(({ key, default: value }) => [key, value]))
  const circuit = () => ownBoard(builder().taskId) ?? builder().partSolution
  const part = packed({
    circuit,
    inputs: inputsOfLevel(reference).map((i) => i.name),
    outputs: ['out'], defaults,
    inside: (ctx) => {
      const b = builder()
      return { ...ctx, rules: { ...ruleBookOf(b), ...ctx.rules }, rewrites: { ...rewriteBookOf(b), ...ctx.rewrites }, directCards: merged(ctx.directCards, directCardsOf(b)), backtrack: ctx.backtrack || Boolean(b.backtrack) }
    },
  })
  return {
    ...part,
    inputTypes: Object.fromEntries(part.inputs.map((name) => [name, 'logic/machine-value'])),
    outputType: 'logic/machine-value',
    built: true,
    params: settings.map(setting => setting.key),
    eval: failsAsState(part.eval),
    opens: () => ({ circuit: circuit(), level: builder() }),
  }
}
// A tactic that cannot go on gives the state it was handed with what went wrong, as every tactic does (a frame reads
// it), and a state that failed already passes through.
const failsAsState = (run) => (ins, node, ctx) => {
  if (ins.in?.kind === 'state' && ins.in.error) return ins.in
  try {
    return run(ins, node, ctx)
  } catch (e) {
    if (e instanceof OperationError && ins.in?.kind === 'state') return { ...firstOf(ins.in), error: e.label }
    throw e
  }
}

// The level supplies the books and bound cards used by its machine.
const ctxOf = (level, circuit, extra = {}) => ({ graph: circuit, partForRule: level.ruleParts, rules: ruleBookOf(level), rewrites: rewriteBookOf(level), directCards: directCardsOf(level), backtrack: Boolean(level.backtrack), ...extra })

/** Run a machine part on a proof state for a script's by-method. */
export const runTactic = (level, type, state) => level.parts(type).eval({ in: state }, { id: type, params: {} }, ctxOf(level, { nodes: [], wires: [] }, { engine: { parts: level.parts } }))

export const subscript = (n) => String(n).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[d])
export const slotMark = (index) => `R${subscript(index + 1)}`
const ruleForm = ({ book, rule }) => book === 'rule' ? ruleText(rule) : rewriteText(rule)
export function ruleMark(key, slots, entry) {
  const index = slots.findIndex((slot) => slot.entry.key === key || slot.keys?.includes(key) ||
    (entry && slot.entry.book === entry.book && ruleForm(slot.entry) === ruleForm(entry)))
  return index < 0 ? '' : slotMark(index)
}

/** Number each rule once, at its first occurrence in the board's reading order. */
export function boardRules(level, circuit, order = [], applied = [], { autoFirst = false } = {}) {
  const cards = directCardsOf(level)
  const nodes = new Map(circuit.nodes.map((node) => [node.id, node]))
  const ordered = new Set([...order, ...nodes.keys()])
  const entriesOnBoard = []
  for (const id of ordered) {
    const node = nodes.get(id)
    const card = cards.get(node?.type)
    if (card) entriesOnBoard.push(...directEntries(card.entries, node.params?.use, autoFirst))
  }
  return ruleSlotsOf([...entriesOnBoard, ...applied])
}

function ruleSlotsOf(entries) {
  const slots = new Map()
  for (const entry of entries) {
    const form = `${entry.book}:${ruleForm(entry)}`
    const slot = slots.get(form)
    if (!slot) slots.set(form, { entry, keys: [] })
    else if (slot.entry.key !== entry.key && !slot.keys.includes(entry.key)) slot.keys.push(entry.key)
  }
  return [...slots.values()]
}

/** How a machine level runs and is judged, for the shared engine (../../engine/test-run.js). */
export const MACHINE_TESTS = {
  runTest: (level, circuit, test, { traced = false, workshopParts, cardOrder, autoFirst = false } = {}) => {
    const trace = []
    const bind = inputsOf(test)
    const want = test.want ?? level.want
    const proof = traced && bind.in?.kind === 'state' ? traceProof(bind.in) : null
    const showTree = ['logic/proved', 'logic/becomes', 'logic/answers', 'logic/fails'].includes(want)
    if (proof) bind.in = proof.input
    const run = runBoard(circuit, {
      parts: workshopParts ?? level.parts,
      bind,
      ctx: ctxOf(level, circuit, { autoFirst, trace: traced ? trace : null, traceForwarding: traced, proof }),
      traceTargets: ['out'],
    })
    const ruleSlots = boardRules(level, circuit, cardOrder, trace.flatMap(step => step.proofRules ?? []), { autoFirst })
    const events = machineEvents(trace)
    const report = proof
      ? finishProof(proof, events, run.outputs.out, want, showTree ? judge(want, test, run.outputs.out, level) : '')
      : { trace: countMachineSteps(events) }
    if (!showTree) delete report.proofRoot
    return { ...run, ...report, ruleSlots }
  },
  check: (level, test, outputs) => {
    const problem = judge(test.want ?? level.want, test, outputs.out, level)
    return [{ name: 'out', pass: !problem, reason: problem }]
  },
  score: (_level, circuit, _runs, options) => {
    const nodes = options?.workshopParts ? workNodes(circuit, options.workshopParts).map(({ node }) => node) : circuit.nodes
    return { steps: nodes.filter((n) => n.type !== 'in' && n.type !== 'out').length }
  },
}

/** Use the same case checks and card budget in play and authoring. Play may pass `options.autoFirst`. */
export function runMachine(level, board, options) {
  const constraint = ({ steps }) => level.budget !== undefined && steps > level.budget
    ? T("所有测试都正确，但用了 {steps} 张卡，这一关最多允许 {budget} 张。", {steps, budget: level.budget})
    : ''
  return runOutputTests(MACHINE_TESTS, { ...level, constraint }, board, options)
}
