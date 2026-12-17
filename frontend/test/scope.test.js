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

test('colloquial refusal and inflected verbs', () => {
  for (const [text, expected] of [
    ['주인공이 죽는 영화는 안 봐', '상실'],
    ['잔혹한 건 안 봄', '폭력'],
    ['연애물 노노, 가족 영화 좋아', '로맨스'],
    ['괴롭히는 장면은 진짜 보기 힘들 것 같아', '갈등'],
    ['귀신 나오는 건 보기 싫어', '공포'],
    ['헤어지는 얘기는 좀...', '상실'],
    ['몸싸움은 제외', '폭력'],
    ['말로 싸우는 장면은 안 봐', '갈등'],
  ]) {
    const a = analyze(text)
    assert.deepEqual(a.avoid, [expected], text)
    assert.deepEqual(a.uncertain_avoid, [], text)
  }
})

test('unqualified fights have two possible axes', () => {
  for (const text of ['싸우는 장면 없는 걸로 부탁', '싸움 빼줘', '싸우는 거 없이']) {
    const a = analyze(text)
    assert.deepEqual(a.avoid, [], text)
    assert.equal(a.uncertain_avoid[0].reason, 'ambiguous_target', text)
    assert.deepEqual(a.uncertain_avoid[0].candidate_axes, ['폭력', '갈등'], text)
  }
})

test('companions belong to the viewing clause, not the exclusion list', () => {
  for (const [text, expected] of [
    ['조카랑 함께 볼 거라 귀신은 사절', ['공포']],
    ['친구와 볼 건데 고어랑 말싸움은 빼줘', ['갈등', '폭력']],
    ['부모님이랑 같이 보니까 연애물은 별로', ['로맨스']],
  ]) {
    const a = analyze(text)
    assert.deepEqual(a.avoid, expected, text)
    assert.deepEqual(a.uncertain_avoid, [], text)
  }
})

test('implicit contrast inherits the subject only within its scope', () => {
  for (const s of [
    '공포는 싫은데 보고 싶기도 해',
    '비극은 피하고 싶은데 그래야 울 수 있겠지',
    '멜로는 참고가 될 것 같기도 하지만 연애 얘기는 빼고 싶어',
    '연애 이야기는 피하고 싶은데 잘 모르겠어',
  ]) {
    const a = analyze(s)
    assert.deepEqual(a.avoid, [], s)
    assert.equal(a.uncertain_avoid[0]?.reason, 'conflicting_request', s)
  }
  assert.deepEqual(analyze('귀신은 싫은데 연애는 보고 싶기도 해').avoid, ['공포'])
  for (const start of ['넷플 켰는데', 'OTT 틀고', '왓챠 켰는데', '티빙 켰는데', '디즈니 켰는데', '보고 잘까?'])
    assert.equal(analyze(start + ' 다큐 말고').uncertain_avoid[0]?.reason, 'unmapped_target', start)
})

test('selection doubt does not cancel the filter, target doubt still blocks the axis', () => {
  for (const [text, axis] of [
    ['공포는 빼 줘, 근데 뭘 볼지 잘 모르겠어', '공포'],
    ['폭력적인 건 빼고, 잘 모르겠지만 웃긴 걸로', '폭력'],
    ['부부가 싸우는 장면 빼 주세요', '갈등'],
    ['연인이 헤어지는 내용 없었으면 좋겠어요', '상실'],
    ['좀비만 아니면 상관없어', '공포'],
    ['주먹질은 안 넣어 주셨으면 해요', '폭력'],
  ]) {
    const a = analyze(text)
    assert.deepEqual(a.avoid, [axis], text)
    assert.deepEqual(a.uncertain_avoid, [], text)
  }
  assert.equal(analyze('공포는 싫은데 귀신을 볼 수 있을지 모르겠어')
    .uncertain_avoid[0]?.reason, 'conflicting_request')
  const a = analyze('공포는 싫은데 그게 괜찮을지 잘 모르겠어')
  assert.deepEqual(a.avoid, [])
  assert.deepEqual(a.uncertain_avoid[0].candidate_axes, ['공포'])
  assert.equal(a.uncertain_avoid[0].reason, 'conflicting_request')
})
