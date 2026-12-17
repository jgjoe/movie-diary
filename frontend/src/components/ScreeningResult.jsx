import { forwardRef, useRef, useState } from 'react'
import {
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CloudOff,
  PauseCircle,
  PenLine,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import Ticket from './Ticket.jsx'
import MovieDialog from './MovieDialog.jsx'
import { RATING_RECALC_NOTICE } from './session.js'
import CorrectionPanel from './CorrectionPanel.jsx'
import { claimNotice } from '../lib/prototypeRecommender.js'
import { mergeMovie } from '../lib/movieMedia.js'
import { FALLBACK_NOTICE, LOADING_COPY, curatorLine, onlyThese } from './screeningCopy.js'

const noticeIcon = { kept: CircleCheck, caution: CircleAlert, hold: PauseCircle }

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// The reroll button: next films, back to the first three once every film was
// shown, or no button at all when there was never another.
function rerollLabel({ hasMore, rerolls }) {
  if (hasMore) return { mode: 'next', text: '다른 영화 보기', Icon: RefreshCw }
  if (rerolls > 0) return { mode: 'restart', text: '처음 추천으로 돌아가기', Icon: RotateCcw }
  return { mode: 'none' }
}

function clip(s, n = 60) {
  return s.length > n ? s.slice(0, n).trimEnd() + '…' : s
}

const ScreeningResult = forwardRef(function ScreeningResult(
  {
    runId,
    result,
    corrected,
    reroll,
    announce,
    saved,
    ratingChanged = false,
    saveError,
    busy = null,
    metaFor,
    onCorrect,
    onReroll,
    onSave,
    onOpenJournal,
    onEdit,
    onNew,
  },
  headingRef,
) {
  const notice = claimNotice(result)
  const Icon = notice ? noticeIcon[notice.tone] : null
  // While the rating setting is being re-applied the old films are hidden, so
  // a switched-off adult title never stays on screen.
  const recalculating = busy === 'rating'
  const hasItems = result.items.length > 0
  const ticketsRef = useRef(null)
  const [openId, setOpenId] = useState(null)
  const openItem = openId ? result.items.find((m) => m.id === openId) : null
  const openMovie = openItem ? mergeMovie(metaFor(openId), openItem) : null
  const next = rerollLabel(reroll ?? { hasMore: false, rerolls: 0 })
  const line = curatorLine(result)
  const working = busy && busy !== 'submit' ? LOADING_COPY[busy] : ''

  // The button sits under the tickets; when the new first ticket has scrolled
  // above the screen (stacked tickets on a phone), bring it back into view.
  const rerollClick = async () => {
    await onReroll()
    requestAnimationFrame(() => {
      const el = ticketsRef.current
      if (el && el.getBoundingClientRect().top < 0)
        el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    })
  }

  return (
    <section className="screening" aria-labelledby="screening-title" aria-busy={Boolean(busy)}>
      <div className="screening__head">
        <h2 id="screening-title" ref={headingRef} tabIndex={-1} className="screening__title">
          오늘의 상영작
        </h2>
      </div>

      {/* One curator line and the notices up front; the quoted sentences fold
          away so the tickets lead. A notice is never folded. */}
      <div className="reading">
        {line && !recalculating && <p className="reading__line">{line}</p>}
        {result.source === 'local-fallback' && !recalculating && (
          <div className="notice notice--caution">
            <CloudOff size={18} aria-hidden="true" />
            <p className="notice__text">{FALLBACK_NOTICE}</p>
          </div>
        )}
        {/* Mounted with the result so the sentence is announced when it appears. */}
        <div className="reading__rating" role="status">
          {ratingChanged && !recalculating && (
            <div className="notice notice--caution">
              <SlidersHorizontal size={18} aria-hidden="true" />
              <p className="notice__text">{RATING_RECALC_NOTICE}</p>
            </div>
          )}
        </div>
        {notice && !recalculating && (
          <div className={`notice notice--${notice.tone}`} role="status">
            <Icon size={18} aria-hidden="true" />
            <div>
              <p className="notice__text">{notice.text}</p>
              {notice.hint && <p className="notice__hint">{notice.hint}</p>}
            </div>
          </div>
        )}
        {!recalculating && (
          <details className="reading__more">
            <summary>
              <ChevronDown size={16} aria-hidden="true" className="reading__chev" />
              어떤 문장을 보고 골랐는지 보기
            </summary>
            <div className="reading__detail">
              {result.topic.length > 0 && (
                <>
                  <p className="reading__detail-label">이 문장을 봤어요</p>
                  <ul className="quotes">
                    {result.topic.map((t, i) => (
                      <li key={i}>“{clip(t)}”</li>
                    ))}
                  </ul>
                </>
              )}
              {result.appliedAxes.length === 0 && (
                <p className="reading__detail-note">따로 뺀 장면은 없어요.</p>
              )}
              <p className="reading__aside">짐작이 빗나갔다면 일기 문장을 고쳐 다시 골라 보세요.</p>
            </div>
          </details>
        )}
      </div>

      <p className={`screening__status${working ? '' : ' is-empty'}`} role="status">
        {working}
      </p>

      {hasItems && !recalculating && (
        <>
          <div className="tickets" ref={ticketsRef}>
            {result.items.map((item, i) => (
              <Ticket
                key={item.id}
                item={item}
                meta={metaFor(item.id)}
                order={i + 1}
                onOpen={setOpenId}
              />
            ))}
          </div>
          <div className="reroll">
            {next.mode !== 'none' && (
              <button
                type="button"
                className="btn btn--ghost"
                disabled={Boolean(busy)}
                onClick={rerollClick}
              >
                <next.Icon size={16} aria-hidden="true" />
                {next.text}
              </button>
            )}
            {next.mode === 'restart' && (
              <p className="reroll__note">이 일기에 맞는 영화는 다 보여 드렸어요.</p>
            )}
            {next.mode === 'none' && <p className="reroll__note">{onlyThese(result.items.length)}</p>}
            <p className="sr-only" role="status">
              {announce}
            </p>
          </div>
        </>
      )}

      {!hasItems && !recalculating && (
        <div className="screening__empty">
          <button type="button" className="btn btn--ghost" onClick={onEdit}>
            <PenLine size={16} aria-hidden="true" />
            일기 문장 고치기
          </button>
        </div>
      )}

      {!recalculating && (
        <CorrectionPanel
          key={runId}
          appliedAxes={result.appliedAxes}
          corrected={corrected}
          extraAxes={result.extraAxes}
          busy={Boolean(busy)}
          onApply={onCorrect}
        />
      )}

      <div className="screening__actions">
        {hasItems &&
          !recalculating &&
          (saved ? (
            <p className="saved" role="status">
              <BookmarkCheck size={18} aria-hidden="true" />
              일기장에 담았어요.
              <button type="button" className="link-btn" onClick={onOpenJournal}>
                일기장 보기
              </button>
            </p>
          ) : (
            <button type="button" className="btn btn--ghost" disabled={Boolean(busy)} onClick={onSave}>
              <BookmarkPlus size={16} aria-hidden="true" />
              일기장에 담기
            </button>
          ))}
        <button type="button" className="link-btn" onClick={onNew}>
          새 일기 쓰기
        </button>
      </div>
      {saveError && (
        <p className="store-error" role="alert">
          {saveError}
        </p>
      )}
      <MovieDialog movie={openMovie} onClose={() => setOpenId(null)} />
    </section>
  )
})

export default ScreeningResult
