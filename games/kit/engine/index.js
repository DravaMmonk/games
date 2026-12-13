export { S, validate, find, shapeAt } from './schema.js'
export { L } from '../shell/i18n.js'
export { T } from '../shell/i18n.js'
export { tr } from '../shell/i18n.js'
export { keyOf, punctuation } from '../shell/i18n.js'
export { qualifyItems } from './capabilities.js'
export { qualifyVocabulary } from './capabilities.js'
export { sideOf } from '../shell/i18n.js'
export { resolveSignalWords } from '../play/signals/text.js'
export { registeredOperations } from './capabilities.js'
export { OperationError } from './operation-error.js'
export { registeredValueTypes } from './capabilities.js'
export { cardView } from './views.js'
export { taskLevels } from './tasks.js'
export { rowProblems } from './views.js'
export { showProblems } from './views.js'
export { viewsProblems } from './views.js'
export { valueText } from './views.js'
export { findTask } from './tasks.js'
export { defineVocabulary } from './content-schemas.js'
export { fullName } from './object-name.js'
export { CHAPTER, CHAPTERS, COURSE_FIELDS, extendLevelSchema } from './course-schema.js'
export { RESULTS, SHOW, START_VIEW, TASK_VIEWS } from './views.js'
export { taskLevel } from './tasks.js'
export { numberText } from './number.js'
export { failureOf, exampleReports } from './test-run.js'
export { withHidden } from './tests.js'
export { cases } from './judge.js'
export { inOrder } from './judge.js'
export { sameAs } from './judge.js'
export { runTests } from './test-run.js'
export { runTestGroups } from './tests.js'
export { splitTests } from './tests.js'
export { TEST_WORDS } from './tests.js'
export { firstText, isLanguageNeutral, joinCopy, textEntries } from './i18n.js'

export { dependencyOrder } from '../graph.js'
export { indexEdges } from '../graph.js'
export { sameJson } from './json-value.js'
export { copyData } from './json-value.js'
export { lastIndexMatching, lastMatching } from './array-tools.js'
export { wouldCycle } from '../graph.js'
export { canonicalJson } from './json-value.js'
// Public headless API for package authors. No view modules are exported here.
export { createPluginKernel, registerPlugins } from './plugins.js'
export { completionResult } from './completion-result.js'
export { evaluatePlay, describeTask } from './plugin-runtime.js'
export { objectOf, readTag, referenceResolver, relationOrder, orderedMembers } from './objects.js'
export { contentSchemas } from './content.js'
export { courseLayout } from './course-dependencies.js'
export { assemble, deepFreeze } from './content.js'
export { tagKey, tagName } from './tag-identity.js'

export { solutionStamp } from './stamp.js'
export { workSignature } from './stamp.js'

export { eraLevels } from '../course.js'

export { checkWorks } from './authoring.js'
export { scoreWorks } from './authoring.js'
export { isGrid } from './grid.js'
export { dependencyCycle } from '../course.js'
export { failureReason, failureText } from './failure-text.js'
export { layout } from '../course.js'
export { createProgress, current, fresh, taskKey, completedTask, taskPassed } from '../shell/progress.js'

export { referenceName } from './objects.js'
export { taskIdsOf } from './tasks.js'

export { workspaceFiles } from './ops/refs.js'
export { getAt, parsePath, showPath } from './ops/edit.js'
export { levelOf, orderOf, restore, setLevel } from './ops/operation-edits.js'
export { assertStableIds, setAt, unsetAt } from './ops/identity.js'
export { taskModule } from './runtime-model.js'
export { TASK_BOARD_SECTIONS } from './plays.js'

export { judgeWorks } from './authoring.js'
export { judgeFor, playFor, definePlays, resourcePlaySchema } from './plays.js'

export { callOf } from "./schema.js"

export { gridText } from './grid.js'

export { isPair } from '../shell/i18n.js'


export { reaches } from '../graph.js'

export { runOutputTests } from './test-run.js'

export { cellError, sameGridShape } from './grid.js'

export { withinTolerance } from './number.js'

export { seedOf } from './seed.js'

export { createCapabilityRegistry } from './capabilities.js'

export { runtimeWorks } from './runtime-model.js'

export { getLang } from '../shell/i18n.js'

export { isText } from './i18n.js'

export { levelLabels } from '../course.js'

export { reportRuns } from './test-run.js'

export { property } from './judge.js'

export { WORDS } from '../shell/words.js'

export { reportedFailure } from './failure-text.js'

export { hidden } from './judge.js'


export { registerReferenceKind } from './markup.js'

export { REF, refsIn } from './text.js'
export { mergePatch } from './ops/edit.js'
export { sourceValue } from './catalogs.js'
