import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data/catalog.v2.json' with { type: 'json' }
import ids from '../src/data/catalogTmdbIds.json' with { type: 'json' }
import {
  STEP_A_SCHEMA, FREE_RECOMMEND_SCHEMA, allowedRatingsFor, extractKrCert, matchTmdbCandidate, mergeDiarySignals, sanitizeLlmOutput,
  normalizeKrProviders, sanitizeExcludeTitles, sanitizeReason, shouldUseVerifiedCatalog,
  computeHybridAvoidStatus, validateStepBPicks, sanitizeTmdbSearchQuery, stricterRating,
} from '../src/recommendation/hybrid/hybridProtocol.js'
import { onRequestPost } from '../functions/api/recommend.js'
import { onRequestGet, requestGuard, catalogRatingByTmdbId, adultIds } from '../functions/api/tmdb-movie.js'
import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'
import { recommendHybrid } from '../src/lib/hybridRecommender.js'
import { splitReason } from '../src/lib/prototypeRecommender.js'

const dates = (...codes) => ({ results: [{ iso_3166_1: 'KR',
  release_dates: codes.map(certification => ({ certification })) }] })
const candidate = { title_ko: '같은 영화', title_en: 'Test', year: 2020, reason: 'https://bad.example' }
const movie = { id: 99999999, title: '같은-영화', release_date: '2021-01-01', poster_path: '/a.jpg',
  overview: 'unsafe', release_dates: dates('ALL', '18') }
const signals = { companion_child: false, avoid: [], ambiguous_axes: [], conflicting_axes: [], unmapped_avoid: '',
  intent: '미정', candidates: [candidate] }
const origin = 'https://cinema.example'
const diary = '오늘은 기분이 좋아.'
let counter = 0
const headers = () => ({ Origin: origin, 'CF-Connecting-IP': String(++counter) })
const env = { AI: { run: async () => ({ response: signals }) }, TMDB_API_KEY: 'mock' }
function post(input = {}, bindings = env, h = headers()) {
  return onRequestPost({ request: new Request(origin + '/api/recommend', {
    method: 'POST', headers: h, body: JSON.stringify({ diary, ...input }),
  }), env: bindings })
}
function get(query, h = headers()) {
  return onRequestGet({ request: new Request(origin + '/api/tmdb-movie?' + query, { headers: h }), env })
}

test('certificate and matching boundaries', () => {
  assert.equal(extractKrCert(dates('15', 'ALL', '18')), '18')
  for (const code of ['RESTRICTED_SCREENING', '제한상영가', '', '12x', null])
    assert.equal(extractKrCert(dates('ALL', code)), null)
  assert.deepEqual([...allowedRatingsFor({ includeAdultRated: true })], ['ALL'])
  assert.equal(matchTmdbCandidate([movie], candidate), movie)
  for (const diff of [{ adult: true }, { title: '다른 영화' }, { release_date: '2022-01-01' }])
    assert.equal(matchTmdbCandidate([{ ...movie, ...diff }], candidate), null)
})

test('flat extraction fields map to internal uncertainty without losing conflicts', () => {
  const fields = ['intent', 'companion_child', 'avoid', 'ambiguous_axes', 'conflicting_axes', 'unmapped_avoid']
  assert.deepEqual(STEP_A_SCHEMA.required, fields)
  assert.deepEqual(FREE_RECOMMEND_SCHEMA.required, [...fields, 'candidates'])
  const output = sanitizeLlmOutput({ ...signals, avoid: ['공포', '비극', '공포'],
    ambiguous_axes: ['폭력', '갈등', '폭력'], conflicting_axes: ['비극', '비극'], unmapped_avoid: ' 동물 ' })
  assert.deepEqual(output.avoid, ['공포'])
  assert.deepEqual(output.uncertain_avoid, [
    { reason: 'ambiguous_target', candidate_axes: ['폭력', '갈등'] },
    { reason: 'conflicting_request', candidate_axes: ['비극'] },
    { reason: 'unmapped_target', candidate_axes: [] },
  ])
  for (const unmapped_avoid of [' ', ' 비극 ', '없음', 'None', 'null', 'N/A'])
    assert.deepEqual(sanitizeLlmOutput({ ...signals, unmapped_avoid }).uncertain_avoid, [])
  for (const invalid of [{ ambiguous_axes: [{}] }, { conflicting_axes: ['unknown'] }, { unmapped_avoid: null }])
    assert.throws(() => sanitizeLlmOutput({ ...signals, ...invalid }), TypeError)
})

