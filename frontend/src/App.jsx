import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import SiteHeader, { TabBar } from './components/SiteHeader.jsx'
import SiteFooter from './components/SiteFooter.jsx'
import DiaryComposer from './components/DiaryComposer.jsx'
import ScreeningResult from './components/ScreeningResult.jsx'
import JournalView from './components/JournalView.jsx'
import BrowseView from './components/BrowseView.jsx'
import { catalogData, createBrowseIndex } from './lib/catalog.js'
import { runCorrection, runRecommendation } from './lib/prototypeRecommender.js'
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
const DELETE_FAILED =
  '기록을 지우지 못했어요. 브라우저 저장 공간에 접근할 수 없어 화면도 그대로 두었어요.'

function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function App() {
  const index = useMemo(() => createBrowseIndex(catalogData), [])
  const storage = useMemo(() => browserStorage(), [])
  const [tab, setTab] = useState('today')
  const [draft, setDraft] = useState('')
  // One session = one submitted diary, its result, and at most one correction.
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
      const result = runRecommendation(draft, catalogData)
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
      })
    } catch {
      setError('일기를 읽지 못했어요. 문장을 조금 바꿔 다시 시도해 주세요.')
    }
  }

  const correct = (axes) => {
    if (!session || session.corrected) return
    try {
      const result = runCorrection(session.diary, axes, catalogData, session.result.appliedAxes)
      const next = { ...session, result, corrected: true }
      setSession(next)
      if (session.saved)
        setSaveError(
          persist(upsertEntry(entries, createEntry(next))) ? null : UPDATE_FAILED,
        )
    } catch {
      setError('다시 고르지 못했어요. 잠시 뒤 다시 시도해 주세요.')
    }
  }

  const save = () => {
    if (!session) return
    const ok = persist(upsertEntry(entries, createEntry(session)))
    setSaveError(ok ? null : SAVE_FAILED)
    if (ok) setSession({ ...session, saved: true })
  }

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
              />
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
            </section>

            {session && (
              <ScreeningResult
                ref={headingRef}
                result={session.result}
                corrected={session.corrected}
                runId={session.runId}
                saved={session.saved}
                saveError={saveError}
                metaFor={index.get}
                onCorrect={correct}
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

        {tab === 'browse' && <BrowseView index={index} />}
      </main>

      <SiteFooter />
      <TabBar active={tab} onChange={changeTab} journalCount={entries.length} />
    </div>
  )
}
