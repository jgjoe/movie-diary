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
