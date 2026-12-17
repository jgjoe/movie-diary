import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { runRules } from './run-rules.mjs'
import { recommend } from '../frontend/src/recommendation/ranking/recommend.js'
import { FixtureMovieCatalog } from '../frontend/src/recommendation/catalog/FixtureMovieCatalog.js'
import { eligible } from '../frontend/src/recommendation/ranking/safetyFilter.js'

export function parseOptions(extra = {}) {
  const { values } = parseArgs({
    options: {
      mode: { type: 'string', default: 'all_safe' },
      'include-adult': { type: 'boolean', default: false },
      ...extra,
    },
  })
  if (!['all_safe', 'option1'].includes(values.mode)) throw new Error('invalid mode')
  return { values, options: { mode: values.mode, includeAdultRated: values['include-adult'] } }
}

export function run({ id, diary, catalog, options }) {
  const { analysis } = runRules({ id, diary })
  return { id, analysis, recommendation: recommend(analysis, catalog, options) }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, options } = parseOptions({ inspect: { type: 'boolean' } })
  const { rows, catalog } = JSON.parse(readFileSync(0, 'utf8'))
  if (values.inspect) {
    const movies = new FixtureMovieCatalog(catalog).discover()
    console.log(
      JSON.stringify({
        movies,
        pool: movies
          .filter((m) => eligible(m, options))
          .filter((m) => m.display_safety.title === 'safe'),
      }),
    )
  } else
    console.log(JSON.stringify(rows.map((row) => run({ ...row, catalog, options }))))
}
