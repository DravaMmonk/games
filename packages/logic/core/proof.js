import { ruleImplementations } from './rule-implementations.js'
import { T as catalogText } from 'kernel/words'
import { workNodes } from 'circuit'
// Proofs as circuits (《证明完毕》). A wire carries a proved judgment:
//
//   { formula, hyps: Map(hypothesis id → formula) }   the formula, proved from the hypotheses still open
//
// A part is an inference rule: its inputs are premises, its output the conclusion. A rule that opens an assumption is
// a frame (../../circuit/frames.js framePart) with a region for each assumption: the region's output `<box>#<region>` gives the
// assumption, as a judgment resting on its own hypothesis (hypId), and what the cards inside prove comes back
// through the box's input of the same name; the box's conclusion closes the hypothesis. Each of those outputs reads
// only the box's other inputs (../../engine/circuit.js `reads`), so a box can read back what was made from it. A
// proof is a circuit whose sources are the level's premises and whose sink `goal` must be the goal, with no
// hypotheses open but the premises: which region a card sits in is how the editor keeps it tidy, while the hypotheses
// on every judgment are what make a proof sound. A rule that does not fit throws a OperationError saying what it needed
// and what reached it.
import { MISSING } from 'circuit'
import { OperationError } from 'kernel'
import { formOf, formed } from 'circuit'
import { runBoard } from 'circuit'
import { runOutputTests } from 'kernel'
import { circuitBoard } from 'circuit'
import { frameTree, regionAddress } from 'circuit'
import { BOT, FORMULA_TEXT, all, allVars, sameTerm, and, asAnd, asImp, bin, eq, fn, freeVars, imp, mapFormulaOccurrences, mapTermOccurrences, mentionsSentence, occurrences, or, parse, replaceAtoms, replaceFormula, replaceTerm, same, signature, subst, substSentence, termsOf, tvar } from './formula.js'
import { say, sayTerm } from './notation.js'
import { choicesOf } from './choices.js'
import { bindsThing, boxNames, pickableAt, reservedIn } from './names.js'
import { cancelOne, disjunction, literalsIn } from './resolution.js'
import { absurd, alphaEq, cases, fst, inl, inr, lam, obj, open as unpack, pair, papp, parseTerm, pconst, printTerm, psubst, pvar, raa, rfl, snd } from './pterm.js'
import { T } from 'kernel/words'

// The variables a quantifier binds; a particular thing is named a, b or c (choices.js).
const BOUND = ['x', 'y', 'z', 'u', 'v', 'w']

/** A judgment: `formula` from `hyps`, with its proof term (pterm.js). */
export const proved = (formula, hyps = new Map(), term = null) => ({ formula, hyps, term })
const union = (...js) => new Map(js.flatMap((j) => [...j.hyps]))
// What a port needed (a formula, or a SHAPE) and the formula that reached it, written in the level's notation.
const need = (ctx, what, got) => {
  const [w, g] = [what.op ? say(what, ctx.notation) : what, say(got, ctx.notation)]
  return new OperationError({ zh: `这里要 ${w.zh}，接进来的是 ${g.zh}`, en: `This needs ${w.en}; it got ${g.en}` })
}
const SHAPE = {
  imp: T('一句「若…则…」'),
  and: T('一句「…并且…」'),
  andIff: T('一句「…并且…」或一条等价式'),
  or: T('一句「…或者…」'),
  bot: T('矛盾 ⊥'),
  nn: T('一句「并非并非…」'),
  all: T('一句「对所有 x…」'),
  ex: T('一句「存在 x…」'),
  eq: T('一个等式'),
  iff: T('一条等价式'),
  fits: T('一句这块元件接得上的话'),
  clause: T('一条子句（几个字母或它们的否定用「或」连起来）'),
}
const sayIn = (ctx, f) => say(f, ctx.notation)
const fail = (zh, en) => new OperationError({ zh, en })
// A formula chosen on a card. Cards hold the level's schema (its letters), and a test case fills the letters in
// (ctx.subst: A := it rains), so one proof runs on every case; the level's constants come through ctx.consts.
const param = (node, key, ctx = {}) => {
  const text = node.params?.[key]
  if (typeof text !== 'string' || !text.trim()) throw fail('先在元件上选好句子', 'Choose the sentences on the part first')
  return replaceAtoms(parse(text, { consts: ctx.consts ?? [] }), ctx.subst ?? {})
}
// The term a card names (params.t).
function termOf(node, ctx = {}) {
  const text = node.params?.t
  if (!text) throw fail('先在元件上选好哪一样', 'Choose the thing on the part first')
  return parse(`${text} = ${text}`, { consts: ctx.consts ?? [] }).args[0]
}
// The thing a formula is an example of an ∃ sentence by: the term t with target.body[x := t] the formula, or null.
// When x does not occur in the body, any thing will do, and a stands for it.
function exampleIn(target, f) {
  if (!freeVars(target.body).has(target.v)) return same(target.body, f) ? tvar('a') : null
  return termsOf(f).find((t) => same(subst(target.body, target.v, t), f)) ?? null
}
// ¬A is A → ⊥ to the rules, and A ↔ B is (A → B) ∧ (B → A).
const without = (hyps, id) => new Map([...hyps].filter(([k]) => k !== id))

