import { Box, Boxes, Check, Move, PackageOpen, X } from 'lucide-react'
import { L } from 'kernel/view'
import { tr } from 'kernel/words'
import { SelectionBar, SelectionTools } from '../assembly/PartFace.jsx'

export default function PartSelection({ packing, id, name, inspect, remove, clear, moving, toggleMove, nudge }) {
  if (packing?.ids) {
    const { ids, cancel, all, confirm } = packing
    return (
      <SelectionBar name={tr('点选要封装的元件')}>
        {all && <button type="button" onClick={all} title={tr('全选')} aria-label={tr('全选')}><Boxes /></button>}
        <button type="button" data-action="pack" disabled={!ids.length} onClick={confirm}>
          <Check />{tr('封装选中 {n} 件', { n: ids.length })}
        </button>
        <button type="button" onClick={cancel} aria-label={tr('取消')}><X /></button>
      </SelectionBar>
    )
  }
  const moveKey = event => {
    if (!moving) return
    const delta = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key]
    if (!delta) return
    event.preventDefault()
    nudge(...delta)
  }
  const { begin, expand } = (remove && packing?.actions(id, clear)) || {}
  return (
    <SelectionTools
      name={name}
      labels={{ inspect: L({ zh: '元件信息', en: 'Part details' }), remove: tr('删除元件'), cancel: L({ zh: '取消选择', en: 'Deselect' }) }}
      inspect={moving && inspect ? () => { clear(); inspect() } : inspect}
      remove={remove}
      clear={clear}
    >
      {toggleMove && <button type="button" data-action="move" aria-label={tr('移动')} title={tr('移动')}
        aria-pressed={moving} onClick={toggleMove} onKeyDown={moveKey}><Move /></button>}
      {begin && <button type="button" data-action="group" aria-label={tr('封装选区')} title={tr('封装选区')} onClick={begin}><Box /></button>}
      {expand && <button type="button" data-action="expand" aria-label={tr('展开副本')} title={tr('展开副本')} onClick={expand}><PackageOpen /></button>}
    </SelectionTools>
  )
}
