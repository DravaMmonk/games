import { box, dot, spark } from './marks.js'

// Diagram vocabulary: circles are judgments, framed cards open a scope,
// and moving arrows show transport or elimination. All paths are expressed
// directly in icon space, with no text, remote images, fonts or masks.
const page = box(5, 3, 22, 26, 4)
const panel = box(3, 5, 26, 22, 4)
const seal = dot(16, 16, 13)
const tab = box(11, 3, 10, 6)
const book = 'M3 6Q11 2 16 7Q21 2 29 6V27Q21 23 16 28Q11 23 3 27Z'
const frame = 'M7 29Q4 29 4 26V7Q4 4 7 4H25Q28 4 28 7V26Q28 29 25 29Z'
const pair = dot(8, 9, 5) + dot(24, 9, 5)
const arrow = 'M11 16h10m-4-4 4 4-4 4'
const eq = 'M11 13h10m-10 6h10'
const down = 'M11 16l5 6 5-6h-3v-6h-4v6Z'
const cards = (tone, symbol, extra, motion = 'lift') => [tone, frame, box(8, 9, 16, 16), tab + extra, symbol, motion]
const stamp = (tone, stamp, lines, motion = 'flash') => [tone, seal, dot(16, 16, 9), stamp, lines, motion]

const proof = {
  // Projection and construction use the same piece in opposite positions.
  andI: ['mint', pair, 'M8 14v5h16v-5', box(10, 18, 12, 11, 3), 'M13 25l3-4 3 4', 'lift'],
  andE: ['sky', box(10, 3, 12, 11, 3), 'M8 19v-5h16v5', dot(8, 23, 5) + dot(24, 23, 5), 'M13 10l3-4 3 4', 'lift'],
  orI: ['gold', dot(8, 8, 5), 'M8 13l8 10 8-10', dot(24, 8, 5) + dot(16, 23, 5), 'M22 8h4m-2-2v4', 'flash'],
  orE: [
    'gold',
    box(3, 10, 11, 18) + box(18, 10, 11, 18),
    'M8 10V6h16v4',
    dot(16, 6, 4),
    'M6 18l2 2 3-4m10 2 2 2 3-4',
    'tilt',
  ],
  mp: ['sand', 'M3 6h9l8 10-8 10H3l8-10Z', 'M16 6l9 10-9 10', dot(25, 16, 4), '', 'slide'],
  impI: cards('sky', 'M11 17h10m-4-4 4 4-4 4', ''),
  allI: cards('mint', 'M11 13l5 9 5-9M13 17h6', ''),
  exE: cards('lilac', 'M12 13h8v9h-8m8-4.5h-6', ''),
  natInd: cards('sand', 'M10 22h4v-4h4v-4h4', dot(12, 13, 2), 'pop'),
  allE: ['mint', box(3, 4, 26, 12, 3), dot(9, 10, 2) + dot(23, 10, 2), dot(16, 10, 3) + down, 'M12 27h8', 'lift'],
  exI: ['lilac', dot(16, 8, 5), box(4, 20, 24, 9), 'M11 16l5 5 5-5h-3v-3h-4v3Z', 'M9 24h1m6 0h1m6 0h1', 'lift'],
  botE: [
    'berry',
    'M16 2l3 8 9-6-4 9 6 3-7 3 5 9-9-5-3 7-3-7-9 5 5-9-7-3 7-3-5-9 9 6Z',
    '',
    dot(16, 16, 6),
    'M13 18h6m-3 0v-5',
    'pop',
  ],
  raa: ['berry', seal, 'M9 11h12v8', 'M5 26L25 5l3 3L8 29Z', 'M8 21h6', 'tilt'],
  refl: ['sky', 'M16 3q-11 0-11 12v9l11 5 11-5v-9Q27 3 16 3Z', dot(16, 16, 8), 'M12 14h8m-8 4h8', '', 'flash'],
  rewrite: [
    'gold',
    'M4 7h12v21H4Z',
    'M8 23h4m12-16 3 3',
    'M13 19L25 4q2-2 5 3L18 22l-6 2Z',
    'M14 18l4 4m4-14 4 4',
    'slide',
  ],
  iffSubst: ['sky', page, eq, 'M10 9h11l-4-4m5 18H11l4 4', 'M10 13h12m-12 6h12', 'slide'],
  iff: ['lilac', panel, 'M7 12h18M7 20h18', 'M23 9l4 3-4 3Zm-14 8-4 3 4 3Z', '', 'slide'],
  arrow: ['mint', panel, arrow, 'M8 20l5 4 5-4m-5-8 5-4 5 4', '', 'tilt'],
  dneg: ['sand', panel, 'M8 20h10v4', 'M8 9h16v7h-4v-3H8Z', '', 'lift'],
  dm: ['mint', 'M4 4h24v5H4Z', 'M4 15h10v5m4-5h10v5', 'M8 21l8 7 8-7h-5l-3 3-3-3Z', '', 'lift'],
  lem: ['gold', seal, 'M16 3v26A13 13 0 0 0 16 3Z', dot(10, 16, 3), 'M19 14h5v4', 'pop'],
  axK: stamp('mint', 'M11 11v10m0-5 9-5m-7 4 7 6', 'M13 5h6'),
  axS: stamp('lilac', 'M20 11h-6q-6 0-1 5h5q6 1 1 5h-7', 'M13 5h6'),
  swap: ['sky', 'M4 5h11v7l-6 6H4Z', 'M28 27H17v-7l6-6h5Z', 'M19 6h7v5m-12 15H6v-5', 'M5 24L26 7', 'tilt'],
  chain: [
    'mint',
    'M3 14l8-9a6 6 0 0 1 9 8l-8 9a6 6 0 0 1-9-8Z',
    'M6 16l7-7',
    'M12 20l8-9a6 6 0 0 1 9 8l-8 9a6 6 0 0 1-9-8Z',
    'M11 21l10-10',
    'slide',
  ],
  mergeRule: ['gold', 'M4 4h6v6l6 6 6-6V4h6v9l-9 9v6h-6v-6l-9-9Z', 'M7 6v4m18-4v4', dot(16, 20, 4), '', 'lift'],
  cancelL: stamp('sand', 'M9 21L21 8l3 3-12 13Z', 'M10 10v4m12 4v4'),
  cancelM: ['sand', panel, 'M8 11l9 9m0-9-9 9', 'M15 25L24 6l3 1-9 19Z', '', 'tilt'],
  dist: ['sky', 'M3 9h9v14H3Z', 'M12 16l12-8m-12 8 12 8', box(19, 3, 10) + box(19, 19, 10), 'M5 14h5m-3 0v6', 'pop'],
  res: ['berry', pair, 'M8 15l8 11 8-11', box(11, 19, 10), 'M6 7l4 4m0-4-4 4M22 7l4 4m0-4-4 4', 'lift'],
  liar: ['lilac', 'M4 5h24v16H15l-9 7v-7H4Z', 'M9 10q3 3 6 0', dot(22, 10, 2), 'M11 17q5-5 10 0', 'flash'],
}