/** The hypothesis id of the assumption a box's region opens. */
export const hypId = (node, region) => regionAddress(node.id, region)
// The name a box gives its assumption in the proof term: h1 for the outermost box, h2 inside it, and so on.
const hypName = (node, ctx) => {
  if (!node.in) return 'h1'
  const scope = frameTree(ctx.graph?.nodes ?? []).ancestors(node.in)
  if (!scope) throw fail('框的区域出现循环嵌套', 'Frame regions form a containment cycle')
  return `h${scope.length + 1}`
}
// The particular thing a box takes (names.js): its board's, not the player's to choose.
const boxName = (node, ctx) => boxNames(ctx.graph ?? { nodes: [node] }, bindsThing(ctx.engine?.parts), ctx.reserved)[node.id]
const assumed = (node, region, formula, ctx) => proved(formula, new Map([[hypId(node, region), formula]]), pvar(hypName(node, ctx)))
/** What induction on ∀x. φ(x) asks of its boxes, with a the second box's number: φ(0), and φ(S a) from φ(a). */
export function inductionCases(G, a, consts = []) {
  const at = (t) => subst(G.body, G.v, t)
  return { zero: at(parse('zero = zero', { consts }).args[0]), hyp: at(tvar(a)), step: at(fn('s', [tvar(a)])) }
}
const BODIES = {
  // ---- the rule that uses an “if … then …” up: modus ponens ----
  mp: {
    inputs: ['imp', 'a'],
    eval: ({ imp: i, a }, _n, ctx) => {
      const f = asImp(i.formula)
      if (f.op !== '→') throw need(ctx, SHAPE.imp, i.formula)
      if (!same(f.a, a.formula)) throw need(ctx, f.a, a.formula)
      return proved(f.b, union(i, a), papp(i.term, a.term))
    },
  },

  // ---- natural deduction ----
  impI: {
    inputs: ['body'],
    eval: ({ body }, node, ctx, key) => {
      const A = param(node, 'A', ctx)
      return key ? assumed(node, key, A, ctx) : proved(imp(A, body.formula), without(body.hyps, hypId(node, 'body')), lam(hypName(node, ctx), body.term))
    },
  },
  andI: { inputs: ['a', 'b'], eval: ({ a, b }) => proved(and(a.formula, b.formula), union(a, b), pair(a.term, b.term)) },
  // Split, as the declaration of “and” makes it with one output for each side (Lean's And.left and And.right): A ↔ B
  // is (A → B) ∧ (B → A) to the rules, so taking it apart gives its two directions.
  andE: {
    inputs: ['ab'],
    eval: ({ ab }, _n, ctx, key) => {
      const f = asAnd(ab.formula)
      // Where ↔ is written, it is taken apart here too, and the player is told so.
      if (f.op !== '∧') throw need(ctx, ctx.notation?.symbols?.includes('↔') ? SHAPE.andIff : SHAPE.and, ab.formula)
      return proved(key === 'right' ? f.b : f.a, ab.hyps, key === 'right' ? snd(ab.term) : fst(ab.term))
    },
  },
  orI: {
    inputs: ['a'],
    eval: ({ a }, node, ctx) => {
      const other = param(node, 'other', ctx)
      const left = node.params?.side === 'left'
      return proved(left ? or(other, a.formula) : or(a.formula, other), a.hyps, left ? inr(a.term) : inl(a.term))
    },
  },
  orE: {
    inputs: ['ab', 'left', 'right'],
    eval: ({ ab, left: l, right: r }, node, ctx, key) => {
      if (ab.formula.op !== '∨') throw need(ctx, SHAPE.or, ab.formula)
      if (key) return assumed(node, key, key === 'left' ? ab.formula.a : ab.formula.b, ctx)
      if (!same(l.formula, r.formula)) { const [a, b] = [sayIn(ctx, l.formula), sayIn(ctx, r.formula)]; throw fail(`两种情况证出的不一样：${a.zh}；${b.zh}`, `The two cases prove different things: ${a.en}; ${b.en}`) }
      const h = hypName(node, ctx)
      return proved(l.formula, new Map([...ab.hyps, ...without(l.hyps, hypId(node, 'left')), ...without(r.hyps, hypId(node, 'right'))]), cases(ab.term, h, l.term, h, r.term))
    },
  },
  botE: {
    inputs: ['bot'],
    eval: ({ bot }, node, ctx) => {
      if (bot.formula.op !== '⊥') throw need(ctx, SHAPE.bot, bot.formula)
      return proved(param(node, 'C', ctx), bot.hyps, absurd(bot.term))
    },
  },
  // Classical: from ¬¬A, A.
  raa: {
    inputs: ['nna'],
    eval: ({ nna }, _n, ctx) => {
      const f = asImp(nna.formula)
      const inner = f.op === '→' && same(f.b, BOT) ? asImp(f.a) : null
      if (!inner || inner.op !== '→' || !same(inner.b, BOT)) throw need(ctx, SHAPE.nn, nna.formula)
      return proved(inner.a, nna.hyps, raa(nna.term))
    },
  },

  // ---- clauses: resolution (chapter 11) ----
  // The card of the resolution lemma (a course's lemma with `card: 'res'`): from two clauses with exactly one
  // complementary pair of literals, wherever each stands, the clause of everything else (⊥ when nothing is left). With
  // two pairs the resolvent would be a tautology, so the part refuses: one pair at a time.
  res: {
    inputs: ['p0', 'p1'],
    eval: ({ p0: a, p1: b }, _n, ctx) => {
      const [c, d] = [literalsIn(a.formula), literalsIn(b.formula)]
      if (!c) throw need(ctx, SHAPE.clause, a.formula)
      if (!d) throw need(ctx, SHAPE.clause, b.formula)
      const r = cancelOne(c, d)
      if (r.fail === 'none') throw fail('这两句里没有一对能消掉的文字（一个是 A，另一个是 ¬A）', 'These two have no pair to cancel (A in one, ¬A in the other)')
      if (r.fail) throw fail('能消的不止一对：归结一次只消一对，同时消两对得到的不是它们的推论', 'More than one pair cancels: resolution removes one pair at a time, and removing two at once does not follow')
      return proved(disjunction(r.lits), union(a, b), papp(papp(pconst('res'), a.term), b.term))
    },
  },

  // ---- quantifiers and equality ----
  allI: {
    binds: true,
    inputs: ['body'],
    eval: ({ body }, node, ctx) => {
      // A letter chosen on the card (R) takes any sentence at all, about which nothing is assumed: outside, ∀R. … holds
      // for every sentence (Lean's ∀ (R : Prop), HOL's ∀R::bool), R left as it is. Otherwise the box takes a thing.
      const x = /^[A-Z]/.test(node.params?.x ?? '') ? node.params.x : boxName(node, ctx)
      if (/^[A-Z]/.test(x)) {
        for (const h of body.hyps.values()) if (mentionsSentence(h, x)) throw fail(`${x} 出现在还开着的假设 ${sayIn(ctx, h).zh} 里：这样的 ${x} 不是任意一句话`, `${x} occurs in the open hypothesis ${sayIn(ctx, h).en}, so it is not any sentence at all`)
        return proved({ op: '∀', v: x, prop: true, body: body.formula }, body.hyps, lam(x, body.term))
      }
      for (const h of body.hyps.values()) if (freeVars(h).has(x)) throw fail(`${x} 出现在还开着的假设 ${sayIn(ctx, h).zh} 里，不能对它使用任取框`, `${x} occurs in the open hypothesis ${sayIn(ctx, h).en}, so it is not arbitrary`)
      // The name (a, b, c) is a particular thing inside the box; outside, a bound variable (x, y, z) takes its place.
      const v = BOUND.find((u) => !allVars(body.formula).has(u))
      return proved(all(v, subst(body.formula, x, tvar(v))), body.hyps, lam(x, body.term))
    },
  },
  allE: {
    inputs: ['all'],
    eval: ({ all: a }, node, ctx) => {
      if (a.formula.op !== '∀') throw need(ctx, SHAPE.all, a.formula)
      // A ∀ over sentences takes a sentence chosen on the part in place of R.
      if (a.formula.prop) return proved(substSentence(a.formula.body, a.formula.v, param(node, 't', ctx)), a.hyps, papp(a.term, pconst('sentence')))
      const t = termOf(node, ctx)
      return proved(subst(a.formula.body, a.formula.v, t), a.hyps, papp(a.term, obj(t)))
    },
  },
  // The example is read off: what stands where the target's variable does. The target is the one chosen on the card,
  // or, left unchosen, the level's one ∃ sentence the input is an example of.
  exI: {
    inputs: ['a'],
    eval: ({ a }, node, ctx) => {
      if (node.params?.target) {
        const target = param(node, 'target', ctx)
        if (target.op !== '∃') throw need(ctx, SHAPE.ex, target)
        const t = exampleIn(target, a.formula)
        if (!t) throw need(ctx, subst(target.body, target.v, tvar(target.v)), a.formula)
        return proved(target, a.hyps, pair(obj(t), a.term))
      }
      const fits = (ctx.exists ?? []).map((f) => replaceAtoms(f, ctx.subst ?? {})).filter((f) => exampleIn(f, a.formula))
      if (fits.length !== 1) throw fail(fits.length ? '对得上的「存在」不止一句：在元件上选好要得出的那句' : '它不是哪一句「存在」的例子', fits.length ? 'More than one “there is” fits: choose on the part the one to conclude' : 'It is an example of no “there is”')
      return proved(fits[0], a.hyps, pair(obj(exampleIn(fits[0], a.formula)), a.term))
    },
  },
  exE: {
    binds: true,
    inputs: ['ex', 'body'],
    eval: ({ ex: e, body }, node, ctx, key) => {
      if (e.formula.op !== '∃') throw need(ctx, SHAPE.ex, e.formula)
      const y = boxName(node, ctx)
      if (key) return assumed(node, key, subst(e.formula.body, e.formula.v, tvar(y)), ctx)
      if (freeVars(body.formula).has(y)) throw fail(`结论里不能有见证 ${y}`, `The conclusion may not mention the witness ${y}`)
      const open = without(body.hyps, hypId(node, 'body'))
      for (const h of open.values()) if (freeVars(h).has(y)) throw fail(`${y} 出现在还开着的假设 ${sayIn(ctx, h).zh} 里`, `${y} occurs in the open hypothesis ${sayIn(ctx, h).en}`)
      return proved(body.formula, new Map([...e.hyps, ...open]), unpack(e.term, y, hypName(node, ctx), body.term))
    },
  },
  // ---- induction on numbers (chapter 12) ----
  // The sentence chosen on the card, ∀x. φ(x), from two boxes: the first proves φ(0); the second takes a number a,
  // opens φ(a) as the induction hypothesis and proves φ(S a). Like For any, a must be new.
  natInd: {
    binds: true,
    inputs: ['zero', 'step'],
    eval: ({ zero, step }, node, ctx, key) => {
      const G = param(node, 'P', ctx)
      if (G.op !== '∀') throw need(ctx, SHAPE.all, G)
      const a = boxName(node, ctx)
      if (freeVars(G).has(a)) throw fail(`${a} 已经出现在要证的那句里`, `${a} already occurs in the sentence to prove`)
      const want = inductionCases(G, a, ctx.consts)
      if (key) return assumed(node, key, want.hyp, ctx)
      if (!same(zero.formula, want.zero)) throw need(ctx, want.zero, zero.formula)
      if (!same(step.formula, want.step)) throw need(ctx, want.step, step.formula)
      const open = without(step.hyps, hypId(node, 'step'))
      for (const h of open.values()) if (freeVars(h).has(a)) throw fail(`${a} 出现在还开着的假设 ${sayIn(ctx, h).zh} 里`, `${a} occurs in the open hypothesis ${sayIn(ctx, h).en}`)
      const term = papp(papp(pconst('Nat.rec'), zero.term), lam(a, lam(hypName(node, ctx), step.term)))
      return proved(G, new Map([...zero.hyps, ...open]), term)
    },
  },
  refl: { inputs: [], eval: (_, node, ctx) => { const t = termOf(node, ctx); return proved(eq(t, t), new Map(), rfl) } },
  // From s = t and a proof of φ, φ with the occurrences of s the card marks (params.at, their places in order) replaced
  // by t. The card shows φ with each s in a box to tick (ui/boards.jsx).
  rewrite: {
    inputs: ['eq', 'p'],
    eval: ({ eq: e, p }, node, ctx) => {
      const f = e.formula
      if (f.op !== 'atom' || f.pred !== '=') throw need(ctx, SHAPE.eq, f)
      const [s, t] = f.args
      const n = occurrences(p.formula, s)
      if (!n) { const [a, b] = [sayTerm(s, ctx.notation), sayIn(ctx, p.formula)]; throw fail(`「${b.zh}」里没有 ${a.zh}`, `“${b.en}” does not mention ${a.en}`) }
      const picked = node.params?.at ?? []
      const at = n === 1 && !picked.length ? [0] : picked.map(Number).filter((k) => k < n)
      if (!at.length) throw fail('在元件上选出要换掉的那几处', 'Choose on the part which places to replace')
      return proved(replaceTerm(p.formula, s, t, (k) => at.includes(k)), union(e, p), psubst(e.term, p.term))
    },
  },
  iffSubst: {
    inputs: ['iff', 'p'],
    eval: ({ iff, p }, node, ctx) => {
      const { formula } = iff
      if (formula.op !== '↔') throw need(ctx, SHAPE.iff, formula)
      const at = node.params?.at || undefined
      const [from, to] = iffSides(formula, node)
      let matches = 0
      let replaced = false
      const result = replaceFormula(p.formula, from, to, (index) => {
        matches++
        if (String(index) !== (at ?? '0')) return false
        replaced = true
        return true
      })
      if (!matches) throw fail('原句中没有可代换的子式', 'There is no replaceable subformula in the original sentence')
      if (!replaced || (at == null && matches > 1)) throw fail('请点选原句中的一个子式框', 'Select a boxed subformula in the original sentence')
      return proved(result, union(iff, p), psubst(iff.term, p.term))
    },
  },
}

