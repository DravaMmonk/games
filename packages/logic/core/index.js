import { symbolFor } from './symbols.js'
import { completionResult, registeredOperations, registeredValueTypes, S, withHidden, taskModule } from 'kernel'
import { registry, meaning } from './catalog.js'
import runtime from './runtime.js'
import { logicContext } from './context.js'
import { plays } from './plays.js'
import { play } from './play.js'
import { startProof, runProof } from './proof.js'
import { startGates, checkGates } from './gates.js'
import { startMachine, runMachine } from './machine.js'
import { truth } from './truthValues.js'
import { translation, query, queryCheck } from './formulaWork.js'
import { worldCheck } from './worldValues.js'
import { scriptJudge } from './script.js'
import { checkDefine } from './define.js'
import { checkBlocks } from './blocks.js'
import { checkSignature } from './signature.js'
import { lemmaPortProblems } from './validate.js'
import { checkDeclaration, readRuleRows, blankRule } from './ruleLines.js'
import { readPremise, sentenceOf } from './iso.js'
import { say } from './notation.js'
import { auditResult, runAudit, restoreAuditCases } from './audit-cases.js'
import { ruleStatement } from './ruleStatement.js'
import { declarationResult } from './rowValues.js'
import { parse } from './formula.js'
export { registerWordSets } from './wordsets.js'

const boards = { 'logic/proof': startProof, 'logic/gates': startGates, 'logic/machine': startMachine }
const identity = value => value
const judged = (judge, work) => { const fail = judge(work); return { pass: !fail, fail } }

export function register(kernel) {
  Object.assign(registeredOperations, registry.implementations.operation)
  for (const [name, item] of Object.entries(registry.implementations.operation)) if (name.startsWith('logic/')) kernel.implement('operation', name, item)
  Object.assign(registeredValueTypes, registry.tables.valueType)
  kernel.kind('logic/level', meaning)
  kernel.kind('logic/symbol', {
    type: 'logic/symbol', read: value => value,
    levelPuzzle({ content, level }) {
      const introduced = Object.values(content.registries?.['logic/symbol'] ?? {})
        .filter(symbol => symbol.at === level.id).map(symbol => symbolFor[symbol.mark]).filter(Boolean)
      return introduced.length ? { symbols: introduced } : {}
    },
    selector: 'symbol', selectors: ['symbol'], textPrefix: 'symbol',
    textParameters: { symbol: S.opt(S.str()) },
    search({ content, texts }) {
      for (const [symbol, value] of Object.entries(content.registries['logic/symbol'] ?? {})) texts(value, content.objectKinds['logic/symbol'].schema, { file: `symbols/${symbol}.json`, selector: { symbol } })
    },
    textTarget({ workspace, args, vocabulary }) {
      const objects = workspace.contentObjects['logic/symbol']
      return args.symbol === undefined ? [] : [{ id: args.symbol, value: objects.get(args.symbol), schema: vocabulary.objectKinds['logic/symbol'].schema, selector: { symbol: args.symbol }, set: value => objects.set(args.symbol, value) }]
    },
    operationTargets: ({ workspace, args, vocabulary }) => ({ symbol: [vocabulary.objectKinds['logic/symbol']?.schema, workspace.contentObjects['logic/symbol']?.get(args.symbol)] }),
  })
  for (const name of Object.keys(plays)) {
    kernel.play(name, {
      runtime,
      initial(context) {
        const { task } = logicContext(context)
        if (boards[name]) return boards[name](task)
        if (name === 'logic/rule') return ruleStatement(task).initial()
        if (name === 'logic/iso') return { rules: [blankRule()] }
        if (name === 'logic/audit') return restoreAuditCases(task)
        if (name === 'logic/define') return task.rows.map(() => null)
        if (name === 'logic/blocks') return []
        if (name === 'logic/build') return task.rows.map(() => null)
        if (name === 'logic/sign') return task.datatype.ctors.map(() => null)
        if (name === 'logic/truth') return { fill: [], marks: [], tried: {} }
        if (name === 'logic/script') return task.given ?? []
        if (name === 'logic/model') return worldCheck(task).initial
        if (name === 'logic/lookup') return queryCheck(task).initial
        return null
      },
      read(work, context) {
        const { task, works } = logicContext(context)
        if (boards[name] && Array.isArray(work)) { const view = works.circuitFor(task).forTask(task); return view.board.fromText(work, task, { ...view, types: () => Object.keys(works.defs) }) }
        if (['logic/translate', 'logic/query'].includes(name) && typeof work === 'string') return parse(work, { consts: task.vocab.names })
        return work
      },
      write: identity, normalize: identity,
      run(work, context) {
        const { task } = logicContext(context)
        switch (name) {
          case 'logic/proof': return runProof(withHidden(task), work)
          case 'logic/gates': return checkGates(withHidden(task), work)
          case 'logic/machine': return runMachine(withHidden(task), work)
          case 'logic/truth': return truth(task).judge(work)
          case 'logic/translate': return judged(translation(task).judge, work)
          case 'logic/query': return judged(query(task).judge, work)
          case 'logic/model': return judged(worldCheck(task).judge, work)
          case 'logic/lookup': return judged(queryCheck(task).judge, work)
          case 'logic/script': return judged(scriptJudge(task), work)
          case 'logic/define': return judged(checkDefine(task), work)
          case 'logic/blocks': return judged(checkBlocks(task), work)
          case 'logic/build': return judged(checkDefine(task), work.map((pick) => pick ?? ''))
          case 'logic/sign': return judged(checkSignature(task), work)
          case 'logic/rule': {
            const rule = ruleStatement(task)
            const board = typeof work.conclusion === 'string' ? {
              conclusion: sentenceOf(task, work.conclusion), rules: readRuleRows(task, work.rules),
            } : work
            return { ...judged(rule.judge, board), result: rule.completion(board) }
          }
          case 'logic/iso': {
            const rules = readRuleRows(task, work.rules ?? work)
            return { ...judged(checkDeclaration(task), rules), result: declarationResult(rules) }
          }
          case 'logic/audit': return { ...runAudit(task, work, sentence => say(readPremise(task, sentence), task.notation)), result: auditResult(work) }
          default: throw new Error(`unknown logic play ${name}`)
        }
      },
      judge: report => ({ pass: report.pass, result: report.pass ? report.result ?? completionResult(report.score) : null }),
    })
    kernel.agent(name, {
      observe: context => play.open(textContext(context)),
      act: (context, work) => play.attempt(textContext(context), work),
    })
  }
  kernel.check('logic/lemma-ports', ({ content }) => lemmaPortProblems(content.partDefs?.parts))
  kernel.check('logic/levels', ({ content }) => content.levels.some(level => level.tasks.some(task => taskModule(task) === 'logic')) ? runtime.validate(runtime.spec(content)) : [])
}
function textContext(context) {
  const { task, works } = logicContext(context)
  return { game: { logic: works, circuit: { forTask: task => works.circuitFor(task)?.forTask(task) }, defined: { of: type => works.defs[type] ?? works.symbols[type] }, parts: { all: Object.entries(works.defs).map(([part, spec]) => ({ key: `part:${part}`, part, name: spec.name, desc: spec.desc })) } }, level: { ...task, source: task }, flags: context.flags ?? new Set(context.progress?.flags ?? []), progress: context.progress ?? { built: {}, passed: [], data: {}, solved: [] } }
}
