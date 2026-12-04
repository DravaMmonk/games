// A type declared from its blocks (《数系》's declaration, after its blocks level): each constructor stands as the block
// the player built with, its sockets under it, and gets a signature card — the numbers it needs, then the number it
// makes. A block gets the card with one number for each of its sockets; the cards are the declaration's rules (iso.js),
// and the rules it gives show under the board as on the rule board.
//
// The work: for each constructor of `datatype.ctors`, the number of numbers its card needs (null before one is
// picked); a level's `solution` (its rules) reads as that too.
import { T } from 'kernel/words'
import { sayTerm } from './notation.js'
import { checkDeclaration, linesOf, readRuleRows } from './ruleLines.js'
import { ruleLines } from './rowValues.js'

/** The cards offered: needing none, one or two numbers. */
const NEEDS = [0, 1, 2]

const picksOf = (work) => work.map((w) => (w == null ? null : typeof w === 'number' ? w : w.needs.length))
const rulesOf = (level, picks) => readRuleRows(level, picks.map((n) => ({ binds: [], needs: Array(n).fill(level.target) })))

/** Each constructor as a block: its name as it reads, and its sockets (the numbers it needs). */
function blocksOf(level) {
  return level.datatype.ctors.map((f, k) => {
    const sockets = level.solution[k].needs.length
    const said = sayTerm({ t: 'fn', f, args: Array.from({ length: sockets }, () => ({ t: 'var', name: '' })) }, level.notation)
    return { name: { zh: said.zh.trim(), en: said.en.trim() }, sockets }
  })
}

export function checkSignature(level) {
  const blocks = blocksOf(level)
  const declared = checkDeclaration(level)
  return (work) => {
    const picks = picksOf(work)
    const open = blocks.findIndex((_, k) => picks[k] == null)
    if (open >= 0) return { at: { row: open }, why: T('{block} 还没有签名。', { block: blocks[open].name }) }
    const wrong = blocks.findIndex((block, k) => picks[k] !== block.sockets)
    if (wrong >= 0) {
      const { name, sockets } = blocks[wrong]
      return { at: { row: wrong }, why: T('{block} 底下有 {sockets} 个插口，这张签名却要 {needs} 个数。', { block: name, sockets, needs: picks[wrong] }) }
    }
    return declared(rulesOf(level, picks))
  }
}

export function signature(level) {
  const blocks = blocksOf(level)
  const judge = checkSignature(level)
  // The type as the rules under the board name it (datatype.js).
  const card = (n) => Array(n + 1).fill(level.datatype.type).join(' → ')
  return {
    initial: (saved) => (Array.isArray(saved) && saved.length === blocks.length ? picksOf(saved) : blocks.map(() => null)),
    keep: (picks) => picks,
    judge,
    rows: (picks, change) => blocks.map((block, k) => ({
      kind: 'cards',
      block,
      cards: NEEDS.map((n) => ({ text: card(n), on: picks[k] === n, pick: () => change(picks.map((p, j) => (j === k ? n : p))) })),
    })),
    // The rules the declaration gives, once every block reads as its card says.
    lines: (picks, read) => (judge(picks) ? [] : ruleLines(level, linesOf(rulesOf(level, picks)), read)),
    passed: T('这份声明符合需求。'),
  }
}