test('uncertainty survives conflict, unknown exclusions and missing child flag', () => {
  const rule = { ...signals, avoid: ['비극'], uncertain_avoid: [
    { reason: 'unmapped_target', candidate_axes: [] },
    { reason: 'conflicting_request', candidate_axes: ['비극'] },
  ] }
  const merged = mergeDiarySignals(rule, sanitizeLlmOutput(signals), ['비극', '폭력'])
  assert.deepEqual(merged.avoid, ['폭력'])
  assert.equal(merged.uncertain_avoid.length, 2)
  assert.equal(merged.ruleDroppedUnmapped, false)
  const rescued = { ...sanitizeLlmOutput(signals), ruleDroppedUnmapped: true }
  assert.equal(shouldUseVerifiedCatalog(rescued), true)
  assert.equal(computeHybridAvoidStatus(rescued, [movie]), 'unconfirmed')
  assert.equal(sanitizeLlmOutput({ ...signals, companion_child: 'false' }).companion_child, true)
  assert.throws(() => sanitizeLlmOutput({ ...signals, avoid: ['unknown'] }))
  assert.deepEqual(validateStepBPicks([{ id: 'invented' }], []), [])
})

test('plain text, tag display and Korean providers', () => {
  for (const s of ['짧음', 'a'.repeat(141), '오늘의 추천 영화입니다.\n', '**오늘의 추천 영화입니다**',
    '영화입니다 https://example.org', '영화입니다.\u0000오늘의 영화'])
    assert.equal(sanitizeReason(s, '대체'), '대체')
  assert.equal(sanitizeExcludeTitles(Array(31).fill('a\n'.repeat(120))).length, 30)
  assert.equal(sanitizeExcludeTitles(['a\n'.repeat(120)])[0], 'a'.repeat(100))
  assert.deepEqual(splitReason('산 · 가족 · 문장입니다.'), { tags: ['가족'], sentence: '문장입니다.' })
  assert.deepEqual(splitReason('오늘은 편하게 웃어 보세요.'), { tags: [], sentence: '오늘은 편하게 웃어 보세요.' })
  const kr = { flatrate: ['Netflix', 'Netflix Standard with Ads', 'TVING'].map(provider_name => ({ provider_name })) }
  assert.deepEqual(normalizeKrProviders({ results: { KR: kr } }).flatrate, ['넷플릭스', '티빙'])
})

test('request boundaries, availability and isolate limits', async () => {
  assert.equal((await onRequestPost({ request: new Request(origin) })).status, 405)
  assert.equal((await post({}, {})).status, 503)
  for (const h of [{}, { Origin: 'null' }, { ...headers(), 'Sec-Fetch-Site': 'same-site' }])
    assert.equal((await post({}, env, h)).status, 403)
  for (const invalid of [{ diary: ' ' }, { diary: 'a'.repeat(2001) }, { extraAxes: ['없는 축'] },
    { preserveHold: 1 }, { preserveUncertain: 'true' }, { baseAvoidAxes: ['bad'] }, { forceChildSafe: 'true' }, { includeAdultRated: 1 }, { excludeIds: [1] }, { excludeTitles: 'x' }])
    assert.equal((await post(invalid)).status, 400)
  assert.equal((await post({ diary: 'a'.repeat(16384) })).status, 413)
  const h = headers()
  for (let i = 0; i < 12; i++) assert.equal((await post({ diary: '' }, env, h)).status, 400)
  assert.equal((await post({}, env, h)).status, 429)
  for (let i = 0; i < 60; i++) assert.equal((await get('id=-1', h)).status, 400)
  assert.equal((await get('id=-1', h)).status, 429)
})

