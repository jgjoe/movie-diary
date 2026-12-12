import { FixtureMovieCatalog } from '../catalog/FixtureMovieCatalog.js'
import { safetyFilter } from './safetyFilter.js'
import { rank } from './rank.js'
import { explain } from './explain.js'

export function recommend(analysis, data) {
  const catalog = new FixtureMovieCatalog(data)
  const { pool, applied_axes } = safetyFilter(catalog, analysis)
  const items = rank(pool, analysis).map((row) => explain(row, analysis.intent))
  const avoid_claim_status = analysis.uncertain_avoid.length
    ? 'unconfirmed'
    : !analysis.avoid.length
      ? 'none'
      : items.length
        ? 'honored'
        : 'unconfirmed'
  return { items, applied_axes, avoid_claim_status }
}
