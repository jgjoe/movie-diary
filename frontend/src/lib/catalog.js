import { FixtureMovieCatalog } from '../recommendation/catalog/FixtureMovieCatalog.js'
import { display, eligible } from '../recommendation/ranking/safetyFilter.js'
import catalogData from '../data/catalog.v2.json' with { type: 'json' }
import catalogV1 from '../data/catalog.v1.json' with { type: 'json' }

// The site runs on the 180-film v2 list. The 40-film v1 list stays importable
// so older fixtures and tests keep working with the same functions.
export { catalogData, catalogV1 }

export function toDisplayCard(m) {
  const card = display(m)
  if (!card) return null
  return {
    ...card,
    ...(m.year !== undefined && { year: m.year }),
    ...(m.director !== undefined && { director: m.director }),
    group: m.group,
    topics: [...m.topics],
    directions: [...m.directions],
    note: m.evidence,
  }
}

export function createBrowseIndex(data = catalogData, options) {
  const catalog = new FixtureMovieCatalog(data)
  const cards = catalog
    .discover()
    .filter((m) => eligible(m, options))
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
