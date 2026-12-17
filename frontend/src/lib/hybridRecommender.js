import catalog from '../data/catalog.v2.json' with { type: 'json' }
import ids from '../data/catalogTmdbIds.json' with { type: 'json' }
import { eligible } from '../recommendation/ranking/safetyFilter.js'
import { analyzeDiary } from '../recommendation/rules/analyzeDiary.js'
import { allowedRatingsFor, normalizeTitle, sanitizeExcludeTitles } from '../recommendation/hybrid/hybridProtocol.js'
import { runRecommendation, runCorrection, runReroll } from './prototypeRecommender.js'

export async function recommendHybrid(diary, {
  apiUrl = import.meta.env?.VITE_RECOMMEND_API, includeAdultRated = false,
  getIncludeAdultRated = () => includeAdultRated, extraAxes = [], excludeIds = [],
  excludeTitles = [], forceChildSafe = false, baseAvoidAxes = [], preserveUncertain = false, signal,
} = {}) {
  signal?.throwIfAborted()
  const titles = sanitizeExcludeTitles(excludeTitles)
  const axes = [...new Set([...baseAvoidAxes, ...extraAxes])]
  let childSafe = forceChildSafe || analyzeDiary(diary).companion_child !== false
  function local(source) {
    const options = childSafe
      ? { mode: 'all_safe', includeAdultRated: false }
      : { mode: 'option1', includeAdultRated: getIncludeAdultRated() === true }
    const seen = new Set(titles.map(normalizeTitle))
    const excluded = new Set(excludeIds)
    for (const m of catalog.movies) {
      if (seen.has(normalizeTitle(m.title)) || excluded.has('tmdb-' + ids[m.id])) excluded.add(m.id)
    }
    const result = excluded.size
      ? runReroll(diary, catalog, { extraAxes: axes, excludeIds: [...excluded] }, options)
      : axes.length ? runCorrection(diary, axes, catalog, [], options)
        : runRecommendation(diary, catalog, options)
    return { ...result, source, extraAxes, companion_child: childSafe,
      status: preserveUncertain ? 'unconfirmed' : result.status }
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
      body: JSON.stringify({ diary, includeAdultRated, forceChildSafe, extraAxes: axes, excludeIds, excludeTitles: titles }),
    })
    if (!response.ok) throw new Error('unavailable')
    const result = await response.json()
    controller.signal.throwIfAborted()
    const current = getIncludeAdultRated()
    childSafe ||= result.companion_child !== false
    const allowed = allowedRatingsFor({ companionChild: childSafe, includeAdultRated: current })
    if (includeAdultRated !== current || !['ai-tmdb', 'ai-catalog'].includes(result.source) ||
        !Array.isArray(result.items) || result.items.length > 3 ||
        result.items.some(item => !allowed.has(item?.rating))) throw new Error('unsafe response')
    if (childSafe && (result.source !== 'ai-catalog' || result.companion_child !== true ||
        result.items.some(item => !catalog.movies.some(m => m.id === item.id && eligible(m)))))
      throw new Error('unverified child selection')
    return { ...result, extraAxes, items: result.items.map(item => item.rating === '18'
      ? { ...item, poster: 'placeholder' } : item) }
  } catch {
    signal?.throwIfAborted()
    return local('local-fallback')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
