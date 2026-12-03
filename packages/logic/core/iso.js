import { lastMatching } from 'kernel'
// A declaration is an ordered list of introduction rules, each with the things it takes and the sentences it needs.
// The rules generate the elimination rule: one case for every way to introduce the declared sentence.
//
// A test gives some premises and asks whether its goal follows. An introduction rule may make the goal from these
// premises. Otherwise Apply, Take one, Example and the declaration's elimination rule decide what follows.
// A specification is tested on cases, not proved. Audit tasks (audit-cases.js) test given declarations instead.
import { asImp, bin, fn, matchThings, meta, parse, same, showTerm, subst, substMany, tvar, unfoldConnective } from './formula.js'
import { ruleOf } from './schematic.js'
import { T } from 'kernel/words'
import { cases, failureReason, hidden, inOrder, sameAs } from 'kernel'

/** A sentence of the level, its things read as names (not variables). */
export const sentenceOf = (level, text) => parse(text, { consts: level.things ?? [] })
// A rule-board premise may be a derivation scoped under one assumption.
export function parsePremise(text, options) {
  const scoped = /^⟦([^⟦⟧]+)⟧\s*⟹\s*(.+)$/.exec(text.trim())
  return scoped ? bin('⟹', parse(scoped[1], options), parse(scoped[2], options)) : parse(text, options)
}

export const readPremise = (level, text) => parsePremise(text, { consts: level.things ?? [] })
const knows = (facts, formula) => facts.some((fact) => same(fact, formula))

// Satisfy a rule by instantiating its variables and looking up the premises it takes.
function satisfy(rule, ctx) {
  const start = ctx.goal ? matchThings(ctx.target, ctx.goal, rule.binds) : new Map()
  if (!start) return null
  const unassigned = rule.binds.filter((name) => !start.has(name))
  const assignments = unassigned.reduce((all, name) => all.flatMap((bindings) => ctx.things.map((thing) => new Map([...bindings, [name, thing]]))), [start])
  for (const bindings of assignments) {
    const pairs = [...bindings]
    const premises = rule.needs.map((need) => {
      const instance = substMany(ctx.read(need), pairs)
      return lastMatching(ctx.have, ({ formula }) => same(formula, instance))?.evidence
    })
    if (premises.every(Boolean)) {
      const things = rule.binds.map((name) => ({ kind: 'thing', name: showTerm(bindings.get(name)) }))
      return [...things, ...premises]
    }
  }
  return null
}

// Prefer the first rule that uses the most evidence.
function introduce(level, rules, test, goal) {
  const read = (s) => sentenceOf(level, s)
  const have = test.given.map((sentence, k) => ({ formula: read(sentence), evidence: { kind: 'ev', sentence, n: k + 1 } }))
  const ctx = { have, read, things: (level.things ?? []).map((name) => fn(name)), target: read(level.target), goal }
  let best = null
  rules.forEach((rule, k) => {
    const items = satisfy(rule, ctx)
    if (items && (!best || items.length > best.items.length)) best = { kind: 'logic/proof', way: k + 1, items }
  })
  return best
}

/**
 * Whether a test's goal follows from its premises by Apply, Take one (on the things known) and Example (for a goal
 * "there is" other than the one declared), and by the declared sentence's elimination rule (one case per way, a thing a way takes named afresh)
 * once the declared sentence is reached.
 */
export function follows(level, rules, test) {
  const read = (s) => sentenceOf(level, s)
  const things = (level.things ?? []).map((name) => fn(name))
  // Everything those rules reach from the facts, with these things to take.
  const reach = (facts, own) => {
    const known = []
    const add = (f) => { if (!knows(known, f)) known.push(f) }
    facts.forEach(add)
    let grew = true
    while (grew) {
      const size = known.length
      for (const f of known.slice()) {
        const implication = asImp(f)
        if (implication.op === '→' && knows(known, implication.a)) add(implication.b)
        if (f.op === '∀' && !f.prop) for (const t of [...things, ...own]) add(subst(f.body, f.v, t))
      }
      grew = known.length > size
    }
    return known
  }
  const goal = read(test.goal)
  // A declaration of "there is" itself decides how its own sentence comes in: Example is its intro rule, not a given.
  const declared = goal.op === '∃' && same(goal, read(level.target))
  const reached = (known, own) => knows(known, goal) || (goal.op === '∃' && !declared && [...things, ...own].some((t) => knows(known, subst(goal.body, goal.v, t))))
  // The premises first, as far as Apply and Take one reach (A and A → ⊥ give ⊥); the elimination rule then applies
  // when the declared sentence is among what they reach, not only among the premises written.
  const known = reach(test.given.map(read), [])
  if (reached(known, [])) return true
  if (!knows(known, read(level.target))) return false
  return rules.every((w, k) => {
    const own = w.binds.map((b) => fn(`${b}${k + 1}′`))
    const bindings = w.binds.map((name, j) => [name, own[j]])
    return reached(reach([...known, ...w.needs.map((n) => substMany(read(n), bindings))], own), own)
  })
}

