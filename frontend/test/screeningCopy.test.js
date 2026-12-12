import test from 'node:test'
import assert from 'node:assert/strict'
import { curatorLine, isDiaryDirty } from '../src/components/screeningCopy.js'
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
  const picked = { items: [{ id: 'a' }], intentPhrase: '기분을 바꿔 줄 영화' }
  assert.equal(curatorLine(picked), '일기를 읽고 기분을 바꿔 줄 영화으로 골라 봤어요.')
  assert.equal(curatorLine({ ...picked, intentPhrase: null }), '바라는 방향이 뚜렷하지 않아 고루 골랐어요.')
  const held = { items: [], intentPhrase: '기분을 바꿔 줄 영화' }
  assert.equal(
    curatorLine(held),
    '일기를 읽고 기분을 바꿔 줄 영화으로 찾아봤지만, 이번에는 추천을 잠시 멈췄어요.',
  )
  assert.equal(
    curatorLine({ ...held, intentPhrase: null }),
    '일기를 읽었지만, 이번에는 상영작 추천을 잠시 멈췄어요.',
  )
  const real = runRecommendation('다큐만 아니면 돼', catalogData)
  assert.equal(real.items.length, 0)
  assert.doesNotMatch(curatorLine(real), /골라|골랐/)
})
