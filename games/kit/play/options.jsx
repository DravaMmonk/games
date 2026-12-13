import { createContext, useContext, useMemo } from 'react'
import { playDefaults } from './options.js'

const Options = createContext(playDefaults)
export const usePlayOptions = () => useContext(Options)

export function PlayOptions({ value, children }) {
  const options = useMemo(() => (value ? { ...playDefaults, ...value } : playDefaults), [value])
  return <Options.Provider value={options}>{children}</Options.Provider>
}