test('search queries reject contact data, sentences and normalized diary fragments', () => {
  for (const title of ['', 'a'.repeat(61), '한\n줄', '앞\u0000뒤', 'https://x', 'WWW.site', 'ab@domain.kr',
    '010-1234-5678', '끝?', '끝!', '첫 문장. 둘째.', 'a b c d e f g h i'])
    assert.equal(sanitizeTmdbSearchQuery(title, diary), null, title)
  assert.equal(sanitizeTmdbSearchQuery('기분이좋아', diary), null)
  assert.equal(sanitizeTmdbSearchQuery('영화 기분이좋아 2', diary), null)
  assert.equal(sanitizeTmdbSearchQuery('오늘 아침 일찍 병원에서 연락이 왔다', '오늘아침일찍병원에서연락이왔다. ' + diary.repeat(5)), null)
  for (const title of ['업', 'a'.repeat(60), 'The Lord of the Rings'])
    assert.equal(sanitizeTmdbSearchQuery(title, diary), title)
})

test('a copied diary in either title never triggers a TMDB request', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [] }))
  const text = '오늘은 회사에서 아무에게도 못했던 이야기를 꺼냈다.'
  for (const leak of [{ title_ko: text }, { title_en: text }, { title_ko: text, title_en: text }, { title_en: '영화 ' + text }]) {
    const reply = { ...signals, candidates: [{ ...candidate, ...leak }] }
    const res = await post({ diary: text }, { ...env, AI: { run: async () => reply } })
    assert.equal(res.status, 503)
    assert.equal(fetch.mock.calls.length, 0)
  }
})

test('PoP counters share hashed minute buckets across guards, with isolate fallback', async t => {
  const entries = new Map()
  const cache = {
    match: async key => entries.get(key.url)?.clone(),
    put: async (key, value) => entries.set(key.url, value),
  }
  const previous = globalThis.caches
  globalThis.caches = { default: cache }
  t.after(() => {
    if (previous === undefined) delete globalThis.caches
    else globalThis.caches = previous
  })
  let now = 120000
  t.mock.method(Date, 'now', () => now)
  const req = new Request(origin + '/api/recommend', {
    method: 'POST', headers: { Origin: origin, 'CF-Connecting-IP': '192.0.2.3' },
  })
  const guard = () => requestGuard('POST', 1)
  assert.equal(await guard()(req), undefined)
  assert.match([...entries.keys()][0], /\/POST\/2\/[a-f0-9]{64}$/)
  assert.equal((await guard()(req)).status, 429)
  now += 60000
  assert.equal(await guard()(req), undefined)
  cache.match = async () => { throw Error('cache unavailable') }
  const local = guard()
  assert.equal(await local(req), undefined)
  assert.equal((await local(req)).status, 429)
})

test('catalog 18 overrides TMDB 15 for Oldboy while missing TMDB certificates stay blocked', async t => {
  assert.equal(catalogRatingByTmdbId.get(670), '18')
  assert.ok(adultIds.has(670))
  assert.equal(stricterRating('15', '12'), '15')
  assert.equal(stricterRating(null, 'ALL'), null)
  const oldboy = { ...movie, id: 670, title: '올드보이', release_date: '2003-11-21', release_dates: dates('15') }
  const reply = { ...signals, candidates: [{ ...candidate, title_ko: '올드보이', title_en: 'Oldboy', year: 2003 }] }
  const bindings = { ...env, AI: { run: async () => reply } }
  t.mock.method(globalThis, 'fetch', async url =>
    Response.json(url.pathname.includes('search') ? { results: [oldboy] } : oldboy))
  assert.equal((await post({}, bindings)).status, 503)
  const result = await (await post({ includeAdultRated: true }, bindings)).json()
  assert.equal(result.items[0].rating, '18')
  assert.equal(result.items[0].poster, 'placeholder')
})

