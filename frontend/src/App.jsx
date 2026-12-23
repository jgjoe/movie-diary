import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SiteHeader, { TabBar } from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import DiaryComposer from './components/DiaryComposer.jsx'
import ScreeningResult from './components/ScreeningResult.jsx'
import JournalView from './components/JournalView.jsx'
import { isDiaryDirty } from './components/screeningCopy.js'
import RatingSetting from './components/RatingSetting.jsx'
import { adultPrefFailureMessage, loadAdultPref, saveAdultPref } from './components/ratingCopy.js'
import { saveFailedMessage } from './components/appCopy.js'
import { followUpOptions, hiddenReasonKeys, nextRerollState, recalcWith, rerollRequest, rerollState, sessionSafety } from './components/session.js'
import { catalogData, createBrowseIndex } from './lib/catalog.js'
import { correctionAxes } from './lib/prototypeRecommender.js'
import { isUnmappedHold, keepUnmappedHold } from './recommendation/hybrid/hybridProtocol.js'
import { meetsSessionSafety } from './recommendation/ranking/safetyFilter.js'
import { recommendHybrid } from './lib/hybridRecommender.js'
import { loadDraft, saveDraft } from './lib/draftStore.js'
import { reportItemKey, stripReportedReasons } from './lib/reportSchema.js'
import { tabFromSearch, tabHref } from './lib/tabs.js'
import { IS_ANDROID_APP } from './lib/features.js'
import { bindAndroidBack, decideBack, openDialogs, pushTrail } from './lib/androidBack.js'
import {
  createEntry,
  loadHistory,
  newEntryId,
  removeEntry,
  saveHistory,
  STORAGE_KEY,
  upsertEntry,
} from './lib/diaryStore.js'

const SAVE_FAILED = saveFailedMessage(IS_ANDROID_APP)
const UPDATE_FAILED =
  '다시 고른 영화를 일기장에 넣지 못했어요. 일기장에는 전에 담은 영화가 그대로 있어요.'
const HIDE_FAILED = '신고한 문구를 일기장에서 지우지 못했어요.'
const DELETE_FAILED = '저장 공간을 쓸 수 없어 일기를 지우지 못했어요.'
const READ_FAILED = '일기를 읽지 못했어요. 문장을 조금 바꿔 다시 해 주세요.'
const RATING_FAILED = '관람등급 설정에 맞춰 다시 고르지 못했어요. 잠시 뒤 다시 해 주세요.'

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Everything adult titles could reach, counted once for the setting and footer.
const ADULT_COUNT = createBrowseIndex(catalogData, { mode: 'option1', includeAdultRated: true })
  .cards.filter((c) => c.rating === '18').length

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function withoutAdult(result) {
  const items = result.items.filter((m) => m.rating !== '18')
  const status = !items.length && result.status === 'honored' ? 'unconfirmed' : result.status
  return { ...result, items, status }
}

