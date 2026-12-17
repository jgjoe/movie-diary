import { negative } from './lexicon.js'

// Input cues and corresponding reviewed movie descriptors.
const upbeat = /신나|신난|들뜬|경쾌|텐션|밝은|즐거|기분\s*좋게\s*(?:만드|만들|해주|해\s*주)|기분[이가]?\s*(?:좋아[지질져]|나아[지질져]|풀[리릴려])|기분[이가]?\s*(?!안\s*)좋(?!지)/
const commonTones = [
  [/웃|코미디|유쾌|개그/, /웃음|웃기|코미디|유머|개그|소동/, /유쾌|재미있/],
  [/로맨스|멜로|설[레렘]|연애|사랑/, /로맨스|멜로|설렘|첫사랑|연인|(?:^|\s)사랑(?:\s|$)/],
  [/눈물|울[고어면기릴게]|울\s*수|슬픈|먹먹|펑펑|엉엉/, /눈물|이별|그리움|작별|슬픔|감동|울림|감정/, /마음을\s*열|아름다운\s*(?:노래|음악)/],
  [/모험|어드벤처/, /모험|탐험|마법|탐색/],
  [/잔잔|고요|조용|차분|편안|진정|마음.{0,4}(?:놓|편해)/, /잔잔|고요|조용|차분|쉼|쉬게|느리|평온/],
  [/음악|노래|공연|연주|콘서트/, /음악|노래|공연|연주|콘서트|클래식/],
  [/가족|부모|엄마|아빠/, /가족|부모|엄마|아빠|모성/],
  [/친구|우정/, /우정|친구/],
  [/성장|도전|꿈을/, /성장|도전|꿈/],
  [/따뜻|포근|다정|토닥|다독|위로/, /다정|포근|따뜻|친절|돌봄|환대/],
  [upbeat, /신나|신난|유쾌|즐거|축제|힘찬|화려한|재미있/],
]

// Keep the original action vocabulary for the all_safe benchmark.
const action = /액션|때려\s*부수|화끈|악당|한\s*방|통쾌|시원|사이다|뻥|박진감/
const baseTones = [
  ...commonTones,
  [action, /액션|악당|통쾌|역전|수사|위기|구하|되찾|웅장한\s*모험/, /모험/],
]
const optionTones = [
  ...commonTones,
  [action, /액션|전투|격투|총격|추격|통쾌|역전|사이다/, /위기|구하|수사|모험|악당|되찾|첩보/],
  [/범죄|느와르|누아르|형사|복수/, /범죄|느와르|누아르|형사|복수|강력반|살인|조직 두목|비리 사건|잠입/, /수사|경찰|사기꾼/],
  [/스릴러|서스펜스|미스터리|추리/, /스릴러|서스펜스|미스터리|추리|실종|긴장감|긴장을 풀기 어려/, /추격|추적|첩보|용의자|반전/],
  [/SF|공상\s*과학|우주|시간\s*여행|미래/i, /SF|우주|시간\s*여행|미래\s*세계|행성|비행체|가상 세계/i, /과학|탐사선/],
  [/직장|회사|야근|번아웃|취업/, /직장|회사원|야근|번아웃|취업|승진|채용|일터/, /직원|창업|진로/],
  [/청춘|학창|청년/, /청춘|학창|청년|학교|고교|고등학생|대학생|대학 시절/, /졸업|진로|전학/],
  [/공포|호러|무서운|무섭/, /공포|호러|귀신|좀비|소리를 따라오는 생명체/],
  [/스포츠|경기|승부/, /스포츠|경기|승부|농구|레슬링|스키점프|르망/, /선수|대회/],
  [/역사|시대극|실화|전쟁/, /역사|시대극|실화|전쟁|일제강점기|수군|군사 반란/, /저항|피란길/],
]

// Retain only category indices and a companion flag for the local call.
// Serialized analyses retain the companion flag but lose request cues.
const signals = new WeakMap()

