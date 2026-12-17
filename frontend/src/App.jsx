import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SiteHeader, { TabBar } from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import DiaryComposer from './components/DiaryComposer.jsx'
import ScreeningResult from './components/ScreeningResult.jsx'
import JournalView from './components/JournalView.jsx'
import BrowseView from './components/BrowseView.jsx'
import { isDiaryDirty } from './components/screeningCopy.js'
import RatingSetting from './components/RatingSetting.jsx'
import { adultPrefFailureMessage, loadAdultPref, saveAdultPref } from './components/ratingCopy.js'
import { recalcSession, rerollState } from './components/session.js'
import { catalogData, createBrowseIndex } from './lib/catalog.js'
import { runCorrection, runRecommendation, runReroll } from './lib/prototypeRecommender.js'
import {
  createEntry,
  loadHistory,
  newEntryId,
  removeEntry,
  saveHistory,
  upsertEntry,
} from './lib/diaryStore.js'

const SAVE_FAILED =
  '일기장에 담지 못했어요. 브라우저 저장 공간이 가득 찼거나 저장이 막혀 있어요. 오래된 기록을 지운 뒤 다시 시도해 주세요.'
const UPDATE_FAILED =
  '교정한 상영작을 일기장에 반영하지 못했어요. 일기장에는 교정 전 기록이 그대로 있어요.'
const REROLL_FAILED =
  '다시 고른 상영작을 일기장에 반영하지 못했어요. 일기장에는 이전 상영작 기록이 그대로 있어요.'
const DELETE_FAILED =
  '기록을 지우지 못했어요. 브라우저 저장 공간에 접근할 수 없어 화면도 그대로 두었어요.'

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

