import { genre, negative, reluctance, targets, axes } from './lexicon.js'

// Only the specific predicate that produced this flag may be rescued online.
const idioms = new WeakSet()
export const isKnownIdiom = flag => idioms.has(flag)

function detect(s) {
  const found = axes.filter((k) => targets[k].test(s))
  // Dating and breaking up describes a relationship cycle, not a permanent loss.
  if (/(?:사귀|연애).{0,8}헤어/.test(s) && !targets.상실.test(s.replace(/헤어[지진질졌]/g, '')))
    return found.filter((k) => k !== '상실')
  return found
}

// Uncertainty about what to watch is independent of a settled exclusion.
function doubtsExclusion(clause, response) {
  const question = clause + ' ' + response
  if (!/모르겠/.test(question) || /뭐|뭘|무엇|어떤|어느/.test(question)) return false
  return /그(?:게|건|거)|괜찮을지|볼\s*수\s*있을지|봐도\s*될지|(?:뺄|피할|볼)지/.test(question) ||
    /(?:피하고|빼고)\s*싶$/.test(clause.trim())
}

// Korean past forms include contractions such as 갔 and 났. In the
// precomposed Hangul block, final ㅆ has index 20 among 28 codas.
function pastCondition(rest) {
  for (const m of rest.matchAll(/[가-힣](?=을\s*(?:텐데|걸|것|거|터)|겠)/g)) {
    if ((m[0].charCodeAt(0) - 0xac00) % 28 === 20) return true
  }
  return false
}

function viewingPredicate(predicate, object, rest) {
  if (predicate === '빼면' && !detect(object).length && /(?:하루|하루였다|날이었다|일상이었다)\s*$/.test(rest)) return false
  if (!/^(?:만\s*아니면|넣지\s*[마말]|안\s*넣어)/.test(predicate)) return true
  if (predicate.startsWith('만') && pastCondition(rest)) return false
  return detect(object).length > 0 || unclearFight(object) ||
    genre.test(object) || /영화|장면|소재|영상|내용|장르|연출|이야기|얘기|결말|엔딩|(?:^|\s)(?:거|건|것)[은는만도을를]?$/.test(object.trim())
}

function unclearFight(s) {
  return /싸[우움운울웠]/.test(s) && !targets.폭력.test(s) && !targets.갈등.test(s)
}

// Keep the noun phrases until their shared predicate. Otherwise a recognized
// axis can mask a second member that didn't map to any axis.
function members(text) {
  // A comitative phrase belongs to the viewing clause, not the list
  // governed by the following exclusion predicate.
  const object = text.trim().replace(/^(?:오늘|내일)?\s*(?:밤|저녁|아침|점심)엔\s+/, '').replace(
    /^.*?(?:이랑|랑|와|과|하고)\s*(?:(?:같이|함께)\s*)?(?:볼\s*(?:거라(?:서)?|건데|예정이라(?:서)?)|보(?:려고|니까|기에|려니까|게\s*돼서)|봐(?:서|야\s*해서))\s+(?=\S)/,
    '',
  )
  const phrases = object.split(
    /(?:이나|와|과|(?<=기)나)\s+|(?:이랑|(?<!사)랑)(?!\s*영영\s*헤어)\s*(?=\S)|(?<!아무거나)(?<=거나)\s+|(?<=\S{2})(?<!모욕|배신)하고\s+(?=\S{2,}(?:\s|$))|\s+(?:및|그리고|또는)\s+|(?<=도)\s+(?=.+도(?:\s|$))/,
  )
  return phrases.flatMap((phrase) => {
    const words = phrase.trim().split(/\s+/)
    // Split bare nouns only alongside a standalone target, not inside
    // a modifier + head ("슬픈 결말") or a narrative clause.
    const standalone = (w) => Object.values(targets).some((re) => {
      const m = w.match(re)
      return m?.index === 0 && /^(?:물|도|만|을|를)?$/.test(w.slice(m[0].length))
    })
    if (words.length > 1 && !/^(?:학교|직장|사내|회사|가정|교내)\s/.test(phrase.trim()) &&
        words.some(standalone) &&
        words.every((w, index) => /^[가-힣]{2,}$/.test(w) &&
          (index === words.length - 1 || !/[은는]$/.test(w)) &&
          !/(?:거나|에서|에선|처럼|으로|까지|만큼|게|고|로|의|에|이|가|할|던|진|픈|운|한)$/.test(w) &&
          !/^(?:영화|장면|이야기|얘기|내용|소재|결말|엔딩|연출|묘사|요소|장르|작품)[은는도만을를]?$/.test(w)))
      return words
    return [phrase]
  })
}

function ambiguousParting(s) {
  return /이별/.test(s) && !/가족|친구|부모|반려|동물|사별|죽|영원|영영/.test(s) &&
    !targets.로맨스.test(s)
}

