import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { recommend } from '../src/recommendation/ranking/recommend.js'
import { axes, wants } from '../src/recommendation/rules/lexicon.js'
import data from '../../evaluation/fixtures/catalog-boundaries.json' with { type: 'json' }

const base = { topic: ['팀'], avoid: [], uncertain_avoid: [], intent: '미정' }
test('64 subsets × 4 directions, safe/present/unknown', () => {
  for (let mask = 0; mask < 64; mask++)
    for (const intent of Object.keys(wants)) {
      const avoid = axes.filter((_, i) => mask & (1 << i))
      const r = recommend({ ...base, avoid, intent }, data)
      const pool = data.movies
        .slice(0, 8)
        .filter((m) => avoid.every((k) => m.avoid_review[k] === 'safe'))
      assert.equal(r.items.length, Math.min(3, pool.length))
      assert.ok(r.items.every((item) => pool.some((m) => item.id === m.id)))
    }
})
test('uncertainty blocks claims, unmapped targets defer', () => {
  for (const reason of [
    'ambiguous_target',
    'unmapped_target',
    'ambiguous_scope',
    'conflicting_request',
  ]) {
    const uncertain_avoid = [{ reason, candidate_axes: ['공포'], span: [0, 1] }]
    const r = recommend({ ...base, avoid: ['폭력'], uncertain_avoid }, data)
    assert.equal(r.avoid_claim_status, 'unconfirmed')
    if (reason === 'unmapped_target') assert.deepEqual(r.items, [])
    else
      assert.ok(
        r.items.every((item) => !['dev-0', 'dev-1', 'dev-6'].includes(item.id)),
      )
  }
})
test('no display leaks or age bypass', () => {
  const m = {
    ...data.movies[0],
    poster: 'bad',
    synopsis: 'bad',
    ott: 'https://bad',
  }
  const only = (movies) =>
    recommend({ ...base, adAge: 22 }, { ...data, movies })
  const [card] = only([m]).items
  assert.equal(card.poster, 'placeholder')
  assert.equal(card.synopsis, null)
  assert.equal(card.ott, null)
  assert.deepEqual(
    only([
      ...data.movies.slice(8),
      { ...m, display_safety: { ...m.display_safety, title: 'unknown' } },
    ]).items,
    [],
  )
})

test('only claim a complete exclusion list when every member is applied', () => {
  const both = recommend(analyzeDiary('공포는 빼고, 잔인한 것도 별로. 코미디로'), data)
  assert.deepEqual(both.applied_axes.slice().sort(), ['공포', '폭력'])
  assert.equal(both.avoid_claim_status, 'honored')
  for (const text of ['공포, 곤충 빼줘', '공포는 빼고, 곤충 장면도 별로']) {
    const r = recommend(analyzeDiary(text), data)
    assert.equal(r.avoid_claim_status, 'unconfirmed')
    assert.deepEqual(r.items, [])
  }
})

test('an unclassified member prevents a claim in either order', () => {
  for (const text of [
    '무서운 것도 슬픈 것도 다 싫다',
    '곤충도 연애물도 거르고 싶어',
    '공포랑 벌레는 싫어',
    '수술이랑 언쟁 빼줘',
    '사별 및 수술 장면 제외',
    '점프스케어 그리고 벌레는 안 봄',
    '고어 곤충 제외',
    '공포 벌레는 빼고',
    '호러랑수술은 거르고',
    '수술 호러 제외',
    '공포, 수술, 연애물은 안 봐',
  ]) {
    const a = analyzeDiary(text)
    assert.ok(a.avoid.length, text)
    assert.ok(a.uncertain_avoid.some((u) => u.reason === 'unmapped_target'), text)
    assert.equal(recommend(a, data).avoid_claim_status, 'unconfirmed', text)
  }
})
