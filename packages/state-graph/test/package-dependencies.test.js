import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { readPackage } from '../../../games/kit/engine/resolver.js'
import { packageLevel } from '../../../games/kit/engine/package-play.js'
import { loadPlugins } from '../../../games/kit/engine/plugin-node.js'
import { evaluatePlay } from '../../../games/kit/engine/plugin-runtime.js'
import { lockTarget } from '../../../games/kit/engine/releases.js'
import { packageWordsFixture, testProject } from '../../../games/kit/engine/test-fixture.js'
import { installTableFixture, installScalarFixture } from '../../qed/test/fixture.js'

test('a mixed library runs each independent level with its own play and dependencies', async () => {
  const { root, put } = testProject('table-package-dependencies-')
  try {
    installTableFixture(root)
    installScalarFixture(root)
    put('packages/numeric-parts/package.json', {
      kind: 'ext', version: '1.0.0', kernel: '^0.0.0', uses: { circuit: '^0.0.0', numlib: '^0.0.0' },
      ...packageWordsFixture(put, 'numeric-parts'),
    })
    put('packages/numeric-parts/parts/add.json', {
      icon: 'Plus', name: 'Add', desc: 'Add two numbers.', family: 'circuit/value',
      inputs: ['a', 'b'].map(name => ({ name, type: 'kernel/number' })),
      outputType: 'kernel/number', op: 'numlib/plus',
    })
    for (const file of ['package.json', 'capabilities', 'core', 'kinds', 'i18n']) {
      cpSync(new URL(`../../text/${file}`, import.meta.url), join(root, 'packages/text', file), { recursive: true })
    }
    put('packages/cells/package.json', {
      kind: 'lib', type: 'module', version: '1.0.0', kernel: '^0.0.0',
      uses: { 'numeric-parts': '^1.0.0', 'state-graph': '^0.0.0', text: '^0.0.0' },
      ...packageWordsFixture(put, 'cells'),
    })
    put('packages/cells/levels/double.json', {
      title: 'Double', short: 'Double', intro: [],
      mission: { goal: 'Double the previous cell.', how: 'Use the imported adder.' },
      robot: 'state-graph/scout', debrief: { title: 'Doubled', body: [] },
      tasks: [{
        id: 'double', play: 'state-graph/circuit', world: 'state-graph/grid',
        tests: [{ R: 1, C: 2, given: { '0,0': 7 } }], expected: [14],
        solution: ['sum = numeric-parts/add(view.left, view.left)', 'cell <- sum'],
      }],
    })
    put('packages/cells/levels/prompt.json', {
      title: 'Type hello',
      tasks: [{ id: 'prompt', play: 'text/answer', brief: 'Type hello.', answerRule: { type: 'exact', answer: 'hello' },
        referenceAnswer: 'hello', wrongAnswers: ['bye'] }],
    })
    for (const id of ['numeric-parts', 'cells']) lockTarget({ kind: 'package', id }, root)

    assert.deepEqual(readPackage('numeric-parts', root).levels, [])
    const content = readPackage('cells', root)
    for (const { id } of content.levels) {
      const shell = packageLevel(content, id)
      const kernel = await loadPlugins(shell, root)
      const [task] = shell.levels[0].tasks
      const result = evaluatePlay(kernel, task, task.solution ?? task.referenceAnswer, { content: shell, task })
      assert.equal(result.verdict.pass, true)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