test('free route verifies details, blocks adult poster and avoids overview', async t => {
  t.mock.method(globalThis, 'fetch', async url =>
    Response.json(url.pathname.includes('search') ? { results: [movie] } : movie))
  assert.equal((await post()).status, 503)
  const res = await post({ includeAdultRated: true })
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  const result = await res.json()
  assert.equal(result.source, 'ai-tmdb')
  assert.equal(result.items[0].poster, 'placeholder')
  assert.equal(result.items[0].reason, sanitizeReason(''))
  assert.equal((await post({ includeAdultRated: true, excludeIds: [result.items[0].id] })).status, 503)
})

test('verified route rejects unsafe AI picks, fills from ranked pool or holds', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  let calls = 0
  const bindings = { ...env, AI: { run: async () => ++calls === 1 ? signals : { picks: [{ id: 'bad' }] } } }
  const result = await (await post({ diary: '초등학생 조카랑 같이 볼 영화 추천해 줘.',
    extraAxes: ['공포'], includeAdultRated: true }, bindings)).json()
  assert.equal(result.source, 'ai-catalog')
  assert.equal(calls, 2)
  assert.equal(result.items.length, 3)
  for (const item of result.items) {
    const m = data.movies.find(x => x.id === item.id)
    assert.equal(m.child_suitability, 'safe')
    assert.equal(m.avoid_review.공포, 'safe')
    assert.equal(item.rating, 'ALL')
  }
  const uncertain = { ...signals, unmapped_avoid: '뮤지컬' }
  const hold = await (await post({}, { ...env, AI: { run: async () => uncertain } })).json()
  assert.deepEqual(hold.items, [])
  assert.equal(hold.status, 'unconfirmed')
})

test('registered-only proxy strips adult poster and extra fields', async t => {
  const id = ids[data.movies.find(m => ids[m.id] && m.kr_rating.value === '18').id]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...movie, id }))
  for (const q of ['title=a', 'id=999999999', 'id=' + id + '&title=a', 'id=0' + id])
    assert.equal((await get(q)).status, 400)
  const res = await get('id=' + id)
  assert.equal(res.headers.get('cache-control'), 'public, max-age=86400')
  const out = await res.json()
  assert.deepEqual(Object.keys(out).sort(), ['justWatchLink', 'ott', 'poster', 'tmdbId'])
  assert.equal(out.poster, null)
})

test('client build gate, toggle race, whole response rejection and abort', async t => {
  const options = { apiUrl: '/api/recommend' }
  let status = 200
  let rating = '18'
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    source: 'ai-tmdb', companion_child: false, items: [{ rating: '12' }, { rating, poster: 'unsafe' }],
  }, { status }))
  assert.equal((await recommendHybrid(diary, { apiUrl: '' })).source, 'local-only')
  assert.equal(fetch.mock.calls.length, 0)
  const adult = { ...options, includeAdultRated: true }
  assert.equal((await recommendHybrid(diary, adult)).items[1].poster, 'placeholder')
  assert.equal((await recommendHybrid(diary, { ...adult, getIncludeAdultRated: () => false })).source, 'local-fallback')
  for (rating of ['18', null, 'RESTRICTED_SCREENING'])
    assert.equal((await recommendHybrid(diary, options)).source, 'local-fallback')
  rating = 'ALL'
  for (status of [429, 503, 504])
    assert.equal((await recommendHybrid(diary, options)).source, 'local-fallback')
  await assert.rejects(recommendHybrid(diary, { ...options, signal: AbortSignal.abort() }), { name: 'AbortError' })
})

