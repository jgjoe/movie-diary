import test from 'node:test'
import assert from 'node:assert/strict'
import { FixtureMovieCatalog } from '../src/recommendation/catalog/FixtureMovieCatalog.js'
import data from '../../evaluation/fixtures/catalog-boundaries.json' with { type: 'json' }

test('invalid JSON, duplicate IDs, missing fields and invalid states', () => {
  assert.equal(data.evaluation_eligible, false)
  assert.throws(() => new FixtureMovieCatalog('{'))
  const m = data.movies[0]
  for (const movies of [
    [m, m],
    [{ ...m, kr_rating: null }],
    [{ ...m, adjudicated: false }],
    [{ ...m, avoid_review: {} }],
    [{ ...m, child_suitability: 'maybe' }],
  ]) {
    assert.deepEqual(
      new FixtureMovieCatalog({ ...data, movies }).discover(),
      [],
    )
  }
  const c = new FixtureMovieCatalog(data)
  assert.equal(c.search(m.title)[0].id, m.id)
  assert.deepEqual(c.getKeywords(m.id), m.topics)
  assert.equal(c.getAvailability(m.id), null)
})
