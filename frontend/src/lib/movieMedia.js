// What a film card may show beyond its reviewed text: a TMDB poster and the
// Korean streaming offers. Adult-rated (18) films never get a poster image.
const POSTER = /^https:\/\/image\.tmdb\.org\/t\/p\/w\d{2,4}\/[\w-]+\.jpg$/

export function posterSrc(movie) {
  if (!movie || movie.rating === '18' || movie.rating == null) return null
  return typeof movie.poster === 'string' && POSTER.test(movie.poster) ? movie.poster : null
}

const names = (list) =>
  [...new Set((Array.isArray(list) ? list : []).filter((n) => typeof n === 'string' && n.trim()))]

// Subscription first; rental only when no subscription service has it.
export function ottOffer(ott) {
  const flatrate = names(ott?.flatrate)
  if (flatrate.length) return { kind: 'flatrate', label: '구독', names: flatrate }
  const rent = names(ott?.rent)
  if (rent.length) return { kind: 'rent', label: '대여', names: rent }
  return null
}

const JUSTWATCH = /^https:\/\/www\.themoviedb\.org\/movie\/\d+\/watch(?:\?[\w=&%.-]*)?$/

export function watchLink(movie) {
  return typeof movie?.justWatchLink === 'string' && JUSTWATCH.test(movie.justWatchLink)
    ? movie.justWatchLink
    : null
}

// Catalog card first, then whatever the recommendation or the TMDB lookup
// added. Empty values never erase a reviewed one.
export function mergeMovie(...parts) {
  const out = {}
  for (const part of parts) {
    if (!part) continue
    for (const [k, v] of Object.entries(part)) {
      if (v === null || v === undefined || v === '') continue
      if (k === 'poster' && v === 'placeholder' && out.poster) continue
      out[k] = v
    }
  }
  return out
}
