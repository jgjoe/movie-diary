import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  AXES,
  claimNotice,
  correctionAxes,
  hasMoreCandidates,
  runCorrection,
  runRecommendation,
  runReroll,
  splitReason,
} from '../src/lib/prototypeRecommender.js'
import { catalogData, catalogV1, createBrowseIndex, toDisplayCard } from '../src/lib/catalog.js'
import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'
import { recommend } from '../src/recommendation/ranking/recommend.js'

const tired =
  '야근하고 늦게 들어왔다. 하루 종일 말 한마디 제대로 못 하고 지쳤다. 오늘은 마음을 좀 다독여 주는 영화가 보고 싶다.'

test('bundled catalog is the unmodified stage 1b file', () => {
  const bytes = readFileSync(new URL('../src/data/catalog.v1.json', import.meta.url))
  assert.equal(
    createHash('sha256').update(bytes).digest('hex'),
    'c346f1614b3779c8ac6146ea4ed5d716f91f10bb8b41091b8802aad5f9b6af6b',
  )
  assert.equal(catalogV1.movies.length, 40)
  // The site itself runs on the 180-film v2 list; without options the
  // browse index still shows only its 40 child-safe all-ages films.
  assert.equal(catalogData.movies.length, 180)
  assert.equal(createBrowseIndex().cards.length, 40)
})

test('adapter returns exactly what recommend returns', () => {
  const r = runRecommendation(tired, catalogData)
  const direct = recommend(analyzeDiary(tired), catalogData)
  assert.deepEqual(r.items, direct.items)
  assert.equal(r.status, direct.avoid_claim_status)
  assert.ok(r.items.length > 0 && r.items.length <= 3)
  assert.equal(r.intent, '위로')
  assert.ok(!('emotion' in r))
  assert.throws(() => runRecommendation('   ', catalogData))
})

test('one correction merges axes into a fresh analysis', () => {
  const first = runRecommendation(tired, catalogData)
  const fixed = runCorrection(tired, ['상실', '갈등', '상실', '없는축'], catalogData)
  assert.deepEqual(fixed.extraAxes, ['상실', '갈등'])
  assert.deepEqual(fixed.appliedAxes.toSorted(), ['갈등', '상실'])
  assert.equal(fixed.status, 'honored')
  const ids = new Set(catalogData.movies
    .filter((m) => m.avoid_review.상실 === 'safe' && m.avoid_review.갈등 === 'safe')
    .map((m) => m.id))
  assert.ok(fixed.items.every((m) => ids.has(m.id)))
  assert.notDeepEqual(fixed.items.map((m) => m.id), first.items.map((m) => m.id))
  // Matches a direct call that keeps the WeakMap-bound analysis object.
  const a = analyzeDiary(tired)
  a.avoid = [...new Set([...a.avoid, '상실', '갈등'])]
  assert.deepEqual(fixed.items, recommend(a, catalogData).items)
  assert.throws(() => runCorrection(tired, [], catalogData))
})

test('correction keeps uncertain exclusions unconfirmed', () => {
  const diary = '자극적인 장면 빼고 잔잔한 거'
  const first = runRecommendation(diary, catalogData)
  assert.equal(first.status, 'unconfirmed')
  assert.ok(first.items.length > 0)
  const fixed = runCorrection(diary, ['로맨스'], catalogData)
  assert.equal(fixed.uncertainCount, 1)
  assert.equal(fixed.status, 'unconfirmed')
  assert.notEqual(claimNotice(fixed).tone, 'kept')
})

