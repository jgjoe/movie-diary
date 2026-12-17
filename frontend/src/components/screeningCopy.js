// Plain helpers for the today screen's wording, kept out of JSX so the
// node:test suite can check them.

// The diary on the page differs from the one the shown result was read from.
export function isDiaryDirty(session, draft) {
  return Boolean(session && draft.trim() && draft.trim() !== session.diary.trim())
}

const curator = {
  위로: '일기를 읽고, 마음을 다독여 줄 영화를 골랐어요.',
  이어가기: '일기를 읽고, 지금 기분을 이어 갈 영화를 골랐어요.',
  해소: '일기를 읽고, 속이 시원해질 영화를 골랐어요.',
  기분전환: '일기를 읽고, 기분을 바꿔 줄 영화를 골랐어요.',
}

// One curator line above the tickets. With no films there is no line at all:
// the notice below says why, once.
export function curatorLine(result) {
  if (!result?.items?.length) return null
  return curator[result.intent] ?? '일기를 읽고, 여러 분위기의 영화를 골고루 골랐어요.'
}

export const LOADING_COPY = {
  submit: '일기를 읽고 어울리는 영화를 찾고 있어요…',
  correct: '고른 장면을 빼고 다시 찾고 있어요…',
  reroll: '다른 영화를 찾고 있어요…',
  rating: '관람등급 설정에 맞춰 다시 고르고 있어요…',
}

export const FALLBACK_NOTICE = 'AI 연결이 잠시 바빠서 이 브라우저 안 목록으로 골랐어요.'

const count = ['', '한', '두', '세']

// "이 일기에 맞는 영화는 이 세 편이 전부예요."
export function onlyThese(n) {
  return `이 일기에 맞는 영화는 이 ${count[n] ?? n} 편이 전부예요.`
}

export const ORDINALS = ['첫 번째', '두 번째', '세 번째']

// One line under the diary page. Only online builds send the diary anywhere.
export const PRIVACY_NOTE = {
  online:
    '일기는 이 브라우저에만 저장돼요. 추천할 때만 AI가 읽고 저장하지 않아요. 이름·연락처 같은 개인정보는 적지 말아 주세요.',
  local: '일기는 이 브라우저에만 저장되고, 추천도 이 브라우저 안에서 골라요.',
}
