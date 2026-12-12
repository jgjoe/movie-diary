import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import {
  analyzeDiary,
  toBenchFields,
} from '../frontend/src/recommendation/rules/analyzeDiary.js'

export function runRules({ id, diary }) {
  const analysis = analyzeDiary(diary)
  return { id, analysis, fields: toBenchFields(analysis) }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(JSON.parse(readFileSync(0, 'utf8')).map(runRules)))
}
