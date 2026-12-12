import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeDiary as analyze } from '../src/recommendation/rules/analyzeDiary.js'

test('shared predicate, contrast, real event and quotes', () => {
  for (const [text, expected] of [
    ['공포 영화. 그건 빼줘', ['공포']],
    ['폭력, 공포, 연애 빼줘', ['폭력', '공포', '로맨스']],
    ['영화는 사별이나 비극 빼고', ['상실', '비극']],
    ['말로 싸우는 건 말고 주먹질은 괜찮아', ['갈등']],
    ['폭력 대신 로맨스 보고 싶다', ['폭력']],
    ['공포는 좋지만 폭력 빼줘', ['폭력']],
    ['영화는 연애 빼줘. 회사에서 갈등이 싫다.', ['로맨스']],
    ['친구가 “폭력 빼줘”라고 했다. 공포는 좋아', []],
    ['주먹질은 싫지만 사별은 괜찮아', ['폭력']],
  ])
    assert.deepEqual(analyze(text).avoid, expected.sort(), text)
})
test('independent intent, uncertainty span and conflicting requests', () => {
  const a = analyze('폭력 없이 위로받고 싶다')
  assert.deepEqual(a.avoid, ['폭력'])
  assert.equal(a.intent, '위로')
  for (const [text, reason] of [
    ['공포가 싫지 않아', 'ambiguous_scope'],
    ['자극적인 영화 빼줘', 'ambiguous_target'],
    ['곤충 영화 제외', 'unmapped_target'],
    ['공포 영화 좋아. 공포 빼줘', 'conflicting_request'],
  ]) {
    const result = analyze(text)
    assert.deepEqual(result.avoid, [])
    const [u] = result.uncertain_avoid
    assert.equal(u.reason, reason)
    assert.ok(text.slice(...u.span).trim())
  }
})

test('saturation suggests a candidate, not a confirmed exclusion', () => {
  const a = analyze('호러는 이제 질렸어, 코미디로')
  assert.deepEqual(a.avoid, [])
  assert.deepEqual(a.uncertain_avoid[0].candidate_axes, ['공포'])
  assert.equal(a.intent, '기분전환')
})
