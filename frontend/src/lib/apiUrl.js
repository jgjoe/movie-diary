export function resolveRecommendApi(raw) {
  const api = typeof raw === 'string' ? raw.trim() : ''
  // Browsers normalize backslashes and strip tabs/newlines before resolving hosts.
  if (/[\\\t\r\n]/.test(api)) return ''
  if (api.startsWith('/') && !api.startsWith('//')) return api
  if (!/^https:\/\/[^/?#]+/i.test(api) || /^https:\/\/[^/?#]*@/i.test(api)) return ''
  try {
    const url = new URL(api)
    return url.protocol === 'https:' && url.hostname && !url.username && !url.password ? api : ''
  } catch {
    return ''
  }
}

export function buildBase(mode, env) {
  if (mode !== 'android') return env.VITE_BASE_PATH || '/'
  const api = resolveRecommendApi(env.VITE_RECOMMEND_API)
  if (!api || api.startsWith('/'))
    throw new Error('Android requires an absolute HTTPS URL for VITE_RECOMMEND_API')
  return '/'
}

export function reportUrl(api, base) {
  const endpoint = resolveRecommendApi(api)
  if (!endpoint || (endpoint.startsWith('/') && !base)) return null
  try {
    const url = endpoint.startsWith('/') ? new URL(endpoint, base) : new URL(endpoint)
    return ['http:', 'https:'].includes(url.protocol) ? new URL('report', url).href : null
  } catch {
    return null
  }
}

export function movieUrl(api, tmdbId, base) {
  if (!api || !Number.isSafeInteger(tmdbId) || (api.startsWith('/') && !base)) return null
  const url = new URL('tmdb-movie', api.startsWith('/') ? new URL(api, base) : api)
  url.searchParams.set('id', String(tmdbId))
  return url.href
}