test('free and extraction requests use separate budgets and only free receives the rating setting', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  const calls = []
  const bindings = { ...env, AI: { run: async (_, input) => {
    calls.push(input)
    return { ...signals, candidates: [] }
  } } }
  for (const includeAdultRated of [false, true]) {
    await post({ diary: '기분이 되게 별로인데 한바탕 웃을 수 있는 영화 없나?', includeAdultRated }, bindings)
    const request = calls.at(-1)
    assert.equal(request.response_format.json_schema.name, 'free_recommend')
    assert.equal(JSON.parse(request.messages[1].content).includeAdultRated, includeAdultRated)
    assert.equal(request.max_tokens, 520)
    assert.equal(request.temperature, 0.2)
  }
  await post({ diary: '동물 나오는 영화는 당분간 패스.', includeAdultRated: true }, bindings)
  const extract = calls[2]
  assert.equal(extract.max_tokens, 260)
  assert.equal(extract.temperature, 0.1)
  assert.equal(extract.response_format.json_schema.name, 'extract')
  assert.equal(Object.hasOwn(JSON.parse(extract.messages[1].content), 'includeAdultRated'), false)
})

test('unmapped exclusions hold even if the model misses them, only known idioms are rescued', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  const names = []
  const bindings = { ...env, AI: { run: async (_, input) => {
    names.push(input.response_format.json_schema.name)
    return names.length === 1 ? { ...signals, unmapped_avoid: '동물' } : signals
  } } }
  const hold = await (await post({ diary: '동물 나오는 영화는 당분간 패스.' }, bindings)).json()
  assert.equal(hold.status, 'unconfirmed')
  assert.deepEqual(hold.items, [])
  assert.deepEqual(names, ['extract'])
  const ruleOnly = await (await post({ diary: '동물 나오는 영화는 당분간 패스.' }, bindings)).json()
  assert.equal(ruleOnly.source, 'ai-catalog')
  assert.equal(ruleOnly.status, 'unconfirmed')
  assert.deepEqual(ruleOnly.items, [])
  const mixed = await (await post({ diary: '힘 빼고 동물 나오는 영화는 당분간 패스.' }, bindings)).json()
  assert.deepEqual(mixed.items, [])
  const rescued = await (await post({ diary: '오늘 눈물 쏙 빼고 내일부터 새출발하려고. 진짜 슬픈 영화 뭐 없을까?' }, bindings)).json()
  assert.equal(rescued.source, 'ai-catalog')
  assert.equal(rescued.status, 'unconfirmed')
  assert.ok(rescued.items.length)
})

test('server Step 1 expiry gives 504 and Step B expiry ranks safe items', async t => {
  const original = setTimeout
  const pending = new Promise(() => {})
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => original(fn, (ms > 9000 && ms <= 12000) || ms === 4500 ? 0 : ms))
  const timeout = await post({}, { ...env, AI: { run: () => pending } })
  assert.equal(timeout.status, 504)
  assert.equal((await timeout.json()).error, 'ai_timeout')
  const result = await (await post({ extraAxes: ['공포'] }, { ...env, AI: {
    run: (_, input) => input.response_format.json_schema.name === 'extract' ? signals : pending,
  } })).json()
  assert.equal(result.items.length, 3)
  assert.deepEqual(result.appliedAxes, ['공포'])
})

test('forced child sessions use only verified safe ALL movies on server, unsafe responses and outages', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  const options = { forceChildSafe: true, includeAdultRated: true }
  const result = await (await post(options)).json()
  assert.equal(result.source, 'ai-catalog')
  assert.equal(result.companion_child, true)
  function checkSafe(reply) {
    assert.ok(reply.items.length)
    for (const item of reply.items) {
      assert.equal(item.rating, 'ALL')
      assert.equal(data.movies.find(m => m.id === item.id).child_suitability, 'safe')
    }
  }
  checkSafe(result)
  for (const rating of ['12', '15', '18', 'ALL', null]) {
    fetch.mock.mockImplementation(async () => rating
      ? Response.json({ ...result, items: [{ id: 'unverified', rating }] })
      : Response.json({}, { status: 503 }))
    const reply = await recommendHybrid(diary, { ...options, apiUrl: '/api/recommend', extraAxes: ['폭력'] })
    assert.equal(JSON.parse(fetch.mock.calls.at(-1).arguments[1].body).forceChildSafe, true)
    assert.equal(reply.source, 'local-fallback')
    checkSafe(reply)
  }
})

