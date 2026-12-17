// The six exclusion axes stay as engine keys; people see these words instead.
export const AXIS_LABELS = {
  폭력: '폭력',
  공포: '무서운 장면',
  상실: '누군가 떠나는 이야기',
  비극: '슬픈 결말',
  로맨스: '연애',
  갈등: '다투는 장면',
}

export function axisLabel(key) {
  return Object.hasOwn(AXIS_LABELS, key) ? AXIS_LABELS[key] : String(key)
}

// '무서운 장면·연애' for a list of axis keys, or '' when there is none.
export function axisPhrase(keys) {
  return (Array.isArray(keys) ? keys : []).map(axisLabel).join('·')
}

// Picks 은/는, 을/를 or 으로/로 by the final syllable of the word.
export function josa(word, pair) {
  const last = String(word).trim().at(-1) ?? ''
  const code = last.charCodeAt(0) - 0xac00
  const batchim = code >= 0 && code <= 11171 ? code % 28 : 0
  const [withFinal, without] = pair.split('/')
  if (pair === '으로/로') return word + (batchim && batchim !== 8 ? withFinal : without)
  return word + (batchim ? withFinal : without)
}
