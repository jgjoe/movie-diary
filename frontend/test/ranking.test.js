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
