export const STORAGE_KEY = 'movie_diary_history'
const MAX_ENTRIES = 200

const text = (v) => (typeof v === 'string' ? v : '')

function normalizeMovie(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = text(raw.title).trim()
  if (!title) return null
  // Only id, title and the reviewed reason survive. Legacy poster_path and any
  // remote URL are dropped so the journal never requests an external image.
  return {
    id: raw.id == null ? title : String(raw.id),
    title,
    reason: text(raw.reason).trim() || null,
  }
}

export function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const legacy = !('diary' in raw) && 'diaryPreview' in raw
  const diary = text(raw.diary ?? raw.diaryPreview).trim()
  const movies = (Array.isArray(raw.movies) ? raw.movies : [])
    .map(normalizeMovie)
    .filter(Boolean)
  if (!diary && !movies.length) return null
  const id = raw.id == null || raw.id === '' ? null : String(raw.id)
  return {
    id: id ?? `legacy-${diary.slice(0, 12)}-${movies.length}`,
    savedAt: text(raw.savedAt) || null,
    date: text(raw.date) || null,
    diary,
    movies,
    status: ['honored', 'unconfirmed', 'none'].includes(raw.status) ? raw.status : null,
    corrected: raw.corrected === true,
    appliedAxes: Array.isArray(raw.appliedAxes)
      ? raw.appliedAxes.filter((k) => typeof k === 'string')
      : [],
    legacy,
  }
}

export function loadHistory(storage) {
  let parsed
  try {
    parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const seen = new Set()
  const entries = []
  for (const raw of parsed) {
    const entry = normalizeEntry(raw)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    entries.push(entry)
  }
  return entries
}

export function saveHistory(storage, entries) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)))
    return true
  } catch {
    return false
  }
}

export function createEntry({ id, diary, result, corrected, now = new Date() }) {
  return {
    id,
    savedAt: now.toISOString(),
    date: now.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }),
    diary: String(diary).trim(),
    movies: result.items.map((m) => ({ id: m.id, title: m.title, reason: m.reason })),
    status: result.status,
    corrected: !!corrected,
    appliedAxes: [...result.appliedAxes],
  }
}

// Newest first. Saving the same entry again (after the correction) replaces it.
export function upsertEntry(entries, entry) {
  return [entry, ...entries.filter((e) => e.id !== entry.id)]
}

export function removeEntry(entries, id) {
  return entries.filter((e) => e.id !== id)
}
