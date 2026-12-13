import { Columns2, Pencil, Trash2 } from 'lucide-react'
import { tr } from 'kernel/words'

export default function PartActions({ onEdit, resize, onRemove }) {
  return (
    <div className="sheet-actions">
      {onEdit && <button type="button" onClick={onEdit}><Pencil size={15} />{tr("编辑")}</button>}
      {resize && <button type="button" onClick={resize.run}><Columns2 size={15} />{resize.label}</button>}
      {onRemove && <button type="button" className="sheet-remove" onClick={onRemove}><Trash2 size={15} />{tr("删除")}</button>}
    </div>
  )
}
