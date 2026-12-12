import { negative, targets, axes } from './lexicon.js'

function detect(s) {
  const found = axes.filter((k) => targets[k].test(s))
  if (/싸우/.test(s) && !found.includes('갈등') && !found.includes('폭력'))
    found.push('폭력')
  return found
}

// Bare adverbials (N 없이) don't establish a film constraint on their own.
function hasUnknownObject(prefix, predicate) {
  if (/^(?:넘겼|쉬고|못 자|아니었으면)/.test(predicate)) return false
  if (/^(?:없|부담)/.test(predicate))
    return /(?:영화|장면|내용|소재|묘사|요소|장르|이야기|얘기|엔딩|결말)[이가은는도]?\s*$/.test(prefix)
  return /\S/.test(prefix)
}

export function extractAvoid(clauses) {
  const avoid = new Map(),
    positive = new Set(),
    uncertain_avoid = []
  let list = [],
    previous = []
  for (const c of clauses) {
    const { text, span } = c
    const uncertain = (reason, candidate_axes) =>
      uncertain_avoid.push({ reason, candidate_axes, span })
    const reference = previous
    previous = []
    if (c.stop) {
      list = []
      continue
    }
    // Saturation can imply avoidance, but does not establish it outright.
    if (c.request && c.target && !c.exclude && /질리|질렸|지겹|신물|충분|실컷\s*봤/.test(text)) {
      uncertain('ambiguous_scope', detect(text))
      list = []
      continue
    }
    if (c.target && !c.exclude) previous = detect(text)
    if (
      c.link === ',' &&
      c.target &&
      !c.exclude &&
      !/좋|원해|괜찮|보고 싶/.test(text)
    ) {
      list.push(...detect(text))
      continue
    }
    let pending = list.length
      ? list
      : /^(?:그건|그런|그거|그 장르|그건 좀|이건)|^(?:제외|빼고|싫)/.test(text)
        ? reference
        : []
    list = []
    if (!c.request && !(pending.length && c.exclude)) continue
    if (c.link === '대신') for (const k of detect(text)) avoid.set(k, span)
    if (/끝까지 잘되|해피\s*엔딩만/.test(text)) avoid.set('비극', span)
    // Consume each predicate once. Only unresolved list members carry forward.
    const predicates = new RegExp(
      negative.source + '|좋아|괜찮(?!아질)|보고 싶|원해',
      'g',
    )
    let start = 0
    for (const m of text.matchAll(predicates)) {
      if (m.index < start) continue
      const prefix = text.slice(start, m.index)
      // An adverb inside a description needn't end the target phrase.
      if (m[0] === '없이' && !detect(prefix).length && !hasUnknownObject(prefix, m[0]))
        continue

      const keys = [...new Set([...pending, ...detect(prefix)])]
      pending = []
      start = m.index + m[0].length
      if (!negative.test(m[0])) {
        for (const k of keys) positive.add(k)
        continue
      }
      const rest = text.slice(start).trimStart()
      if (
        /^(?:지(?:는)?\s*않|어서가\s*아니|(?:은|는|인|할|한|란)\s*(?:건|게|것은)\s*아[니닌냐]|하(?:지\s*(?:않|말)|진\s*않)|진\s*않|아[니닌냐])/.test(rest) ||
        /안\s*$/.test(prefix)
      ) {
        if (keys.length) uncertain('ambiguous_scope', keys)
      } else if (keys.length) {
        // A second, unclassified list member must not be silently discarded.
        const chunks = prefix.split(/이나|거나|하고 |와 |과 |(?<=기)나 /)
        const lastUnknown = !detect(prefix).length && /[가-힣]{2,}(?:은|는|도|만|을|를)?\s*$/.test(prefix) &&
          !/^(?:다|전부|모두|둘 다|그건|그거|그런 건|그 장르|이건|좀)\s*$/.test(prefix.trim())
        if (
          lastUnknown || (chunks.length > 1 &&
          chunks.some(
            (v) =>
              !detect(v).length &&
              /^(?:[가-힣]{2,}|.+\s+(?:장면|얘기|내용))[도은는]?$/.test(v.trim()),
          ))
        )
          uncertain('unmapped_target', [])
        for (const key of keys) avoid.set(key, span)
      } else if (/자극적|무거운|싸움/.test(prefix)) {
        uncertain(
          'ambiguous_target',
          /싸움/.test(prefix) ? ['폭력', '갈등'] : ['폭력', '공포', '비극'],
        )
      } else if (hasUnknownObject(prefix, m[0])) {
        uncertain('unmapped_target', [])
      }
    }
  }
  for (const key of positive)
    if (avoid.has(key)) {
      uncertain_avoid.push({
        reason: 'conflicting_request',
        candidate_axes: [key],
        span: avoid.get(key),
      })
      avoid.delete(key)
    }
  return { avoid: [...avoid.keys()].sort(), uncertain_avoid }
}