export const RULES = ruleImplementations(BODIES)

const iffSides = (formula, node) => node?.params?.direction === 'reverse' ? [formula.b, formula.a] : [formula.a, formula.b]

/* ---------- lemmas: rules the player proved ---------- */

// Match a schema (with schematic letters) against a formula, extending `bind`; false when they do not fit. A theorem
// about things (`terms`: the constants its proof task names, A and B of A ∩ B ⊆ A) holds for any things: each of those
// constants in the schema takes the term standing in its place, recorded in `bind` under `#name`.
function match(schema, f0, bind, terms = NO_TERMS, bound = {}) {
  if (schema.op === 'meta') {
    if (bind[schema.name]) return same(bind[schema.name], f0)
    bind[schema.name] = f0
    return true
  }
  // ¬A is A → ⊥ and A ↔ B is (A → B) ∧ (B → A) here too, whichever side writes it which way.
  if (schema.op === '↔') return match(asAnd(schema), f0, bind, terms, bound)
  const f = schema.op === '→' ? asImp(f0) : schema.op === '∧' ? asAnd(f0) : f0
  const g = schema.op === '¬' && f.op === '→' && same(f.b, BOT) ? asImp(schema) : schema
  if (g.op !== f.op) return false
  if (g.op === 'atom') {
    if (!terms.size && !Object.keys(bound).length) return same(g, f)
    return g.pred === f.pred && g.args.length === f.args.length && g.args.every((t, k) => matchTerm(t, f.args[k], bind, terms, bound))
  }
  if (g.op === '⊥') return true
  if (g.op === '¬') return match(g.a, f.a, bind, terms, bound)
  // A quantifier over a letter (∀x. P, the body a letter) fits any variable: the letter takes the body, and the variable
  // the lemma writes is the one fitted, so what it gives binds the same one (¬∀y. D(y) gives ∃y. ¬D(y)).
  if (g.op === '∀' || g.op === '∃') {
    if (!metasIn(g.body).size && !terms.size) return same(g, f)
    const v = `$${g.v}`
    if (bind[v] && bind[v] !== f.v) return false
    bind[v] = f.v
    return match(g.body, f.body, bind, terms, { ...bound, [g.v]: f.v })
  }
  return match(g.a, f.a, bind, terms, bound) && match(g.b, f.b, bind, terms, bound)
}
const NO_TERMS = new Set()
function matchTerm(s, t, bind, terms, bound) {
  if (s.t === 'var') return Object.hasOwn(bound, s.name) ? t.t === 'var' && t.name === bound[s.name] : sameTerm(s, t)
  if (!s.args.length && terms.has(s.f)) {
    const key = `#${s.f}`
    // A thing the theorem is about stands for a term of the sentence, never for a variable a quantifier there binds.
    if (Object.values(bound).some((v) => termVars(t).has(v))) return false
    if (bind[key]) return sameTerm(bind[key], t)
    bind[key] = t
    return true
  }
  return t.t === 'fn' && s.f === t.f && s.args.length === t.args.length && s.args.every((a, k) => matchTerm(a, t.args[k], bind, terms, bound))
}
const termVars = (t, out = new Set()) => {
  if (t.t === 'var') out.add(t.name)
  else t.args.forEach((a) => termVars(a, out))
  return out
}
function instantiateTerm(t, bind, renamed) {
  if (t.t === 'var') return renamed[t.name] ? tvar(renamed[t.name]) : t
  if (!t.args.length && bind[`#${t.f}`]) return bind[`#${t.f}`]
  return t.args.length ? fn(t.f, t.args.map((a) => instantiateTerm(a, bind, renamed))) : t
}
function instantiate(f, bind, renamed = {}) {
  if (f.op === 'meta') return bind[f.name]
  if (f.op === 'atom') return f.args.length ? { ...f, args: f.args.map((t) => instantiateTerm(t, bind, renamed)) } : f
  if (f.op === '¬') return { op: '¬', a: instantiate(f.a, bind, renamed) }
  if (f.op === '∀' || f.op === '∃') {
    const v = bind[`$${f.v}`] ?? f.v
    return { ...f, v, body: instantiate(f.body, bind, v === f.v ? renamed : { ...renamed, [f.v]: v }) }
  }
  if (f.a) return bin(f.op, instantiate(f.a, bind, renamed), instantiate(f.b, bind, renamed))
  return f
}
const metasIn = (f, out = new Set()) => {
  if (f.op === 'meta') out.add(f.name)
  else if (f.op === '¬') metasIn(f.a, out)
  else if (f.body) metasIn(f.body, out)
  else if (f.a) { metasIn(f.a, out); metasIn(f.b, out) }
  return out
}

