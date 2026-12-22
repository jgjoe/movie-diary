// Plain helpers for the today screen's wording, kept out of JSX so the
// node:test suite can check them.

// The diary on the page differs from the one the shown result was read from.
export function isDiaryDirty(session, draft) {
  return Boolean(session && draft.trim() && draft.trim() !== session.diary.trim())
}

const curator = {
  위로: '마음을 다독여 줄 영화를 골랐어요.',
  이어가기: '지금 기분을 이어 갈 영화를 골랐어요.',
  해소: '속이 시원해질 영화를 골랐어요.',
  기분전환: '기분을 바꿔 줄 영화를 골랐어요.',
}

// One curator line above the tickets. With no films there is no line at all:
// the notice below says why, once.
export function curatorLine(result) {
  if (!result?.items?.length) return null
  return curator[result.intent] ?? '여러 분위기의 영화를 골고루 골랐어요.'
}

export const LOADING_COPY = {
  submit: '일기를 읽고 어울리는 영화를 찾고 있어요…',
  correct: '고른 장면을 빼고 다시 찾고 있어요…',
  reroll: '다른 영화를 찾고 있어요…',
  rating: '관람등급 설정에 맞춰 다시 고르고 있어요…',
}

// Also shown when a reply was refused by the safety check, and when no film was
// left: it claims neither a failed connection nor a pick.
export const FALLBACK_NOTICE = 'AI 추천 대신 이 기기 안 목록을 살펴봤어요.'

const count = ['', '한', '두', '세']

// "이 일기에 맞는 영화는 이 세 편이 전부예요."
export function onlyThese(n) {
  return `이 일기에 맞는 영화는 이 ${count[n] ?? n} 편이 전부예요.`
}

export const ORDINALS = ['첫 번째', '두 번째', '세 번째']
