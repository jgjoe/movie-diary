import { negative, targets, axes } from './lexicon.js'

function detect(s) {
  const found = axes.filter((k) => targets[k].test(s))
  if (/싸우/.test(s) && !found.includes('갈등') && !found.includes('폭력'))
    found.push('폭력')
  return found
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
    if (c.target && !c.exclude) previous = detect(text)
    if (
      c.link === ',' &&
      c.target &&
      !/충분/.test(text) &&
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
    if (!c.request) continue
    if (c.link === '대신') for (const k of detect(text)) avoid.set(k, span)
    if (
      /이미.*충분|현실에서.*충분/.test(text) &&
      /상상|겪|봤/.test(text) &&
      c.link === ','
    ) {
      for (const k of detect(text)) avoid.set(k, span)
      continue
    }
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
      if (m[0] === '없이' && /구석|희망|여지/.test(prefix)) continue
      const keys = [...new Set([...pending, ...detect(prefix)])]
      pending = []
      start = m.index + m[0].length
      if (!negative.test(m[0])) {
        for (const k of keys) positive.add(k)
        continue
      }
      const rest = text.slice(start)
      if (
        /^(?:지(?:는)? 않|어서가 아니|은 (?:건|게) 아(?:니|닌)|하지 (?:않|말)|진 않|는 건 아니)/.test(
          rest,
        ) ||
        /안 $/.test(prefix)
      ) {
        if (keys.length) uncertain('ambiguous_scope', keys)
      } else if (keys.length) {
        // A second, unclassified list member must not be silently discarded.
        const chunks = prefix.split(/이나|거나|하고 |와 |과 /)
        if (
          chunks.length > 1 &&
          chunks.some(
            (v) =>
              !detect(v).length &&
              /^[가-힣]{2,}(?:도|은|는)?\s*$/.test(v.trim()),
          )
        )
          uncertain('unmapped_target', [])
        for (const key of keys) avoid.set(key, span)
      } else if (/잔인|자극적|무거운|싸움/.test(prefix)) {
        uncertain(
          'ambiguous_target',
          /싸움/.test(prefix) ? ['폭력', '갈등'] : ['폭력', '공포', '비극'],
        )
      } else if (
        !/어이$|관계$|별일|말$|실수|통화|전화|사람도|걱정|부담|사고|아무|문제|생각|탈 |상관|무리|거침|덮어두지|망설임|말도 안 되는/.test(
          prefix,
        ) &&
        /제외|빼|금지|사양|피하|말고|싫|못 보|안 볼|보고 싶지|건너뛰|없(?:는|이)/.test(
          m[0],
        )
      )
        uncertain('unmapped_target', [])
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