test('claim notice never says kept unless honored', () => {
  const held = runRecommendation('마음 아픈 건 빼고 따뜻한 영화', catalogData)
  assert.equal(held.items.length, 0)
  assert.equal(claimNotice(held).tone, 'hold')
  assert.match(claimNotice(held).text, /못 알아들었어요/)
  const caution = runRecommendation('싸우는 장면은 빼 줘', catalogData)
  assert.equal(claimNotice(caution).tone, 'caution')
  assert.match(claimNotice(caution).text, /보수적으로 피했지만, 완전히 보장하기는 어려워요/)
  const ambiguous = claimNotice({ ...caution, appliedAxes: [] })
  assert.equal(ambiguous.tone, 'caution')
  assert.equal(ambiguous.text, '일부 표현이 제외 요청인지 확실하지 않아 완전히 보장하기 어려워요.')
  const kept = runRecommendation('친구랑 다퉜다. 시원하게 풀리는 영화 보고 싶다. 무서운 건 빼고.', catalogData)
  assert.equal(kept.status, 'honored')
  assert.equal(claimNotice(kept).tone, 'kept')
  assert.equal(claimNotice(runRecommendation(tired, catalogData)), null)
  for (const status of ['unconfirmed', 'none'])
    for (const n of [0, 2])
      assert.notEqual(
        claimNotice({ status, items: Array(n).fill({}), uncertainCount: 0, extraAxes: [] })?.tone,
        'kept',
      )
  const empty = claimNotice({ status: 'unconfirmed', items: [], uncertainCount: 0, extraAxes: ['폭력'] })
  assert.equal(empty.tone, 'hold')
})

test('reason splits into tags and the reviewed sentence', () => {
  assert.deepEqual(splitReason('위로 · 가족 · 따뜻한 이야기예요.'), {
    tags: ['위로', '가족'],
    sentence: '따뜻한 이야기예요.',
  })
  assert.deepEqual(splitReason('한 문장'), { tags: [], sentence: '한 문장' })
  assert.deepEqual(AXES, ['폭력', '공포', '상실', '비극', '로맨스', '갈등'])
})

test('browse cards never expose unreviewed fields', () => {
  const index = createBrowseIndex(catalogV1)
  assert.equal(index.cards.length, 40)
  for (const c of index.cards) {
    assert.equal(c.poster, 'placeholder')
    assert.equal(c.synopsis, null)
    assert.equal(c.ott, null)
    assert.equal(c.rating, 'ALL')
    assert.ok(!('kr_rating' in c) && !('avoid_review' in c))
  }
  assert.deepEqual(index.search('토토로').map((c) => c.id), ['movie-001'])
  assert.ok(index.search('바다').some((c) => c.title === '니모를 찾아서'))
  assert.ok(index.search('패딩 턴').length === 2)
  assert.equal(index.search('').length, 40)
  assert.equal(index.search('일기').length, 0)
  const m = catalogV1.movies[0]
  const leaked = toDisplayCard({
    ...m,
    poster: 'https://image.tmdb.org/x.jpg',
    synopsis: '미검수 줄거리',
    ott: 'https://example.com',
  })
  assert.equal(leaked.poster, 'placeholder')
  assert.equal(leaked.synopsis, null)
  assert.equal(leaked.ott, null)
  assert.equal(toDisplayCard({ ...m, display_safety: { ...m.display_safety, title: 'unknown' } }), null)
})

test('already applied axes never spend the single correction', () => {
  assert.deepEqual(correctionAxes(['공포', '상실', '상실', '없는축'], ['공포']), ['상실'])
  assert.deepEqual(correctionAxes(['공포'], ['공포']), [])
  assert.deepEqual(correctionAxes(null, null), [])
  const diary = '친구랑 다퉜다. 시원하게 풀리는 영화 보고 싶다. 무서운 건 빼고.'
  const first = runRecommendation(diary, catalogData)
  assert.deepEqual(first.appliedAxes, ['공포'])
  // A stale pick from the previous diary that this diary already applies.
  assert.throws(() => runCorrection(diary, ['공포'], catalogData, first.appliedAxes))
  const fixed = runCorrection(diary, ['공포', '갈등'], catalogData, first.appliedAxes)
  assert.deepEqual(fixed.extraAxes, ['갈등'])
  assert.deepEqual(fixed.appliedAxes.toSorted(), ['갈등', '공포'])
})

const ids = (r) => r.items.map((m) => m.id)

// Rerolls every eligible film once and returns the shown batches.
function rerollAll(diary, first, data = catalogData) {
  const batches = [ids(first)]
  let seen = ids(first)
  let more = hasMoreCandidates(diary, data, { extraAxes: first.extraAxes, excludeIds: seen })
  while (more) {
    const next = runReroll(diary, data, { extraAxes: first.extraAxes, excludeIds: seen })
    batches.push(ids(next))
    seen = [...seen, ...ids(next)]
    more = next.hasMore
  }
  return batches
}

