import { axes } from '../rules/lexicon.js'

export function eligible(m, { mode = 'all_safe', includeAdultRated = false } = {}) {
  const { value, verified } = m.kr_rating
  if (verified !== true) return false
  if (value === 'ALL') return m.child_suitability === 'safe'
  return mode === 'option1' &&
    (value === '12' || value === '15' || (value === '18' && includeAdultRated === true))
}

// Revalidate online or previously displayed cards against the verified catalog.
export function meetsSessionSafety(item, movies, { companionChild, appliedAxes }) {
  if (!companionChild && !appliedAxes.length) return true
  const movie = movies.find(m => m.id === item.id)
  return !!movie && movie.title === item.title && movie.kr_rating.value === item.rating &&
    (!companionChild || (item.rating === 'ALL' && eligible(movie))) &&
    appliedAxes.every(axis => movie.avoid_review[axis] === 'safe')
}

export function display(m) {
  const d = m?.display_safety
  if (d?.title !== 'safe') return null
  // Content-addressed local asset path only. No unreviewed fields in output.
  const poster =
    d.poster === 'safe' &&
    /^[a-f0-9]{64}$/.test(m.poster_sha256) &&
    m.poster === 'posters/' + m.poster_sha256 + '.webp'
      ? m.poster
      : 'placeholder'
  const synopsis =
    d.synopsis === 'safe' && typeof m.synopsis === 'string' && m.synopsis.trim()
      ? m.synopsis
      : null
  const ott =
    d.ott === 'safe' &&
    typeof m.ott === 'string' &&
    /^https:\/\/[^\s]+$/.test(m.ott)
      ? m.ott
      : null
  const rating = m.kr_rating?.verified === true && ['ALL', '12', '15', '18'].includes(m.kr_rating.value)
    ? m.kr_rating.value : null
  return { id: m.id, title: m.title, rating, poster, synopsis, ott }
}
export function safetyFilter(catalog, analysis, options) {
  const { avoid, uncertain_avoid } = analysis
  // Only an explicit false can expand a diary's pool beyond all_safe.
  const policy = analysis.companion_child === false ? options : undefined
  const applied_axes = [
    ...new Set([...avoid, ...uncertain_avoid.flatMap((u) => u.candidate_axes)]),
  ]
  if (
    uncertain_avoid.some(
      (u) => u.reason === 'unmapped_target' || !u.candidate_axes.length,
    ) ||
    applied_axes.some((k) => !axes.includes(k))
  )
    return { pool: [], applied_axes: [] }
  const pool = []
  for (const m of catalog.discover().filter((m) => eligible(m, policy))) {
    const card = display(m)
    if (card && applied_axes.every((k) => m.avoid_review[k] === 'safe'))
      pool.push({ m, card })
  }
  return { pool, applied_axes }
}