/**
 * A lemma the player proved, as a part: from `premises` (schemas, one input each) to `statement`, with schematic
 * letters `metas`. A lemma with `forms` ([{ key, label, statement, premises, metas? }]) is one card of several shapes,
 * switched on the card (engine/forms.js); the course says which it offers where. The letters the premises fix come
 * from what is wired in; the others are set on the card. Each shape runs the proof that proved it (ctx.proofs, from
 * course.js): what it gives is what that proof derives for these letters, and a proof that does not derive the
 * statement for them gives nothing, saying what went wrong. Its proof term is its name applied to its premises'
 * terms, whatever the proof inside: a named theorem is used by its name.
 */
export function lemma(l) {
  if (l.forms) return formed(l.forms.map((f, k) => ({ key: f.key, ...lemmaForm({ name: l.name, metas: l.metas, terms: l.terms, consts: l.consts, ...f }, f.key, k ? `.${f.key}` : '') })))
  return lemmaForm(l, '')
}
// The quantifier variable each letter of a schema stands under, if any (in ¬∃x. P, P stands under x).
function bindersIn(f, out = {}, v = null) {
  if (f.op === 'meta') { if (v && !out[f.name]) out[f.name] = v }
  else if (f.op === '¬') bindersIn(f.a, out, v)
  else if (f.op === '∀' || f.op === '∃') bindersIn(f.body, out, f.v)
  else if (f.a) { bindersIn(f.a, out, v); bindersIn(f.b, out, v) }
  return out
}
// One shape of a lemma (`key`: its form, '' for a lemma of one shape); its proof term names the card (and the form,
// for any but the first).
function lemmaForm({ name, statement, premises = [], metas, terms = [], consts = terms }, key, suffix = '') {
  const conclusion = parse(statement, { metas, consts })
  const schemas = premises.map((p) => parse(p, { metas, consts }))
  const things = new Set(terms)
  const fixed = new Set(schemas.flatMap((s) => [...metasIn(s)]))
  const open = [...metasIn(conclusion)].filter((m) => !fixed.has(m))
  // The things no premise fixes are chosen on the card, as Choose an instance chooses one.
  const named = new Set(schemas.flatMap((s) => termsOf(s).filter((t) => t.t === 'fn' && things.has(t.f)).map((t) => t.f)))
  const choose = terms.filter((t) => !named.has(t) && termsOf(conclusion).some((u) => u.t === 'fn' && u.f === t))
  const binders = [...schemas, conclusion].reduce((out, f) => bindersIn(f, out), {})
  return {
    inputs: schemas.map((_, k) => `p${k}`),
    inputTypes: Object.fromEntries(schemas.map((_, k) => [`p${k}`, 'logic/judgment'])),
    outputType: 'logic/judgment',
    params: open,
    things: choose,
    eval: (ins, node, ctx) => {
      const bind = {}
      for (const t of choose) {
        const text = node.params?.[t]
        if (!text) throw fail('先在元件上选好每一样东西', 'Choose every thing on the part first')
        bind[`#${t}`] = parse(`${text} = ${text}`, { consts: ctx.consts ?? [] }).args[0]
      }
      const given = schemas.map((s, k) => {
        const j = ins[`p${k}`]
        if (!match(s, j.formula, bind, things)) throw need(ctx, SHAPE.fits, j.formula)
        return j
      })
      for (const m of open) bind[m] = param(node, m, ctx)
      const use = { type: node.type, key, name: name ?? { zh: node.type, en: node.type }, bind, binders, things }
      const derived = byProof(use, given.map((j) => j.formula), instantiate(conclusion, bind), ctx)
      return proved(derived, union(...given), given.reduce((t, j) => papp(t, j.term), pconst(`${node.type}${suffix}`)))
    },
  }
}