test('fallback keeps AI violence exclusion, romance correction and uncertain status', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }))
  for (const excludeIds of [[], ['already-seen']]) {
    const result = await recommendHybrid('액션 영화 보고 싶다', { apiUrl: '/api/recommend', includeAdultRated: true,
      baseAvoidAxes: ['폭력'], extraAxes: ['로맨스'], preserveUncertain: true, excludeIds })
    const body = JSON.parse(fetch.mock.calls.at(-1).arguments[1].body)
    assert.deepEqual(body.baseAvoidAxes, ['폭력'])
    assert.deepEqual(body.extraAxes, ['로맨스'])
    assert.equal(body.preserveUncertain, true)
    assert.equal(result.source, 'local-fallback')
    assert.equal(result.status, 'unconfirmed')
    assert.deepEqual(result.appliedAxes, ['폭력', '로맨스'])
    assert.ok(result.items.length)
    for (const item of result.items) {
      const review = data.movies.find(m => m.id === item.id).avoid_review
      assert.equal(review.폭력, 'safe')
      assert.equal(review.로맨스, 'safe')
    }
  }
})

test('short sensitive fragments in either title block the entire candidate before fetch', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}))
  for (const field of ['title_ko', 'title_en']) {
    for (const title of ['김가람', '김가람 우울증 진단 이야기', '진단-이야기', '김가람의 하루']) {
      const reply = { ...signals, candidates: [{ ...candidate, [field]: title }] }
      const res = await post({ diary: '김가람 우울증 진단 받았다' }, { ...env, AI: { run: async () => reply } })
      assert.equal(res.status, 503)
    }
    for (const diary of ['김가람 우울증 진단 받았다', '김가람 우울증 진단 받았다. ' + '다른 이야기. '.repeat(8)]) {
      const reply = { ...signals, candidates: [{ ...candidate, [field]: '김가람 우울증 진단' }] }
      assert.equal((await post({ diary }, { ...env, AI: { run: async () => reply } })).status, 503)
    }
  }
  assert.equal(sanitizeTmdbSearchQuery('올드보이', '오늘 올드보이 봤다'), '올드보이')
  assert.equal(sanitizeTmdbSearchQuery('진 단', '오늘 진단 받았다'), null)
  assert.equal(sanitizeTmdbSearchQuery('진단기록', '오늘 진단 기록 확인했다. ' + diary.repeat(5)), null)
  assert.equal(fetch.mock.calls.length, 0)
})

test('shared trigrams block changed Korean particles before either title reaches TMDB', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ results: [] }))
  const diary = '김가람이 우울증으로 힘들어한다'
  for (const field of ['title_ko', 'title_en']) {
    for (const title of ['김가람의 우울증일기', '김-가 람의 하루', '오늘의 우울증일기']) {
      const reply = { ...signals, candidates: [{ ...candidate, [field]: title }] }
      assert.equal((await post({ diary }, { ...env, AI: { run: async () => reply } })).status, 503)
      assert.equal(fetch.mock.calls.length, 0)
    }
  }
})

test('school descriptions can modify a child companion', () => {
  for (const text of ['초등학교 1학년인 동생과 볼 액션 영화', '유치원생인 사촌이랑 볼 영화',
    '초등학교 2학년이 된 남동생과 볼 영화'])
    assert.equal(analyzeDiary(text).companion_child, true, text)
})

