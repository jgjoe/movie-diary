// Plain helpers for the today screen's wording, kept out of JSX so the
// node:test suite can check them.

// The diary on the page differs from the one the shown result was read from.
export function isDiaryDirty(session, draft) {
  return Boolean(session && draft.trim() && draft.trim() !== session.diary.trim())
}

// One curator line above the result. With no films it never says it picked any.
export function curatorLine(result) {
  if (result.items.length > 0)
    return result.intentPhrase
      ? `일기를 읽고 ${result.intentPhrase}으로 골라 봤어요.`
      : '바라는 방향이 뚜렷하지 않아 고루 골랐어요.'
  return result.intentPhrase
    ? `일기를 읽고 ${result.intentPhrase}으로 찾아봤지만, 이번에는 추천을 잠시 멈췄어요.`
    : '일기를 읽었지만, 이번에는 상영작 추천을 잠시 멈췄어요.'
}
