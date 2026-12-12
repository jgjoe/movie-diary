import { FixtureMovieCatalog } from '../recommendation/catalog/FixtureMovieCatalog.js'
import { eligible } from '../recommendation/ranking/safetyFilter.js'
import catalogData from '../data/catalog.v1.json' with { type: 'json' }

export { catalogData }

// Mirrors the display rules in safetyFilter: a field leaves the catalog only
// when its display_safety entry is 'safe' and the value has the expected shape.
export function toDisplayCard(m) {
  const d = m?.display_safety
  if (!d || d.title !== 'safe') return null
  const poster =
    d.poster === 'safe' &&
    /^[a-f0-9]{64}$/.test(m.poster_sha256) &&
    m.poster === 'posters/' + m.poster_sha256 + '.webp'
      ? m.poster
      : 'placeholder'
  const synopsis =
    d.synopsis === 'safe' && typeof m.synopsis === 'string' && m.synopsis.trim()
      ? m.synopsis
      : null
  const ott =
    d.ott === 'safe' && typeof m.ott === 'string' && /^https:\/\/[^\s]+$/.test(m.ott)
      ? m.ott
      : null
  return {
    id: m.id,
    title: m.title,
    group: m.group,
    topics: [...m.topics],
    directions: [...m.directions],
    note: m.evidence,
    rating: m.kr_rating.value === 'ALL' && m.kr_rating.verified ? 'ALL' : null,
    poster,
    synopsis,
    ott,
  }
}

export function createBrowseIndex(data = catalogData) {
  const catalog = new FixtureMovieCatalog(data)
  const cards = catalog
    .discover()
    .filter(eligible)
    .map(toDisplayCard)
    .filter(Boolean)
  const byId = new Map(cards.map((c) => [c.id, c]))
  return {
    cards,
    get: (id) => byId.get(id) ?? null,
    search(query) {
      const q = String(query ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
      if (!q) return cards
      const compact = q.replace(/\s/g, '')
      return cards.filter(
        (c) =>
          c.title.replace(/\s/g, '').includes(compact) ||
          c.topics.some(
            (t) => t.includes(compact) || (t.length > 1 && compact.includes(t)),
          ),
      )
    },
  }
}