test('age descriptions can modify a child companion without matching adult ages', () => {
  for (const text of ['7살인 동생이랑 같이 볼 액션 영화', '만 5세인 동생과 볼 영화', '8살 되는 여동생과 볼 영화'])
    assert.equal(analyzeDiary(text).companion_child, true, text)
  assert.equal(analyzeDiary('27살인 동생이랑 같이 볼 액션 영화').companion_child, false)
})

test('school years and minor ages protect siblings without matching adult ages', () => {
  for (const child of ['초등학교 1학년', '초등 2학년', '중학교 3학년', '유치원', '어린이집', '12세', '10살'])
    assert.equal(analyzeDiary(child + ' 동생이랑 볼 액션 영화').companion_child, true, child)
  assert.equal(analyzeDiary('만 5세 동생이랑 같이 볼 액션 영화').companion_child, true)
  assert.equal(analyzeDiary('25세 동생이랑 같이 볼 액션 영화').companion_child, false)
})

test('standalone school grades with companion particles enforce child safety', () => {
  assert.equal(analyzeDiary('초등학교 1학년과 같이 볼 복수 영화').companion_child, true)
  assert.equal(analyzeDiary('초등 2학년이랑 볼 영화').companion_child, true)
})

test('standalone ages protect children without interpreting movie ratings as companions', () => {
  for (const text of ['7살짜리랑 같이 볼 액션 영화', '만 열두 살과 함께 볼 영화'])
    assert.equal(analyzeDiary(text).companion_child, true, text)
  for (const text of ['15세 관람가 같이 볼 영화', '12세 영화', '25살짜리랑 같이 볼 영화'])
    assert.equal(analyzeDiary(text).companion_child, false, text)
})

test('everyday refusals and mood complaints allow free recommendations', async t => {
  // The generic mock title "같은 영화" shares the diary token "영화".
  const safe = { ...movie, title: '니모를 찾아서', release_dates: dates('12') }
  const bindings = { ...env, AI: { run: async () => ({
    ...signals, candidates: [{ ...candidate, title_ko: safe.title }],
  }) } }
  t.mock.method(globalThis, 'fetch', async url =>
    Response.json(url.pathname.includes('search') ? { results: [safe] } : safe))
  for (const diary of ['오늘 비가 오는 걸 모르고... 기분이 되게 별로인데 한바탕 웃을 수 있는 영화 없나?',
    '시험 망쳐서 공부하기 싫어 죽겠네. 화끈한 액션 영화 보고 싶다.',
    ...['출근하기 싫어', '일하기 싫어', '회사 가기 싫어', '학교 가기 싫어', '거창한 거 말고', '대단한 거 말고']
      .map(text => text + ' 웃기는 영화 추천해 줘.')]) {
    const result = await (await post({ diary }, bindings)).json()
    assert.equal(result.source, 'ai-tmdb', diary)
    assert.ok(result.items.length)
  }
})

