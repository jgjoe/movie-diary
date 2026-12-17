// Build-time switch for the online recommender. Without VITE_RECOMMEND_API the
// site never leaves the browser: no API call and no TMDB image.
const api = typeof import.meta.env?.VITE_RECOMMEND_API === 'string'
  ? import.meta.env.VITE_RECOMMEND_API.trim()
  : ''

export const AI_ENABLED = api !== ''

// /api/recommend → /api/tmdb-movie?id=…, resolved against the page.
export function tmdbMovieUrl(tmdbId, base = typeof location === 'undefined' ? undefined : location.href) {
  if (!AI_ENABLED || !Number.isSafeInteger(tmdbId) || !base) return null
  const url = new URL('tmdb-movie', new URL(api, base))
  url.searchParams.set('id', String(tmdbId))
  return url.href
}
