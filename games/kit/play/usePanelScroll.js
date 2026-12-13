import { useCallback, useLayoutEffect, useState } from 'react'
import { usePlayOptions } from './options.jsx'
import { useTaskPin } from './Frame.jsx'
import { trackPanels } from './panelMotion.js'
import './panelMotion.css'

export function usePanelScroll({ scrollRef, enabled, busy, hasMonitor, floating = false, hasTray = false, hasTask = true }) {
  const { motion } = usePlayOptions()
  const [sideClosed, closeSide] = useState(false)
  const [monitorFolded, setMonitorFolded] = useState(false)
  const [tool, chooseTool] = useState(hasTray ? 'tray' : null)
  const taskPin = useTaskPin()
  const [pinned, setPinned] = useState(taskPin.current)
  const togglePin = useCallback(() => {
    taskPin.current = !taskPin.current
    setPinned(taskPin.current)
  }, [taskPin])
  const showMonitor = useCallback(() => {
    if (floating) chooseTool('monitor')
    setMonitorFolded(false)
  }, [floating])

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!enabled || !el || !hasTask) return
    return trackPanels(el, { pinned, motion })
  }, [enabled, scrollRef, hasTask, motion, pinned])

  // Verification always owns the monitor. Leave it open afterwards for review.
  useLayoutEffect(() => {
    if (floating && busy) chooseTool('monitor')
    if (busy || !hasMonitor) setMonitorFolded(false)
  }, [hasMonitor, busy, floating])

  const active = busy ? 'monitor' : tool
  return {
    phone: enabled, pinned, togglePin, taskFolded: !enabled && sideClosed,
    setTaskFolded: closeSide, setMonitorFolded, showMonitor,
    monitorFolded: floating ? active !== 'monitor' : monitorFolded && !busy,
    tool: active, chooseTool,
  }
}