/**
 * A type a declaration on the rule board declares (chapter 12, `datatype: { type, ctors, args }`): each way is a
 * constructor, its bound things elements and each assumption the type `args` names for that sentence. A way is named
 * by the shape it takes: the constructor `ways` wants of that shape (`ctors` in the order of `ways`), any other way a
 * fresh name after them (c1, c2 …). The type lists them in the order `ways` wants, whatever order they are written in,
 * so the rules it gives (datatype.js) are the same ones later levels cite. `ways` defaults to the level's reference.
 */
const takes = (level, sentences) => sentences.map((s) => (s.startsWith('⋀') ? 'elem' : level.datatype.args[s] ?? s))
const wantedWays = (level) => level.ways ?? level.solution.map((way) => [...way.binds.map((b) => `⋀${b}`), ...way.needs])

export function declaredConstructors(level, ways = level.solution) {
  const { ctors } = level.datatype
  const wanted = wantedWays(level).map((w) => takes(level, w).join(','))
  const open = wanted.map((_, i) => i)
  const made = ways.map((way, row) => {
    const of = takes(level, [...way.binds.map((b) => `⋀${b}`), ...way.needs])
    const at = open.find((i) => wanted[i] === of.join(','))
    if (at === undefined) return { row, at: Infinity, f: `c${row + 1}`, of }
    open.splice(open.indexOf(at), 1)
    return { row, at, f: ctors[at], of }
  })
  return { made: [...made].sort((a, b) => a.at - b.at), missing: open.map((i) => ({ f: ctors[i], of: takes(level, wantedWays(level)[i]) })) }
}

const ctorText = ({ f, of }) => (of.length ? `${f}(${of.join(', ')})` : f)
export const typeOf = (level, ways = level.solution) => declaredConstructors(level, ways).made.map(ctorText).join(' | ')

/**
 * A type's declaration judged as constructors: the first constructor `ways` wants that no way writes (what it would
 * make, in the level's words), else the first way no wanted constructor matches.
 */
function checkConstructors(level, words, term) {
  const sentenceOf = (type) => Object.keys(level.datatype.args).find((s) => level.datatype.args[s] === type)
  return (rules) => {
    const { made, missing } = declaredConstructors(level, rules)
    if (missing.length) {
      const [{ f, of }] = missing
      const t = term(fn(f, of.map(tvar)))
      if (!of.length) return { why: T('还缺一个构造子：什么都不要，造出 {t}。', { t }) }
      // Each thing it takes: anything (an element), or one the type's sentence says (一个自然数 / a number).
      const from = of.map((type) => (type === 'elem' ? { zh: '任取的一样东西', en: 'anything' } : ((w) => ({ zh: `一个${w.zh}`, en: w.en }))(words(sentenceOf(type) ?? type))))
      return { why: T('还缺一个构造子：从{from}造出 {t}。', { t, from: { zh: from.map((w) => w.zh).join('、'), en: from.map((w) => w.en).join(', ') } }) }
    }
    const extra = made.find((c) => c.at === Infinity)
    return extra ? { at: { row: extra.row }, why: T('构造子 {k} 多余：「按情况分」会多出一种情况，归纳也会多要一个前提。', { k: extra.row + 1 }) } : null
  }
}

/** A declaration with `params` is inductive: its sentence is about those things, and a premise may be the sentence itself. */
export const paramsOf = (level) => level.params ?? []
const inductive = (level) => Array.isArray(level.params)

/** Everything the rules make from the given facts about the level's things, round after round until nothing is new. */
function closure(level, rules, given) {
  const read = (s) => sentenceOf(level, s)
  const things = (level.things ?? []).map((name) => fn(name))
  const target = read(level.target)
  const known = [...given]
  const ways = rules.map((rule) => ({ names: [...paramsOf(level), ...rule.binds], needs: rule.needs.map(read) }))
  let grew = true
  while (grew) {
    grew = false
    for (const { names, needs } of ways) {
      const all = names.reduce((some, name) => some.flatMap((pairs) => things.map((thing) => [...pairs, [name, thing]])), [[]])
      for (const pairs of all) {
        const made = substMany(target, pairs)
        if (knows(known, made) || !needs.every((need) => knows(known, substMany(need, pairs)))) continue
        known.push(made)
        grew = true
      }
    }
  }
  return known
}

