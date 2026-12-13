import { useState } from 'react'
import { Plus } from 'lucide-react'
import { L, Markup, Popover, usePlainProse } from 'kernel/view'
import { TraySlot, TrayCatalog, trayParts } from '../assembly/Tray.jsx'
import BoardLabel from './BoardLabel.jsx'
import Glyph from './Glyph.jsx'

export default function PartSlot({ items, folded = [], panel, place, phone = false, vacancy = null }) {
  const [anchor, open] = useState(null)
  const title = L({ zh: '全部元件', en: 'All parts' })
  const { visible, all } = trayParts(items, folded)
  if (!all.length && !panel) return null
  const close = () => open(null)
  const add = (type) => {
    place(type)
    close()
  }
  return (
    <>
      <TraySlot
        className={vacancy ? 'board-slot' : (phone ? 'pb-part' : 'palette-item') + ' catalog-slot'}
        style={vacancy ? { left: vacancy[0], top: vacancy[1] } : undefined}
        onPointerDown={vacancy ? (event) => event.stopPropagation() : undefined}
        title={title}
        aria-label={vacancy ? L({ zh: '放置元件', en: 'Place a part' }) : title}
        open={anchor}
        toggle={(e) => (anchor ? close() : open(e.currentTarget))}
      >
        {vacancy && <span>{L({ zh: '放置元件', en: 'Place a part' })}</span>}
      </TraySlot>
      {anchor && (
        <Popover anchor={anchor} title={title} onClose={close} className="tray-panel-pop">
          {!phone && <strong>{title}</strong>}
          <PartsList {...{ all, visible, phone, add, panel }} />
        </Popover>
      )}
    </>
  )
}

export function PartsList({ all, visible, phone = true, add, panel }) {
  const plain = usePlainProse()
  const label = (i) => plain(i.label) || i.type
  return (
    <TrayCatalog
      {...{ all, visible, add, panel, label }}
      description={(item) => item.desc && plain(item.desc)}
      searchLabel={L({ zh: '搜索元件', en: 'Search parts' })}
      emptyLabel={L({ zh: '没有匹配的元件', en: 'No matching parts' })}
      inspectLabel={(item) => L({ zh: '详情', en: 'Details' }) + ' · ' + label(item)}
      renderFace={(item) => (
        <>
          <i className="family-chip"><Glyph part={item.type} icon={item.icon} size={26} /></i>
          <BoardLabel label={L(item.label)} />
          <Plus size={15} />
        </>
      )}
      renderDetail={({ item, target }, close) => (
        <Popover title={label(item)} anchor={target} className="catalog-detail" onClose={close}>
          {!phone && <strong>{label(item)}</strong>}
          <p className="catalog-part-desc">
            <Glyph part={item.type} icon={item.icon} size={42} />
            <Markup text={item.desc} />
          </p>
          <button type="button" onClick={() => add(item.type)}>
            <Plus size={16} />
            {L({ zh: '放入工作台', en: 'Place on board' })}
          </button>
        </Popover>
      )}
    />
  )
}