// Related arithmetic laws share a brass or sky-blue key. The operation is
// embossed in the upper left and the law is illustrated on the lower plate.
const sumSign = 'M6 8h7M9.5 4.5v7'
const mulSign = 'M6 5l7 7m0-7-7 7'
const law = (ink, sign, detail, move, motion) => [
  ink,
  'M6 3h7q3 0 3 3v2h10q3 0 3 3v15q0 3-3 3H6q-3 0-3-3V6q0-3 3-3Z',
  box(7, 14, 18, 11, 3),
  move,
  sign + detail,
  motion,
]
const sum = (...args) => law('gold', sumSign, ...args)
const product = (...args) => law('sky', mulSign, ...args)
const assoc = ['M11 17q-4 3 0 6m10-6q4 3 0 6', dot(16, 20, 2.5), 'slide']
const commute = ['M10 18h10m-8 4h10', 'M19 16l3 2-3 2ZM13 20l-3 2 3 2Z', 'slide']
const front = ['M11 17v6', 'M21 18h-4v-2l-4 4 4 4v-2h4Z', 'slide']
const successor = ['M11 20h4', 'M16 23l5-7 3 2-5 7Z', 'lift']
const zero = ['', dot(16, 19.5, 3.2), 'flash']
const rowOfThree = dot(7, 17, 3.5) + dot(16, 17, 3.5) + dot(25, 17, 3.5)
const bracket = 'M5 10V6h22v4m0 13v4H5v-4'
const arithmetic = {
  addAssoc: sum(...assoc),
  multAssoc: product(...assoc),
  addComm: sum(...commute),
  multComm: product(...commute),
  addLComm: sum(...front),
  multLComm: product(...front),
  addSucc: sum(...successor),
  multSucc: product(...successor),
  addZero: sum(...zero),
  multZero: product(...zero),
  addSelf: sum('M11 18h5m-5 4h5', dot(21, 20, 3), 'pop'),
  addCancel: sum('M11 20h10', 'M12 25l6-11 3 1-6 11Z', 'slide'),
  multOne: product('', 'M13 18l4-2v7m-4 0h8', 'lift'),
  multDist: product('M10 22l6-5 6 5', dot(16, 17, 2.2), 'lift'),
  multDistL: product('M24 22L16 17 10 22', dot(10, 22, 2.2) + dot(22, 22, 2.2), 'slide'),
  eqAdd: [
    'gold',
    box(3, 3, 26, 10, 3) + box(3, 19, 26, 10, 3),
    'M7 8h3m12 0h3M7 24h3m12 0h3',
    dot(16, 16, 7),
    'M12 16h8m-4-4v8',
    'pop',
  ],
  eqMul: [
    'sky',
    box(3, 3, 26, 10, 3) + box(3, 19, 26, 10, 3),
    'M7 8h3m12 0h3M7 24h3m12 0h3',
    dot(16, 16, 7),
    'M13 13l6 6m0-6-6 6',
    'tilt',
  ],
  halfDouble: ['gold', seal, 'M16 3v26a13 13 0 0 0 0-26Z', dot(10, 16, 4), 'M20 12h3m-3 8h3', 'tilt'],
  parDouble: ['sky', bracket, dot(10, 16, 5), dot(22, 16, 5), '', 'pop'],
  parOdd: ['sky', bracket, dot(7, 16, 3.6) + dot(16, 16, 3.6), dot(25, 16, 3.6), '', 'lift'],
  succOdd: ['mint', 'M4 21h8v-6h8V9h8v18H4Z', dot(8, 15, 3), dot(17, 9, 3), 'M6 25h10', 'lift'],
  succInj: ['gold', 'M4 23h8v-6h8v-6h8v17H4Z', 'M5 12h11', 'M12 6l-8 6 8 6v-4h6v-4h-6Z', '', 'slide'],
  sumZero: ['sand', rowOfThree, 'M8 11l8-6 8 6', dot(16, 25, 4), 'M14 5h4', 'lift'],
  appAssoc: ['mint', bracket, 'M7 17h18', rowOfThree, '', 'slide'],
  appNil: ['mint', box(3, 8, 26, 16, 4), box(17, 11, 9, 10), dot(10, 16, 4), 'M19 20l5-8', 'slide'],
  revApp: [
    'mint',
    box(3, 13, 26, 14, 4),
    dot(9, 20, 3) + dot(23, 20, 3),
    'M6 10Q15-1 26 9m-1-5 2 6h-6',
    'M16 17v6',
    'tilt',
  ],
  insLen: [
    'sand',
    box(3, 16, 26, 12, 3),
    dot(8, 22, 2.5) + dot(24, 22, 2.5),
    'M13 4h6v4h3l-6 6-6-6h3Z',
    'M13 22h6m-3-3v6',
    'lift',
  ],
  inject: ['sky', pair, 'M7 14v5m18-5v5', box(4, 19, 8) + box(20, 19, 8), 'M5 17l2 2 2-2m14 0 2 2 2-2', 'lift'],
  succNeq: stamp('berry', 'M12 23l8-14', eq, 'tilt'),
  ifTrue: ['mint', 'M3 16l13-13 13 13-13 13Z', '', 'M9 16l5 5 10-11-3-2-7 8-3-3Z', '', 'pop'],
  ifFalse: ['berry', 'M3 16l13-13 13 13-13 13Z', '', 'M9 13l3-3 4 4 4-4 3 3-4 4 4 4-3 2-4-4-4 4-3-2 4-4Z', '', 'tilt'],
}

