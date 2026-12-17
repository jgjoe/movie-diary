import test from 'node:test'
import assert from 'node:assert/strict'
import v2 from '../src/data/catalog.v2.json' with { type: 'json' }
import data from '../../evaluation/fixtures/catalog-boundaries.json' with { type: 'json' }
import { FixtureMovieCatalog } from '../src/recommendation/catalog/FixtureMovieCatalog.js'
import { analyzeDiary, toBenchFields } from '../src/recommendation/rules/analyzeDiary.js'
import { preferencesFor, toneMatch } from '../src/recommendation/rules/preferences.js'
import { recommend } from '../src/recommendation/ranking/recommend.js'
import { createBrowseIndex, toDisplayCard } from '../src/lib/catalog.js'
import { buildOttSearchLinks } from '../src/lib/ottSearchLinks.js'
import { createEntry, normalizeEntry } from '../src/lib/diaryStore.js'
import {
  runRecommendation, runCorrection, runReroll, hasMoreCandidates,
} from '../src/lib/prototypeRecommender.js'

const basic = { mode: 'option1' }
const adult = { ...basic, includeAdultRated: true }
const film = (value) => ({
  ...data.movies[0], id: value, year: 2000, director: '감독',
  kr_rating: { ...data.movies[0].kr_rating, value },
  child_suitability: value === 'ALL' ? 'safe' : 'unknown',
})
const movies = ['ALL', '12', '15', '18'].map(film)
const catalog = { ...data, movies }
const diary = '오늘은 영화 한 편'
const ratings = (items) => items.map((m) => m.rating).sort()

test('child companion cues and similar unrelated phrases', () => {
  for (const [yes, no] of [
    ['다섯 살 동생이랑 같이 볼 액션 영화', '성인 동생이랑 같이 볼 액션 영화'],
    ['열두살짜리 사촌과 볼 영화', '25살 동생이랑 같이 볼 영화'],
    ['7 살 남동생하고 볼 영화', '스물다섯 살 여동생과 함께 볼 영화'],
    ['어린 여동생이랑 같이 볼 영화', '어린 시절 동생과 본 영화'],
    ['꼬마 막내와 볼 영화', '동생과 같이 볼 영화'],
    ['초등학생 동생이랑 같이 볼 영화', '다섯 살 동생이 잠들었다'],
    ['아이와 함께 볼 영화', '아이디어가 떠올랐다'],
    ['조카랑 영화 보자', '조카가 학교에 갔다'],
    ['우리 딸을 위해', '딸기랑 아이스크림을 먹었다'],
    ['초등학생도 볼 수 있는 영화', '“아이랑 볼 영화”라고 말했다'],
    ['아들과 같이 볼 영화', '아들이 잠들었다'],
  ]) {
    assert.equal(analyzeDiary(yes).companion_child, true, yes)
    assert.equal(analyzeDiary(no).companion_child, false, no)
  }
  assert.deepEqual(Object.keys(toBenchFields(analyzeDiary(diary))), ['topic', 'emotion', 'intent', 'avoid'])
})

test('optional schema fields validate when present, metadata remains allowed', () => {
  const discover = (fields) => new FixtureMovieCatalog({
    ...data, movies: [{ ...data.movies[0], ...fields }],
  }).discover().length
  for (const year of [undefined, 1888, 2100]) assert.equal(discover({ year, reviewers: ['a', 'b'] }), 1)
  for (const year of [null, '2000', 1887, 2101, 2000.5]) assert.equal(discover({ year }), 0)
  for (const key of ['director', 'synopsis'])
    for (const value of [' ', null, 10]) assert.equal(discover({ [key]: value }), 0)
})

test('only boolean false expands the diary pool, including after serialization', () => {
  const analysis = JSON.parse(JSON.stringify(analyzeDiary(diary)))
  assert.deepEqual(ratings(recommend(analysis, catalog).items), ['ALL'])
  assert.deepEqual(ratings(recommend(analysis, catalog, basic).items), ['12', '15', 'ALL'])
  delete analysis.companion_child
  assert.deepEqual(ratings(recommend(analysis, catalog, adult).items), ['ALL'])
  for (const value of [true, null, 'false', 0, [], {}]) {
    analysis.companion_child = value
    assert.deepEqual(ratings(recommend(analysis, catalog, adult).items), ['ALL'])
  }
  assert.deepEqual(ratings(runRecommendation('아이와 영화 보자', catalog, adult).items), ['ALL'])
})

test('browse and display require verified ratings and safe ALL titles', () => {
  const invalid = [
    { ...film('ALL'), id: 'unsafe', child_suitability: 'present' },
    film('unknown'),
    { ...film('15'), id: 'unchecked', kr_rating: { ...film('15').kr_rating, verified: false } },
  ]
  const browse = (options) => createBrowseIndex({ ...data, movies: movies.concat(invalid) }, options).cards
  assert.deepEqual(ratings(browse()), ['ALL'])
  assert.deepEqual(ratings(browse(basic)), ['12', '15', 'ALL'])
  assert.deepEqual(ratings(browse({ ...basic, includeAdultRated: 'true' })), ['12', '15', 'ALL'])
  assert.deepEqual(ratings(browse(adult)), ['12', '15', '18', 'ALL'])
  assert.equal(browse(adult)[0].year, 2000)
  assert.equal(browse(adult)[0].director, '감독')
  for (const m of invalid.slice(1)) assert.equal(toDisplayCard(m).rating, null)
})

