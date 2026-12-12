import { negative, reluctance, targets, axes } from './lexicon.js'

function detect(s) {
  const found = axes.filter((k) => targets[k].test(s))
  // Dating and breaking up describes a relationship cycle, not a permanent loss.
  if (/(?:사귀|연애).{0,8}헤어/.test(s) && !targets.상실.test(s.replace(/헤어[지진질졌]/g, '')))
    return found.filter((k) => k !== '상실')
  return found
}

function unclearFight(s) {
  return /싸[우움운울웠]/.test(s) && !targets.폭력.test(s) && !targets.갈등.test(s)
}

// Keep the noun phrases until their shared predicate. Otherwise a recognized
// axis can mask a second member that didn't map to any axis.
function members(text) {
  // A comitative phrase belongs to the viewing clause, not the list
  // governed by the following exclusion predicate.
  const object = text.trim().replace(
    /^.*?(?:이랑|랑|와|과|하고)\s*(?:(?:같이|함께)\s*)?(?:볼\s*(?:거라(?:서)?|건데|예정이라(?:서)?)|보(?:려고|니까|기에|려니까|게\s*돼서)|봐(?:서|야\s*해서))\s+(?=\S)/,
    '',
  )
  const phrases = object.split(
    /(?:이나|와|과|(?<=기)나)\s+|(?:이랑|(?<!사)랑)\s*(?=\S)|(?<=거나)\s+|(?<=\S{2})하고\s+(?=\S{2,}(?:\s|$))|\s+(?:및|그리고|또는)\s+|(?<=도)\s+(?=.+도(?:\s|$))/,
  )
  return phrases.flatMap((phrase) => {
    const words = phrase.trim().split(/\s+/)
    // Split bare nouns only alongside a standalone target, not inside
    // a modifier + head ("슬픈 결말") or a narrative clause.
    const standalone = (w) => Object.values(targets).some((re) => {
      const m = w.match(re)
      return m?.index === 0 && /^(?:물|도|만|을|를)?$/.test(w.slice(m[0].length))
    })
    if (words.length > 1 && words.some(standalone) &&
        words.every((w, index) => /^[가-힣]{2,}$/.test(w) &&
          (index === words.length - 1 || !/[은는]$/.test(w)) &&
          !/(?:거나|에서|에선|처럼|으로|까지|만큼|게|고|로|의|에|이|가|할|던|진|픈|운|한)$/.test(w) &&
          !/^(?:영화|장면|이야기|얘기|내용|소재|결말|엔딩|연출|묘사|요소|장르|작품)[은는도만을를]?$/.test(w)))
      return words
    return [phrase]
  })
}

function objectPhrase(s) {
  return s.trim().replace(/(?:^|\s+)(?:둘 다|모두|전부|다|좀|정말|진짜)$/, '').trim()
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
      if (unclearFight(text)) uncertain('ambiguous_target', ['폭력', '갈등'])
      else uncertain('ambiguous_scope', detect(text))
      list = []
      continue
    }
    if (c.target && !c.exclude) previous = [text]
    if (
      c.link === ',' &&
      (c.target || /^[가-힣]{2,}(?:\s+(?:것|거|장면|영화))?$/.test(text)) &&
      !c.exclude &&
      !/좋|원해|괜찮|보고 싶/.test(text)
    ) {
      list.push(text)
      continue
    }
    let pending = list.length
      ? list
      : /^(?:그건|그런|그거|그 장르|그건 좀|이건)|^(?:제외|빼고|싫)/.test(text)
        ? reference
        : []
    list = []
    if (!c.request && !(pending.length && c.exclude)) continue
    if (c.link === '대신') {
      if (unclearFight(text)) uncertain('ambiguous_target', ['폭력', '갈등'])
      for (const k of detect(text)) avoid.set(k, span)
    }
    if (/끝까지 잘되|해피\s*엔딩만/.test(text)) avoid.set('비극', span)
    // Consume each predicate once. Only unresolved list members carry forward.
    const predicates = new RegExp(
      negative.source + (c.target ? '|' + reluctance.source : '') + '|좋아|괜찮(?!아질)|보고 싶|원해',
      'g',
    )
    let start = 0
    for (const m of text.matchAll(predicates)) {
      if (m.index < start) continue
      const prefix = text.slice(start, m.index)
      // An adverb inside a description needn't end the target phrase.
      if (m[0] === '없이' && !pending.length && !unclearFight(prefix) && !detect(prefix).length && !hasUnknownObject(prefix, m[0]))
        continue

      const parts = [...pending, prefix].map(objectPhrase).flatMap(members).map(objectPhrase)
        .filter((v) => v && !/^(?:그건|그런 건|그거|그 장르|이건)$/.test(v))
      const keys = [...new Set(parts.flatMap(detect))]
      pending = []
      start = m.index + m[0].length
      if (m[0].startsWith('좀') && !keys.length && !parts.some(unclearFight)) continue
      if (!negative.test(m[0]) && !m[0].startsWith('좀')) {
        for (const k of keys) positive.add(k)
        continue
      }
      const fight = parts.some(unclearFight)
      if (fight) uncertain('ambiguous_target', ['폭력', '갈등'])
      if (parts.length > 1 && parts.some((v) => !detect(v).length && !unclearFight(v)))
        uncertain('unmapped_target', [])
      const rest = text.slice(start).trimStart()
      if (
        /^(?:지(?:는)?\s*않|어서가\s*아니|(?:은|는|인|할|한|란)\s*(?:건|게|것은)\s*아[니닌냐]|하(?:지\s*(?:않|말)|진\s*않)|진\s*않|아[니닌냐])/.test(rest) ||
        /안\s*$/.test(prefix)
      ) {
        if (keys.length) uncertain('ambiguous_scope', keys)
      } else if (keys.length) {
        for (const key of keys) avoid.set(key, span)
      } else if (fight) {
        continue
      } else if (/자극적|무거운/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '공포', '비극'])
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