/**
 * What a lemma's shape derives from these sentences by its proof (ctx.proofs[type][key]: { level, board() }, the proof
 * task that proved the shape and the board to run, course.js), its letters `bind` filled in: the formula, or a
 * OperationError saying why the proof does not derive `want` here. The proof runs as its task runs a test: its premises (by
 * the task's names, in order) are the sentences wired in, each its own hypothesis, and the task's letters on its cards
 * are this use's sentences (a letter under a quantifier is the property of the thing there).
 */
function byProof({ type, key, name, bind, binders, things }, givens, want, ctx) {
  const proof = ctx.proofs?.[type]?.[key]
  if (!proof) throw fail(`「${name.zh}」还没有证明`, `“${name.en}” has no proof`)
  if ((ctx.proving ?? []).includes(type)) throw fail(`「${name.zh}」的证明用到了它自己`, `The proof of “${name.en}” uses “${name.en}” itself`)
  const { level } = proof
  const circuit = proof.board()
  const consts = level.consts ?? []
  // A theorem about things was proved for the things its task names, from its premises alone: its proof runs on those,
  // and what it proves there holds for whatever things stand in their places here.
  if (things?.size) {
    const own = (text) => parse(text, { consts })
    const original = Object.values(level.schema.premises ?? {}).map(own)
    const proved = byProof({ type, key, name, bind: {}, binders: {} }, original, own(level.schema.goal), ctx)
    return same(proved, own(level.schema.goal)) ? want : proved
  }
  const names = Object.keys(level.schema.premises ?? {})
  const arity = signature([...Object.values(level.schema.premises ?? {}), level.schema.goal].map((t) => parse(t, { consts }))).preds
  const property = (m, f) => ({ op: 'λ', v: bind[`$${binders[m]}`] ?? binders[m], body: f })
  const subst = Object.fromEntries(Object.entries(bind).filter(([m]) => !m.startsWith('$')).map(([m, f]) => [m, arity.get(m) && binders[m] ? property(m, f) : f]))
  const premises = Object.fromEntries(names.map((n, k) => [n, proved(givens[k], new Map([[n, givens[k]]]), pvar(n))]))
  const goals = circuit.nodes.filter((n) => n.type === 'goal').map((n) => n.id)
  const reserved = reservedIn(level)
  const run = runBoard(circuit, { parts: ctx.engine.parts, bind: premises, targets: goals, ctx: { consts, reserved, notation: ctx.notation, subst, exists: choicesOf(level).exists, lemmas: ctx.lemmas, proofs: ctx.proofs, proving: [...(ctx.proving ?? []), type] } })
  const got = run.outputs.goal
  const problem = (!got && [...run.errors.values()].find((e) => e !== MISSING)) || closes(got, want, names, ctx.notation)
  if (!problem) return got.formula
  // A task with a name (in a level of several) is named too, unless its name is the level's.
  const from = level.step && level.step.zh !== level.title.zh ? { zh: `${level.title.zh} · ${level.step.zh}`, en: `${level.title.en} · ${level.step.en}` } : level.title
  throw fail(`「${name.zh}」照「${from.zh}」一关的证明来证，在这里证不出：${problem.zh}`, `“${name.en}” runs the proof from “${from.en}”, which does not prove it here: ${problem.en}`)
}

