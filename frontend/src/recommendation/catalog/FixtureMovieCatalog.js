import { MovieCatalog } from './MovieCatalog.js'
import schema from '../contracts/movie.schema.json' with { type: 'json' }

// Only the keywords used by movie.schema.json.
function valid(value, rule) {
  if (rule.enum) return rule.enum.includes(value)
  if ('const' in rule) return value === rule.const
  if (rule.type === 'integer')
    return Number.isInteger(value) &&
      value >= (rule.minimum ?? -Infinity) && value <= (rule.maximum ?? Infinity)
  if (rule.type === 'array')
    return (
      Array.isArray(value) &&
      value.length >= rule.minItems &&
      new Set(value).size === value.length &&
      value.every((v) => valid(v, rule.items))
    )
  if (rule.type === 'object')
    return (
      value !== null &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      rule.required.every((key) => Object.hasOwn(value, key) && value[key] !== undefined) &&
      Object.entries(rule.properties).every(([key, field]) =>
        !Object.hasOwn(value, key) || value[key] === undefined || valid(value[key], field),
      )
    )
  return (
    typeof value === rule.type && (rule.type !== 'string' || !!value.trim())
  )
}
export class FixtureMovieCatalog extends MovieCatalog {
  #movies
  constructor(input) {
    super()
    const data = typeof input === 'string' ? JSON.parse(input) : input
    if (
      typeof data?.evaluation_eligible !== 'boolean' ||
      !Array.isArray(data.movies)
    )
      throw new TypeError('catalog')
    const seen = new Set(),
      duplicates = new Set()
    for (const m of data.movies) {
      if (seen.has(m?.id)) duplicates.add(m?.id)
      seen.add(m?.id)
    }
    this.#movies = data.movies.filter(
      (m) => valid(m, schema) && !duplicates.has(m.id),
    )
  }
  discover() {
    return structuredClone(this.#movies)
  }
  getAvailability(id) {
    const m = this.getDetails(id)
    return m?.display_safety.ott === 'safe' &&
      typeof m.ott === 'string' &&
      /^https:\/\//.test(m.ott)
      ? m.ott
      : null
  }
}
