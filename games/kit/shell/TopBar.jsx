import { PhoneLevelBar, PlayHeader } from '../play/Frame.jsx'
import {applyTheme, THEMES} from '../theme.js'
import {bindSound, audible, soundSettings, toggleAudio} from './sound.js'
import { DeveloperContext, authorLabels } from '../play/developer/controls.jsx'
import { useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { Undo2, Play, PencilRuler, Info, Settings, Volume2, VolumeX, Shapes, Moon, PanelsTopLeft } from 'lucide-react'
import { L, tr } from './i18n.js'
import { Text } from './Layout.jsx'
import { fileMark } from './edit.js'
import Popover from './Popover.jsx'
import { useLang } from './useLang.js'
import SettingsPanel from './SettingsPanel.jsx'
import './topbar.css'
import './finish.css'
import './plays/surfaces.css'
import './player.css'

export function GameBrand({ game, showInfo, edit }) {
  return (
    <div className="game-brand">
      <span className="kit-brand"><i className="kit-chip" aria-hidden="true" /><span>{L(game.title)}</span></span>
      {showInfo && game.lede && <GameInfo lede={game.lede} edit={edit} />}
    </div>
  )
}

function GameInfo({ lede, edit }) {
  const [anchor, setAnchor] = useState(null)
  const label = tr('游戏简介')
  return (
    <>
      <button type="button" className="kit-btn is-quiet" aria-label={label} aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}>
        <Info size={15} aria-hidden="true" />
      </button>
      {anchor && (
        <Popover anchor={anchor} title={label} placement="below" className="game-info-pop" onClose={() => setAnchor(null)}>
          <Text text={lede} mark={fileMark(edit, 'game', ['lede'])} />
        </Popover>
      )}
    </>
  )
}

export default function TopBar({ home, children, className = '', game, theme, onTheme, phoneLevel, references }) {
  useLang()
  const dev = useContext(DeveloperContext)
  const edit = L(dev?.active ? authorLabels.edit : authorLabels.back)
  const play = L(authorLabels.play)
  useEffect(bindSound, [])
  const audio = useSyncExternalStore(soundSettings.subscribe,soundSettings.read,soundSettings.read)
  const soundLabel = audible(audio) ? L({zh:'静音',en:'Mute'}) : L({zh:'开启音效',en:'Unmute'})
  const choose = id => {applyTheme(id); onTheme(id); window.dispatchEvent(new CustomEvent('themechange',{detail:id}))}
  const [anchor, setAnchor] = useState(null)
  const settings = event => setAnchor(anchor ? null : event.currentTarget)
  if (phoneLevel) return <>
    <PhoneLevelBar className={`kit-bar ${className}`} {...phoneLevel} settingsOpen={Boolean(anchor)}
      settingsLabel={tr('设置')} onSettings={settings}>
      {dev?.enabled ? <div className="level-developer">
        <button type="button" aria-label={L(authorLabels.edit)} onClick={dev.edit}><PencilRuler size={19}/></button>
        <button type="button" aria-label={dev.active ? play : edit} onClick={dev.play}>
          {dev.active ? <Play size={17} fill="currentColor"/> : <Undo2 size={19}/>}
        </button>
      </div> : references}
    </PhoneLevelBar>
    {anchor && <SettingsPanel home={home} game={game} theme={theme} onTheme={onTheme} anchor={anchor} onClose={() => setAnchor(null)}>
      {children}{dev?.enabled && references}
    </SettingsPanel>}
  </>
  return <>
    <PlayHeader className={`kit-bar ${className}`}>
      {children}
      {references}
      <div className="kit-actions" data-developing={dev?.enabled || undefined}>
        {dev?.enabled && <div className="dev-modes" data-preview={!dev.active || undefined}>
          <button type="button" className="kit-btn dev-tool" aria-label={L(authorLabels.edit)} title={L(authorLabels.edit)}
            onClick={dev.edit}><PencilRuler size={18}/><span>{L(authorLabels.edit)}</span></button>
          <button type="button" className="kit-btn dev-test" aria-label={dev.active?play:edit}
            title={dev.active?play:edit} onClick={dev.play}>
            {dev.active?<Play size={16} fill="currentColor"/>:<Undo2 size={18}/>}
          </button>
        </div>}
        <div className="skin-picker" role="group" aria-label={tr('主题')}>
        {THEMES.map(([id,label])=><button key={id} type="button" className="kit-btn" aria-pressed={theme===id} onClick={()=>choose(id)}>{id==='cartoon'?<Shapes size={16}/>:id==='night'?<Moon size={16}/>:<PanelsTopLeft size={16}/>}<span>{L(label)}</span></button>)}
        </div>
        <button className="kit-btn audio-button" type="button" data-silent="" title={soundLabel} aria-label={soundLabel} onClick={toggleAudio}>{audible(audio)?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
        <button type="button" className="kit-btn" aria-label={tr('设置')} title={tr('设置')} aria-expanded={Boolean(anchor)} onClick={settings}><Settings size={16} /></button>
      </div>
    </PlayHeader>
    {anchor && <SettingsPanel home={home} game={game} theme={theme} onTheme={onTheme} anchor={anchor} onClose={() => setAnchor(null)} />}
  </>
}
