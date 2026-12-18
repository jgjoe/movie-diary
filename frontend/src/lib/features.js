import { movieUrl, resolveRecommendApi } from './apiUrl.js'

const api = resolveRecommendApi(import.meta.env?.VITE_RECOMMEND_API)
export const AI_ENABLED = api !== ''

export function tmdbMovieUrl(tmdbId, base = typeof location === 'undefined' ? undefined : location.href) {
  return movieUrl(api, tmdbId, base)
}
