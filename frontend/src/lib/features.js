import { movieUrl, reportUrl, resolveRecommendApi } from './apiUrl.js'

export const APP_TARGET = import.meta.env?.VITE_APP_TARGET || 'web'
export const IS_ANDROID_APP = APP_TARGET === 'android'

const api = resolveRecommendApi(import.meta.env?.VITE_RECOMMEND_API)
export const AI_ENABLED = api !== ''

export function reportApiUrl(base = typeof location === 'undefined' ? undefined : location.href) {
  return reportUrl(api, base)
}

export function tmdbMovieUrl(tmdbId, base = typeof location === 'undefined' ? undefined : location.href) {
  return movieUrl(api, tmdbId, base)
}
