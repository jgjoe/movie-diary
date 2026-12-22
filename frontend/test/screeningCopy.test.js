import test from 'node:test'
import assert from 'node:assert/strict'
import { FALLBACK_NOTICE, curatorLine, isDiaryDirty } from '../src/components/screeningCopy.js'
import { RATING_RECALC_NOTICE } from '../src/components/session.js'
import { runRecommendation } from '../src/lib/prototypeRecommender.js'
import { catalogData } from '../src/lib/catalog.js'

test('diary counts as edited only against a shown result', () => {
  const session = { diary: '오늘은 비가 왔다.' }
  assert.equal(isDiaryDirty(null, '아무 글'), false)
  assert.equal(isDiaryDirty(session, '오늘은 비가 왔다.'), false)
  assert.equal(isDiaryDirty(session, '  오늘은 비가 왔다.\n'), false)
  assert.equal(isDiaryDirty(session, '   '), false)
  assert.equal(isDiaryDirty(session, '오늘은 비가 그쳤다.'), true)
})

test('curator line never claims films were picked when none are shown', () => {
  const picked = { items: [{ id: 'a' }], intent: '기분전환' }
  assert.equal(curatorLine(picked), '기분을 바꿔 줄 영화를 골랐어요.')
  assert.equal(curatorLine({ ...picked, intent: '미정' }), '여러 분위기의 영화를 골고루 골랐어요.')
  assert.equal(curatorLine({ items: [], intent: '위로' }), null)
  const real = runRecommendation('다큐만 아니면 돼', catalogData)
  assert.equal(real.items.length, 0)
  assert.equal(curatorLine(real), null)
  // Both notices also sit above an empty result or a refused reply.
  for (const line of [FALLBACK_NOTICE, RATING_RECALC_NOTICE]) assert.doesNotMatch(line, /골랐|찾았|연결/)
})
