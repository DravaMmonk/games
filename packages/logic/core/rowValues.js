import { completionResult } from 'kernel'
import { T } from 'kernel/words'
import { freeVars, show, showTerm } from './formula.js'
import { parseS, parseSide, statedRule } from './schematic.js'
import { say, sayTerm } from './notation.js'
import { chipsFrom, complete, straysOf, termChips } from './formulaTree.js'
import { checkDefine, motiveTrace, towerOf, unwind } from './define.js'
import { declaredRules, sentenceOf, typeOf } from './iso.js'
import { datatypeRules, typeText } from './datatype.js'
import { blankRule, checkDeclaration, linesOf, premiseChips, problemsOf } from './ruleLines.js'
import { sentenceLanguage } from './sentenceLanguage.js'

const blank = T('未写完')
const changeAt = (items, at, fn) => items.map((item, k) => k === at ? fn(item) : item)
const without = (items, at) => items.filter((_, k) => k !== at)
const whole = (tree) => Boolean(tree) && complete(tree) && !straysOf(tree).length

export const declarationResult = rules => completionResult({ steps: rules.length })

export function declarationValues(level, rules, change, scope) {
  const binder = level.binder ?? 'x'
  const words = (value) => say(value, level.notation)
  const chips = premiseChips(level)
  const singleRule = level.play === 'logic/rule' || level.ruleAudit
  const inference = level.play === 'logic/rule' && Boolean(level.say)
  const editableDeclaration = change && !singleRule
  const numbered = rules.length > 1
  const problems = editableDeclaration ? problemsOf(level, rules, chips) : []
  // An inductive declaration takes the things its premises mention without a switch: every name besides the declared
  // sentence's own is taken afresh by the row that uses it.
  const auto = Array.isArray(level.params)
  const taken = (rule) => auto ? { ...rule, binds: [...new Set(rule.needs.filter(whole).flatMap((need) => [...freeVars(need)]))].filter((v) => !level.params.includes(v)) } : rule
  const withRule = (k, fn) => change(changeAt(rules, k, (rule) => taken(fn(rule))))
  // A type's declaration (`datatype`): each row is a constructor; what they make is the type the lines under the rows give.
  const made = Boolean(level.datatype)
  return {
    className: 'lg-rule-table',
    head: made ? { name: T('声明'), goal: words(sentenceOf(level, level.target)), end: T('由这些构造子造出。') }
      : level.target ? { name: singleRule ? T("结论") : T("待验证结论"), goal: words(sentenceOf(level, level.target)), end: T('为真。') } : null,
    empty: made ? T('没有构造子') : T('无可推导情形'),
    rows: rules.map((rule, k) => ({
      name: made ? T('构造子') : inference ? T('前提') : T("可推导情形"), mark: numbered ? k + 1 : undefined,
      toggle: !auto && level.thing && { on: rule.binds.length > 0, label: T("任取 {binder}", {binder}), run: () => withRule(k, (r) => ({ ...r, binds: r.binds.length ? [] : [binder] })) },
      slots: rule.needs.map((need, j) => ({ text: whole(need) ? words(need) : null, fixed: j < (level.fixedPremises ?? 0), bad: problems.some((p) => p.row === k && p.slot === j) })),
      end: !made && !inference && (rule.needs.length > 1 ? T('均为真。') : T('为真。')),
      empty: made ? T('什么都不要') : T('无需前提'),
      add: made ? { label: T("给构造子 {k} 添加参数", {k: k + 1}), text: rule.needs.length ? null : T('添加参数'), run: () => withRule(k, (r) => ({ ...r, needs: [...r.needs, null] })) }
        : { label: numbered ? T("给可推导情形 {k} 添加前提", {k: k + 1}) : T("添加前提"), text: rule.needs.length ? null : T('添加前提'), run: () => withRule(k, (r) => ({ ...r, needs: [...r.needs, null] })) },
      drop: editableDeclaration && { label: made ? T("删除构造子 {k}", {k: k + 1}) : numbered ? T("删除可推导情形 {k}", {k: k + 1}) : T("删除可推导情形"), run: () => change(without(rules, k)) },
    })),
    editor: change && {
      slot: (k, j) => ({
        title: made ? T("构造子 {k} 的参数", {k: k + 1}) : numbered ? T("可推导情形 {k} 的前提", {k: k + 1}) : T("前提"),
        tree: rules[k].needs[j], chips, language: auto ? sentenceLanguage(level.notation, 'formula') : sentenceLanguage(level.notation, 'formula', rules[k].binds), scope: `${scope}:${k}.${j}`,
        onChange: (tree) => withRule(k, (r) => ({ ...r, needs: changeAt(r.needs, j, () => tree) })),
      }),
      close: (k, j) => {
        if (rules[k]?.needs[j] === null) withRule(k, (r) => ({ ...r, needs: without(r.needs, j) }))
      },
    },
    more: editableDeclaration && { text: made ? T('添加构造子') : T("添加可推导情形"), run: () => change([...rules, blankRule()]) },
    blank,
  }
}

/**
 * The rules a declaration gives, from the rows as written: a connective's introduction rules and the elimination rule
 * made from them; a type's constructors and the rules they give (datatype.js), the same lines passing shows.
 */
