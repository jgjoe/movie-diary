export function explain({ m, card, score, direction, matches }, intent) {
  const tags = [direction ? intent : null, ...matches].filter(Boolean)
  return { ...card, score, reason: [...tags, m.evidence].join(' · ') }
}
