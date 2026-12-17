import ids from '../../src/data/catalogTmdbIds.json' with { type: 'json' }
import data from '../../src/data/catalog.v2.json' with { type: 'json' }
import { normalizeKrProviders } from '../../src/recommendation/hybrid/hybridProtocol.js'

const registered = new Set(Object.values(ids).filter(Number.isSafeInteger))
export const catalogRatingByTmdbId = new Map(data.movies
  .filter(m => m.kr_rating.verified && Number.isSafeInteger(ids[m.id]))
  .map(m => [ids[m.id], m.kr_rating.value]))
export const adultIds = new Set([...catalogRatingByTmdbId].filter(([, rating]) => rating === '18').map(([id]) => id))

export function json(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers,
  } })
}

async function popLimitReached(request, ip, limit, expires) {
  try {
    const cache = globalThis.caches?.default
    if (!cache) return false
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
    const minute = Math.floor(Date.now() / 60000)
    const key = new Request(new URL(`/__rate/${request.method}/${minute}/${hash}`, request.url))
    const hit = await cache.match(key)
    const count = hit ? Number(await hit.text()) : 0
    if (count >= limit) return true
    if (Date.now() >= expires) return false
    await cache.put(key, new Response(String(count + 1), { headers: { 'Cache-Control': 'public, max-age=60' } }))
    return false
  } catch {
    return false
  }
}

export function requestGuard(method, limit) {
  const counts = new Map()
  let reset = 0
  return async (request, deadline = Infinity) => {
    if (request.method !== method) return json({ error: 'method' }, 405, { Allow: method })
    const origin = request.headers.get('Origin')
    const site = request.headers.get('Sec-Fetch-Site')
    if ((origin === null && site === null) || (origin !== null && origin !== new URL(request.url).origin) ||
        (site !== null && site !== 'same-origin')) return json({ error: 'forbidden' }, 403)
    if (Date.now() >= reset) {
      counts.clear()
      reset = Date.now() + 60000
    }
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
    const count = counts.get(ip) ?? 0
    if (count >= limit) return json({ error: 'rate_limit' }, 429)
    counts.set(ip, count + 1)
    // The isolate counter above remains authoritative if the entire cache pass stalls.
    const budget = Math.min(400, deadline - Date.now())
    if (budget <= 0 || !globalThis.caches?.default) return
    let timer
    try {
      const expired = new Promise(resolve => { timer = setTimeout(() => resolve(false), budget) })
      if (await Promise.race([popLimitReached(request, ip, limit, Date.now() + budget), expired]))
        return json({ error: 'rate_limit' }, 429)
    } finally {
      clearTimeout(timer)
    }
  }
}

export async function tmdb(env, path, params, signal) {
  const url = new URL('https://api.themoviedb.org/3/' + path)
  url.search = new URLSearchParams({ ...params, language: 'ko-KR', api_key: env.TMDB_API_KEY })
  const response = await fetch(url, { signal, redirect: 'error' })
  if (!response.ok) throw new Error('tmdb')
  return response.json()
}

export async function movieDetails(env, id, signal) {
  const movie = await tmdb(env, 'movie/' + id,
    { append_to_response: 'watch/providers,release_dates' }, signal)
  if (movie.id !== id || movie.adult === true) throw new Error('invalid movie')
  return movie
}

export function assets(movie, rating) {
  const { justWatchLink, ...ott } = normalizeKrProviders(movie['watch/providers'])
  const poster = rating !== '18' && !adultIds.has(movie.id) && /^\/[\w-]+\.jpg$/.test(movie.poster_path)
    ? 'https://image.tmdb.org/t/p/w500' + movie.poster_path : null
  return { tmdbId: movie.id, poster, ott, justWatchLink }
}

const guard = requestGuard('GET', 60)
export async function onRequestGet({ request, env }) {
  const error = await guard(request)
  if (error) return error
  const params = new URL(request.url).searchParams
  const id = Number(params.get('id'))
  if (params.size !== 1 || String(id) !== params.get('id') || !registered.has(id))
    return json({ error: 'invalid_id' }, 400)
  if (!env?.TMDB_API_KEY) return json({ error: 'unavailable' }, 503)
  try {
    const movie = await movieDetails(env, id, AbortSignal.timeout(4000))
    return json(assets(movie), 200, { 'Cache-Control': 'public, max-age=86400' })
  } catch {
    return json({ error: 'unavailable' }, 503)
  }
}
export const onRequest = onRequestGet
