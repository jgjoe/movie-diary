import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  canReportSource, extractSafeReasonText, reportItemKey, stripHiddenReasonFromItems,
  stripReportedReasons, validateReportPayload,
} from '../src/lib/reportSchema.js'
import { reportUrl } from '../src/lib/apiUrl.js'
import { submitRecommendationReport } from '../src/lib/reportClient.js'
import { onRequest } from '../functions/api/report.js'
import { onRequest as recommend } from '../functions/api/recommend.js'

const input = { movieId: 'tmdb-12', title: '영화', source: 'ai-tmdb', category: 'wrong_info' }
const full = { ...input, source: 'ai-catalog', movieId: 'm001', category: 'inappropriate',
  reasonText: '문구', appTarget: 'android', rating: '12' }

test('report schema limits fields, normalizes optional values and counts Unicode code points', () => {
  assert.deepEqual(validateReportPayload({ ...input, movieId: ' tmdb-12 ', title: ' 영화 ' }),
    { ok: true, value: { ...input, rating: null, reasonText: null, appTarget: 'web' } })
  assert.equal(canReportSource('local'), false)
  assert.deepEqual(validateReportPayload({ ...input, diary: 'private' }), { ok: false, error: 'unknown_field' })
  for (const change of [{ category: 'other' }, { rating: 12 }, { source: 'fallback' },
    { appTarget: null }, { movieId: 'a/b' }, { movieId: 'a'.repeat(65) }, { title: ' ' },
    { title: '🍿'.repeat(121) }, { reasonText: '' }, { reasonText: 'text' }])
    assert.equal(validateReportPayload({ ...input, ...change }).ok, false)
  for (const raw of [null, [], Object.create(input), { ...full, reasonText: 42 },
    { ...full, reasonText: '🍿'.repeat(301) }])
    assert.equal(validateReportPayload(raw).ok, false)
  for (const reasonText of [null, undefined, '\u0000 '])
    assert.deepEqual(validateReportPayload({ ...full, reasonText }), { ok: true, value: { ...full, reasonText: null } })
  const exact = { ...full, title: '🍿'.repeat(120), reasonText: '🍿'.repeat(300) }
  assert.deepEqual(validateReportPayload({ ...exact, reasonText: '\n' + exact.reasonText }), { ok: true, value: exact })
})

test('only inappropriate reports include a tag-free sentence without diary excerpts', () => {
  const safe = (reason, diary) => extractSafeReasonText(reason, diary, 'inappropriate')
  assert.equal(extractSafeReasonText('문장', '', 'avoid_missed'), null)
  assert.equal(safe('위로 · 가족 · 따뜻한\u0000 이야기', '가족'), '따뜻한 이야기')
  assert.equal(safe('앞에 ABcd efgh, ij 뒤에', '오늘 ab-cdefghij! 영화'), null)
  assert.equal(safe('오늘, 맑음이네요', '오늘 맑음'), null)
  assert.equal(safe('🌕달빛이 보여요', '🌕달빛'), null)
  for (const symbol of ['~', '^^', '❤️'])
    assert.equal(safe('비 오는 날 엄마랑 싸웠다는 마음을 달래 줄 영화예요.', '비 오는 날' + symbol + ' 엄마랑 싸웠다'), null)
  assert.equal(safe('봄날', '봄'), '봄날')
  assert.equal(safe('🎬'.repeat(301), ''), '🎬'.repeat(300))
})

test('saved and pending recommendations lose only the matching movie and sentence', () => {
  const items = [{ id: 'm001', reason: '가족 · 함께  봐요' }, { id: 'm002', reason: '함께 봐요' },
    { id: 'm001', reason: '다른 문장' }]
  const entries = [{ movies: items, diary: '본문' }]
  const keys = new Set([reportItemKey('m001', '함께 봐요')])
  const expected = [{ id: 'm001', reason: '' }, ...items.slice(1)]
  assert.deepEqual(stripHiddenReasonFromItems(items, keys), expected)
  assert.deepEqual(stripReportedReasons(entries, keys), [{ movies: expected, diary: '본문' }])
  assert.equal(entries[0].movies[0].reason, '가족 · 함께  봐요')
})

const origin = 'https://localhost'
const apiUrl = 'https://example.org/api/report'
let sequence = 0
function request({ method = 'POST', body = JSON.stringify(full), headers, ip = '192.0.2.' + ++sequence,
  url = apiUrl } = {}) {
  return new Request(url, { method, headers: { Origin: origin, 'CF-Connecting-IP': ip, ...headers },
    body: method === 'POST' ? body : undefined, duplex: 'half' })
}

