import { L } from 'kernel/view'
import { tr } from 'kernel/words'
import { SelectionTools } from '../assembly/PartFace.jsx'

export default function PartSelection({ name, inspect, remove, clear }) {
  return (
    <SelectionTools
      name={name}
      labels={{ inspect: L({ zh: '元件信息', en: 'Part details' }), remove: tr('删除元件'), cancel: L({ zh: '取消选择', en: 'Deselect' }) }}
      inspect={inspect}
      remove={remove}
      clear={clear}
    />
  )
}