/** Does a proof task's schema ({ premises, goal }, in letters) prove this shape of a lemma: its goal the statement and
 *  its premises the lemma's, in order, each letter the same letter (P under ∀x the property P(x))? */
export function provesShape({ statement, premises = [], metas, terms = [] }, schema, consts = []) {
  const givens = Object.values(schema.premises ?? {}).map((t) => parse(t, { consts }))
  const bind = {}
  const things = new Set(terms)
  const read = (text) => parse(text, { metas, consts: terms })
  if (givens.length !== premises.length || !match(read(statement), parse(schema.goal, { consts }), bind, things)) return false
  if (!premises.every((p, k) => match(read(p), givens[k], bind, things))) return false
  return Object.entries(bind).every(([m, f]) => (m.startsWith('$') ? f === m.slice(1) : m.startsWith('#') ? f.t === 'fn' && f.f === m.slice(1) && !f.args.length : f.op === 'atom' && f.pred === m))
}

/**
 * Does one use of a lemma, wired straight from `givens` (formulas), give `goal`? A level that a lemma it carries
 * proves in one step teaches nothing new: `npm run check` reports it.
 */
export function lemmaGives(l, givens, goal, forms = null) {
  if (l.forms) return l.forms.filter((f) => !forms || forms.includes(f.key)).some((f) => lemmaGives({ metas: l.metas, terms: l.terms, consts: l.consts, ...f }, givens, goal))
  const { statement, premises = [], metas, terms = [], consts = terms } = l
  const things = new Set(terms)
  const schemas = premises.map((p) => parse(p, { metas, consts }))
  const fit = (k, bind) => k === schemas.length || givens.some((g) => {
    const next = { ...bind }
    return match(schemas[k], g, next, things) && fit(k + 1, next)
  })
  const bind = {}
  return match(parse(statement, { metas, consts }), goal, bind, things) && fit(0, bind)
}

/**
 * Does a judgment prove `goal` from the `premises` alone (by hypothesis id)? '' or what is wrong, as { zh, en }, in
 * the level's notation.
 */
