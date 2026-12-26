export type Theme = 'system' | 'light' | 'dark'

const key = 'checkdaily-theme'

export function createThemeStore(host: Window) {
  const media = host.matchMedia?.('(prefers-color-scheme: dark)')
  const listeners = new Set<() => void>()

  function resolve(theme: Theme) {
    return theme === 'system' ? (media?.matches ? 'dark' : 'light') : theme
  }

  function read() {
    let theme: Theme = 'system'
    let temporary = false
    try {
      const saved = host.localStorage.getItem(key)
      if (saved === 'light' || saved === 'dark') theme = saved
    } catch {
      temporary = true
    }
    return { theme, resolved: resolve(theme), temporary }
  }

  let state = read()

  function update(next: typeof state) {
    const doc = host.document
    doc.documentElement.dataset.theme = next.resolved
    const meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) meta.content = next.resolved === 'dark' ? '#161917' : '#f7f8f5'
    if (state.theme === next.theme && state.resolved === next.resolved && state.temporary === next.temporary) return
    state = next
    for (const notify of listeners) notify()
  }

  function setTheme(theme: Theme) {
    let temporary = false
    try {
      host.localStorage.setItem(key, theme)
    } catch {
      temporary = true
    }
    update({ theme, resolved: resolve(theme), temporary })
  }

  function onSystemChange() {
    if (state.theme === 'system') update({ ...state, resolved: resolve('system') })
  }

  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null) update(read())
  }

  function refresh() {
    // A restored page may have missed system and storage events while suspended.
    if (state.temporary) onSystemChange()
    else update(read())
  }

  function subscribe(notify: () => void) {
    listeners.add(notify)
    if (listeners.size === 1) {
      media?.addEventListener('change', onSystemChange)
      host.addEventListener('storage', onStorage)
      host.addEventListener('pageshow', refresh)
      refresh()
    }
    return () => {
      listeners.delete(notify)
      if (!listeners.size) {
        media?.removeEventListener('change', onSystemChange)
        host.removeEventListener('storage', onStorage)
        host.removeEventListener('pageshow', refresh)
      }
    }
  }

  return { subscribe, getSnapshot: () => state, setTheme }
}
