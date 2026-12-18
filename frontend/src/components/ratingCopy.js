import { adultPrefFailure } from './appCopy.js'

// Korean theatrical ratings as the site shows them, and the one browser-only
// preference that widens the list to adult-rated (청소년관람불가) films.

export const RATINGS = {
  ALL: { mark: '전체', label: '전체관람가', filter: '전체관람가' },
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

export function adultPrefFailureMessage(on, app = false) {
  return adultPrefFailure(on, app)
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