export default function App() {
  const storage = useMemo(() => browserStorage(), [])
  const [includeAdultRated, setIncludeAdultRated] = useState(() => loadAdultPref(storage))
  // Requests and response checks read the setting through this ref, so a
  // switch flipped while a request is out is seen at once.
  const includeAdultRef = useRef(includeAdultRated)
  const [adultPrefWarning, setAdultPrefWarning] = useState(null)
  // The card index behind tickets and journal details follows the same rating
  // setting that every request sends.
  const catalogOptions = useMemo(
    () => ({ mode: 'option1', includeAdultRated }),
    [includeAdultRated],
  )
  const index = useMemo(() => createBrowseIndex(catalogData, catalogOptions), [catalogOptions])
  const [tab, setTab] = useState(() => tabFromSearch(window.location.search))
  // Tabs visited before this one, for the Android back button.
  const trailRef = useRef([])
  const tabRef = useRef(tab)
  useEffect(() => {
    tabRef.current = tab
  }, [tab])
  const [draft, setDraft] = useState(() => loadDraft())
  // What was on the page before an example replaced it, until the next edit.
  // It holds diary text, so whatever clears the draft for good clears it too.
  const [draftUndo, setDraftUndo] = useState(null)
  // One session = one submitted diary, its result, at most one correction and
  // any number of rerolls over the same exclusions.
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)
  const [entries, setEntries] = useState(() => loadHistory(storage))
  const entriesRef = useRef(entries)
  // reportItemKey -> category, kept here so it outlives a tab change. The ref
  // gives every journal write the latest reports, not those of its render.
  const [reportedMap, setReportedMap] = useState(() => new Map())
  const reportedRef = useRef(reportedMap)
  const storageOk = storage !== null
  const [saveError, setSaveError] = useState(null)
  const [journalError, setJournalError] = useState(null)
  // 'submit' | 'correct' | 'reroll' | 'rating' while a request is out.
  const [busy, setBusy] = useState(null)
  const opRef = useRef(null)
  const runCounter = useRef(0)
  const headingRef = useRef(null)
  const textareaRef = useRef(null)
  const pendingFocus = useRef(false)
  // The latest session and draft, for handlers that outlive a render (another
  // tab's storage event, a delete while a request is out).
  const sessionRef = useRef(session)
  const draftRef = useRef(draft)
  useEffect(() => {
    sessionRef.current = session
  }, [session])
  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => saveDraft(draft), [draft])

  useEffect(() => {
    const onPop = () => {
      setTab(tabFromSearch(window.location.search))
      setJournalError(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // The screen only shows a list that was actually written. Every write drops
  // the reported sentences, so no save path can bring one back.
  const persist = useCallback(
    (list) => {
      const next = stripReportedReasons(list, hiddenReasonKeys(reportedRef.current))
      const ok = saveHistory(storage, next)
      if (ok) {
        entriesRef.current = next
        setEntries(next)
      }
      return ok
    },
    [storage],
  )

  useEffect(() => {
    if (!pendingFocus.current || !headingRef.current) return
    pendingFocus.current = false
    headingRef.current.focus({ preventScroll: true })
    headingRef.current.scrollIntoView({
      behavior: reducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [session])

  const optionsNow = () => ({ mode: 'option1', includeAdultRated: includeAdultRef.current })

  // Every new request aborts the one still out: repeated clicks, a new diary,
  // a correction, a reroll or a flipped rating switch.
  const cancel = useCallback(() => {
    opRef.current?.controller.abort()
    opRef.current = null
    setBusy(null)
  }, [])

  // Resolves to the result, or null when a later action superseded this one.
  const ask = async (kind, diary, request = {}) => {
    opRef.current?.controller.abort()
    const op = { kind, diary, controller: new AbortController() }
    opRef.current = op
    setBusy(kind)
    const current = () => opRef.current === op
    try {
      const safeguards = kind === 'submit' ? {} : followUpOptions(session)
      const result = await recommendHybrid(diary, {
        ...safeguards,
        ...request,
        includeAdultRated: includeAdultRef.current,
        getIncludeAdultRated: () => includeAdultRef.current,
        signal: op.controller.signal,
      })
      if (!current()) return null
      return safeguards.preserveHold ? keepUnmappedHold(result) : result
    } catch (e) {
      if (!current()) return null
      throw e
    } finally {
      if (current()) {
        opRef.current = null
        setBusy(null)
      }
    }
  }

  const submit = async (text = draft) => {
    let result
    try {
      result = await ask('submit', text)
    } catch {
      setError(READ_FAILED)
      return
    }
    if (!result) return
    setError(null)
    setSaveError(null)
    pendingFocus.current = true
    runCounter.current += 1
    setSession({
      id: newEntryId(),
      runId: runCounter.current,
      diary: text,
      ...sessionSafety(result),
      result,
      corrected: false,
      saved: false,
      ratingChanged: false,
      reroll: rerollState(text, result, optionsNow()),
      announce: '',
    })
  }

  // This or another entry may have been deleted while we waited.
  const applySelection = (next) => {
    const latest = entriesRef.current
    const saved = next.saved && latest.some((entry) => entry.id === next.id)
    setError(null)
    setSession({ ...next, ...sessionSafety(next.result, next), saved })
    if (saved)
      setSaveError(persist(upsertEntry(latest, createEntry(next))) ? null : UPDATE_FAILED)
  }

  const correct = async (axes) => {
    if (!session || session.corrected) return
    const extraAxes = correctionAxes(axes, session.result.appliedAxes)
    if (!extraAxes.length) return
    const base = session
    let result
    try {
      result = await ask('correct', base.diary, { extraAxes })
    } catch {
      setError('다시 고르지 못했어요. 잠시 뒤 다시 해 주세요.')
      return
    }
    if (!result) return
    const next = {
      ...base,
      result,
      corrected: true,
      reroll: rerollState(base.diary, result, optionsNow()),
      announce: '',
    }
    applySelection(next)
  }

  // Restart without the seen list, but always ask with the current session safeguards.
  const reroll = async () => {
    if (!session) return
    const base = session
    const { hasMore, rerolls } = base.reroll
    if (!hasMore && !rerolls) return
    let fresh
    try {
      fresh = await ask('reroll', base.diary, hasMore
        ? rerollRequest(base) : { extraAxes: base.result.extraAxes })
    } catch {
      setError('다른 영화를 고르지 못했어요. 잠시 뒤 다시 해 주세요.')
      return
    }
    if (!fresh) return
    const safety = sessionSafety(fresh, base)
    const exhausted = hasMore && !fresh.items.length && !isUnmappedHold(fresh)
    const current = exhausted ? base.result : fresh
    const items = current.items.filter(item => meetsSessionSafety(item, catalogData.movies, safety))
    const status = safety.hadUncertain || (!items.length && current.status === 'honored')
      ? 'unconfirmed' : current.status
    const result = { ...current, items, status, companion_child: safety.companionChild,
      appliedAxes: safety.appliedAxes }
    applySelection({
      ...base,
      result,
      reroll: exhausted ? { ...base.reroll, hasMore: false }
        : hasMore ? nextRerollState(base, result, optionsNow())
          : rerollState(base.diary, result, optionsNow()),
      announce: !items.length || exhausted ? '더 고를 영화가 없었어요.'
        : hasMore ? `다른 상영작 ${items.length}편을 골랐어요.` : '처음부터 다시 골랐어요.',
    })
  }

  const onReported = (item, category) => {
    const key = reportItemKey(item.id, item.reason)
    // The first report stands: a late second one never unhides a sentence.
    if (reportedRef.current.has(key)) return
    const next = new Map(reportedRef.current).set(key, category)
    reportedRef.current = next
    setReportedMap(next)
    if (category !== 'inappropriate') return
    // Whole journal, whatever the open session says: a rating change marks it
    // unsaved while its entry stays.
    const hidden = hiddenReasonKeys(next)
    const kept = entriesRef.current.some((entry) =>
      entry.movies.some((m) => m.reason && hidden.has(reportItemKey(m.id, m.reason))),
    )
    if (kept && !persist(entriesRef.current)) setSaveError(HIDE_FAILED)
  }

  const save = () => {
    if (!session || busy) return
    const ok = persist(upsertEntry(entries, createEntry(session)))
    setSaveError(ok ? null : SAVE_FAILED)
    if (ok) setSession({ ...session, saved: true, ratingChanged: false })
  }

  // The setting is a catalog policy, not a display filter: whatever is out is
  // aborted and the shown result is picked again with the new options.
  const changeAdult = async (on) => {
    includeAdultRef.current = on
    setIncludeAdultRated(on)
    const stored = saveAdultPref(storage, on)
    setAdultPrefWarning(stored ? null : adultPrefFailureMessage(on, IS_ANDROID_APP))
    const pending = opRef.current?.kind === 'submit' ? opRef.current.diary : null
    cancel()
    // Drop both visible adult tickets before another submit can interrupt.
    if (!on && session) {
      setSession({
        ...session,
        result: withoutAdult(session.result),
      })
    }
    if (pending !== null) {
      // A diary was being read: read it again under the new setting.
      submit(pending)
      return
    }
    if (!session) return
    const base = session
    let result
    try {
      result = await ask('rating', base.diary, {
        extraAxes: base.corrected ? base.result.extraAxes : [],
      })
    } catch {
      // Fail closed: switching off never leaves an adult title on screen.
      if (!on) setSession(null)
      setError(RATING_FAILED)
      return
    }
    if (!result) return
    setSession(recalcWith(base, result, { mode: 'option1', includeAdultRated: on }))
    setError(null)
    setSaveError(null)
  }

  const ratingSetting = (
    <RatingSetting
      on={includeAdultRated}
      onChange={changeAdult}
      adultCount={ADULT_COUNT}
      warning={adultPrefWarning}
    />
  )

  const focusDiary = () => {
    textareaRef.current?.focus({ preventScroll: true })
    textareaRef.current?.scrollIntoView({
      behavior: reducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    })
  }

  // Deleting a diary also drops everything that still holds its text, so a
  // later rating switch or request can never send it again: the open result,
  // a request still out for it, and a draft or a kept undo with the same words.
  const forget = useCallback(
    (deleted, dropSession) => {
      const gone = new Set(deleted.map((entry) => entry.diary))
      const same = (text) => typeof text === 'string' && gone.has(text.trim())
      const open = sessionRef.current
      const drop = dropSession || (open !== null && same(open.diary))
      const op = opRef.current
      if (op && (same(op.diary) || (drop && op.kind !== 'submit'))) cancel()
      if (drop) {
        setSession(null)
        setSaveError(null)
      }
      if (same(draftRef.current)) setDraft('')
      setDraftUndo((text) => (same(text) ? null : text))
    },
    [cancel],
  )

  // Another tab changed the journal: show its list, and drop whatever here
  // still holds a diary it deleted. Clearing the whole storage clears all.
  useEffect(() => {
    if (!storage) return undefined
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return
      if (e.storageArea && e.storageArea !== storage) return
      const prev = entriesRef.current
      const next = loadHistory(storage)
      entriesRef.current = next
      setEntries(next)
      if (e.key === null) {
        cancel()
        setSession(null)
        setSaveError(null)
        setDraft('')
        setDraftUndo(null)
        return
      }
      const kept = new Set(next.map((entry) => entry.id))
      const removed = prev.filter((entry) => !kept.has(entry.id))
      if (removed.length)
        forget(removed, removed.some((entry) => entry.id === sessionRef.current?.id))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storage, cancel, forget])

  const startNew = () => {
    cancel()
    setSession(null)
    setDraft('')
    setDraftUndo(null)
    setError(null)
    setSaveError(null)
    requestAnimationFrame(focusDiary)
  }

  const changeTab = (next) => {
    if (next !== tab) window.history.pushState(null, '', tabHref(window.location.href, next))
    trailRef.current = pushTrail(trailRef.current, tab, next)
    setTab(next)
    setJournalError(null)
    window.scrollTo({ top: 0 })
  }

  // Android back: top sheet, then the previous tab, then out of the app.
  // Going back replaces the URL instead of growing the history.
  useEffect(() => {
    if (!IS_ANDROID_APP) return undefined
    return bindAndroidBack((plugin) => {
      const action = decideBack({
        openDialogs: openDialogs(document),
        trail: trailRef.current,
        tab: tabRef.current,
      })
      if (action.type === 'close-dialog') {
        action.dialog.close()
      } else if (action.type === 'tab') {
        trailRef.current = action.trail
        window.history.replaceState(null, '', tabHref(window.location.href, action.tab))
        setTab(action.tab)
        setJournalError(null)
        window.scrollTo({ top: 0 })
      } else {
        Promise.resolve(plugin.exitApp()).catch(() => {})
      }
    })
  }, [])

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        본문으로 건너뛰기
      </a>
      <SiteHeader active={tab} onChange={changeTab} journalCount={entries.length} />

      <main id="main" className="main">
        {tab === 'today' && (
          <>
            <section className="today" aria-labelledby="today-title">
              <h1 id="today-title" className="today__title">
                오늘 있었던 일을 적어 주세요
              </h1>
              <DiaryComposer
                value={draft}
                onChange={setDraft}
                undo={draftUndo}
                onUndoChange={setDraftUndo}
                onSubmit={() => submit()}
                textareaRef={textareaRef}
                dirty={isDiaryDirty(session, draft)}
                busy={busy === 'submit'}
              />
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              {ratingSetting}
            </section>

            {session && (
              <ScreeningResult
                ref={headingRef}
                result={session.result}
                diary={session.diary}
                reportedMap={reportedMap}
                corrected={session.corrected}
                runId={session.runId}
                reroll={session.reroll}
                announce={session.announce}
                saved={session.saved}
                ratingChanged={session.ratingChanged}
                saveError={saveError}
                busy={busy}
                metaFor={index.get}
                onCorrect={correct}
                onReroll={reroll}
                onSave={save}
                onOpenJournal={() => changeTab('journal')}
                onEdit={focusDiary}
                onNew={startNew}
                onReported={onReported}
              />
            )}
          </>
        )}

        {tab === 'journal' && (
          <JournalView
            entries={entries}
            storageOk={storageOk}
            storeError={journalError}
            metaFor={index.get}
            onDelete={(id) => {
              const deleted = entries.filter((entry) => entry.id === id)
              const ok = persist(removeEntry(entries, id))
              setJournalError(ok ? null : DELETE_FAILED)
              if (ok) forget(deleted, session?.id === id)
            }}
            onDeleteAll={() => {
              const deleted = entries
              const ok = persist([])
              setJournalError(ok ? null : DELETE_FAILED)
              if (ok) forget(deleted, Boolean(session?.saved))
            }}
            onWrite={() => changeTab('today')}
          />
        )}
      </main>

      <SiteFooter adultCount={ADULT_COUNT} />
      <TabBar active={tab} onChange={changeTab} journalCount={entries.length} />
    </div>
  )
}
