import { useSyncExternalStore } from 'react'
import { createThemeStore } from '@/lib/theme'

const store = createThemeStore(window)

export function useTheme() {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return { ...state, setTheme: store.setTheme }
}
