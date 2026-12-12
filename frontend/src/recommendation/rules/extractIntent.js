import { wants, negative } from './lexicon.js'
export function extractIntent(clauses) {
  for (const c of clauses)
    if (c.request) {
      for (const [key, re] of Object.entries(wants)) {
        const match = c.text.match(re)
        if (
          match &&
          !negative.test(
            c.text
              .slice(match.index + match[0].length)
              .split(/영화|보고 싶/)[0]
              .slice(0, 5),
          )
        )
          return key
      }
    }
  return '미정'
}