test('recommend, correction, reroll and remaining count use the same policy', () => {
  const pool = { ...data, movies: movies.slice(1) }
  const all = ['12', '15', '18']
  assert.deepEqual(ratings(runRecommendation(diary, pool, adult).items), all)
  assert.deepEqual(ratings(runCorrection(diary, ['갈등'], pool, [], adult).items), all)
  const state = { excludeIds: ['12', '15'] }
  assert.equal(hasMoreCandidates(diary, pool, state, basic), false)
  assert.equal(hasMoreCandidates(diary, pool, state, adult), true)
  assert.deepEqual(ratings(runReroll(diary, pool, state, adult).items), ['18'])
  assert.equal(runReroll(diary, catalog, {}, adult).hasMore, true)
})

test('preschool cues reduce only ALL scores', () => {
  const score = (value, evidence) => recommend(analyzeDiary('팀'), {
    ...data, movies: [{ ...film(value), evidence }],
  }, adult).items[0].score
  for (const value of ['12', '15', '18'])
    assert.equal(score(value, '유치원'), score(value, '하루'))
  assert.ok(score('ALL', '유치원') < score('ALL', '하루'))
})

test('journal preserves ratings across serialization and rejects invalid values', () => {
  const items = ['ALL', '12', '15', '18', null, 'unknown', undefined].map((rating) => ({ title: '영화', rating }))
  const entry = createEntry({ diary, result: { items, appliedAxes: [] } })
  const saved = normalizeEntry(JSON.parse(JSON.stringify(entry)))
  assert.deepEqual(saved.movies.map((m) => m.rating), ['ALL', '12', '15', '18', null, null, undefined])
  assert.equal('rating' in saved.movies.at(-1), false)
  assert.equal(normalizeEntry({ diary, movies: items }).movies[5].rating, null)
})

test('search links encode the title and optional year without changing the catalog', () => {
  for (const title of [' ', '', null, undefined]) assert.deepEqual(buildOttSearchLinks({ title }), [])
  const title = '꿈 & 빛?#'
  for (const year of [undefined, 2000]) {
    const links = buildOttSearchLinks({ title: ' ' + title + ' ', year })
    assert.deepEqual(links.map((link) => link.href), [
      'https://kinolights.com/search?keyword=' + encodeURIComponent(title),
      'https://search.naver.com/search.naver?query=' + encodeURIComponent('영화 ' + title + (year ? ' 2000' : '')),
    ])
  }
})

test('v2 keeps adult titles opt-in and child recommendations all-ages', () => {
  const standard = createBrowseIndex(v2, basic).cards
  const expanded = createBrowseIndex(v2, adult).cards
  assert.equal(standard.length, 155)
  assert.ok(standard.every((card) => card.rating !== '18'))
  assert.equal(expanded.length, 180)
  assert.equal(expanded.filter((card) => card.rating === '18').length, 25)

  const seen = { excludeIds: standard.map((card) => card.id) }
  assert.equal(hasMoreCandidates(diary, v2, seen, basic), false)
  assert.equal(hasMoreCandidates(diary, v2, seen, adult), true)
  const family = '아이와 영화 보자'
  assert.equal(hasMoreCandidates(family, v2, seen, adult), false)
  assert.deepEqual(ratings(runRecommendation(family, v2, adult).items), ['ALL', 'ALL', 'ALL'])
})

test('option1 breaks exact ties by rated pool then ID for non-child diaries', () => {
  const tied = ['ALL', '15', '18', '12'].map((rating, i) => ({
    ...film(rating), id: 'movie-' + i, group: 'group-' + i,
  }))
  const result = recommend(analyzeDiary(diary), { ...data, movies: tied }, adult)
  assert.deepEqual(result.items.map((item) => item.rating), ['15', '18', '12'])
})

test('crime, thriller and action requests outrank general adventures', () => {
  const text = '회사에서 야근하고 너무 지쳤어요. 오늘은 속이 시원하게 풀리는 범죄 스릴러나 액션이 보고 싶어요.'
  for (const options of [basic, adult]) {
    const { items } = runRecommendation(text, v2, options)
    assert.equal(items.length, 3)
    for (const item of items) {
      const movie = v2.movies.find((m) => m.id === item.id)
      assert.match(movie.topics.join(' '), /수사|추격|액션|범죄|복수|추리|미스터리/)
      assert.ok(!['토이 스토리 3', '겨울왕국'].includes(item.title))
      assert.ok(['12', '15'].includes(item.rating) || (options === adult && item.rating === '18'))
    }
    if (options === adult) assert.ok(items.some((item) => item.rating === '18'))
  }
})

test('excluding horror honors the axis without rewarding the horror tone', () => {
  const text = '무서운 건 빼고 편하게 보고 싶어요.'
  const preferences = preferencesFor(analyzeDiary(text), 'option1')
  assert.equal(toneMatch(preferences, { topics: ['공포'], evidence: '' }).relevance, 0)
  for (const options of [basic, adult]) {
    const result = runRecommendation(text, v2, options)
    assert.equal(result.status, 'honored')
    assert.ok(result.appliedAxes.includes('공포'))
    assert.ok(result.items.length)
    for (const item of result.items)
      assert.equal(v2.movies.find((m) => m.id === item.id).avoid_review.공포, 'safe')
  }
})

test('an elementary school companion keeps warm recommendations all-ages', () => {
  const text = '주말에 초등학생 아이랑 같이 볼 따뜻한 영화 추천해 주세요.'
  assert.deepEqual(ratings(runRecommendation(text, v2, adult).items), ['ALL', 'ALL', 'ALL'])
})
