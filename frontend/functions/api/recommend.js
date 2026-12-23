import data from '../../src/data/catalog.v2.json' with { type: 'json' }
import ids from '../../src/data/catalogTmdbIds.json' with { type: 'json' }
import { FixtureMovieCatalog } from '../../src/recommendation/catalog/FixtureMovieCatalog.js'
import { analyzeDiary } from '../../src/recommendation/rules/analyzeDiary.js'
import { safetyFilter } from '../../src/recommendation/ranking/safetyFilter.js'
import { rank } from '../../src/recommendation/ranking/rank.js'
import { explain } from '../../src/recommendation/ranking/explain.js'
import { AXES, summarize } from '../../src/lib/prototypeRecommender.js'
import {
  STEP_A_SCHEMA, STEP_A_SYSTEM, FREE_RECOMMEND_SCHEMA, FREE_RECOMMEND_SYSTEM, STEP_B_SCHEMA, STEP_B_SYSTEM_HEADER,
  sanitizeLlmOutput, mergeDiarySignals, shouldUseVerifiedCatalog, allowedRatingsFor,
  encodeSafePoolCompact, validateStepBPicks, computeHybridAvoidStatus, sanitizeReason,
  sanitizeExcludeTitles, matchTmdbCandidate, extractKrCert, normalizeTitle, sanitizeTmdbSearchQuery, stricterRating,
} from '../../src/recommendation/hybrid/hybridProtocol.js'
import { json, requestGuard, preflight, tmdb, movieDetails, assets, catalogRatingByTmdbId } from './tmdb-movie.js'

const catalog = new FixtureMovieCatalog(data)
const movies = catalog.discover()
const cachedCatalog = { discover: () => movies }
const guard = requestGuard('POST', 12, 'recommend')
const timeout = new Error('timeout')
const tooLarge = new Error('size')

async function bounded(ms, run) {
  if (ms <= 0) throw timeout
  const controller = new AbortController()
  let timer
  try {
    const expiry = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(timeout)
        controller.abort()
      }, ms)
    })
    return await Promise.race([run(controller.signal), expiry])
  } finally {
    clearTimeout(timer)
  }
}

async function readBody(request, signal) {
  const limit = 16384
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge
  const reader = request.body.getReader()
  signal.addEventListener('abort', () => reader.cancel().catch(() => {}))
  const bytes = new Uint8Array(limit)
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (size + value.length > limit) {
      reader.cancel().catch(() => {})
      throw tooLarge
    }
    bytes.set(value, size)
    size += value.length
  }
  const { diary, includeAdultRated = false, forceChildSafe = false,
    preserveUncertain = false, preserveHold = false, baseAvoidAxes = [], extraAxes = [], excludeIds = [], excludeTitles = [] } =
    JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)))
  if (typeof diary !== 'string' || !diary.trim() || [...diary].length > 2000 ||
      typeof forceChildSafe !== 'boolean' || typeof includeAdultRated !== 'boolean' || typeof preserveUncertain !== 'boolean' ||
      typeof preserveHold !== 'boolean' || ![baseAvoidAxes, extraAxes].every(list => Array.isArray(list) && list.every(a => AXES.includes(a))) ||
      ![excludeIds, excludeTitles].every(list => Array.isArray(list) && list.every(t => typeof t === 'string')))
    throw new TypeError('invalid input')
  const titles = sanitizeExcludeTitles(excludeTitles)
  const excluded = new Set(excludeIds)
  for (const id of excludeIds) if (Number.isInteger(ids[id])) excluded.add('tmdb-' + ids[id])
  return { diary, includeAdultRated, forceChildSafe, preserveUncertain, preserveHold,
    extraAxes: [...new Set([...baseAvoidAxes, ...extraAxes])], excluded,
    titles, seen: new Set(titles.map(normalizeTitle)) }
}

async function generate(env, schema, system, input, ms) {
  const [name, temperature, max_tokens] = schema === STEP_A_SCHEMA ? ['extract', 0.1, 260]
    : schema === FREE_RECOMMEND_SCHEMA ? ['free_recommend', 0.2, 520]
      : ['catalog_picks', 0.3, 280]
  const result = await bounded(ms, () => env.AI.run('@cf/google/gemma-4-26b-a4b-it', {
    messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(input) }],
    chat_template_kwargs: { enable_thinking: false }, temperature, max_tokens,
    response_format: { type: 'json_schema', json_schema: {
      name, strict: true, schema,
    } },
  }))
  const raw = result?.response ?? result?.choices?.[0]?.message?.content ?? result
  return typeof raw === 'string' ? JSON.parse(raw) : raw
}

function response(signals, items, applied_axes, source) {
  const avoid_claim_status = computeHybridAvoidStatus(signals, items)
  return json({
    ...summarize(signals, { items, applied_axes, avoid_claim_status }, signals.extraAxes),
    companion_child: signals.companion_child, source,
  })
}

