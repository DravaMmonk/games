import { circuitFixtureSchema } from '../../../qed/test/fixture.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { trayDisplay } from '../../core/trays.js'
import { trayMembers } from '../../core/index.js'

test('tray menus show only available parts; every folded part in a menu goes into it', () => {
  const menu = { id: 'or', title: '∨', items: ['orI', 'orE', 'locked'] }
  const trays = { proof: { name: 'Proof', desc: 'Proof tools', items: [menu, 'swap'] } }
  const part = (type) => ({ type })
  assert.deepEqual(trayMembers(trays.proof), ['orI', 'orE', 'locked', 'swap'])
  // Few shown: nothing gathers; the folded part of the menu forms the menu among the folded, the other stands alone.
  const few = trayDisplay(trays, ['proof'], [part('orI')], [part('orE'), part('swap')])
  assert.deepEqual(few.items, [part('orI')])
  assert.deepEqual(few.folded.map((item) => item.children ?? item), [[part('orE')], part('swap')])
})

const part = (type) => ({ type })
const flat = ({ items, folded }) => ({ items: items.map((item) => item.children ? { menu: item.label, of: item.children.map(({ type }) => type) } : item.type), folded: folded.map((item) => item.children ? { menu: item.label, of: item.children.map(({ type }) => type) } : item.type) })

test('variants inherit the original menu while shown cards remain visible below the threshold', () => {
  const trays = {
    machine: { items: [{ id: 'machine-rules', title: 'Reasoning', items: ['assumption'] }] },
    proof: { items: [
      { id: 'implication', title: 'Implication', items: ['impI-stage', 'assumption'] },
      { id: 'laws', title: 'Laws', items: ['dneg'] },
    ] },
  }
  const shown = [{ type: 'backImpI', traySource: 'impI' }]
  const folded = [
    part('assumption'),
    { type: 'backAssumption', traySource: 'assumption' },
    { type: 'backDneg', traySource: 'dneg' },
    { type: 'rewriteDneg', traySource: 'dneg' },
    { type: 'backUnlisted', traySource: 'unlisted' },
  ]
  const partOf = type => type === 'impI-stage' ? 'impI' : type
  assert.deepEqual(flat(trayDisplay(trays, ['machine'], shown, folded, partOf)), {
    items: ['backImpI'],
    folded: [{ menu: 'Reasoning', of: ['assumption', 'backAssumption'] }, { menu: 'Laws', of: ['backDneg', 'rewriteDneg'] }, 'backUnlisted'],
  })
  assert.deepEqual(trayDisplay({}, [], shown, folded), { items: shown, folded })
  const grouped = { ...trays, machine: { ...trays.machine, menuThreshold: 2 } }
  const both = [...shown, { type: 'backImpI2', traySource: 'impI' }]
  assert.deepEqual(flat(trayDisplay(grouped, ['machine'], both, folded, partOf)).items,
    [{ menu: 'Implication', of: ['backImpI', 'backImpI2'] }])
})

test('switching trays groups only the parts in the selected tray', () => {
  const items = [{ type: 'orI' }, { type: 'orE' }]
  const trays = {
    proof: { name: 'Proof', desc: 'Proof tools', items: [{ id: 'or', title: '∨', items: ['orI', 'orE'] }] },
    rules: { name: 'Rules', desc: 'Rules', items: ['orI', 'orE'] },
  }
  assert.deepEqual(trayDisplay({ ...trays, proof: { ...trays.proof, menuThreshold: 2 } }, ['proof'], items, []).items[0].children, items)
  assert.deepEqual(trayDisplay(trays, ['rules'], items, []).items, items)
})

test('tray overrides use generic collection patches and nested identified lists', async () => {
  const { applyOverride: override } = await import('../../../../games/kit/engine/layers.js')
  const apply = (before, patch) => override('circuit/tray', before, patch, circuitFixtureSchema({}))
  const source = { title: 'Tools', values: ['a'], menus: [{ id: 'group', title: 'Group', values: ['b'] }] }
  const next = apply(source, { values: { add: ['c'] }, menus: { add: [{ id: 'group', values: { add: ['d'] } }, { id: 'other', title: 'Other', values: ['e'] }] } })
  assert.deepEqual(next.values, ['a', 'c'])
  assert.deepEqual(next.menus[0], { id: 'group', title: 'Group', values: ['b', 'd'] })
  assert.deepEqual(apply(next, { menus: { remove: ['group'] } }).menus.map(menu => menu.id), ['other'])
  assert.deepEqual(apply(source, { values: ['z'], menus: [] }), { title: 'Tools', values: ['z'], menus: [] })
})