// Everything adult titles could reach, counted once for the browse lede.
const ADULT_COUNT = createBrowseIndex(catalogData, { mode: 'option1', includeAdultRated: true })
  .cards.filter((c) => c.rating === '18').length

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function App() {
  const storage = useMemo(() => browserStorage(), [])
  const [includeAdultRated, setIncludeAdultRated] = useState(() => loadAdultPref(storage))
  const [adultPrefWarning, setAdultPrefWarning] = useState(null)
  // One options object for browse, recommendation, correction and reroll, so
  // the shelf and the tickets can never disagree about which films exist.
  const catalogOptions = useMemo(
    () => ({ mode: 'option1', includeAdultRated }),
    [includeAdultRated],
  )
  const index = useMemo(() => createBrowseIndex(catalogData, catalogOptions), [catalogOptions])
  const [tab, setTab] = useState('today')
  const [draft, setDraft] = useState('')
  // One session = one submitted diary, its result, at most one correction and
  // any number of rerolls over the same exclusions.
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)
  const [entries, setEntries] = useState(() => loadHistory(storage))
  const storageOk = storage !== null
  const [saveError, setSaveError] = useState(null)
  const [journalError, setJournalError] = useState(null)
  const runCounter = useRef(0)
  const headingRef = useRef(null)
  const textareaRef = useRef(null)
  const pendingFocus = useRef(false)

  // The screen only shows a list that was actually written.
  const persist = useCallback(
    (next) => {
      const ok = saveHistory(storage, next)
      if (ok) setEntries(next)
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

  const submit = () => {
    try {
      const result = runRecommendation(draft, catalogData, catalogOptions)
      setError(null)
      setSaveError(null)
      pendingFocus.current = true
      runCounter.current += 1
      setSession({
        id: newEntryId(),
        runId: runCounter.current,
        diary: draft,
        result,
        corrected: false,
        saved: false,
        ratingChanged: false,
        reroll: rerollState(draft, result, catalogOptions),
        announce: '',
      })
    } catch {
      setError('일기를 읽지 못했어요. 문장을 조금 바꿔 다시 시도해 주세요.')
    }
  }

  const correct = (axes) => {
    if (!session || session.corrected) return
    try {
      const result = runCorrection(
        session.diary,
        axes,
        catalogData,
        session.result.appliedAxes,
        catalogOptions,
      )
      const next = {
        ...session,
        result,
        corrected: true,
        reroll: rerollState(session.diary, result, catalogOptions),
        announce: '',
      }
      setSession(next)
      if (session.saved)
        setSaveError(
          persist(upsertEntry(entries, createEntry(next))) ? null : UPDATE_FAILED,
        )
    } catch {
      setError('다시 고르지 못했어요. 잠시 뒤 다시 시도해 주세요.')
    }
  }

  // Next unseen films, or — once every eligible film was shown — back to the
  // first three. With nothing else to show the button is disabled instead.
  const reroll = () => {
    if (!session || !session.result.items.length) return
    const { seenIds, rerolls, hasMore } = session.reroll
    if (!hasMore && !rerolls) return
    try {
      const { extraAxes } = session.result
      const fresh = runReroll(
        session.diary,
        catalogData,
        { extraAxes, excludeIds: hasMore ? seenIds : [] },
        catalogOptions,
      )
      if (!fresh.items.length) throw new Error('no films')
      const { hasMore: more, ...result } = fresh
      const ids = result.items.map((m) => m.id)
      const next = {
        ...session,
        result,
        reroll: hasMore
          ? { seenIds: [...seenIds, ...ids], rerolls: rerolls + 1, hasMore: more }
          : { seenIds: ids, rerolls: 0, hasMore: more },
        announce: hasMore
          ? `${rerolls + 1}번째로 다른 상영작 ${ids.length}편을 골랐어요.`
          : '처음 고른 상영작으로 돌아왔어요.',
      }
      setError(null)
      setSession(next)
      if (session.saved)
        setSaveError(
          persist(upsertEntry(entries, createEntry(next))) ? null : REROLL_FAILED,
        )
    } catch {
      setError('다른 영화를 고르지 못했어요. 잠시 뒤 다시 시도해 주세요.')
    }
  }

  const save = () => {
    if (!session) return
    const ok = persist(upsertEntry(entries, createEntry(session)))
    setSaveError(ok ? null : SAVE_FAILED)
    if (ok) setSession({ ...session, saved: true, ratingChanged: false })
  }

  // The setting is a catalog policy, not a display filter: a shown result is
  // picked again through the same pipeline with the new options.
  const changeAdult = (on) => {
    setIncludeAdultRated(on)
    const saved = saveAdultPref(storage, on)
    setAdultPrefWarning(saved ? null : adultPrefFailureMessage(on))
    if (!session) return
    try {
      setSession(recalcSession(session, { mode: 'option1', includeAdultRated: on }))
      setError(null)
      setSaveError(null)
    } catch {
      if (!on) setSession(null)
      setError('관람등급 설정에 맞춰 다시 고르지 못했어요. 잠시 뒤 다시 시도해 주세요.')
    }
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

  const startNew = () => {
    setSession(null)
    setDraft('')
    setError(null)
    setSaveError(null)
    requestAnimationFrame(focusDiary)
  }

  const changeTab = (next) => {
    setTab(next)
    setJournalError(null)
    window.scrollTo({ top: 0 })
  }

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
              <div className="today__intro">
                <h1 id="today-title" className="today__title">
                  오늘 있었던 일을 적어 주세요
                </h1>
                <p className="today__lede">
                  적은 내용으로 오늘 볼 만한 영화를 골라 드려요. 기분을 고를 필요 없이, 쓰고 싶은 만큼만
                  쓰면 돼요.
                </p>
              </div>
              <DiaryComposer
                value={draft}
                onChange={setDraft}
                onSubmit={submit}
                textareaRef={textareaRef}
                dirty={isDiaryDirty(session, draft)}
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
                corrected={session.corrected}
                runId={session.runId}
                reroll={session.reroll}
                announce={session.announce}
                saved={session.saved}
                ratingChanged={session.ratingChanged}
                saveError={saveError}
                metaFor={index.get}
                onCorrect={correct}
                onReroll={reroll}
                onSave={save}
                onOpenJournal={() => changeTab('journal')}
                onEdit={focusDiary}
                onNew={startNew}
              />
            )}
          </>
        )}

        {tab === 'journal' && (
          <JournalView
            entries={entries}
            storageOk={storageOk}
            storeError={journalError}
            onDelete={(id) => {
              const ok = persist(removeEntry(entries, id))
              setJournalError(ok ? null : DELETE_FAILED)
              if (ok && session?.id === id) setSession({ ...session, saved: false })
            }}
            onDeleteAll={() => {
              const ok = persist([])
              setJournalError(ok ? null : DELETE_FAILED)
              if (ok && session?.saved) setSession({ ...session, saved: false })
            }}
            onWrite={() => changeTab('today')}
          />
        )}

        {tab === 'browse' && (
          <BrowseView
            index={index}
            includeAdultRated={includeAdultRated}
            adultCount={ADULT_COUNT}
            setting={ratingSetting}
          />
        )}
      </main>

      <SiteFooter />
      <TabBar active={tab} onChange={changeTab} journalCount={entries.length} />
    </div>
  )
}
