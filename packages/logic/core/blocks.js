// Building numbers from blocks (《数系》's first level): the player puts a few kinds of block from a shelf in a kit.
// A block is worth what it adds, and stands on as many towers as it has sockets; a build is worth the sum of its blocks.
// A kit passes when it builds every number up to the level's bound in exactly one way: what the constructors of an
// inductive type promise (every value built from them, each in one way), which also takes a block with no sockets for
// the first block to stand on.
//
// A level: { kind: 'logic/blocks', blocks: [{ name, worth, sockets }], upto, solution: [names], naive?: [names] }.
// A build: { block: name, under: [builds] }.
import { T } from 'kernel/words'

/** Builds of one number this many tell that it is built more than one way. */
const ENOUGH = 2

const keyOf = (build) => `${build.block}(${build.under.map(keyOf).join(',')})`

// Every way to stand a block with this many sockets on builds found so far, worth together at most `room`.
function stands(found, sockets, room) {
  if (sockets === 0) return [[]]
  return found.slice(0, room + 1).flatMap((builds, value) => builds.flatMap((build) =>
    stands(found, sockets - 1, room - value).map((rest) => [{ build, value }, ...rest])))
}

/**
 * Up to two builds of each number from 0 to the level's bound with the blocks of the kit, shallowest first: a list
 * for each number, empty where the kit cannot build it.
 */
export function buildsOf(level, kit) {
  const blocks = level.blocks.filter((block) => kit.includes(block.name))
  const found = Array.from({ length: level.upto + 1 }, () => [])
  const seen = new Set()
  // One more layer each round, until a round finds nothing new; each number keeps at most two builds, so it stops.
  for (let grew = true; grew;) {
    grew = false
    const round = []
    for (const block of blocks) {
      if (block.worth > level.upto) continue
      for (const under of stands(found, block.sockets, level.upto - block.worth)) {
        const value = under.reduce((sum, u) => sum + u.value, block.worth)
        const build = { block: block.name, under: under.map((u) => u.build) }
        const key = keyOf(build)
        if (!seen.has(key)) round.push({ value, build, key })
      }
    }
    for (const { value, build, key } of round) {
      if (found[value].length >= ENOUGH || seen.has(key)) continue
      seen.add(key)
      found[value].push(build)
      grew = true
    }
  }
  return found
}

/** The judge: the first number the kit builds in no way, or in more than one. */
export function checkBlocks(level) {
  return (kit) => {
    const found = buildsOf(level, kit)
    const none = found.findIndex((builds) => builds.length === 0)
    if (none >= 0) return { why: T('{n} 搭不出来。', { n: none }) }
    const many = found.findIndex((builds) => builds.length > 1)
    if (many >= 0) return { why: T('{n} 有不止一种搭法。', { n: many }) }
    return null
  }
}

/** The board: the shelf, the kit and what it builds, number by number. */
export function blockKit(level) {
  const known = (name) => level.blocks.some((block) => block.name === name)
  return {
    initial: (saved) => (Array.isArray(saved) ? saved.filter(known) : []),
    keep: (kit) => kit,
    judge: checkBlocks(level),
    shelf: level.blocks,
    numbers: (kit) => buildsOf(level, kit).map((builds, n) => ({ n, builds })),
    passed: T('每个数都只有一种搭法。'),
  }
}
