import { splitReason } from './prototypeRecommender.js'

export const REPORT_CATEGORIES = [
  { id: 'inappropriate', label: '불쾌하거나 부적절한 표현' },
  { id: 'avoid_missed', label: '피하고 싶은 장면이 포함됨' },
  { id: 'wrong_info', label: '영화 정보·관람등급이 다름' },
  { id: 'off_topic', label: '일기와 맞지 않는 추천' },
]
export const REPORT_SOURCES = ['ai-tmdb', 'ai-catalog']
export const REPORT_RATINGS = ['ALL', '12', '15', '18']
export const REPORT_TARGETS = ['web', 'android']
export const REPORT_TTL_SECONDS = 90 * 24 * 60 * 60

export function canReportSource(source) {
  return REPORT_SOURCES.includes(source)
}

export function reportItemKey(movieId, reason) {
  return movieId + '\0' + splitReason(reason).sentence.replace(/\s+/g, ' ')
}

function cleanText(text) {
  return text.replace(/\p{Cc}/gu, '').trim()
}

function comparable(text) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}\uFE0F\p{Cc}\p{Cf}]/gu, '')
}

export function extractSafeReasonText(reason, diary, category) {
  if (category !== 'inappropriate') return null
  const sentence = [...cleanText(splitReason(reason).sentence)].slice(0, 300).join('')
  const chars = [...comparable(diary ?? '')]
  const width = Math.min(10, chars.length)
  if (width >= 2) {
    const normalized = comparable(sentence)
    for (let i = 0; i <= chars.length - width; i++) {
      if (normalized.includes(chars.slice(i, i + width).join(''))) return null
    }
  }
  return sentence || null
}

export function stripHiddenReasonFromItems(items, hiddenKeys) {
  return items.map(item => hiddenKeys.has(reportItemKey(item.id, item.reason))
    ? { ...item, reason: '' } : item)
}

export function stripReportedReasons(entries, hiddenKeys) {
  return entries.map(entry => ({
    ...entry, movies: stripHiddenReasonFromItems(entry.movies, hiddenKeys),
  }))
}

const fields = new Set(['category', 'movieId', 'title', 'rating', 'source', 'reasonText', 'appTarget'])

export function validateReportPayload(raw) {
  if (!raw || typeof raw !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(raw)))
    return { ok: false, error: 'invalid_input' }
  if (Reflect.ownKeys(raw).some(key => !fields.has(key)))
    return { ok: false, error: 'unknown_field' }

  const { category, movieId, title, rating = null, source, reasonText = null, appTarget = 'web' } = raw
  if (!REPORT_CATEGORIES.some(c => c.id === category) || !canReportSource(source) ||
      typeof movieId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(movieId.trim()) ||
      typeof title !== 'string' || !title.trim() || [...title.trim()].length > 120 ||
      (rating !== null && !REPORT_RATINGS.includes(rating)) || !REPORT_TARGETS.includes(appTarget))
    return { ok: false, error: 'invalid_input' }

  let text = null
  if (reasonText !== null) {
    if (category !== 'inappropriate' || typeof reasonText !== 'string')
      return { ok: false, error: 'invalid_input' }
    text = cleanText(reasonText) || null
    if (text && [...text].length > 300) return { ok: false, error: 'invalid_input' }
  }
  return { ok: true, value: {
    category, movieId: movieId.trim(), title: title.trim(), rating, source, reasonText: text, appTarget,
  } }
}
