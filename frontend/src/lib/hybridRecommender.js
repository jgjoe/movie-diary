import catalog from '../data/catalog.v2.json' with { type: 'json' }
import ids from '../data/catalogTmdbIds.json' with { type: 'json' }
import { meetsSessionSafety } from '../recommendation/ranking/safetyFilter.js'
import { analyzeDiary } from '../recommendation/rules/analyzeDiary.js'
import { allowedRatingsFor, isUnmappedHold, keepUnmappedHold, normalizeTitle, sanitizeExcludeTitles } from '../recommendation/hybrid/hybridProtocol.js'
import { resolveRecommendApi } from './apiUrl.js'
import { AXES, runRecommendation, runCorrection, runReroll } from './prototypeRecommender.js'

// Match readBody in functions/api/recommend.js without shortening the diary or safety fields.
const MAX_BODY_BYTES = 16384

function serializeRequest(payload) {
  const encoder = new TextEncoder()
  const body = JSON.stringify(payload)
  let excess = encoder.encode(body).length - MAX_BODY_BYTES
  if (excess <= 0) return body

  for (const key of ['excludeTitles', 'excludeIds']) {
    const list = payload[key]
    let start = 0
    while (excess > 0 && start < list.length) {
      // Removing a JSON string also removes one comma unless it was the last entry.
      excess -= encoder.encode(JSON.stringify(list[start])).length
      start++
      if (start < list.length) excess--
    }
    payload[key] = list.slice(start)
    if (excess <= 0) return JSON.stringify(payload)
  }
  throw new RangeError('Request exceeds byte limit')
}

export async function recommendHybrid(diary, {
  apiUrl = import.meta.env?.VITE_RECOMMEND_API, includeAdultRated = false,
  getIncludeAdultRated = () => includeAdultRated, extraAxes = [], excludeIds = [],
  excludeTitles = [], forceChildSafe = false, baseAvoidAxes = [], preserveUncertain = false, preserveHold = false, signal,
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
    return { ...(preserveHold ? keepUnmappedHold(result) : result), source, extraAxes, companion_child: childSafe,
      appliedAxes: [...new Set([...result.appliedAxes, ...axes])],
      status: preserveHold || preserveUncertain ? 'unconfirmed' : result.status }
  }
  const api = resolveRecommendApi(apiUrl)
  if (!api) return local('local-only')
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 19000)
  try {
    const response = await fetch(api, {
      method: 'POST', signal: controller.signal, redirect: 'error', credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: serializeRequest({ diary, includeAdultRated, forceChildSafe, baseAvoidAxes, preserveUncertain,
        preserveHold, extraAxes, excludeIds, excludeTitles: titles }),
    })
    if (!response.ok) throw new Error('unavailable')
    const result = await response.json()
    controller.signal.throwIfAborted()
    const current = getIncludeAdultRated()
    childSafe ||= result.companion_child !== false
    preserveHold ||= isUnmappedHold(result)
    preserveUncertain ||= result.status === 'unconfirmed' || result.uncertainCount > 0
    const appliedAxes = result.appliedAxes ?? []
    if (!Array.isArray(appliedAxes) || !appliedAxes.every(axis => AXES.includes(axis)))
      throw new Error('invalid axes')
    // Even a rejected response can tighten the local fallback's safety constraints.
    const missingAxes = axes.some(axis => !appliedAxes.includes(axis))
    for (const axis of appliedAxes) if (!axes.includes(axis)) axes.push(axis)
    if (missingAxes) {
      preserveUncertain = true
      throw new Error('missing exclusions')
    }
    const allowed = allowedRatingsFor({ companionChild: childSafe, includeAdultRated: current })
    if (includeAdultRated !== current || !['ai-tmdb', 'ai-catalog'].includes(result.source) ||
        !Array.isArray(result.items) || result.items.length > 3 ||
        result.items.some(item => !allowed.has(item?.rating))) throw new Error('unsafe response')
    if (((childSafe || appliedAxes.length || preserveUncertain) && result.source !== 'ai-catalog') ||
        (childSafe && result.companion_child !== true) ||
        result.items.some(item => !meetsSessionSafety(item, catalog.movies, { companionChild: childSafe, appliedAxes })))
      throw new Error('unverified selection')
    const status = preserveUncertain ||
      (result.status === 'honored' && !result.items.length) ? 'unconfirmed' : result.status
    if (preserveHold) return keepUnmappedHold({ ...result, appliedAxes, extraAxes })
    return { ...result, appliedAxes, status, extraAxes, items: result.items.map(item => item.rating === '18'
      ? { ...item, poster: 'placeholder' } : item) }
  } catch {
    signal?.throwIfAborted()
    return local('local-fallback')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
