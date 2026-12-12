import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { runRules } from './run-rules.mjs'
import { recommend } from '../frontend/src/recommendation/ranking/recommend.js'
import { FixtureMovieCatalog } from '../frontend/src/recommendation/catalog/FixtureMovieCatalog.js'
import { eligible } from '../frontend/src/recommendation/ranking/safetyFilter.js'

export function run({ id, diary, catalog }) {
  const { analysis } = runRules({ id, diary })
  return { id, analysis, recommendation: recommend(analysis, catalog) }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { rows, catalog } = JSON.parse(readFileSync(0, 'utf8'))
  if (process.argv.includes('--inspect')) {
    const movies = new FixtureMovieCatalog(catalog).discover()
    console.log(
      JSON.stringify({
        movies,
        pool: movies
          .filter(eligible)
          .filter((m) => m.display_safety.title === 'safe'),
      }),
    )
  } else
    console.log(JSON.stringify(rows.map((row) => run({ ...row, catalog }))))
}
