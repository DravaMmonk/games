import { AssemblyTray, TrayFace } from '../assembly/Tray.jsx'
import PartSlot from './PartSlot.jsx'
import { L, usePlainProse } from 'kernel/view'
import { useRef } from 'react'
import Glyph from './Glyph.jsx'
import BoardLabel from './BoardLabel.jsx'
import { tr } from 'kernel/words'

import TrayMenu from './TrayMenu.jsx'

// Frequently used parts and the spare slot share one tray.
export default function Tray({ locked, items, folded = [], onPick, start, panel = null }) {
  const plain = usePlainProse()
  const host = useRef(null)
  const empty = !start && !items.length && !folded.length

  if (empty) return null
  return (
    <div ref={host} className="pb-tray-wrap" inert={locked}>
      <AssemblyTray locked={locked}
        items={items}
        place={onPick}
        label={tr('元件托盘，轻点放置或按住拖到拼装区')}
        className="pb-tray"
        scrollClass="pb-tray-parts"
        start={start && <div className="pb-tray-start">{start}</div>}
        buttonProps={(item) => ({
          className: 'pb-part' + (item.packed ? ' is-packed' : ''),
          title: plain(item.desc),
        })}
        renderFace={(item) => (
          <TrayFace icon={<Glyph part={item.type} icon={item.icon} size={26} />}
            label={<BoardLabel label={L(item.label)} />} fresh={item.fresh && tr('新')} />
        )}
        renderGroup={(entry, renderPart) => (
          <TrayMenu key={entry.menu} entry={entry} className="pb-part" phoneHost={host} renderPart={renderPart} />
        )}
        slot={<PartSlot phone items={items} folded={folded} panel={panel} place={onPick} />}
      />
    </div>
  )
}
