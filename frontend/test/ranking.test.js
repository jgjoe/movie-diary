import { rank } from '../src/recommendation/ranking/rank.js'
import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { recommend } from '../src/recommendation/ranking/recommend.js'
import data from '../../evaluation/fixtures/catalog-boundaries.json' with { type: 'json' }
const a = {
  topic: ['없는 주제'],
  intent: '미정',
  avoid: ['로맨스'],
  uncertain_avoid: [],
}

test('short lists stay short and unsupported claims suppressed', () => {
  for (let n = 0; n <= 3; n++) {
    const r = recommend(a, { ...data, movies: data.movies.slice(0, n) })
    assert.equal(r.items.length, n)
    assert.equal(r.avoid_claim_status, n ? 'honored' : 'unconfirmed')
  }
})
test('topic, diversity, renormalization, stable ID and evidence', () => {
  const request = { ...a, topic: ['친구'] }
  const r = recommend(request, data)
  assert.deepEqual(
    r,
    recommend(request, { ...data, movies: [...data.movies].reverse() }),
  )
  assert.deepEqual(
    r.items.map((m) => m.id),
    ['dev-1', 'dev-3', 'dev-5'],
  )
  assert.ok(Math.abs(r.items[0].score - (35 + 10 / 3) / 45) < 1e-9)
  assert.ok(r.items[0].reason.includes(data.movies[1].evidence))
})

test('late preferences never bypass safety or expose diary details', () => {
  const movies = ['코미디', '일상', '유아', '유머'].map((tag, i) => ({
    ...data.movies[0],
    id: String(i), group: tag, topics: [tag],
    evidence: i === 1 ? '잔잔한 이야기' : '유쾌한 웃음',
    avoid_review: { ...data.movies[0].avoid_review, 폭력: i ? 'safe' : 'present' },
  }))
  const diary = '비밀암호를 썼다. 비가 내렸다. 오늘은 웃긴 영화 추천. 폭력 빼 주세요.'
  const a = analyzeDiary(diary)
  const { items } = recommend(a, { ...data, movies })
  assert.deepEqual(items.map((m) => m.id), ['3', '1', '2'])
  assert.ok(items.every((m) => !m.reason.includes('비밀암호')))
  assert.deepEqual(Object.keys(a).sort(), ['avoid', 'companion_child', 'emotion', 'intent', 'topic', 'uncertain_avoid'])
})

test('ordinary past conditions and cooking do not defer recommendations', () => {
  for (const diary of [
    '비만 아니면 산책 갔을 텐데. 웃긴 영화 추천',
    '감기만 아니면 친구 만났을 텐데',
    '회의만 아니면 완벽했다',
    '라면에 계란 안 넣어 먹었다',
    '엄마가 국에 파 넣지 말래서 웃었다',
  ]) {
    const a = analyzeDiary(diary)
    assert.deepEqual(a.avoid, [], diary)
    assert.deepEqual(a.uncertain_avoid, [], diary)
    assert.ok(recommend(a, data).items.length, diary)
  }
  for (const s of ['다큐만 아니면 돼', '뮤지컬만 아니면 괜찮아', '곤충 나오는 장면 넣지 마', '병원 영화만 아니면 돼', '불편한 내용 안 넣어 주세요'])
    assert.equal(recommend(analyzeDiary(s), data).items.length, 0, s)
})

test('default tone only breaks unmatched ties without direction or request', () => {
  const movie = (id, tag, evidence, axes = []) => ({
    m: {
      id, group: id, topics: [tag], evidence, directions: ['위로'],
      avoid_review: Object.fromEntries(axes.map((axis) => [axis, 'present'])),
    },
    card: { poster: 'placeholder' },
  })
  const pool = [movie('a', '일상', ''), movie('b', '일상', '따뜻한 이야기')]
  const order = (analysis, rows = pool) => rank(rows, analysis).map((row) => row.m.id)
  assert.deepEqual(order(a), ['b', 'a'])
  assert.deepEqual(order({ ...a, topic: ['일상'] }), ['a', 'b'])
  assert.deepEqual(order({ ...a, intent: '위로' }), ['a', 'b'])
  const requested = analyzeDiary('음악 영화 추천')
  assert.equal(requested.intent, '미정')
  assert.deepEqual(order(requested), ['a', 'b'])
  assert.deepEqual(order(JSON.parse(JSON.stringify(requested))), ['b', 'a'])
  for (const axis of ['비극', '상실', '공포', '폭력']) {
    const rows = [movie('0', '일상', '', [axis]), pool[0], movie('c', '유쾌', '')]
    assert.deepEqual(order(a, rows), ['c', 'a', '0'])
    assert.deepEqual(rank(rows, a).map((r) => r.score), [0, 0, 0])
  }
})
