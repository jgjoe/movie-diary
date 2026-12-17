export const TABS = [
  { id: 'today', label: '오늘' },
  { id: 'journal', label: '내 일기장' },
  { id: 'browse', label: '둘러보기' },
]

const ids = TABS.map((t) => t.id)

// ?tab=today|journal|browse. Anything else opens the today screen.
export function tabFromSearch(search) {
  const tab = new URLSearchParams(search ?? '').get('tab')
  return ids.includes(tab) ? tab : 'today'
}

// Same page, same other parameters and hash; only ?tab= changes.
export function tabHref(href, tab) {
  const url = new URL(href)
  url.searchParams.set('tab', tab)
  return url.pathname + url.search + url.hash
}
