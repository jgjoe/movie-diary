import { genre, wants, negative, reluctance, targets } from './lexicon.js'

export function requestScope(parts) {
  const clauses = parts.map((part) => {
    const s = part.text
    const event =
      /(?:회사|학교|직장|집|현실)에서|(?:회사|학교|집|직장|현실)에선|오늘 있었|어제.*(?:했다|났다|었어)|라고 (?:말|했)|더라|싫었|별로였|한테|때문에/.test(
        s,
      )
    const explicit =
      /넷플|[Oo][Tt][Tt]|티빙|왓챠|디즈니|틀고|보고\s*잘까|정치극|코미디|(?:웃긴|따뜻한|통쾌한|잔잔한|포근한)\s*(?:거|걸|것|걸로)|힐링|기분\s*전환|영화|영상|보고 싶|보며|보면서|틀고 싶|틀어|걸로|이야기|얘기|장면|내용|추천|고를|볼래|보겠|보고 자|계속\s*가자|좋겠|울고 싶|웃고 싶|싶다(?!가)|싶네|싶음|땡긴|당긴|이어졌/.test(
        s,
      )
    const viewing = /켰$/.test(s) && part.link === '는데'
    const target =
      Object.values(targets).some((p) => p.test(s)) || /싸[우움운울웠]/.test(s)
    const exclude = negative.test(s) || (target && reluctance.test(s))
    const stop = part.quoted || (event && !/영화|장면|추천|정치극|(?:당하는|받는|나오는|하는)\s*내용/.test(s))
    const request =
      !stop &&
      (explicit || viewing ||
        (target && /끌리|괜찮|좋|잘\s*보|참고가|웃기긴|보고\s*싶/.test(s)) ||
        /그대로|엉엉\s*울|펑펑\s*울/.test(s) ||
        (exclude && (target || genre.test(s) || /제외|빼줘|금지|그건|그런 건/.test(s))))
    return { ...part, event, exclude, request, stop, target, explicit: explicit || /싶어/.test(s) }
  })
  return clauses.map((c, i) => {
    const adjacent =
      !c.stop && [clauses[i - 1], clauses[i + 1]].some((n) => n?.request)
    return {
      ...c,
      request:
        c.request ||
        (adjacent &&
          (c.exclude || c.target || Object.values(wants).some((re) => re.test(c.text)) || /싶|웃는|풀릴|기분.*더|위로/.test(c.text))),
    }
  })
}