export function ruleLines(level, ways, read) {
  const text = (f) => read(say(f, level.notation))
  if (level.datatype) {
    const { type } = level.datatype
    const declared = typeOf(level, ways)
    const term = (t) => read(sayTerm(t, level.notation))
    return [
      { name: read(T('类型')), text: typeText(type, declared, term) },
      ...datatypeRules(type, declared, term).map((r) => ({ name: read(r.name), text: statedRule(r, text) })),
    ]
  }
  // With no derivable situation there is no intro rule, and the elim rule takes the sentence to anything (⊥).
  const { make, take } = declaredRules(level, ways, (f) => f)
  return [
    ...make.map((rule, k) => ({ name: read(T("引入规则")), mark: k + 1, text: statedRule(rule, text) })),
    { name: read(T("消去规则")), text: statedRule(take, text) },
  ]
}

/** The level read in the words of tab `at` of its cases (work.js caseViews), or as it is without cases. */
export const inView = (level, at = 0) => (level.views?.[at] ? { ...level, notation: level.views[at].notation } : level)

export function declaration(level) {
  // One judge for each tab: the same checks, said in that tab's words.
  const judges = new Map()
  const judgeAt = (at) => {
    if (!judges.has(at)) judges.set(at, checkDeclaration(inView(level, at)))
    return judges.get(at)
  }
  return {
    // A declaration starts with one empty derivable situation; the player may take it away, leaving none.
    initial: (saved) => saved?.rules ?? [blankRule()],
    keep: (rules) => ({ rules }),
    judge: Object.assign((rules, at = 0) => judgeAt(at)(rules), { checks: judgeAt(0).checks }),
    tabs: level.views?.map(({ label, symbolic }) => ({ label, symbolic })),
    rows: (rules, change, scope, at = 0) => declarationValues(inView(level, at), rules, change, scope),
    lines: (rules, read, at = 0) => problemsOf(level, rules).length ? [] : ruleLines(inView(level, at), linesOf(rules), read),
    prompt: level.say,
    passed: T('这份声明符合需求。'),
    completion: declarationResult,
  }
}

export function definition(level) {
  const term = (text) => sayTerm(parseSide(text), level.notation)
  const condition = (text) => say(parseS(text), level.notation)
  const motive = level.motive
  // A definition's rows are terms built from its choices; a motive's one row is a sentence about x (define.js).
  const chips = motive
    ? [chipsFrom(motive.choices.map(parseS), { notation: level.notation })]
    : level.rows.map((row) => termChips(row.choices.map(parseSide), level.notation))
  const language = sentenceLanguage(level.notation, motive ? 'formula' : 'term')
  const written = (side) => (complete(side) ? (motive ? show(side) : showTerm(side)) : '')
  const shown = (side) => (motive ? say(side, level.notation) : sayTerm(side, level.notation))
  // A motive's row is named by its predicate, P(x); a function's by a call, plus(s(x), y).
  const lhs = (row) => (motive ? condition(row.lhs) : term(row.lhs))
  const judge = checkDefine(level)
  return {
    initial: (saved) => Array.isArray(saved) && saved.length === level.rows.length ? saved : level.rows.map(() => null),
    keep: (sides) => sides,
    judge: (sides) => judge(sides.map(written)),
    // One tab for each test whose argument is a tower: the machine taking it apart, layer by layer.
    tabs: level.tests.map((test) => ({ label: term(test.term) })),
    trace: (sides, at = 0) => traceOf(level, sides.map(written), level.tests[at]),
    rows: (sides, change, scope) => ({
      wide: true,
      rows: level.rows.map((row, k) => ({
        name: lhs(row), equation: !motive, when: row.when ? condition(row.when) : null,
        slots: [{ text: complete(sides[k]) ? shown(sides[k]) : null }],
      })),
      editor: {
        slot: (k) => ({
          title: lhs(level.rows[k]), equation: !motive,
          tree: sides[k], onChange: (tree) => change(changeAt(sides, k, () => tree)), chips: chips[k], language, scope: `${scope}:${k}`,
        }),
      },
      blank,
    }),
    passed: motive ? T('0 槽交出 P(0)，S 槽把 P(x) 变成 P(S x)：每一座塔都得到一个 P 的证明。') : T('每个值都正确，每次递归调用的参数都更小，因此这条定义必定终止。'),
  }
}

/**
 * A test as the machine works it, from the bottom block up (define.js): each layer's tower (its blocks), the row it
 * takes, and what it gives — a value (a tower again, where it is one) or, for a motive, the sentence the layer wants,
 * what the slot gives and whether they agree. Null when the test's argument is no tower.
 */
function traceOf(level, picks, test) {
  if (!test) return null
  // A block: the base as it reads (0), a constructor on it as it reads with nothing under it (S).
  const blocks = (t) => towerOf(t)?.map((layer, k) => {
    const said = sayTerm(k ? { ...layer, args: [{ t: 'var', name: '' }] } : layer, level.notation)
    return { zh: said.zh.trim(), en: said.en.trim() }
  })
  const words = (t) => sayTerm(t, level.notation)
  if (level.motive) {
    const layers = motiveTrace(level, picks[0], test)
    return layers && {
      kind: 'motive',
      layers: layers.map((l) => ({ blocks: blocks(l.layer), row: l.row, wants: l.wants && say(l.wants, level.notation), gives: say(l.gives, level.notation), fits: l.fits })),
    }
  }
  const layers = unwind(level, picks, test)
  return layers && {
    kind: 'value',
    layers: layers.map((l) => ({
      blocks: blocks(l.layer), row: l.row, call: words(l.call), loops: l.loops,
      value: l.value && words(l.value), valueBlocks: l.value && blocks(l.value),
    })),
  }
}
