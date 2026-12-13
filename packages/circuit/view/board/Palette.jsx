import { L, Markup, usePlainProse } from 'kernel/view'
import { tr } from 'kernel/words'
import { Plus } from 'lucide-react'
import { AssemblyTray, TrayFace } from '../assembly/Tray.jsx'
import PartSlot from './PartSlot.jsx'
import Glyph from './Glyph.jsx'
import BoardLabel from './BoardLabel.jsx'
import TrayMenu from './TrayMenu.jsx'

function aim(event) {
  const item = event.currentTarget
  const tip = item.querySelector('.palette-tip')
  if (!tip) return
  const edge = (item.closest('.kit-board') ?? document.documentElement).getBoundingClientRect().right
  item.dataset.tip = item.getBoundingClientRect().right + 12 + tip.offsetWidth > edge ? 'left' : 'right'
}

export default function Palette({ locked, items, folded = [], onAdd, compact = false, start, panel = null }) {
  const plain = usePlainProse()
  if (!start && !items.length && !folded.length) return <p className="panel-note">{tr('这一关不需要元件。')}</p>
  return (
    <AssemblyTray locked={locked}
      items={items}
      place={onAdd}
      start={start}
      scrollClass="palette-track"
      label={L({ zh: '元件托盘', en: 'Parts tray' })}
      className={'palette' + (compact ? ' is-compact' : '')}
      buttonProps={(item, grouped) => ({
        className: 'palette-item' + (item.packed ? ' is-packed' : ''),
        style: item.style,
        title: item.desc ? plain(item.desc) : undefined,
        onPointerEnter: compact && !grouped ? aim : undefined,
        onFocus: compact && !grouped ? aim : undefined,
        'aria-description': compact && !grouped ? L(item.desc) : undefined,
      })}
      renderFace={(item, grouped) => compact && !grouped ? (
        <>
          <TrayFace icon={<Glyph part={item.type} icon={item.icon} size={26} />}
            label={<BoardLabel label={L(item.label)} />} fresh={item.fresh && tr('新')} />
          {item.desc && <span className="palette-tip" role="tooltip"><Markup text={item.desc} /></span>}
        </>
      ) : (
        <>
          <i className="family-chip">
            <Glyph part={item.type} icon={item.icon} size={26} />
          </i>
          <span className="palette-text">
            <span>
              <BoardLabel label={L(item.label)} />
              {item.fresh && <em className="pb-new">{tr('新')}</em>}
            </span>
            {compact ? (
              item.tag && <small>{L(item.tag)}</small>
            ) : (
              <small>
                <Markup text={item.desc} />
              </small>
            )}
          </span>
          <Plus size={14} className="palette-add" />
        </>
      )}
      renderGroup={(entry, renderPart) => (
        <TrayMenu key={entry.menu} entry={entry} className="palette-item" compact={compact} renderPart={renderPart} />
      )}
      slot={<PartSlot items={items} folded={folded} panel={panel} place={onAdd} />}
    />
  )
}