// Sets and order. Membership is a bead, overlapping sets share a lens;
// an entering and a leaving bead occupy opposite edges of the same seal.
const leftSet = dot(12, 13, 9)
const rightSet = dot(20, 13, 9)
const subset = 'M20 8h-6a5 5 0 0 0 0 10h6m-11 3h11'
const inter = 'M10 18v-5a6 6 0 0 1 12 0v5'
const union = 'M10 8v5a6 6 0 0 0 12 0V8'
const wave = 'M8 14q3-6 8-1t8-1'
const le = 'M21 7l-11 5 11 5m-11 3h11'
const enter = 'M10 25l6-6 6 6h-4v5h-4v-5Z'
const leave = 'M10 24l6 6 6-6h-4v-5h-4v5Z'
const lawOf = (colour, shell, face, sign) => [
  [colour, shell, face, enter, sign, 'lift'],
  [colour, shell, face, leave, sign, 'lift'],
]
const [subI, subE] = lawOf('sky', dot(16, 14, 12), '', subset)
const [interI, interE] = lawOf('gold', box(3, 3, 26, 21, 5), '', inter)
const [diffI, diffE] = lawOf('mint', leftSet, rightSet, 'M10 7l7 10')
const [leI, leE] = lawOf('lilac', box(4, 3, 24, 22, 4), '', le)
const [fI, fE] = lawOf('berry', box(4, 3, 24, 21, 4), '', wave)
const [zI, zE] = lawOf('sky', dot(16, 14, 12), '', wave + 'M10 8h12')
const [clsI, clsE] = lawOf('mint', dot(16, 14, 12), dot(16, 13, 7), wave)
const [kerI, kerE] = lawOf('lilac', pair, box(12, 12, 8, 8), 'M8 11l8 5 8-5')
const [preI, preE] = lawOf('gold', dot(22, 13, 8), dot(7, 13, 4), 'M11 13h12m-4-4 4 4-4 4')
const [cutIn, cutOut] = lawOf('sand', dot(16, 14, 12), 'M4 14h24', 'M10 8v4m12 4v4')
const relate = (tone, label) => [
  tone,
  box(3, 3, 26, 20, 4),
  'M6 26h20',
  dot(6, 26, 3) + dot(16, 26, 3) + dot(26, 26, 3),
  label,
  'flash',
]
const relations = {
  subI,
  subE,
  interI,
  interE,
  diffI,
  diffE,
  leI,
  leE,
  fI,
  fE,
  zI,
  zE,
  clsI,
  clsE,
  kerI,
  kerE,
  preI,
  preE,
  cutIn,
  cutOut,
  subTrans: relate('sky', subset),
  leTrans: relate('lilac', le),
  eqvThird: relate('mint', wave),
  emptySub: ['mint', seal, dot(13, 16, 7), 'M7 22L19 10', 'M23 12v8', 'tilt'],
  subAnti: ['sky', leftSet, rightSet, 'M8 25h16m-3-3 3 3-3 3m-10-6-3 3 3 3', 'M13 13h6', 'slide'],
  interSwap: ['gold', leftSet, rightSet, 'M16 5q-8 8 0 16 8-8 0-16Z', 'M9 26h14m-3-3 3 3-3 3m-8-6-3 3 3 3', 'tilt'],
  unionL: ['gold', frame, '', 'M10 24l-6-6v4H2v4h2v4Z', union, 'slide'],
  unionR: ['gold', frame, '', 'M22 24l6-6v4h2v4h-2v4Z', union, 'slide'],
  unionE: ['gold', frame, '', leave, union, 'lift'],
  prodI: ['sky', box(4, 3, 24, 20), box(9, 8, 14, 10), enter, 'M13 10l6 6m0-6-6 6', 'lift'],
  pairEq: ['lilac', dot(7, 15, 5) + dot(25, 15, 5), eq, 'M5 24h22', 'M6 8V5h20v3', 'flash'],
  compInj: [
    'sky',
    dot(6, 8, 3) + dot(6, 24, 3),
    dot(16, 8, 3) + dot(16, 24, 3),
    dot(26, 8, 3) + dot(26, 24, 3),
    'M9 8h4m6 0h4M9 24h4m6 0h4',
    'slide',
  ],
  compSurj: ['mint', dot(6, 8, 3) + dot(6, 24, 3), dot(16, 16, 4), dot(26, 16, 4), 'M8 10l5 4m-5 8 5-4m7-2h2', 'slide'],
  injApply: ['sky', pair, 'M8 14l8 12 8-12', dot(16, 24, 5), 'M14 23h4m-4 3h4', 'lift'],
  clsEq: ['mint', leftSet, rightSet, box(8, 18, 16, 10, 3), 'M12 21h8m-8 4h8', 'flash'],
  clsMeet: ['mint', leftSet, rightSet, 'M16 5q-8 8 0 16 8-8 0-16Z', 'M10 24h12m-12 4h12', 'flash'],
  clsRel: ['mint', dot(16, 16, 13), box(6, 12, 20, 9, 4), dot(16, 8, 3), 'M9 17q3-4 7 0t7-1', 'tilt'],
  clsResp: ['sky', seal, dot(11, 16, 5), dot(22, 16, 4), 'M12 8h8m-8 16h8', 'tilt'],
  clsSelf: ['mint', seal, dot(16, 16, 8), dot(16, 16, 3), 'M3 16h5m16 0h5', 'pop'],
  clsSub: ['mint', seal, dot(13, 16, 8), dot(14, 16, 3), 'M24 12v8', 'slide'],
  cutBelow: ['sand', seal, 'M3 16h26A13 13 0 0 1 3 16Z', dot(16, 21, 4), 'M11 10h10', 'lift'],
  gapHigh: ['berry', box(4, 21, 24, 7), 'M16 4v14', 'M8 12l8-9 8 9h-5v4h-6v-4Z', '', 'lift'],
  gapLow: ['sky', box(4, 4, 24, 7), 'M16 16v12', 'M8 20l8 9 8-9h-5v-4h-6v4Z', '', 'lift'],
  leastUnique: ['sand', 'M3 9l6 5 7-10 7 10 6-5-4 14H7Z', box(6, 23, 20, 5), dot(16, 17, 3), '', 'pop'],
}