function objectPhrase(s) {
  return s.trim().replace(/(?:^|\s+)(?:둘 다|모두|전부|다|좀|정말|진짜)$/, '').trim()
}

// Bare adverbials (N 없이) don't establish a film constraint on their own.
function hasUnknownObject(prefix, predicate) {
  if (predicate === '싫' && /(?:공부|출근|일)\s*하기\s*$|(?:회사|학교)\s*가기\s*$/.test(prefix)) return false
  if (predicate === '말고' && /(?:거창한|대단한)\s*(?:거|것)\s*$/.test(prefix)) return false
  if (predicate.startsWith('별로') &&
      /(?:기분|컨디션|날씨|하루|마음|몸|상태|일진)(?:이|가|도|은|는)?(?:\s+(?:되게|너무|정말|진짜|좀|많이|엄청|완전|아주|썩|그닥|별|별로))*\s*$/.test(prefix))
    return false
  if (/지\s*$/.test(prefix) && predicate === '말고' && /기분|마음|감정/.test(prefix))
    return false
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
  let reservedUntil = -1
  for (const [index, c] of clauses.entries()) {
    const { text, span } = c
    const uncertain = (reason, candidate_axes) =>
      uncertain_avoid.push({ reason, candidate_axes, span })
    const reference = previous
    previous = []
    if (c.stop) {
      list = []
      continue
    }
    if (index === reservedUntil) continue
    const next = clauses[index + 1]
    const tail = next && !next.stop ? next.text : ''
    const allowed = /(?:보고|풀고)\s*싶$|괜찮|잘\s*보|좋$|좋아|좋긴/.test(text)
    const hesitant = /^(?:지만|는데|은데|한데|,)$/.test(c.link) &&
      /(?:건|은|는|까지)\s*좀\s*(?:그렇|그래|애매)/.test(tail)
    const reserved = hesitant || /(?:쪽|느낌|부분|그런\s*건|건)[은는]?\s*좀(?:\s*그래)?$|어디까지.{0,16}모르/.test(tail)
    if (allowed && reserved && !c.exclude && !negative.test(tail)) {
      const specific = detect(tail)
      const keys = specific.length ? specific : detect(text)
      if (!keys.length && /액션|과격|범죄/.test(text)) keys.push('폭력')
      if (/무겁|어두[운워]|암울/.test(tail) && !keys.includes('비극')) keys.push('비극')
      if (!keys.length && /스릴러/.test(text)) keys.push('공포')
      if (keys.length) {
        uncertain_avoid.push({
          reason: 'ambiguous_scope', candidate_axes: keys, span: [span[0], next.span[1]],
        })
        list = []
        reservedUntil = index + 1
        continue
      }
    }
    // Saturation can imply avoidance, but does not establish it outright.
    if (c.request && c.target && !c.exclude && /질리|질렸|지겹|신물|충분|실컷\s*봤/.test(text)) {
      if (unclearFight(text)) uncertain('ambiguous_target', ['폭력', '갈등'])
      else uncertain('ambiguous_scope', detect(text))
      list = []
      continue
    }
    if (c.target && !c.exclude && /보고\s*싶$|끌리$/.test(text) &&
        /^(?:지만|는데|은데|한데)$/.test(c.link) && !next?.target &&
        /(?:보면|봤다간).{0,16}(?:후회|생각날|떠오를|힘들|괴로울).{0,8}(?:같|까)/.test(tail)) {
      const keys = detect(text)
      if (keys.length) {
        uncertain_avoid.push({
          reason: 'conflicting_request', candidate_axes: keys, span: [span[0], next.span[1]],
        })
        continue
      }
    }
    if (c.target && /참고가\s*될|웃기긴|좋긴|보고\s*싶기도/.test(text))
      for (const key of detect(text)) positive.add(key)
    if (c.target && !c.exclude && /(?:보고\s*싶|좋)기도/.test(text) &&
        /모르/.test(text + tail) && !negative.test(tail)) {
      const keys = detect(text)
      if (keys.length) uncertain('conflicting_request', keys)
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
      : /^(?:그건|그런|그거|그 장르|그건 좀|이건)|^(?:(?:근데|또|그래도)\s*)?(?:제외|빼고|싫|피하고|보기\s*싫)/.test(text)
        ? reference
        : []
    list = []
    if (!c.request && !(pending.length && c.exclude)) continue
    if (c.link === '대신' && !c.exclude) {
      if (ambiguousParting(text)) {
        uncertain('ambiguous_target', ['상실', '로맨스'])
        continue
      }
      if (unclearFight(text)) uncertain('ambiguous_target', ['폭력', '갈등'])
      for (const k of detect(text)) avoid.set(k, span)
    }
    if (/끝까지 잘되|해피\s*엔딩만/.test(text)) avoid.set('비극', span)
    // Consume each predicate once. Only unresolved list members carry forward.
    const predicates = new RegExp(
      negative.source + (c.target ? '|' + reluctance.source : '') + '|(?<positive>좋아|괜찮(?!아질)|보고 싶|원해)',
      'g',
    )
    let start = 0
    for (const m of text.matchAll(predicates)) {
      if (m.index < start) continue
      const prefix = text.slice(start, m.index)
      if (!viewingPredicate(m[0], [...pending, prefix].join(' '), text.slice(m.index + m[0].length)))
        continue
      // An adverb inside a description needn't end the target phrase.
      if (m[0] === '없이' && !pending.length && !unclearFight(prefix) && !detect(prefix).length && !hasUnknownObject(prefix, m[0]))
        continue

      if (start && /^(?:으니까|니까|어서|아서)\s*$/.test(prefix) && /제외|빼/.test(m[0])) {
        start = m.index + m[0].length
        continue
      }
      const parts = [...pending, prefix].map(objectPhrase).flatMap(members).map(objectPhrase)
        .filter((v) => v && !/^(?:그건|그런 건|그거|그 장르|이건)$/.test(v))
      const parting = parts.some(ambiguousParting)
      const keys = [...new Set(parts.flatMap((part) =>
        detect(ambiguousParting(part) ? part.replace(/이별/g, '') : part),
      ))]
      if (!keys.length && /^(?:싫|피하|제외|빼)/.test(m[0]) &&
          /(?:보고\s*싶|좋)기도/.test(text.slice(0, m.index)))
        keys.push(...detect(text.slice(0, m.index)))
      pending = []
      start = m.index + m[0].length
      if (m[0].startsWith('좀') && !parting && !keys.length && !parts.some(unclearFight)) continue
      if (m.groups.positive) {
        for (const k of keys) positive.add(k)
        continue
      }
      if (parting) uncertain('ambiguous_target', ['상실', '로맨스'])
      const fight = parts.some(unclearFight)
      if (fight) uncertain('ambiguous_target', ['폭력', '갈등'])
      if ((keys.length || fight || parting) && parts.length > 1 && parts.some((v) => !detect(v).length && !unclearFight(v)))
        uncertain('unmapped_target', [])
      const rest = text.slice(start).trimStart()
      if (
        /^(?:지(?:는)?\s*않|어서가\s*아니|(?:은|는|인|할|한|란)\s*(?:건|게|것은)\s*아[니닌냐]|하(?:지\s*(?:않|말)|진\s*않)|진\s*않|아[니닌냐])/.test(rest) ||
        /안\s*$/.test(prefix)
      ) {
        if (keys.length) uncertain('ambiguous_scope', keys)
      } else if (keys.length) {
        // An implicit subject may cross a contrast connective. A new
        // explicit target must not transfer hesitation to another axis.
        const contrast = /^(?:지만|는데|은데|한데|,)$/.test(c.link)
        const sameTarget = next?.target && detect(tail).some((key) => keys.includes(key))
        const response = contrast && (!next?.target || sameTarget) ? tail : ''
        const conflicted =
          /끌리면서도|끌리기도/.test(prefix) ||
          /그래야.{0,12}(?:울|풀|웃|될)|보고\s*싶기도|참고가\s*될|웃기긴/.test(response) ||
          /(?:싫|싶|좋)기도/.test(text.slice(m.index)) ||
          doubtsExclusion(text.slice(m.index), response)
        for (const key of keys) {
          avoid.set(key, span)
          if (conflicted) positive.add(key)
        }
      } else if (fight || parting) {
        continue
      } else if (/험악/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '갈등'])
      } else if (/슬픈\s*(?:영화|이야기|얘기|내용|작품)/.test(prefix)) {
        uncertain('ambiguous_target', ['비극', '상실'])
      } else if (/^(?:저녁|점심|아침|끼니|식사)(?:도|를|을|은|는)?\s*$/.test(prefix) && /^거르/.test(m[0])) {
        continue
      } else if (/전쟁/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '상실'])
      } else if (/납치|사건\s*사고/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '공포'])
      } else if (/보기\s*불편/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '공포', '갈등'])
      } else if (/자극적|무거운/.test(prefix)) {
        uncertain('ambiguous_target', ['폭력', '공포', '비극'])
      } else if (hasUnknownObject(prefix, m[0])) {
        uncertain('unmapped_target', [])
        if (parts.length === 1 && m[0] === '빼고' && /(?:^|\s)(?:눈물\s*쏙|힘)\s*$/.test(prefix))
          idioms.add(uncertain_avoid.at(-1))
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