test('online correction cannot claim a previously unresolved animal exclusion was honored', async t => {
  const held = await (await post({}, { ...env, AI: { run: async () => ({ ...signals, unmapped_avoid: '동물' }) } })).json()
  assert.equal(held.status, 'unconfirmed')
  assert.deepEqual(held.items, [])
  const okja = data.movies.find(m => m.title === '옥자')
  const options = { apiUrl: '/api/recommend', preserveUncertain: held.status === 'unconfirmed', extraAxes: ['로맨스'] }
  const fake = { source: 'ai-catalog', status: 'honored', appliedAxes: ['로맨스'], companion_child: false,
    items: [{ id: okja.id, title: okja.title, rating: okja.kr_rating.value }] }
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(fake))
  const corrected = await recommendHybrid(diary, options)
  assert.equal(corrected.source, 'ai-catalog')
  assert.equal(corrected.status, 'unconfirmed')
  const baseAvoidAxes = ['폭력']
  const rejected = await recommendHybrid(diary, { ...options, baseAvoidAxes })
  assert.equal(rejected.source, 'local-fallback')
  assert.ok(rejected.appliedAxes.includes('폭력'))
  fetch.mock.mockImplementation(async () => Response.json({
    ...fake, companion_child: true, items: [], status: 'unconfirmed', appliedAxes: ['공포'],
  }))
  const fallback = await recommendHybrid(diary, { apiUrl: options.apiUrl, baseAvoidAxes })
  assert.equal(fallback.companion_child, true)
  assert.equal(fallback.status, 'unconfirmed')
  assert.deepEqual(fallback.appliedAxes, ['폭력', '공포'])
  fetch.mock.mockImplementation(async () => { throw Error('offline') })
  const result = await (await post({ baseAvoidAxes, extraAxes: ['로맨스'], preserveUncertain: true })).json()
  assert.equal(result.status, 'unconfirmed')
  assert.deepEqual(result.appliedAxes, ['폭력', '로맨스'])
  assert.ok(result.items.length)
})

test('an animal hold survives romance correction on the server, online client and local paths', async t => {
  const held = await (await post({ diary: '동물 나오는 영화는 당분간 패스.' })).json()
  assert.deepEqual(held.items, [])
  assert.equal(held.status, 'unconfirmed')
  assert.ok(held.uncertainCount > 0)
  const options = { preserveHold: true, extraAxes: ['로맨스'] }
  const assertHeld = result => {
    assert.deepEqual(result.items, [])
    assert.equal(result.status, 'unconfirmed')
    assert.ok(result.uncertainCount > 0)
    assert.deepEqual(result.appliedAxes, ['로맨스'])
  }
  // Use a neutral diary to isolate the carried flag from local rule detection.
  const run = t.mock.fn(async () => signals)
  assertHeld(await (await post(options, { ...env, AI: { run } })).json())
  assert.equal(run.mock.calls.length, 0)
  const okja = data.movies.find(m => m.title === '옥자')
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({
    source: 'ai-catalog', companion_child: false, appliedAxes: ['로맨스'], status: 'honored', uncertainCount: 0,
    items: [{ id: okja.id, title: okja.title, rating: okja.kr_rating.value }],
  }))
  const online = await recommendHybrid(diary, { ...options, apiUrl: '/api/recommend' })
  assert.equal(online.source, 'ai-catalog')
  assertHeld(online)
  assert.equal(JSON.parse(fetch.mock.calls[0].arguments[1].body).preserveHold, true)
  fetch.mock.mockImplementation(async () => Response.json({}, { status: 503 }))
  assertHeld(await recommendHybrid(diary, { ...options, apiUrl: '/api/recommend' }))
  assertHeld(await recommendHybrid(diary, { ...options, apiUrl: '', excludeIds: ['seen'] }))
})

test('stalled PoP reads and writes share a sub-500ms budget inside the server deadline', async t => {
  const previous = globalThis.caches
  t.after(() => {
    if (previous === undefined) delete globalThis.caches
    else globalThis.caches = previous
  })
  const stalled = () => new Promise(() => {})
  for (const method of ['match', 'put']) {
    const cache = { match: async () => undefined, put: async () => {} }
    cache[method] = t.mock.fn(stalled)
    globalThis.caches = { default: cache }
    const started = Date.now()
    const res = await post({ diary: '동물 나오는 영화는 당분간 패스.' })
    assert.ok(Date.now() - started < 500)
    assert.equal(cache[method].mock.calls.length, 1)
    assert.equal(res.status, 200)
  }
})

test('client timeout falls back after 19 seconds', async t => {
  const original = setTimeout
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => original(fn, ms === 19000 ? 0 : ms))
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason))
  }))
  const result = await recommendHybrid(diary, { apiUrl: '/api/recommend' })
  assert.equal(result.source, 'local-fallback')
})
