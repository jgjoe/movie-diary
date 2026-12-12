import { wants, negative } from './lexicon.js'
export function extractIntent(clauses) {
  // Prefer explicit viewing requests over mood cues in adjacent narration.
  const requests = clauses.filter((c) => c.request)
    .sort((a, b) => Number(b.explicit) - Number(a.explicit))
  for (const c of requests)
    for (const [key, re] of Object.entries(wants)) {
      if (key === '이어가기' &&
          /(?:계속|쭉).{0,8}(?:가라앉|안\s*좋|무겁|힘들)|(?:우울|불안|괴로).{0,15}이어져서|(?:힘든|지친|우울한|엉망인|속상한|괴로운|안\s*좋은|좋지\s*않은)\s*하루/.test(c.text))
        continue
      const match = c.text.match(re)
      if (key === '이어가기' && match?.[0].endsWith('마무리') &&
          /^(?:오늘\s*)?하루[를는도]?\s*/.test(c.text)) {
        const previous = clauses[clauses.indexOf(c) - 1]
        if (previous && !previous.request &&
            /(?:오늘|하루).{0,12}(?:힘들었|지쳤|우울했|엉망이었|속상했|괴로웠|안\s*좋았|좋지\s*않았)/.test(previous.text))
          continue
      }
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