// Tactic machines and locally authored axioms.
const factory = (tone, rotor, etch, motion = 'pop') => [
  tone,
  'M4 11h7V5h10v6h7v16H4Z',
  box(7, 14, 18, 10),
  rotor,
  etch,
  motion,
]
const rule = (tone, mark, signal = dot(23, 8, 4), motion = 'flash') => [tone, book, 'M16 7v21', signal, mark, motion]
const machines = {
  repeat: ['sky', 'M25 23a12 12 0 1 1 2-12l-5 1a7 7 0 1 0-1 8Z', '', 'M19 9l9 7 2-11Z', 'M15 13v6m3-6v6', 'tilt'],
  append: [
    'mint',
    box(3, 4, 19, 13) + box(10, 15, 19, 13),
    'M7 9h9m1 14h8',
    dot(16, 16, 5),
    'M13 16h6m-3-3v6',
    'slide',
  ],
  each: ['sky', page, 'M15 9h7m-7 7h7m-7 7h7', dot(10, 9, 2) + dot(10, 16, 2) + dot(10, 23, 2), '', 'flash'],
  search: ['gold', 'M19 22l4-4 7 8-4 4Z', dot(13, 13, 10), spark(13, 13, 5), '', 'tilt'],
  oracle: ['lilac', dot(16, 13, 11), box(7, 24, 18, 5), spark(16, 13, 7), 'M12 27h8', 'spin'],
  replay: ['sky', 'M4 16a12 12 0 1 0 5-10l-3 4a8 8 0 1 1 2 6Z', 'M3 4v8h8', 'M13 11l7 5-7 5Z', '', 'slide'],
  skolem: ['mint', page, 'M10 10h11v12H10m2-6h9', spark(23, 9, 6), '', 'spin'],
  resolve: ['sand', 'M3 4h26l-9 12v4h-8v-4Z', dot(16, 25, 4), 'M10 9h12l-6 6Z', 'M11 25H5m16 0h6', 'lift'],
  toClauses: [
    'sky',
    box(3, 4, 26, 9),
    'M16 13v5M6 21v-3h20v3',
    box(2, 21, 8) + box(12, 21, 8) + box(22, 21, 8),
    'M9 8h14',
    'lift',
  ],
  auto: factory('gold', dot(16, 19, 4), 'M13 19h6m-3-3v6', 'spin'),
  clausify: factory('mint', box(12, 6, 8, 5), 'M11 17v4m5-4v4m5-4v4', 'lift'),
  cnf: factory('sky', dot(16, 8, 4), 'M11 21l5-5 5 5', 'pop'),
  metis: factory('lilac', spark(16, 19, 5), 'M14 8h4', 'spin'),
  ringNorm: factory('mint', dot(16, 19, 3.5), 'M11 18h2m6 2h2', 'tilt'),
  saturate: factory('sand', box(9, 19, 14, 4, 1), 'M14 8h4m-6 8h8', 'lift'),
  simp: factory('sky', 'M10 16h12l-6 6Z', 'M14 8h4', 'lift'),
  sortSum: factory('gold', box(12, 6, 8, 5), 'M10 21h2m3 0v-3m4 3v-5', 'slide'),
  axiom: rule('mint', 'M7 11h5m-5 5h5m-5 5h5m8-4h5m-5 4h5'),
  hyp: rule('sky', 'M7 12h5m-5 5h3m9-5h5m-5 5h5', spark(24, 21, 6), 'spin'),
  assumption: ['gold', page, tab, 'M10 16l4 5 9-10-2-2-7 7-2-2Z', 'M11 25h10', 'pop'],
  math: rule('gold', 'M6 13h7m-3-3v6m10 1h6m-6 4h6'),
  anc1: rule('mint', 'M6 16h7m-3-3v6m10 0h6', dot(9, 9, 3)),
  anc2: rule('mint', 'M9 12v8m11-9v6', dot(9, 9, 3) + dot(22, 19, 3)),
  anc3: rule('mint', 'M9 12v8m11-9v6', dot(9, 9, 3) + dot(9, 19, 3) + dot(22, 19, 3)),
  grand: rule('gold', 'M9 10v9m14-9v9', dot(9, 10, 3) + dot(23, 10, 3)),
  trans: rule('lilac', 'M7 18h18m-4-3 4 3-4 3', dot(10, 10, 3)),
}

export const reasoning = { ...proof, ...arithmetic, ...relations, ...machines }
