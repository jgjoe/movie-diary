import catalog from '../data/catalog.v2.json' with { type: 'json' }
import ids from '../data/catalogTmdbIds.json' with { type: 'json' }
import { analyzeDiary } from '../recommendation/rules/analyzeDiary.js'
import { allowedRatingsFor, normalizeTitle, sanitizeExcludeTitles } from '../recommendation/hybrid/hybridProtocol.js'
import { runRecommendation, runCorrection, runReroll } from './prototypeRecommender.js'

export async function recommendHybrid(diary, {
  apiUrl = import.meta.env?.VITE_RECOMMEND_API, includeAdultRated = false,
  getIncludeAdultRated = () => includeAdultRated, extraAxes = [], excludeIds = [],
  excludeTitles = [], signal,
} = {}) {
  signal?.throwIfAborted()
  const titles = sanitizeExcludeTitles(excludeTitles)
  function local(source) {
    const options = { mode: 'option1', includeAdultRated: getIncludeAdultRated() === true }
    const seen = new Set(titles.map(normalizeTitle))
    const excluded = new Set(excludeIds)
    for (const m of catalog.movies) {
      if (seen.has(normalizeTitle(m.title)) || excluded.has('tmdb-' + ids[m.id])) excluded.add(m.id)
    }
    const result = excluded.size
      ? runReroll(diary, catalog, { extraAxes, excludeIds: [...excluded] }, options)
      : extraAxes.length ? runCorrection(diary, extraAxes, catalog, [], options)
        : runRecommendation(diary, catalog, options)
    return { ...result, source }
  }
  if (!apiUrl?.trim()) return local('local-only')
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 19000)
  try {
    const response = await fetch(apiUrl, {
      method: 'POST', signal: controller.signal, redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diary, includeAdultRated, extraAxes, excludeIds, excludeTitles: titles }),
    })
    if (!response.ok) throw new Error('unavailable')
    const result = await response.json()
    controller.signal.throwIfAborted()
    const current = getIncludeAdultRated()
    const companionChild = result.companion_child !== false || analyzeDiary(diary).companion_child !== false
    const allowed = allowedRatingsFor({ companionChild, includeAdultRated: current })
    if (includeAdultRated !== current || !['ai-tmdb', 'ai-catalog'].includes(result.source) ||
        !Array.isArray(result.items) || result.items.length > 3 ||
        result.items.some(item => !allowed.has(item?.rating))) throw new Error('unsafe response')
    return { ...result, items: result.items.map(item => item.rating === '18'
      ? { ...item, poster: 'placeholder' } : item) }
  } catch {
    signal?.throwIfAborted()
    return local('local-fallback')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
