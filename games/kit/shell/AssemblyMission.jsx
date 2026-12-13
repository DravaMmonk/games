import { createContext, useContext } from 'react'
import { missionScene } from '../art/scenery.js'
import { MissionBand } from '../play/Frame.jsx'
import { DraftTextContext } from '../play/developer/controls.jsx'
import { L } from './i18n.js'
import './assembly.css'

export const AssemblyArt = createContext(null)

// Only preview text from the active draft. Keep the last playable version of
// structured fields while the author is entering them.
export function useMissionText() {
  const draft = useContext(DraftTextContext)
  return (key, fallback) => {
    if (!draft) return fallback
    const { level, task, lang } = draft
    const raw = key === 'title' ? level.title : (level.tasks?.[task]?.[key] ?? level[key])
    const line = (value) => (typeof value === 'string' ? value : value?.[lang])
    if (Array.isArray(raw)) {
      const lines = raw.map(line)
      return lines.every((value) => typeof value === 'string') ? lines : fallback
    }
    const text = line(raw)
    return typeof text === 'string' ? text : fallback
  }
}

// Course artwork and content share the same collapsible task band.
export default function AssemblyMission({ brief, taskNav, panels }) {
  const art = useContext(AssemblyArt)
  if (!brief && !taskNav) return null
  return (
    <MissionBand
      className="assembly-mission"
      panels={panels}
      scene={art}
      navigation={taskNav}
      controls={{
        expand: L({ zh: '展开任务', en: 'Show task' }),
        collapse: L({ zh: '收起任务', en: 'Fold task' }),
        pin: L({ zh: '固定任务', en: 'Pin task' }),
        unpin: L({ zh: '取消固定', en: 'Unpin task' }),
      }}
      art={
        art && (
          <div
            aria-hidden="true"
            className="mission-illustration"
            dangerouslySetInnerHTML={{ __html: missionScene(art) }}
          />
        )
      }
    >
      <div className="brief task-body">
        {brief}
        {!panels?.phone && taskNav}
      </div>
    </MissionBand>
  )
}