async function verified(env, input, signals, remaining) {
  const { diary, includeAdultRated, excluded, seen } = input
  const filtered = safetyFilter(cachedCatalog, signals, { mode: 'option1', includeAdultRated })
  const pool = filtered.pool.filter(({ m }) => !excluded.has(m.id) &&
    !excluded.has('tmdb-' + ids[m.id]) && !seen.has(normalizeTitle(m.title)))
  const reply = items => response(signals, items,
    [...new Set([...filtered.applied_axes, ...signals.extraAxes])], 'ai-catalog')
  if (!pool.length) return reply([])
  let items = []
  const budget = remaining()
  if (budget >= 3000) {
    const result = await generate(env, STEP_B_SCHEMA, STEP_B_SYSTEM_HEADER,
      { diary, pool: encodeSafePoolCompact(pool) }, Math.min(4500, budget - 1500)).catch(() => null)
    items = validateStepBPicks(result?.picks, pool)
  }
  if (items.length < 3) {
    const rest = pool.filter(({ m }) => !items.some(item => item.id === m.id))
    for (const row of rank(rest, signals, 'option1')) {
      items.push({ ...explain(row, signals.intent), year: row.m.year, director: row.m.director })
      if (items.length === 3) break
    }
  }
  const cards = items.map(item => ({ ...item, poster: 'placeholder', tmdbId: ids[item.id] }))
  await bounded(Math.min(1500, remaining()), signal => Promise.allSettled(cards.map(async card => {
    if (!card.tmdbId) return
    const movie = await movieDetails(env, card.tmdbId, signal)
    const media = assets(movie, card.rating)
    Object.assign(card, media, { poster: media.poster ?? 'placeholder' })
  }))).catch(() => {})
  return reply(cards)
}

async function verifyCandidate(env, cand, input, allowed, signal) {
  const queries = [cand.title_ko, cand.title_en]
    .filter(t => t != null && t !== '')
    .map(t => sanitizeTmdbSearchQuery(t, input.diary))
  if (queries.some(t => !t || input.seen.has(normalizeTitle(t)))) return null
  for (const query of new Set(queries)) {
    const search = await tmdb(env, 'search/movie', { query, include_adult: false }, signal)
    const match = matchTmdbCandidate(search.results, cand)
    if (!match || input.excluded.has('tmdb-' + match.id)) continue
    const movie = await movieDetails(env, match.id, signal)
    if (!matchTmdbCandidate([movie], cand) || !movie.title?.trim() ||
        input.seen.has(normalizeTitle(movie.title))) return null
    const rating = stricterRating(extractKrCert(movie.release_dates), catalogRatingByTmdbId.get(movie.id))
    if (!allowed.has(rating)) return null
    const media = assets(movie, rating)
    return { id: 'tmdb-' + movie.id, title: movie.title, year: Number(movie.release_date.slice(0, 4)),
      rating, ...media, poster: media.poster ?? 'placeholder', synopsis: null,
      reason: sanitizeReason(cand.reason) }
  }
  return null
}

async function free(env, input, signals, candidates, remaining) {
  const budget = remaining()
  if (budget < 800) throw timeout
  const allowed = allowedRatingsFor({ companionChild: false, includeAdultRated: input.includeAdultRated })
  const results = []
  await bounded(Math.min(4000, budget), signal => Promise.allSettled(candidates.map(async (cand, i) => {
    results[i] = await verifyCandidate(env, cand, input, allowed, signal)
  }))).catch(() => {})
  const items = [...new Map(results.filter(Boolean).map(item => [item.id, item])).values()].slice(0, 3)
  return items.length ? response(signals, items, [], 'ai-tmdb') : json({ error: 'no_matches' }, 503)
}

export async function onRequestPost({ request, env }) {
  const deadline = Date.now() + 16000
  return guard(request, deadline, () => recommend(request, env, deadline))
}

async function recommend(request, env, deadline) {
  const remaining = () => deadline - Date.now()
  if (!env?.AI?.run || !env.TMDB_API_KEY) return json({ error: 'ai_unavailable' }, 503)
  let input
  try {
    input = await bounded(remaining(), signal => readBody(request, signal))
    const rule = analyzeDiary(input.diary)
    if (input.forceChildSafe) rule.companion_child = true
    if (input.preserveHold) {
      // A six-axis correction cannot resolve an earlier unmapped exclusion.
      rule.extraAxes = input.extraAxes
      if (!rule.uncertain_avoid.some(u => u.reason === 'unmapped_target'))
        rule.uncertain_avoid.push({ reason: 'unmapped_target', candidate_axes: [] })
      return response(rule, [], input.extraAxes, 'ai-catalog')
    }
    rule.preserveUncertain = input.preserveUncertain
    const catalogOnly = shouldUseVerifiedCatalog({ ...rule, extraAxes: input.extraAxes })
    // Reserve 6s for catalog picks and media, or 4s for TMDB verification.
    const generationBudget = remaining() - (catalogOnly ? 6000 : 4000)
    const llm = sanitizeLlmOutput(await generate(env,
      catalogOnly ? STEP_A_SCHEMA : FREE_RECOMMEND_SCHEMA,
      catalogOnly ? STEP_A_SYSTEM : FREE_RECOMMEND_SYSTEM,
      {
        diary: input.diary, excludeTitles: input.titles,
        ...(!catalogOnly && { includeAdultRated: input.includeAdultRated }),
      }, generationBudget))
    const signals = mergeDiarySignals(rule, llm, input.extraAxes)
    return await (shouldUseVerifiedCatalog(signals)
      ? verified(env, input, signals, remaining)
      : free(env, input, signals, llm.candidates, remaining))
  } catch (e) {
    if (e === timeout) return json({ error: 'ai_timeout' }, 504)
    if (!input) return json({ error: 'invalid_input' }, e === tooLarge ? 413 : 400)
    return json({ error: 'ai_unavailable' }, 503)
  }
}

export const onRequestOptions = ({ request }) => preflight(request, 'POST', 'Content-Type')
export const onRequest = context => context.request.method === 'OPTIONS'
  ? onRequestOptions(context) : onRequestPost(context)
