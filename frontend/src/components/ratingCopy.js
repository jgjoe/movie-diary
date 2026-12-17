// Korean theatrical ratings as the site shows them, and the one device-only
// preference that widens the list to adult-rated (청소년관람불가) films.

export const RATINGS = {
  ALL: { mark: '전체', label: '전체관람가', filter: '전체' },
  12: { mark: '12', label: '12세이상관람가', filter: '12세' },
  15: { mark: '15', label: '15세이상관람가', filter: '15세' },
  18: { mark: '청불', label: '청소년관람불가', filter: '청불' },
}

export const RATING_ORDER = ['ALL', '12', '15', '18']

export function ratingInfo(rating) {
  return Object.hasOwn(RATINGS, rating) ? RATINGS[rating] : null
}

export const ADULT_PREF_KEY = 'today-cinema:include-adult-rated'

// Off unless the device explicitly stored '1'; a blocked or broken
// storage never turns adult titles on.
export function loadAdultPref(storage) {
  try {
    return storage?.getItem(ADULT_PREF_KEY) === '1'
  } catch {
    return false
  }
}

export function adultPrefFailureMessage(on) {
  return on
    ? '설정을 기기에 저장하지 못해 이번 화면에서만 적용해요.'
    : '브라우저 저장소에 접근할 수 없어 끄기 설정을 저장하지 못했어요. 새로고침하면 이전 설정이 남을 수 있어요.'
}

export function saveAdultPref(storage, on) {
  try {
    if (!storage) return false
    if (on) storage.setItem(ADULT_PREF_KEY, '1')
    else storage.removeItem(ADULT_PREF_KEY)
    return true
  } catch {
    return false
  }
}
