import { rank } from '../src/recommendation/ranking/rank.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'

test('development minimal pairs', () => {
  const pairs = readFileSync(
    new URL('../../evaluation/fixtures/minimal-pairs.jsonl', import.meta.url),
    'utf8',
  )
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s))
  assert.ok(pairs.length >= 154 + 40)
  for (const p of pairs) {
    assert.equal(p.evaluation_eligible, false)
    for (const r of [p.left, p.right]) {
      const a = analyzeDiary(r.diary)
      if (r.first) {
        const pool = [p.left.first, p.right.first].map((tag, i) => ({
          m: {
            kr_rating: { value: 'ALL' },
            id: String(1 - i), group: tag, topics: [tag],
            evidence: tag === '동요' ? '노래와 춤' : tag,
            directions: [a.intent],
          },
          card: { poster: 'placeholder' },
        }))
        assert.equal(rank(pool, a)[0].m.group, r.first, r.diary)
      }
      if (r.reason) assert.equal(a.uncertain_avoid[0]?.reason, r.reason, r.diary)
      if (r.emotion) assert.equal(a.emotion, r.emotion, r.diary)
      if (r.intent) assert.equal(a.intent, r.intent, r.diary)
      assert.equal(a.uncertain_avoid.length, r.uncertain?.length ?? (r.reason ? 1 : 0), r.diary)
      assert.deepEqual(a.avoid, r.avoid, r.diary)
      assert.deepEqual(
        a.uncertain_avoid.flatMap((u) => u.candidate_axes),
        r.uncertain ?? [],
        r.diary,
      )
    }
  }
})