test('report stores only normalized fields under a unique key for 90 days', async t => {
  const put = t.mock.fn()
  const response = await onRequest({ request: request(), env: { REPORTS: { put } } })
  assert.equal(response.status, 201)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
  const { ok, id } = await response.json()
  assert.equal(ok, true)
  assert.match(id, /^[a-f0-9-]{36}$/)
  assert.equal(put.mock.callCount(), 1)
  const [key, value, options] = put.mock.calls[0].arguments
  const record = JSON.parse(value)
  const createdAt = new Date(record.createdAt).toISOString()
  assert.equal(key, 'report:' + createdAt + ':' + id)
  assert.deepEqual(record, { ...full, createdAt, id })
  assert.deepEqual(options, { expirationTtl: 7776000 })
  assert.doesNotMatch(readFileSync(new URL('../functions/api/report.js', import.meta.url), 'utf8'), /console\s*\./)
})

test('report rejects invalid input, hostile origins and oversized streamed bytes before KV', async t => {
  const put = t.mock.fn()
  const send = options => onRequest({ request: request(options), env: { REPORTS: { put } } })
  for (const body of ['{', JSON.stringify({ ...input, diary: 'private' })]) {
    const response = await send({ body })
    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { error: 'invalid_input' })
  }
  assert.equal((await send({ headers: { 'Content-Length': '4097' } })).status, 413)
  const body = new ReadableStream({ start(controller) {
    controller.enqueue(new Uint8Array(4096))
    controller.enqueue(new Uint8Array(1))
    controller.close()
  } })
  assert.equal((await send({ body })).status, 413)
  assert.equal((await send({ headers: { Origin: 'https://evil.example' } })).status, 403)
  assert.equal((await send({ method: 'GET' })).status, 405)
  const preflight = await send({ method: 'OPTIONS', headers: {
    'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'Content-Type',
  } })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)
  assert.equal(put.mock.callCount(), 0)
})

test('missing or failing KV returns 503 with Android CORS', async () => {
  for (const env of [undefined, { REPORTS: { put: async () => { throw Error('quota') } } }]) {
    const response = await onRequest({ request: request(), env })
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { error: 'report_unavailable' })
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
  }
})

test('three reports per minute are independent of recommendations', async t => {
  t.mock.method(Date, 'now', () => 1800000000000)
  const cache = new Map()
  const previous = globalThis.caches
  globalThis.caches = { default: {
    match: async key => cache.get(key.url)?.clone(),
    put: async (key, value) => cache.set(key.url, value),
  } }
  t.after(() => {
    if (previous === undefined) delete globalThis.caches
    else globalThis.caches = previous
  })
  const ip = '192.0.2.100'
  const send = () => onRequest({ request: request({ ip }), env: { REPORTS: { put: async () => {} } } })
  const pick = () => recommend({ request: request({ ip, url: 'https://example.org/api/recommend' }) })
  assert.equal((await pick()).status, 503) // No AI binding.
  for (let i = 0; i < 3; i++) assert.equal((await send()).status, 201)
  assert.equal((await send()).status, 429)
  assert.equal((await pick()).status, 503)
  assert.equal(cache.size, 2)
})

test('report URL follows the configured endpoint, rejecting unsafe or unresolved URLs', () => {
  assert.equal(reportUrl('/api/recommend', 'https://example.org/page'), apiUrl)
  assert.equal(reportUrl('https://example.org/api/recommend?q=1'), apiUrl)
  for (const api of ['/api/recommend', '//evil.example', 'http://example.org', 'invalid', ''])
    assert.equal(reportUrl(api), null)
  assert.equal(reportUrl('/api/recommend', 'invalid'), null)
})

test('client sends only valid JSON without credentials and maps response and network failures', async t => {
  const send = fetchImpl => submitRecommendationReport(full, { apiUrl, fetchImpl })
  const success = { ok: true, id: 'receipt' }
  const fetchImpl = t.mock.fn(async () => Response.json(success, { status: 201 }))
  assert.deepEqual(await send(fetchImpl), success)
  const [url, options] = fetchImpl.mock.calls[0].arguments
  assert.equal(url, apiUrl)
  assert.equal(options.method, 'POST')
  assert.equal(options.credentials, 'omit')
  assert.equal(options.redirect, 'error')
  assert.equal(options.headers['Content-Type'], 'application/json')
  assert.deepEqual(JSON.parse(options.body), full)
  for (const [status, code] of [[429, 'rate_limit'], [503, 'unavailable'], [400, 'failed']])
    assert.deepEqual(await send(async () => new Response(null, { status })), { ok: false, code })
  const failed = { ok: false, code: 'failed' }
  assert.deepEqual(await send(async () => { throw Error('offline') }), failed)
  assert.deepEqual(await submitRecommendationReport({ ...full, diary: 'private' }, { apiUrl, fetchImpl }), failed)
  assert.equal(fetchImpl.mock.callCount(), 1)
  const pending = (_, { signal }) => new Promise((resolve, reject) => signal.addEventListener('abort', reject))
  assert.deepEqual(await submitRecommendationReport(full, { apiUrl, fetchImpl: pending, timeoutMs: 1 }), failed)
  const controller = new AbortController()
  const result = submitRecommendationReport(full, { apiUrl, fetchImpl: pending, signal: controller.signal })
  controller.abort()
  assert.deepEqual(await result, failed)
})
