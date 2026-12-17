import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeDiary } from '../src/recommendation/rules/analyzeDiary.js'
import { recommend } from '../src/recommendation/ranking/recommend.js'
import data from '../../evaluation/fixtures/catalog-boundaries.json' with { type: 'json' }

test('ambiguous exclusions filter every candidate without promising compliance', () => {
  for (const [text, reason, candidates] of [
    ['이별을 다룬 영화는 피하고 싶다', 'ambiguous_target', ['상실', '로맨스']],
    ['이별 대신 우정을 다룬 영화', 'ambiguous_target', ['상실', '로맨스']],
    ['험악한 장면은 싫어요', 'ambiguous_target', ['폭력', '갈등']],
    ['슬픈 이야기는 빼줘', 'ambiguous_target', ['비극', '상실']],
    ['멜로가 끌리면서도 보기 싫다', 'conflicting_request', ['로맨스']],
    ['공포는 보고 싶은데 보면 후회할 것 같아', 'conflicting_request', ['공포']],
    ['액션은 괜찮은데 수위 높은 건 좀 그래', 'ambiguous_scope', ['폭력']],
    ['액션으로 풀고 싶은데 잔혹한 장면까지는 좀 애매해', 'ambiguous_scope', ['폭력']],
    ['범죄물도 좋은데 어두운 내용은 좀 그렇다', 'ambiguous_scope', ['폭력', '비극']],
  ]) {
    const a = analyzeDiary(text)
    assert.deepEqual(a.avoid, [], text)
    assert.equal(a.uncertain_avoid.length, 1, text)
    assert.equal(a.uncertain_avoid[0].reason, reason, text)
    assert.deepEqual(a.uncertain_avoid[0].candidate_axes, candidates, text)
    const r = recommend(a, data)
    assert.deepEqual(r.applied_axes, candidates, text)
    assert.equal(r.avoid_claim_status, 'unconfirmed', text)
  }
})

test('unmapped settings and formats defer even alongside a known axis', () => {
  for (const text of ['법정 드라마는 빼 주고 공포도 제외', '이별, 다큐 빼줘', '학교 배경은 사양', '자막 형식은 빼 줬으면 좋겠다']) {
    const a = analyzeDiary(text)
    assert.ok(a.uncertain_avoid.some((u) => u.reason === 'unmapped_target'), text)
    const r = recommend(a, data)
    assert.equal(r.items.length, 0)
    assert.equal(r.avoid_claim_status, 'unconfirmed')
  }
})

test('content subjects, inflections and shared predicates retain precise exclusions', () => {
  for (const [text, keys] of [
    ['친구가 죽으면서 끝나는 영화는 사절', ['상실', '비극']],
    ['학교에서 따돌림 당하는 내용은 싫어', ['갈등']],
    ['회사에서 따돌림 당했다', []],
    ['점심도 거르고 일했다. 영화 추천해 줘', []],
    ['그거 빼면 조용한 하루였다. 영화 추천해 줘', []],
    ['한 가지, 연애 영화는 빼 줬으면 좋겠다', ['로맨스']],
    ['직장 갑질이나 언쟁은 제외', ['갈등']],
    ['첫사랑 소재는 빼 줬으면 좋겠어', ['로맨스']],
    ['전투나 총격은 빼 주고', ['폭력']],
    ['영화 결말도 슬프지 않았으면 해', ['비극']],
    ['누군가 떠나거나 죽는 장면 제외', ['상실']],
    ['오늘 밤엔 공포 말고', ['공포']],
    ['호러는 못 보겠으니까 제외', ['공포']],
    ['액션은 괜찮은데 잔인한 건 싫어', ['폭력']],
    ['가족과의 이별 이야기는 싫다', ['상실']],
    ['공포는 보고 싶은데 로맨스는 싫다', ['로맨스']],
  ]) {
    const a = analyzeDiary(text)
    assert.deepEqual(a.avoid, keys.sort(), text)
    assert.deepEqual(a.uncertain_avoid, [], text)
  }
})

test('viewing direction follows inflected requests', () => {
  for (const [text, intent] of [
    ['웃으면서 넘기는 영화가 좋겠다', '기분전환'],
    ['마음껏 웃을 수 있는 영화 추천', '기분전환'],
    ['액션으로 스트레스 풀고 싶다', '해소'],
    ['지금 분위기를 이어 갈 영화가 필요해', '이어가기'],
  ]) assert.equal(analyzeDiary(text).intent, intent, text)
})

test('explicit emotional and genre cues outrank incidental words in the synopsis', () => {
  for (const [text, other, best] of [
    ['실컷 울게 해 줄 영화', '신나는 모험', '감정을 마주하는 성장담'],
    ['눈물 흘리고 싶어. 울 수 있는 영화 추천', '유쾌한 모험', '감동적인 이야기'],
    ['달달한 멜로 영화', '요리를 사랑하는 사람', '첫사랑'],
    ['신나는 음악 영화', '신나는 모험', '오케스트라 공연'],
    ['신나는 모험 영화', '신나는 공연', '모험'],
    ['화끈하게 때려 부수는 영화', '평화로운 모험', '위기에서 탈출'],
    ['웃긴 영화 추천', '재미있는 일상', '코미디'],
  ]) {
    const movies = [other, best].map((tag, i) => ({
      ...data.movies[0], id: String(i), group: String(i), topics: [tag], evidence: tag,
    }))
    assert.equal(recommend(analyzeDiary(text), { ...data, movies }).items[0]?.id, '1', text)
  }
})
