import { segment } from '../src/recommendation/rules/segment.js'
import { preferencesFor, toneMatch } from '../src/recommendation/rules/preferences.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../src/recommendation/rules/normalize.js'
import {
  analyzeDiary,
  toBenchFields,
} from '../src/recommendation/rules/analyzeDiary.js'

test('NFC, spaces, contractions and original offsets', () => {
  const diary = '가   공포 ㄴㄴ 안 못 없이 않다 아니다'
  const { text, map } = normalize(diary)
  assert.equal(text, '가 공포 제외 안 못 없이 않다 아니다')
  assert.equal(diary.slice(...map[0]), '가')
  assert.equal(diary.slice(...map[text.indexOf('제외')]), 'ㄴㄴ')
})
test('four fields with verbatim topics even at offset zero', () => {
  for (const s of [
    '영화 공포 빼줘',
    ' 가   웃긴 영화 보고 싶다.',
    '영화 추천! 위로받고 싶다.',
    '“오늘”',
    '...',
  ]) {
    const f = toBenchFields(analyzeDiary(s))
    assert.equal(Object.keys(f).length, 4)
    assert.ok(
      f.topic.length >= 1 &&
        f.topic.length <= 2 &&
        f.topic.every((t) => t.trim() && s.includes(t)),
    )
  }
  assert.throws(() => analyzeDiary(' '))
})

test('한데 connects mood clauses but preserves concessions and gatherings', () => {
  for (const s of ['친구들이랑 한데 모여서 놀았어', '폭력적인 영화가 보고싶긴 한데 그런 건 좀 그래'])
    assert.equal(segment(normalize(s)).length, 1)
  assert.deepEqual(segment(normalize('우울한데 영화 보고싶어')).map((c) => c.text), ['우울', '영화 보고싶어'])
})

test('별로 describes a bad mood without excluding movies, but can reject a genre', () => {
  const diary = '오늘 비가 오는 걸 모르고 우산을 챙기지 않았다가 퇴근길에 비에 홀딱 젖었어. 기분이 되게 별로인데 한바탕 웃을 수 있는 영화 없나?'
  const mood = analyzeDiary(diary)
  assert.deepEqual(mood.avoid, [])
  assert.deepEqual(mood.uncertain_avoid, [])
  assert.deepEqual(analyzeDiary('로맨스는 별로야').avoid, ['로맨스'])
})

test('negative mood is distinct from an upbeat request', () => {
  const upbeat = (s) => toneMatch(preferencesFor(analyzeDiary(s)), { topics: ['유쾌'], evidence: '' })
  for (const s of ['부모님이랑 갈등이 있었어. 기분이 좋지가 않네.', '기분이 안 좋아', '기분 안 좋은 하루']) {
    assert.equal(analyzeDiary(s).emotion, '슬픔', s)
    assert.equal(upbeat(s).relevance, 0, s)
  }
  for (const s of ['기분 좋게 만들어줄 영화', '기분 좋아지는 영화', '기분이 나아질 영화', '기분 풀리는 영화']) {
    assert.equal(analyzeDiary(s).intent, '기분전환', s)
    assert.equal(upbeat(s).explicit, 1, s)
  }
  for (const s of ['스트레스 풀릴 영화', '속이 확 풀리는 영화'])
    assert.equal(analyzeDiary(s).intent, '해소', s)
})

test('wishing for a better mood does not describe current joy', () => {
  assert.equal(analyzeDiary('우울해. 기분 좋아지고 싶어').emotion, '슬픔')
  assert.equal(analyzeDiary('우울하다. 기분이 좋아질까?').emotion, '슬픔')
  assert.equal(analyzeDiary('오늘 하루 최악이었어. 기분 좋게 마무리하고 싶어').emotion, '중립')
  assert.equal(analyzeDiary('기분이 좋아').emotion, '기쁨')
})

test('a generic day ending request refers to the preceding day', () => {
  const request = '하루를 완벽하게 마무리해주는 영화'
  assert.equal(analyzeDiary('오늘 너무 힘들었어. ' + request).intent, '미정')
  assert.equal(analyzeDiary('오늘 정말 행복했어. ' + request).intent, '이어가기')
})
