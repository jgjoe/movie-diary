// What the Android hardware back button does, in order:
// 1. close the open <dialog> on top (detail, privacy or licence sheet);
// 2. go back to the tab before this one, or to 'today' when there is none;
// 3. on 'today' with nothing open, leave the app.
// decideBack() is pure so node:test can check the order without a WebView.

export const ROOT_TAB = 'today'
// Enough to walk back through a session; older steps fall off the front.
export const TRAIL_LIMIT = 30

export function decideBack({ openDialogs = [], trail = [], tab = ROOT_TAB } = {}) {
  // Modal dialogs stack in the order they were opened, which is document
  // order for every sheet this app has; the last one is on top.
  const top = openDialogs.length ? openDialogs[openDialogs.length - 1] : null
  if (top) return { type: 'close-dialog', dialog: top }
  if (trail.length) {
    const rest = trail.slice(0, -1)
    return { type: 'tab', tab: trail[trail.length - 1], trail: rest }
  }
  if (tab !== ROOT_TAB) return { type: 'tab', tab: ROOT_TAB, trail: [] }
  return { type: 'exit' }
}

// The tab trail after moving from one tab to another.
export function pushTrail(trail, from, to) {
  if (from === to) return trail
  const next = [...trail, from]
  return next.length > TRAIL_LIMIT ? next.slice(next.length - TRAIL_LIMIT) : next
}

export function openDialogs(doc = globalThis.document) {
  return doc ? Array.from(doc.querySelectorAll('dialog[open]')) : []
}

// Registers onBack(plugin) for the hardware back button and returns the
// cleanup. Only the Android build calls it; the plugin is loaded lazily so
// the web bundle and node tests never touch Capacitor.
export function bindAndroidBack(onBack, loadApp = () => import('@capacitor/app')) {
  let handle = null
  let disposed = false
  Promise.resolve()
    .then(loadApp)
    .then(({ App }) => {
      // Cleaned up while the plugin loaded: never register at all.
      if (disposed) return null
      return App.addListener('backButton', () => {
        if (disposed) return
        onBack(App)
      })
    })
    .then((h) => {
      if (!h) return
      if (disposed) {
        h.remove?.()
        return
      }
      handle = h
    })
    .catch(() => {})
  return () => {
    disposed = true
    handle?.remove?.()
    handle = null
  }
}
