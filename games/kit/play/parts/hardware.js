import { box, dot } from './marks.js'

const socket = box(6, 6, 20, 20, 4)
const pins = 'M11 2v4m10-4v4M11 26v4m10-4v4M2 11h4m-4 10h4m20-10h4m-4 10h4'
const frame = box(4, 6, 24, 20, 4)
const drawer = 'M3 14l4-8h18l4 8v10q0 3-3 3H6q-3 0-3-3Z'
const lip = 'M3 15h8a5 5 0 0 0 10 0h8v9q0 3-3 3H6q-3 0-3-3Z'
const two = 'M2 11h5m-5 10h5m18-5h5'

export const hardware = {
  chip: ['gold', socket, box(11, 11, 10, 10, 2), dot(16, 16, 2.5), pins, 'flash'],
  input: ['sky', 'M18 5h7q4 0 4 4v14q0 4-4 4H18Z', 'M24 10v12', 'M3 13h8V8l10 8-10 8v-5H3Z', '', 'slide'],
  output: ['mint', 'M13 5H7q-4 0-4 4v14q0 4 4 4h6Z', 'M8 10v12', 'M11 13h9V8l10 8-10 8v-5h-9Z', '', 'slide'],
  // The truth circuit keeps its familiar gate contours. The moving hub
  // and the pins indicate which operation is available at this station.
  gNot: ['sand', 'M6 6l15 10L6 26Z', 'M10 13v6', dot(24, 16, 4), 'M2 16h4m22 0h2', 'pop'],
  gAnd: ['gold', 'M7 5h8a11 11 0 0 1 0 22H7Z', '', 'M11 20l5-9 5 9', two, 'lift'],
  gOr: ['mint', 'M6 5q15 1 20 11Q21 26 6 27q8-11 0-22Z', '', 'M13 12l4 8 4-8', 'M2 11h7m-7 10h7m17-5h4', 'lift'],
  gXor: [
    'sky',
    'M9 5q13 1 18 11Q22 26 9 27q7-11 0-22Z',
    '',
    dot(18, 16, 3.6),
    'M4 5q7 11 0 22M2 11h4m-4 10h4m21-5h3',
    'flash',
  ],
  gIff: ['lilac', frame, '', 'M10 16l4-4v2h4v-2l4 4-4 4v-2h-4v2Z', 'M2 11h2m-2 10h2m24-5h2', 'tilt'],
  gImp: ['sand', 'M5 5h10a11 11 0 0 1 0 22H5Z', '', 'M9 14h6v-4l7 6-7 6v-4H9Z', 'M2 11h3m-3 10h3m21-5h4', 'slide'],
  gTrue: ['mint', dot(15, 16, 12), '', 'M8 10h14v4h-5v9h-4v-9H8Z', 'M27 16h3', 'flash'],
  gFalse: ['berry', dot(15, 16, 12), '', 'M8 22h14v-4h-5V9h-4v9H8Z', 'M27 16h3', 'flash'],
  keep: ['sky', drawer, lip, 'M13 3h6v5h4l-7 8-7-8h4Z', '', 'lift'],
  reg: ['mint', box(4, 15, 24, 13, 3), box(8, 19, 16, 5), 'M13 14h6V9h4l-7-7-7 7h4Z', '', 'lift'],
}
