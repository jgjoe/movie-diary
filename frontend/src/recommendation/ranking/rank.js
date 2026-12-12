import { preferencesFor, toneMatch } from '../rules/preferences.js'

export function rank(pool, analysis) {
  const { topic, intent } = analysis
  const preferences = preferencesFor(analysis)
  const known = intent !== '미정'
  const scored = pool
    .map(({ m, card }) => {
      const direction = known && m.directions.includes(intent)
      const matches = m.topics.filter((tag) =>
        topic.some((s) => s.normalize('NFC').includes(tag)),
      )
      const quality =
        (Number(card.poster !== 'placeholder') +
          Number(!!card.synopsis) +
          Number(!!card.ott)) /
        3
      const { demote, explicit, relevance } = toneMatch(preferences, m)
      const literal = matches.length / m.topics.length
      const affinity = preferences.requested.size
        ? 0.8 * relevance + 0.2 * literal
        : Math.max(literal, 0.5 * relevance)
      const score = (demote ? 0.1 : 1) *
        (55 * direction +
          35 * affinity +
          10 * quality) /
        (known ? 100 : 45)
      const tier = demote ? 3 : explicit ? 0 : matches.length || relevance ? 1 : 2
      return { m, card, score, direction, matches, tier }
    })
    .filter((row) => !known || row.direction)
  scored.sort((a, b) => b.score - a.score || (a.m.id < b.m.id ? -1 : 1))
  const result = [],
    groups = new Set()
  for (const tier of [0, 1, 2, 3]) {
    const batch = scored.filter((row) => row.tier === tier)
    while (batch.length && result.length < 3) {
      const index = batch.findIndex((row) => !groups.has(row.m.group))
      const [next] = batch.splice(Math.max(index, 0), 1)
      result.push(next)
      groups.add(next.m.group)
    }
    if (result.length === 3) break
  }
  return result
}
