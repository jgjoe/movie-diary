import { negative } from './lexicon.js'

// Input cues and corresponding reviewed movie descriptors.
const upbeat = /신나|신난|들뜬|경쾌|텐션|밝은|즐거|기분\s*좋게\s*(?:만드|만들|해주|해\s*주)|기분[이가]?\s*(?:좋아[지질져]|나아[지질져]|풀[리릴려])|기분[이가]?\s*(?!안\s*)좋(?!지)/
const tones = [
  [/웃|코미디|유쾌|개그/, /웃음|웃기|코미디|유머|개그|소동/, /유쾌|재미있/],
  [/로맨스|멜로|설[레렘]|연애|사랑/, /로맨스|멜로|설렘|첫사랑|연인|(?:^|\s)사랑(?:\s|$)/],
  [/눈물|울[고어면기릴게]|울\s*수|슬픈|먹먹|펑펑|엉엉/, /눈물|이별|그리움|작별|슬픔|감동|울림|감정/, /마음을\s*열|아름다운\s*(?:노래|음악)/],
  [/액션|때려\s*부수|화끈|악당|한\s*방|통쾌|시원|사이다|뻥|박진감/, /액션|악당|통쾌|역전|수사|위기|구하|되찾|웅장한\s*모험/, /모험/],
  [/모험|어드벤처/, /모험|탐험|마법|탐색/],
  [/잔잔|고요|조용|차분|편안|진정|마음.{0,4}(?:놓|편해)/, /잔잔|고요|조용|차분|쉼|쉬게|느리|평온/],
  [/음악|노래|공연|연주|콘서트/, /음악|노래|공연|연주|콘서트|클래식/],
  [/가족|부모|엄마|아빠/, /가족|부모|엄마|아빠|모성/],
  [/친구|우정/, /우정|친구/],
  [/성장|도전|꿈을/, /성장|도전|꿈/],
  [/따뜻|포근|다정|토닥|다독|위로/, /다정|포근|따뜻|친절|돌봄|환대/],
  [upbeat, /신나|신난|유쾌|즐거|축제|힘찬|화려한|재미있/],
]

// Retain only category indices and a companion flag for the local call.
// Serialized analyses retain the companion flag but lose request cues.
const signals = new WeakMap()

export function rememberPreferences(analysis, clauses) {
  const requested = new Set()
  const context = new Set()
  let children = false
  for (const { text, request, quoted, exclude } of clauses) {
    if (quoted) continue
    // Require a noun boundary before looking for a viewing cue.
    const companion = /(?:^|[^가-힣])(?:우리\s*)?(?:아이|애|딸|아들|조카|아기|유치원생?|초등(?:학생|생)?|어린이)(?:들)?(?=이?랑|와|과|하고|도|[을를이가은는]?(?:\s|$))/
    const child = text.match(companion)
    if (child) {
      const after = text.slice(child.index + child[0].length)
      if (/^(?:이?랑|와|과|하고|도|[을를]?\s*위해|.{0,10}(?:함께|같이|볼|보는|보려고|보자|보게))/.test(after))
        children = true
    }
    // Do not reward a rejected genre. Consider the effect following it.
    const cue = exclude ? text.split(negative).at(-1) : text
    for (const [i, [pattern]] of tones.entries()) {
      if (!pattern.test(cue)) continue
      const modifier = pattern === upbeat && /음악|노래|공연|모험|액션/.test(cue)
      if (request && !modifier) requested.add(i)
      else context.add(i)
    }
  }
  signals.set(analysis, { children: analysis.companion_child ?? children, requested, context })
  return children
}

export function preferencesFor(analysis) {
  if (!signals.has(analysis))
    rememberPreferences(analysis, analysis.topic.map((text) => ({ text, request: false })))
  return signals.get(analysis)
}

export function toneMatch({ requested, context, children }, movie) {
  const tags = movie.topics.join(' ')
  const evidence = tags + ' ' + movie.evidence
  const preschool = /유아|어린이|동요|키즈|유치원/.test(evidence) ||
    (/노래/.test(tags) && /춤/.test(tags) && /(?:따라|함께).{0,10}(?:노래|춤)/.test(movie.evidence))
  const fraction = (set) => {
    let total = 0
    for (const i of set) {
      const [, direct, related] = tones[i]
      if (direct.test(evidence)) total++
      else if (related?.test(evidence)) total += 0.5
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
