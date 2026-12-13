import { register as registerScalar } from '../../numlib/core/index.js'
import { register } from '../core/index.js'
import { createPluginKernel } from '../../../games/kit/engine/plugins.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCapabilityRegistry } from '../../../games/kit/engine/capabilities.js'
import { parse, print } from '../core/parts/expr.js'

test('each kind rejects duplicate names and permits a name shared across kinds', () => {
  const registry = createCapabilityRegistry()
  registry.add('valueType', 'toy/number', { about: 'number' })
  registry.add('operation', 'toy/number', { about: 'number' })
  assert.throws(() => registry.add('valueType', 'toy/number', {}), /duplicate/)
  assert.throws(() => registry.add('operation', 'plain', {}), /invalid capability name/)
})

test('qualified operation names round-trip beside match case delimiters', () => {
  const expression = "match $op { add: numlib/add(a, b), _: image/gauss(a, 1, 'crop') }"
  assert.equal(print(parse(expression)), expression)
})

test('operations from another module execute through the normal part compiler', async () => {
  const kernel = createPluginKernel()
  register(kernel.forPackage('circuit', 'core'))
  registerScalar(kernel.forPackage('numlib', 'core'))
  const { defineParts } = await import('../core/parts/define.js')
  const { PARTS } = defineParts({ parts: { sample: {
    inputs: [{ name: 'a', type: 'kernel/number' }], outputType: 'kernel/number', op: 'numlib/add',
  } } }, {})
  assert.equal(PARTS.sample.eval({ a: 3, b: 3 }, {}), 6)
})

test('circuit evaluation rejects an incompatible typed wire', async () => {
  const { evaluate } = await import('../core/circuit.js')
  const graph = { nodes: [{ id: 'source', type: 'source' }, { id: 'target', type: 'target' }], wires: [{ from: 'source', to: 'target', port: 'a' }] }
  const parts = {
    source: { inputs: [], outputType: 'kernel/boolean', eval: () => true },
    target: { inputs: ['a'], inputTypes: { a: 'kernel/number' }, outputType: 'kernel/number', eval: ({ a }) => a },
  }
  assert.match(evaluate(graph, { parts }).errors.get('target'), /expects kernel\/number, received kernel\/boolean/)
})