/**
 * Whether a test's goal is derivable under these rules: { derived, made? }. An intro rule must make it (made: the way and
 * what it took) when the declared sentence is not given and the goal is of its shape, unless the premises reach it by
 * Apply already; otherwise the elimination rule and Apply decide (follows).
 */
export function derives(level, rules, test) {
  if (level.ruleAudit) {
    const facts = test.given.map((s) => readPremise(level, s))
    // A result proved outside the box can also be cited under its assumption.
    const has = (need) => knows(facts, need) || (need.op === '⟹' && knows(facts, need.b))
    return same(sentenceOf(level, test.goal ?? level.target), sentenceOf(level, level.target))
      ? { derived: rules.some((rule) => rule.needs.every((s) => has(readPremise(level, s)))) }
      : { derived: false }
  }
  const read = (s) => sentenceOf(level, s)
  const target = read(level.target)
  const goal = test.goal ? read(test.goal) : target
  const given = test.given.map(read)
  // An inductive declaration is judged by what its rules build from the facts given.
  if (inductive(level)) return { derived: knows(closure(level, rules, given), goal) }
  if (!test.uses) {
    if (knows(given, goal) || follows(level, rules, { given: test.given, goal: test.goal ?? level.target })) return { derived: true }
    const shape = (f) => [unfoldConnective(f).op, f.pred].join('|')
    if (knows(given, target) || shape(goal) !== shape(target)) return { derived: false }
  }
  const made = introduce(level, rules, test, same(goal, target) ? null : goal)
  return { derived: Boolean(made), made }
}

/** A test's premises, as a phrase: 前提为「下雨」、「刮风」 (or 没有前提). */
export const givenText = (test, words) => {
  const has = test.given.map(words)
  return has.length
    ? T("前提为{value}", {value: { zh: String(has.map((h) => `「${h.zh}」`).join('、')), en: String(has.map((h) => `“${h.en}”`).join(', ')) }})
    : T('没有前提')
}

/**
 * The first declaration check that fails, with its premises and goal described by the domain. A type's declaration
 * (`datatype`) is judged by the constructors it writes (`term` says a term in the level's words).
 */
export function checkIso(level, words, term = (t) => ({ zh: showTerm(t), en: showTerm(t) })) {
  const name = level.declare
  const examples = hidden(cases(level.tests, (rules, test) => {
    const got = derives(level, rules, test)
    const given = givenText(test, words)
    const goal = test.goal ? words(test.goal) : name
    const derived = sameAs(test.make, {
      why: () => failureReason({ relation: 'derives', subject: goal, given }, ({ want }) => {
        const start = given.en.charAt(0).toUpperCase() + given.en.slice(1)
        const values = {
          zh: { zh: String(given.zh), en: String(start) },
          zh2: { zh: String(goal.zh), en: String(goal.en) },
        }
        return want
          ? T('{zh}时，「{zh2}」应当可推导，这份声明却推导不出。', values)
          : T('{zh}时，「{zh2}」不应当可推导，这份声明却推导出了它。', values)
      }),
    })(got.derived)
    if (derived) return derived
    // A way that takes what is given, where the test asks for one.
    const taken = new Set((got.made?.items ?? []).filter((x) => x.kind === 'ev').map((x) => x.sentence))
    const unused = (test.uses ?? []).filter((s) => !taken.has(s)).map(words)
    return unused.length ? {
      want: test.uses,
      got: [...taken],
      why: T("推导出了「{zh}」，但用到的引入规则没有用上前提{value}。", {zh: { zh: String(goal.zh), en: String(goal.en) }, value: { zh: String(unused.map((u) => `「${u.zh}」`).join('、')), en: String(unused.map((u) => `“${u.en}”`).join(', ')) }}),
    } : null
  }))
  if (level.datatype) return inOrder(examples, checkConstructors(level, words, term))
  if (!level.ways) return examples
  // A way as written in `ways`: what it takes in order, a thing as '⋀x'.
  const key = (ways) => ways.map((w) => w.map((s) => (s.startsWith('⋀') ? '⋀' : s)).join('|')).sort().join('/')
  const said = (s) => (s.startsWith('⋀') ? T('任取一样东西') : words(s))
  const ways = sameAs(level.ways, {
    got: (rules) => rules.map((w) => [...w.binds.map((b) => `⋀${b}`), ...w.needs]),
    same: (want, got) => key(want) === key(got),
    why: (want) => T("每条条例都正确，但引入规则与要求不符：{value}", {value: { zh: String(want.map((w) => `⟦${w.map((s) => said(s).zh).join('; ')}⟧ ⟹ 「${name.zh}」`).join('；')), en: String(want.map((w) => `⟦${w.map((s) => said(s).en).join('; ')}⟧ ⟹ “${name.en}”`).join('; ')) }}),
  })
  return inOrder(examples, ways)
}

