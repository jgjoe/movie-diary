// The diary being written survives a reload in this tab only. A new diary
// clears it; a blocked sessionStorage just means no draft is kept.
export const DRAFT_KEY = 'today-cinema:draft'

function store() {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export function loadDraft(storage = store()) {
  try {
    const v = storage?.getItem(DRAFT_KEY)
    return typeof v === 'string' ? v : ''
  } catch {
    return ''
  }
}

export function saveDraft(text, storage = store()) {
  try {
    if (!storage) return
    if (text) storage.setItem(DRAFT_KEY, text)
    else storage.removeItem(DRAFT_KEY)
  } catch {
    // Quota or privacy mode: the page still holds the text.
  }
}
