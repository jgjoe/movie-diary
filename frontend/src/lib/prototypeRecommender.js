import { analyzeDiary } from '../recommendation/rules/analyzeDiary.js'
import { recommend } from '../recommendation/ranking/recommend.js'
import { axes } from '../recommendation/rules/lexicon.js'
import { axisPhrase, josa } from './axisLabels.js'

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
// scenes were taken out without a caveat.
export function claimNotice(result) {
  const { status, items, uncertainCount, extraAxes = [], appliedAxes = [] } = result
  const removed = axisPhrase(appliedAxes)
  if (status === 'honored')
    return {
      tone: 'kept',
      text: removed ? `${josa(removed, '은/는')} 뺐어요.` : '말씀하신 장면은 뺐어요.',
    }
  if (status === 'unconfirmed') {
    if (items.length)
      return {
        tone: 'caution',
        text: appliedAxes.length
          ? '표현이 조금 모호해 관련 장면을 보수적으로 피했지만, 완전히 보장하기는 어려워요.'
          : '일부 표현이 제외 요청인지 확실하지 않아 완전히 보장하기 어려워요.',
      }
    if (!uncertainCount && extraAxes.length)
      return {
        tone: 'hold',
        text: '고른 장면을 모두 피하는 영화를 못 찾았어요.',
        hint: '새 일기로 다시 시작해 보세요.',
      }
    return {
      tone: 'hold',
      text: '피하고 싶은 장면을 정확히 못 알아들었어요.',
      hint: extraAxes.length
        ? '‘무서운 장면은 빼고’처럼 새 일기로 다시 적어 주세요.'
        : '아래에서 빼고 싶은 장면을 골라 다시 찾아보거나, ‘무서운 장면은 빼고’처럼 새 일기로 적어 주세요.',
    }
  }
  if (!items.length)
    return {
      tone: 'hold',
      text: '이 일기에 맞는 영화를 못 골랐어요.',
      hint: '보고 싶은 분위기를 한 문장 더 적어 보세요.',
    }
  return null
}
