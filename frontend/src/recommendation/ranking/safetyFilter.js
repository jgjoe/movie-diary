import { axes } from '../rules/lexicon.js'

export function eligible(m) {
  return (
    m.kr_rating.value === 'ALL' &&
    m.kr_rating.verified === true &&
    m.child_suitability === 'safe'
  )
}
function display(m) {
  const d = m.display_safety
  if (d.title !== 'safe') return null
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
  return { id: m.id, title: m.title, poster, synopsis, ott }
}
export function safetyFilter(catalog, { avoid, uncertain_avoid }) {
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
  for (const m of catalog.discover().filter(eligible)) {
    const card = display(m)
    if (card && applied_axes.every((k) => m.avoid_review[k] === 'safe'))
      pool.push({ m, card })
  }
  return { pool, applied_axes }
}
