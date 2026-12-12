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
