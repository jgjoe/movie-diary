// Today-screen session helpers kept out of JSX so node:test can check them.
// Every call receives the same catalogOptions the browse index uses.
import { catalogData } from '../lib/catalog.js'
import {
  hasMoreCandidates,
  runCorrection,
  runRecommendation,
} from '../lib/prototypeRecommender.js'

export const RATING_RECALC_NOTICE =
  '관람등급 설정이 바뀌어 상영작을 다시 골랐어요. 바뀐 결과를 남기려면 일기장에 다시 담아 주세요.'

// Reroll bookkeeping for one result: every film shown since it was issued,
// how many rerolls happened, and whether an unseen eligible film is left.
export function rerollState(
  diary,
  result,
  options,
  rerolls = 0,
  seenIds = result.items.map((m) => m.id),
  data = catalogData,
) {
  return {
    seenIds,
    rerolls,
    hasMore:
      result.items.length > 0 &&
      hasMoreCandidates(diary, data, { extraAxes: result.extraAxes, excludeIds: seenIds }, options),
  }
}

// The rating setting changed under a shown result: run the same pipeline
// again (keeping the single correction and its axes), forget what was seen,
// and never rewrite a saved journal entry. A saved session turns unsaved and
// says so; the journal keeps the record it already has.
export function recalcSession(session, options, data = catalogData) {
  const result = session.corrected
    ? runCorrection(session.diary, session.result.extraAxes, data, [], options)
    : runRecommendation(session.diary, data, options)
  return {
    ...session,
    result,
    reroll: rerollState(session.diary, result, options, 0, undefined, data),
    saved: false,
    ratingChanged: session.saved || session.ratingChanged === true,
    announce: session.saved ? '' : '관람등급 설정에 맞춰 상영작을 다시 골랐어요.',
  }
}