/** Every sentence a test case of the level may give or aim at: its available sentences, its declared one, and its tests'. */
export function propositionsOf(level) {
  const all = [...level.sentences, level.target, ...level.tests.flatMap((t) => [...t.given, ...(t.goal ? [t.goal] : [])])]
  return [...new Set(all)]
}

const premise = (show, hyps = [], fixes = []) => ({ fixes, hyps, show })
/**
 * A way as a rule: its assumptions in turn are the premises, the declared sentence the conclusion, and a way that
 * takes things is a rule for any of them (`fixes`): ⋀x. ⟦x is human⟧ ⟹ ∃y. y is human.
 */
const wayRule = (way, level, g) => ({ fixes: [...paramsOf(level), ...way.binds], premises: way.needs.map((n) => premise(g(sentenceOf(level, n)))), conclusion: g(sentenceOf(level, level.target)) })

// The declared sentence's own letters and predicates, each a metavariable in turn (?A, ?B … for a sentence, ?P, ?Q …
// for one about things): the rules for any sentences, not just the level's. A new proposition (one whose sentence
// shares nothing with what it assumes) keeps its sentences.
function general(level) {
  const atoms = (f, out = []) => {
    if (f.op === 'atom') {
      if (f.pred !== '=' && !out.includes(f.pred)) out.push(f.pred)
      return out
    }
    for (const x of [f.a, f.b, f.body]) if (x) atoms(x, out)
    return out
  }
  const target = sentenceOf(level, level.target)
  const assumed = new Set(level.sentences.flatMap((s) => atoms(sentenceOf(level, s))))
  const props = []
  const preds = []
  const names = new Map()
  const arity = (f, p) => {
    if (f.op === 'atom') return f.pred === p ? f.args.length : null
    for (const x of [f.a, f.b, f.body]) if (x) { const n = arity(x, p); if (n !== null) return n }
    return null
  }
  for (const p of atoms(target).filter((l) => assumed.has(l))) {
    if (arity(target, p)) names.set(p, `?${'PQSTU'[preds.push(p) - 1]}`)
    else names.set(p, `?${'ABCDE'[props.push(p) - 1]}`)
  }
  const g = (f) => {
    if (f.op === 'atom') return names.has(f.pred) ? (f.args.length ? { op: 'meta', name: names.get(f.pred), args: f.args } : meta(names.get(f.pred))) : f
    return { ...f, ...(f.a && { a: g(f.a) }), ...(f.b && { b: g(f.b) }), ...(f.body && { body: g(f.body) }) }
  }
  return g
}

/**
 * What a declaration gives, for any sentences: one rule for each way to make it, and the rule that takes it apart,
 * made from them (having it, and for each way a conclusion ?R from what that way took, for any thing it took, gives
 * ?R), or the level's own (`take`: equality). `g` writes the sentences: by default as any sentences (?A …); the identity
 * keeps the level's own.
 */
export function declaredRules(level, ways, g = inductive(level) ? (f) => f : general(level)) {
  const R = meta('?R')
  const target = sentenceOf(level, level.target)
  // An inductive declaration's rule is induction: ?R is about the declared sentence's things, and a case may also
  // assume ?R of every premise that is the declared sentence again (the induction hypothesis).
  const about = (f) => (f.args?.length ? { op: 'meta', name: '?R', args: f.args } : R)
  const again = (f) => f.op === 'atom' && f.pred === target.pred
  return {
    make: ways.map((way) => wayRule(way, level, g)),
    take: level.take
      ? ruleOf('take', null, level.take.premises, level.take.conclusion)
      : inductive(level) ? {
        premises: [premise(g(target)), ...ways.map((way) => {
          const needs = way.needs.map((n) => sentenceOf(level, n))
          return premise(about(target), [...needs.map(g), ...needs.filter(again).map(about)], [...paramsOf(level), ...way.binds])
        })],
        conclusion: about(target),
      } : { premises: [premise(g(sentenceOf(level, level.target))), ...ways.map((way) => premise(R, way.needs.map((n) => g(sentenceOf(level, n))), way.binds))], conclusion: R },
  }
}