export function closes(judgment, goal, premiseIds, notation = null) {
  if (!judgment) return catalogText("没有证到终点")
  if (!same(judgment.formula, goal)) { const [got, want] = [say(judgment.formula, notation), say(goal, notation)]; return { zh: `证出的是「${got.zh}」，要的是「${want.zh}」`, en: `It proves “${got.en}”; the goal is “${want.en}”` } }
  const open = [...judgment.hyps].filter(([id]) => !premiseIds.includes(id)).map(([, f]) => say(f, notation))
  if (open.length) return { zh: `还开着假设「${open.map((f) => f.zh).join('」「')}」`, en: `Hypotheses still open: ${open.map((f) => `“${f.en}”`).join(', ')}` }
  return ''
}

/** A proof's board: a card for each premise on the left (by the names its tests give them), the goal on the right. */
export const PROOF_BOARD = circuitBoard({
  defaultPortType: 'logic/judgment',
  text: FORMULA_TEXT,
  cards: [
    { type: 'premise', side: 'left', of: (task) => Object.keys(task.tests[0].premises ?? {}).map((name, k, all) => ({ name, label: all.length > 1 ? T("已知 {k}", {k: k + 1}) : T("已知") })) },
    { type: 'goal', side: 'right', of: () => [{ name: 'goal', label: T("目标") }] },
  ],
  right: 900,
  gap: 130,
})
/** The board a proof level starts from: its premises and its goal. */
export const startProof = (level) => PROOF_BOARD.startBoard(level)

// A lemma's part, by its definition: one card of several shapes when it has forms.
const lemmaCache = new WeakMap()
const lemmaPart = (l) => {
  if (!lemmaCache.has(l)) lemmaCache.set(l, lemma(l))
  return lemmaCache.get(l)
}
/** The proof a lemma card's selected form runs. Cards backed by a primitive have no proof dependency. */
export function lemmaReference(node, lemmas, proofs) {
  if (!Object.hasOwn(lemmas, node.type) || lemmas[node.type].card) return undefined
  return proofs[node.type]?.[formOf(lemmaPart(lemmas[node.type]), node) ?? '']
}

/** The resource a lemma's card runs (lemmaParts): the proof that proved the shape it is in, on the card's inputs. */
export const LEMMA = {
  about: T("引理：照证出它的那段证明来推"),
  args: [],
  run: (_values, _named, ctx) => lemmaPart(ctx.lemmas[ctx.node.type]).eval(ctx.ins, ctx.node, ctx),
}
// A thing in the level's words: the left side of t = t as the level writes it.
const thingText = (t, ctx) => sayTerm(parse(`${t} = ${t}`, { consts: ctx.task.consts ?? [] }).args[0], ctx.task.notation)
// The things a card picks from where it sits on the board (names.js): none a box elsewhere takes, each one around it.
function pickable(values, ctx) {
  if (!ctx.graph || !ctx.node) return values
  try {
    return pickableAt(values, ctx.graph, ctx.node, bindsThing(ctx.task.parts), reservedIn(ctx.task))
  } catch (error) {
    if (error instanceof OperationError) return values
    throw error
  }
}

/**
 * A board whose instance cards (logic/allE) left unset take the one thing or sentence they could pick, where there is
 * only one: nothing is left to choose, so the card is set rather than waiting.
 */
export function withSoleInstances(board, level) {
  const sets = (node) => (level.partResources?.[node.type] ?? node.type) === 'logic/allE' && !node.params?.t
  if (!board?.nodes?.some(sets)) return board
  const offer = choicesOf(level).instance
  let changed = false
  const nodes = board.nodes.map((node) => {
    if (!sets(node)) return node
    const options = pickable(offer, { graph: board, node, task: level })
    if (options.length !== 1) return node
    changed = true
    return { ...node, params: { ...node.params, t: options[0] } }
  })
  return changed ? { ...board, nodes } : board
}

/**
 * What a proof card's settings offer, worked out on the screen for its task (ctx.task, ctx.text: a formula in the
 * test's words; ../ui/proof.js): the particular things to name, the things to choose, the instances to put in (a
 * thing, or a sentence where the level has a ∀ over sentences), and the places a rewrite may replace.
 */
export const OPTIONS = {
  // What a for-any box may take besides a thing: a level's ∀ over sentences offers its letter (R).
  letters: { args: [], run: (_v, _n, ctx) => { const letters = choicesOf(ctx.task).letter; return letters.length ? [{ value: 'thing', label: T('一样东西') }, ...letters.map((value) => ({ value, label: value }))] : [] } },
  things: { args: [], run: (_v, _n, ctx) => pickable(choicesOf(ctx.task).term, ctx).map((value) => ({ value, label: thingText(value, ctx) })) },
  instances: {
    about: T("能代入的东西或句子"),
    args: [],
    run: (_v, _n, ctx) => {
      const offer = choicesOf(ctx.task)
      const things = new Set(pickable(offer.term, ctx))
      return pickable(offer.instance, ctx).map((value) => ({ value, label: things.has(value) ? thingText(value, ctx) : ctx.text(parse(value, { consts: ctx.task.consts ?? [] })) }))
    },
  },
  occurrences: {
    about: T("φ 里 s 出现的每一处"),
    args: [{ name: 'eq' }, { name: 'p' }],
    run: ([e, p]) => {
      const f = e?.formula
      if (!f || !p || f.op !== 'atom' || f.pred !== '=') return []
      const [from, to] = f.args
      const options = []
      const original = mapTermOccurrences(p.formula, from, (match, index) => {
        const node = { ...match }
        options.push({ value: String(index), label: '', node })
        return node
      })
      return options.map((option) => ({ ...option, original, replacement: to }))
    },
  },
  iffOccurrences: {
    args: [{ name: 'iff' }, { name: 'p' }],
    run: ([iff, p], _named, ctx) => {
      const f = iff?.formula
      if (!p || f?.op !== '↔') return []
      const options = []
      const [from, to] = iffSides(f, ctx?.node)
      const original = mapFormulaOccurrences(p.formula, from, to, (match, index) => {
        const node = { ...match }
        options.push({ value: String(index), label: '', node })
        return node
      })
      return options.map((option) => ({ ...option, original, replacement: to }))
    },
  },
}

