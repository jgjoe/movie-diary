import { wants, negative } from './lexicon.js'
export function extractIntent(clauses) {
  // A requested continuation takes priority over adjectives describing the mood.
  for (const [key, re] of Object.entries(wants))
    for (const c of clauses)
      if (c.request) {
        const match = c.text.match(re)
        if (
          match &&
          !/^(?:은|는)?\s*(?:건|게|것은)\s*아니/.test(c.text.slice(match.index + match[0].length)) &&
          !negative.test(
            c.text
              .slice(match.index + match[0].length)
              .split(/보고 싶(?!지)|[,.;]/)[0]
              .replace(/^(?:\s*(?:영화|건|것|거|걸|은|는|도|를|만|좀|이|가))*/, '')
              .slice(0, 6),
          )
        )
          return key
      }
  return '미정'
}