export function rememberPreferences(analysis, clauses) {
  const base = { requested: new Set(), context: new Set() }
  const expanded = { requested: new Set(), context: new Set() }
  let children = false
  for (const { text, request, quoted, exclude } of clauses) {
    if (quoted) continue
    // Match a minor’s age only at a word boundary so 25살 cannot match 5살.
    const companion = /(?:^|[^가-힣0-9])(?:우리\s*)?(?:(?:(?:만\s*)?(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|0?[0-9]|1[0-8])\s*(?:살|세)|(?:어린|꼬마|유치원생?|초등(?:학생|생)?|초등학교?|중학교?|어린이집)(?:\s*\d\s*학년)?)\s*(?:(?:짜리|인|(?:[이가]\s*)?(?:된|되는))\s*)?(?:동생|사촌|남동생|여동생|막내|아이|애|조카|딸|아들)|아이|애|딸|아들|조카|아기|유치원생?|초등(?:학생|생)?|어린이)(?:들)?(?=이?랑|와|과|하고|도|[을를이가은는]?(?:\s|$))/
    // Bare ages and grades need a companion particle; "12세 영화" is a rating.
    const standalone = /(?:^|[^가-힣0-9])(?:우리\s*)?(?:(?:초등학교?|초등|유치원|어린이집)\s*(?:\d\s*학년)?|(?:만\s*)?(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|[0-9]|1[0-8])\s*(?:살|세)(?:\s*짜리)?)\s*(?:이?랑|와|과|하고|도)(?=.*(?:함께|같이|볼|보는|보려고|보자|보게|영화))/
    if (standalone.test(text)) children = true
    const child = text.match(companion)
    if (child) {
      const after = text.slice(child.index + child[0].length)
      if (/^(?:이?랑|와|과|하고|도|[을를]?\s*위해|.{0,10}(?:함께|같이|볼|보는|보려고|보자|보게))/.test(after))
        children = true
    }
    // Do not reward a rejected genre. Consider the effect following it.
    const cue = exclude ? text.split(negative).at(-1) : text
    collect(base, baseTones, cue, request)
    collect(expanded, optionTones, cue, request)
  }
  signals.set(analysis, { children: analysis.companion_child ?? children, base, expanded })
  return children
}

function collect(profile, tones, cue, request) {
  for (const [i, [pattern]] of tones.entries()) {
    if (!pattern.test(cue)) continue
    const modifier = pattern === upbeat && /음악|노래|공연|모험|액션/.test(cue)
    if (request && !modifier) profile.requested.add(i)
    else profile.context.add(i)
  }
}

export function preferencesFor(analysis, mode) {
  if (!signals.has(analysis))
    rememberPreferences(analysis, analysis.topic.map((text) => ({ text, request: false })))
  const { children, base, expanded } = signals.get(analysis)
  return mode === 'option1'
    ? { children, ...expanded, tones: optionTones }
    : { children, ...base, tones: baseTones }
}

export function toneMatch({ requested, context, children, tones }, movie) {
  const tags = movie.topics.join(' ')
  const evidence = tags + ' ' + movie.evidence
  const descriptors = tones === optionTones && movie.display_safety?.synopsis === 'safe'
    ? evidence + ' ' + (movie.synopsis ?? '') : evidence
  const preschool = /유아|어린이|동요|키즈|유치원/.test(evidence) ||
    (/노래/.test(tags) && /춤/.test(tags) && /(?:따라|함께).{0,10}(?:노래|춤)/.test(movie.evidence))
  const fraction = (set) => {
    let total = 0
    for (const i of set) {
      const [, direct, related] = tones[i]
      const text = i < commonTones.length ? evidence : descriptors
      if (direct.test(text)) total++
      else if (related?.test(text)) total += 0.5
    }
    return total / Math.max(1, set.size)
  }
  const explicit = fraction(requested)
  return {
    demote: movie.kr_rating?.value === 'ALL' && preschool && !children,
    explicit,
    relevance: requested.size ? 0.9 * explicit + 0.1 * fraction(context) : fraction(context),
  }
}
