import { CircuitTransfer, L } from 'kernel/view'
import { createPortal } from 'react-dom'
import { headOf, print, read } from '../../core/board/text.js'

// Import creates a new slot only after the native blueprint parser accepts
// the settings, wires and locked parts for the destination board.
export default function BlueprintDialog({ board, head, name, mode, onImport, onClose }) {
  const apply = (text) => {
    const source = headOf(text)
    if (source?.game && head.game && source.game !== head.game)
      return [
        L({
          zh: '这是《' + source.game + '》的电路，请在对应游戏中导入。',
          en: 'Open “' + source.game + '” to import this circuit.',
        }),
      ]
    const result = read(text, board.graph, board.parts, board.types)
    if (result.errors) return result.errors.map(({ zh, en }) => L({ zh, en }))
    onImport(result.graph)
  }
  return createPortal(
    <CircuitTransfer
      close={onClose}
      L={L}
      mode={mode}
      caption={name}
      filename={([head.game, head.level].filter(Boolean).join('-') || 'board') + '.txt'}
      initialText={() => print(board.graph, board.parts, { ...head, includePhone: true })}
      onImport={apply}
    />,
    document.body,
  )
}
