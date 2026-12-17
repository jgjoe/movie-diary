import { analyzeDiary } from '../recommendation/rules/analyzeDiary.js'
import { recommend } from '../recommendation/ranking/recommend.js'
import { axes } from '../recommendation/rules/lexicon.js'

export const AXES = [...axes]

const intentPhrases = {
  위로: '마음을 다독여 주는 쪽',
  이어가기: '지금 기분을 이어 가는 쪽',
  해소: '속을 시원하게 풀어 주는 쪽',
  기분전환: '잠깐 기분을 바꿔 보는 쪽',
  미정: null,
}

export function summarize(analysis, recommendation, extraAxes = []) {
  return {
    intent: analysis.intent,
    intentPhrase: intentPhrases[analysis.intent] ?? null,
    topic: [...analysis.topic],
    requestedAvoid: [...analysis.avoid],
    uncertainCount: analysis.uncertain_avoid.length,
    extraAxes: [...extraAxes],
    items: recommendation.items,
    appliedAxes: recommendation.applied_axes,
    status: recommendation.avoid_claim_status,
  }
}

export function runRecommendation(diary, data, options) {
  const text = String(diary ?? '')
  if (!text.trim()) throw new TypeError('empty diary')
  const analysis = analyzeDiary(text)
  return summarize(analysis, recommend(analysis, data, options))
}

// Axes the visitor picked that are valid and not already filtered by the
// first pass. An already-applied axis never spends the single correction.
export function correctionAxes(picked, appliedAxes = []) {
  const applied = new Set(Array.isArray(appliedAxes) ? appliedAxes : [])
  return [...new Set(Array.isArray(picked) ? picked : [])].filter(
    (k) => AXES.includes(k) && !applied.has(k),
  )
}

// One correction round. A fresh analysis keeps its WeakMap preference entry,
// so the added axes are merged into that same object before ranking.
// uncertain_avoid stays as analysed: an unconfirmed claim never turns into 'honored'.
export function runCorrection(diary, extraAxes, data, appliedAxes = [], options) {
  const text = String(diary ?? '')
  if (!text.trim()) throw new TypeError('empty diary')
  const extra = correctionAxes(extraAxes, appliedAxes)
  if (!extra.length) throw new TypeError('no axes selected')
  const analysis = analyzeDiary(text)
  analysis.avoid = [...new Set([...analysis.avoid, ...extra])]
  return summarize(analysis, recommend(analysis, data, options), extra)
}

// Same diary, same exclusions, minus the films already shown. The catalog is
// narrowed before recommend() runs, so every safety filter and the honesty of
// avoid_claim_status stay exactly as recommend() decides them.
function rerollPass(text, data, extraAxes, excludeIds, options) {
  const analysis = analyzeDiary(text)
  const extra = correctionAxes(extraAxes)
  if (extra.length) analysis.avoid = [...new Set([...analysis.avoid, ...extra])]
  const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : [])
  const pool = { ...data, movies: data.movies.filter((m) => !excluded.has(m.id)) }
  return { analysis, extra, recommendation: recommend(analysis, pool, options) }
}

// Whether at least one eligible film is left once excludeIds are set aside.
export function hasMoreCandidates(diary, data, { extraAxes = [], excludeIds = [] } = {}, options) {
  const text = String(diary ?? '')
  if (!text.trim()) return false
  return rerollPass(text, data, extraAxes, excludeIds, options).recommendation.items.length > 0
}

// The next (up to three) eligible films not shown yet. extraAxes is the single
// correction already applied, so a reroll never drops it.
export function runReroll(diary, data, { extraAxes = [], excludeIds = [] } = {}, options) {
  const text = String(diary ?? '')
  if (!text.trim()) throw new TypeError('empty diary')
  const { analysis, extra, recommendation } = rerollPass(text, data, extraAxes, excludeIds, options)
  const result = summarize(analysis, recommendation, extra)
  const seen = [...(Array.isArray(excludeIds) ? excludeIds : []), ...result.items.map((m) => m.id)]
  return {
    ...result,
    hasMore:
      result.items.length > 0 &&
      hasMoreCandidates(text, data, { extraAxes: extra, excludeIds: seen }, options),
  }
}

export function splitReason(reason) {
  const parts = String(reason ?? '')
    .split(' · ')
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length < 2) return { tags: [], sentence: parts[0] ?? '' }
  return { tags: parts.slice(0, -1).filter(tag => [...tag].length > 1), sentence: parts.at(-1) }
}

// Copy for the exclusion claim. 'honored' is the only state that may say the
// request was kept.
export function claimNotice(result) {
  const { status, items, uncertainCount, extraAxes } = result
  if (status === 'honored')
    return { tone: 'kept', text: '요청한 제외 조건을 지켰어요' }
  if (status === 'unconfirmed') {
    if (items.length)
      return {
        tone: 'caution',
        text: '일부 표현이 모호해 관련 요소를 보수적으로 걸렀어요(확정 보장 아님)',
      }
    if (!uncertainCount && extraAxes.length)
      return {
        tone: 'hold',
        text: '고른 조건을 모두 피한 작품을 오늘극장 목록에서 찾지 못해 추천을 보류했어요',
        hint: '빼고 싶은 요소를 줄여 일기를 다시 적어 보세요.',
      }
    return {
      tone: 'hold',
      text: '기기 규칙으로 확인할 수 없는 제외 조건이 있어 추천을 보류했어요',
      hint: '피하고 싶은 것을 폭력·공포·상실·비극·로맨스·갈등 가운데 하나로 바꿔 적으면 다시 골라 볼 수 있어요.',
    }
  }
  if (!items.length)
    return {
      tone: 'hold',
      text: '이 일기에 맞는 작품을 오늘극장 목록에서 찾지 못했어요',
      hint: '보고 싶은 분위기를 한 문장 더 적어 보세요.',
    }
  return null
}
