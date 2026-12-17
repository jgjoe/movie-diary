export const STORAGE_KEY = 'movie_diary_history'

const text = (v) => (typeof v === 'string' ? v : '')

// Only primitive ids are converted. Objects (including ones whose toString is
// broken or missing) never reach String(), which could throw.
function idOf(v) {
  if (typeof v === 'string') return v.trim() || null
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  return null
}

export function newEntryId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `e-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

function storedRating({ rating }) {
  if (rating === undefined) return {}
  return { rating: ['ALL', '12', '15', '18'].includes(rating) ? rating : null }
}

// Release year, kept so a journal film opens with the same byline later.
function storedYear({ year }) {
  return Number.isInteger(year) && year >= 1888 && year <= 2100 ? { year } : {}
}

function normalizeMovie(raw) {
  if (!isRecord(raw)) return null
  const title = text(raw.title).trim()
  if (!title) return null
  // Legacy poster_path and any
  // remote URL are dropped so the journal never requests an external image.
  return {
    id: idOf(raw.id) ?? title,
    title,
    reason: text(raw.reason).trim() || null,
    ...storedRating(raw),
    ...storedYear(raw),
  }
}

export function normalizeEntry(raw) {
  if (!isRecord(raw)) return null
  const legacy = !has(raw, 'diary') && has(raw, 'diaryPreview')
  const diary = text(has(raw, 'diary') ? raw.diary : raw.diaryPreview).trim()
  const movies = (Array.isArray(raw.movies) ? raw.movies : [])
    .map(normalizeMovie)
    .filter(Boolean)
  if (!diary && !movies.length) return null
  return {
    id: idOf(raw.id) ?? newEntryId(),
    savedAt: text(raw.savedAt) || null,
    date: text(raw.date) || null,
    diary,
    movies,
    status: ['honored', 'unconfirmed', 'none'].includes(text(raw.status)) ? raw.status : null,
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

// Returns whether the whole list was really written. No silent truncation:
// a full storage (QuotaExceededError) or a blocked one reports false, and the
// caller keeps the screen on the last list that was written.
export function saveHistory(storage, entries) {
  if (!storage || typeof storage.setItem !== 'function') return false
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(entries))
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
    movies: result.items.map((m) => ({
      id: m.id,
      title: m.title,
      reason: m.reason,
      ...storedRating(m),
      ...storedYear(m),
    })),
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
