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
  assert.ok(pairs.length >= 108 + 40)
  for (const p of pairs) {
    assert.equal(p.evaluation_eligible, false)
    for (const r of [p.left, p.right]) {
      const a = analyzeDiary(r.diary)
      if (r.intent) assert.equal(a.intent, r.intent, r.diary)
      assert.equal(a.uncertain_avoid.length, r.uncertain?.length ?? 0, r.diary)
      assert.deepEqual(a.avoid, r.avoid, r.diary)
      assert.deepEqual(
        a.uncertain_avoid.flatMap((u) => u.candidate_axes),
        r.uncertain ?? [],
        r.diary,
      )
    }
  }
})