/**
 * The parts a game's lemmas make (game.json lemmas), registered by the course beside parts.json's: a lemma's card has an
 * input for each premise, a sentence to set for each letter its premises leave open and, with forms, its shape; it
 * runs the proof that proved it (LEMMA), or the kit's card it names (`card`).
 */
export function lemmaParts(lemmas = {}) {
  return Object.fromEntries(Object.entries(lemmas).map(([type, l]) => {
    const forms = l.forms ?? [l]
    const open = [...new Set(forms.flatMap((f) => lemmaForm({ metas: l.metas, terms: l.terms, consts: l.consts, ...f }, '').params))]
    const choose = [...new Set(forms.flatMap((f) => lemmaForm({ metas: l.metas, terms: l.terms, consts: l.consts, ...f }, '').things))]
    // Shapes may take different numbers of premises (⊆ in, from one; ⊆ out, from two): the card has room for the most.
    const widest = forms.reduce((a, f) => ((f.premises ?? []).length > (a.premises ?? []).length ? f : a), forms[0])
    const fewest = Math.min(...forms.map((f) => (f.premises ?? []).length))
    const inputs = (widest.premises ?? []).map((premise, k) => ({ name: `p${k}`, type: 'logic/judgment', label: widest === forms[0] ? l.ports?.[k] ?? premise : premise, ...(k >= fewest ? { optional: true } : {}) }))
    return [type, {
      name: l.name,
      desc: l.desc,
      icon: 'Puzzle',
      family: 'logic/lemma',
      inputs,
      outputType: 'logic/judgment',
      settings: [
        ...(l.forms ? [{ key: 'form', control: 'select', formula: true, label: T("形状"), options: l.forms.map((f) => ({ value: f.key, label: { zh: f.label, en: f.label } })) }] : []),
        ...open.map((m) => ({ key: m, control: 'tree', label: l.params?.[m] ?? { zh: m, en: m } })),
        ...choose.map((t) => ({ key: t, control: 'select', from: 'logic/instances()', label: l.params?.[t] ?? { zh: t, en: t } })),
      ],
      op: l.card ?? 'logic/lemma',
    }]
  }))
}

/** A test's premises as judgments, each its own hypothesis (named by the premise). */
export function premisesOf(test, consts = []) {
  return Object.fromEntries(Object.entries(test.premises ?? {}).map(([name, text]) => {
    const f = parse(text, { consts })
    return [name, proved(f, new Map([[name, f]]), pvar(name))]
  }))
}

/**
 * How a proof level runs and is judged, for the shared engine (../../engine/test-run.js). A test is
 * { premises: { name: formula text }, goal: formula text }; the level may name its constants (consts) and its lemmas.
 */
const LOGIC_TESTS = {
  runTest: (level, circuit, test, { workshopParts } = {}) => {
    const consts = level.consts ?? []
    const reserved = reservedIn(level)
    const parts = workshopParts ?? level.parts
    const run = runBoard(withSoleInstances(circuit, level), { parts, bind: premisesOf(test, consts), ctx: { consts, reserved, notation: level.notation, subst: test.subst, exists: choicesOf(level).exists, lemmas: level.lemmas, proofs: level.proofs } })
    return { ...run, trace: [], outputs: { goal: run.outputs.goal }, names: shownNames(circuit, parts, reserved) }
  },
  // A test may ask for the proof's term too (chapter 7): the same up to the names it binds.
  check: (level, test, outputs) => {
    const goal = parse(test.goal, { consts: level.consts ?? [] })
    const problem = closes(outputs.goal, goal, Object.keys(test.premises ?? {}), level.notation)
      || (test.term && !alphaEq(outputs.goal.term, parseTerm(test.term)) ? { zh: `证明项是 ${printTerm(outputs.goal.term)}，要的是 ${test.term}`, en: `The proof’s term is ${printTerm(outputs.goal.term)}; the one wanted is ${test.term}` } : '')
    return [{ name: 'goal', pass: !problem, reason: problem }]
  },
  // A shorter proof is a better one.
  score: (_level, circuit, _runs, options) => ({
    steps: countSteps(options?.workshopParts ? { nodes: workNodes(circuit, options.workshopParts).map(({ node }) => node) } : circuit),
  }),
}
const countSteps = (circuit) => circuit.nodes.filter((node) => node.type !== 'premise' && node.type !== 'goal').length

// The names the board's boxes take, for the screen to show (a box that opens no assumption shows its own); none on a
// board whose boxes do not nest (the run says why).
function shownNames(circuit, parts, reserved) {
  try {
    return boxNames(circuit, bindsThing(parts), reserved)
  } catch (error) {
    if (error instanceof OperationError) return {}
    throw error
  }
}

/** Judge a proof with the same premise, goal and term checks everywhere it runs. */
export const runProof = (task, circuit, options) => runOutputTests(LOGIC_TESTS, task, circuit, options)
