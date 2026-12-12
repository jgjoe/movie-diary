export function rank(pool, { topic, intent }) {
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
      const score =
        (55 * direction +
          (35 * matches.length) / m.topics.length +
          10 * quality) /
        (known ? 100 : 45)
      return { m, card, score, direction, matches }
    })
    .filter((row) => !known || row.direction)
  scored.sort((a, b) => b.score - a.score || (a.m.id < b.m.id ? -1 : 1))
  const result = [],
    groups = new Set()
  for (const matched of [true, false]) {
    const batch = scored.filter((row) => !!row.matches.length === matched)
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