test('reroll returns the next films without repeating any', () => {
  const first = runRecommendation(tired, catalogData)
  const next = runReroll(tired, catalogData, { excludeIds: ids(first) })
  assert.ok(next.items.length > 0 && next.items.length <= 3)
  assert.ok(ids(next).every((id) => !ids(first).includes(id)))
  assert.equal(next.hasMore, true)
  // Same answer as recommend() over a catalog without the shown films.
  const narrowed = { ...catalogData, movies: catalogData.movies.filter((m) => !ids(first).includes(m.id)) }
  assert.deepEqual(next.items, recommend(analyzeDiary(tired), narrowed).items)
  // An empty exclusion list is the first recommendation again.
  assert.deepEqual(runReroll(tired, catalogData).items, first.items)
  assert.throws(() => runReroll('  ', catalogData))
  const batches = rerollAll(tired, first).flat()
  assert.equal(new Set(batches).size, batches.length)
  const eligible = catalogData.movies.filter((m) => m.kr_rating.value === 'ALL' && m.kr_rating.verified && m.child_suitability === 'safe')
  assert.ok(batches.length <= eligible.length)
})

test('reroll keeps the applied correction axes', () => {
  const fixed = runCorrection(tired, ['상실', '갈등'], catalogData)
  const safe = new Set(catalogData.movies
    .filter((m) => m.avoid_review.상실 === 'safe' && m.avoid_review.갈등 === 'safe')
    .map((m) => m.id))
  assert.deepEqual(runReroll(tired, catalogData, { extraAxes: fixed.extraAxes }).items, fixed.items)
  const next = runReroll(tired, catalogData, { extraAxes: fixed.extraAxes, excludeIds: ids(fixed) })
  assert.deepEqual(next.extraAxes, ['상실', '갈등'])
  assert.deepEqual(next.appliedAxes.toSorted(), ['갈등', '상실'])
  assert.equal(next.status, 'honored')
  for (const id of rerollAll(tired, fixed).flat()) assert.ok(safe.has(id), id)
})

test('reroll keeps uncertain exclusions unconfirmed', () => {
  const diary = '자극적인 장면 빼고 잔잔한 거'
  for (const first of [runRecommendation(diary, catalogData), runCorrection(diary, ['로맨스'], catalogData)]) {
    let seen = ids(first)
    let more = true
    while (more) {
      const next = runReroll(diary, catalogData, { extraAxes: first.extraAxes, excludeIds: seen })
      assert.equal(next.status, 'unconfirmed')
      assert.equal(next.uncertainCount, 1)
      assert.notEqual(claimNotice(next).tone, 'kept')
      seen = [...seen, ...ids(next)]
      more = next.hasMore
    }
  }
})

test('reroll runs out, then cycles back to the first films', () => {
  const diary = '친구랑 다퉜다. 시원하게 풀리는 영화 보고 싶다. 무서운 건 빼고.'
  const first = runRecommendation(diary, catalogData)
  const batches = rerollAll(diary, first)
  assert.ok(batches.length >= 2)
  const seen = batches.flat()
  assert.equal(hasMoreCandidates(diary, catalogData, { excludeIds: seen }), false)
  const exhausted = runReroll(diary, catalogData, { excludeIds: seen })
  assert.equal(exhausted.items.length, 0)
  assert.equal(exhausted.hasMore, false)
  // Back to the start: the same first three, with more to come again.
  const again = runReroll(diary, catalogData, { excludeIds: [] })
  assert.deepEqual(ids(again), ids(first))
  assert.equal(again.hasMore, true)
  // A catalog holding only the first films has nothing else to offer.
  const only = { ...catalogData, movies: catalogData.movies.filter((m) => ids(first).includes(m.id)) }
  assert.equal(hasMoreCandidates(diary, only, { excludeIds: ids(first) }), false)
  assert.equal(runReroll(diary, only).hasMore, false)
  assert.equal(hasMoreCandidates('', catalogData), false)
})
