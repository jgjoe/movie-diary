import test from 'node:test'
import assert from 'node:assert/strict'
import { MOTIFS, motifFor } from '../src/lib/posterMotif.js'
import { catalogData } from '../src/lib/catalog.js'

test('poster motifs come from whole reviewed topics and vary across the catalog', () => {
  assert.equal(motifFor(['반려동물', '약속']), 'beam')
  assert.equal(motifFor(['바다', '모험']), 'waves')
  assert.equal(motifFor(['공연', '자연']), 'stage')
  assert.equal(motifFor(undefined), 'beam')
  assert.equal(motifFor('바다'), 'beam')
  const used = new Set(catalogData.movies.map((m) => motifFor(m.topics)))
  assert.deepEqual([...used].sort(), [...MOTIFS].sort())
})
