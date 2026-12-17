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

// Off unless the device explicitly stored 'true'; a blocked or broken
// storage never turns adult titles on.
export function loadAdultPref(storage) {
  try {
    return storage?.getItem(ADULT_PREF_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveAdultPref(storage, on) {
  try {
    if (!storage || typeof storage.setItem !== 'function') return false
    storage.setItem(ADULT_PREF_KEY, on ? 'true' : 'false')
    return true
  } catch {
    return false
  }
}
