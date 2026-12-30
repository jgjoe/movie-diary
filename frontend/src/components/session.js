// Today-screen session helpers kept out of JSX so node:test can check them.
// Every call receives the same catalogOptions the browse index uses.
import { isUnmappedHold } from '../recommendation/hybrid/hybridProtocol.js'
import { catalogData } from '../lib/catalog.js'
import {
  hasMoreCandidates,
  runCorrection,
  runRecommendation,
} from '../lib/prototypeRecommender.js'

// Shown over an empty result too, so it never says films were picked.
export const RATING_RECALC_NOTICE =
  '등급 설정에 맞춰 다시 확인했어요. 일기장은 그대로예요.'

// Free TMDB picks have no local list to count, so "other films" stops after
// this many; the server also reads at most this many titles to skip.
export const REROLL_LIMIT = 30

// A catalog sentence can reappear on this device even when reporting is unavailable.
export function visibleReportCategory(category, canReport) {
  return category === 'inappropriate' || canReport ? category : null
}

// Reported as inappropriate: these sentences are shown and stored nowhere.
export function hiddenReasonKeys(reportedMap) {
  return new Set(
    [...reportedMap].filter(([, category]) => category === 'inappropriate').map(([key]) => key),
  )
}

export function sessionSafety(result, previous = {}) {
  return {
    companionChild: previous.companionChild === true || result.companion_child === true,
    appliedAxes: [...new Set([...(previous.appliedAxes ?? []), ...result.appliedAxes])],
    heldUnmapped: previous.heldUnmapped === true || isUnmappedHold(result),
    hadUncertain: previous.hadUncertain === true || result.status === 'unconfirmed' || result.uncertainCount > 0,
  }
}

export function followUpOptions(session) {
  return {
    forceChildSafe: session.companionChild,
    baseAvoidAxes: session.appliedAxes,
    preserveUncertain: session.hadUncertain,
    preserveHold: session.heldUnmapped === true,
  }
}

// Reroll bookkeeping for one result: every film shown since it was issued,
// how many rerolls happened, and whether an unseen film is left.
export function rerollState(
  diary,
  result,
  options,
  rerolls = 0,
  seenIds = result.items.map((m) => m.id),
  data = catalogData,
  seenTitles = result.items.map((m) => m.title),
) {
  if (!result.items.length) return { seenIds, seenTitles, rerolls, hasMore: false }
  if (result.source === 'ai-tmdb')
    return { seenIds, seenTitles, rerolls, hasMore: seenIds.length < REROLL_LIMIT }
  // The verified-catalog route filtered every axis it applied; count the
  // local list the same way so the button does not promise more than exists.
  const extraAxes = result.appliedAxes ?? result.extraAxes
  const policy = result.companion_child ? { mode: 'all_safe', includeAdultRated: false } : options
  return {
    seenIds,
    seenTitles,
    rerolls,
    hasMore: hasMoreCandidates(diary, data, { extraAxes, excludeIds: seenIds }, policy),
  }
}

// What a reroll asks for: the same correction, minus everything shown.
export function rerollRequest(session) {
  const { seenIds, seenTitles = [] } = session.reroll
  const free = session.result.source === 'ai-tmdb'
  return {
    extraAxes: session.result.extraAxes ?? [],
    excludeIds: free ? seenIds.slice(-REROLL_LIMIT) : seenIds,
    excludeTitles: seenTitles.slice(-REROLL_LIMIT),
  }
}

// Repeated picks count once, at their most recent position.
function latestUnique(values) {
  return [...new Set(values.reverse())].reverse()
}

export function nextRerollState(session, fresh, options, data = catalogData) {
  const { seenIds, seenTitles = [], rerolls } = session.reroll
  return rerollState(
    session.diary,
    fresh,
    options,
    rerolls + 1,
    latestUnique([...seenIds, ...fresh.items.map((m) => m.id)]),
    data,
    latestUnique([...seenTitles, ...fresh.items.map((m) => m.title)]),
  )
}

// The rating setting changed under a shown result and the pipeline ran again
// (keeping the single correction and its axes): forget what was seen and
// never rewrite a saved journal entry. A saved session turns unsaved and says
// so; the journal keeps the record it already has.
export function recalcWith(session, result, options, data = catalogData) {
  return {
    ...session,
    ...sessionSafety(result, session),
    result,
    first: result,
    reroll: rerollState(session.diary, result, options, 0, undefined, data),
    saved: false,
    ratingChanged: session.saved || session.ratingChanged === true,
    announce: session.saved ? '' : '관람등급 설정에 맞춰 상영작을 다시 골랐어요.',
  }
}

// The same recalculation with the on-device engine only.
export function recalcSession(session, options, data = catalogData) {
  const result = session.corrected
    ? runCorrection(session.diary, session.result.extraAxes, data, [], options)
    : runRecommendation(session.diary, data, options)
  return recalcWith(session, result, options, data)
}
