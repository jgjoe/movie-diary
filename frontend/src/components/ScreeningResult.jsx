import { forwardRef, useRef, useState } from 'react'
import {
  BookmarkCheck,
  BookmarkPlus,
  ChevronDown,
  CircleAlert,
  CircleCheck,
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
import { curatorLine } from './screeningCopy.js'

const noticeIcon = { kept: CircleCheck, caution: CircleAlert, hold: PauseCircle }

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Label for the reroll button: next films, back to the first three once every
// eligible film was shown, or a disabled note when there was never another.
function rerollLabel({ hasMore, rerolls }) {
  if (hasMore) return { mode: 'next', text: '다른 영화 보기', Icon: RefreshCw }
  if (rerolls > 0) return { mode: 'restart', text: '처음 추천으로 돌아가기', Icon: RotateCcw }
  return { mode: 'none', text: '다른 적격 작품이 없어요', Icon: null }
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
  const hasItems = result.items.length > 0
  const ticketsRef = useRef(null)
  const [openId, setOpenId] = useState(null)
  const openMovie = openId ? metaFor(openId) : null
  const next = rerollLabel(reroll ?? { hasMore: false, rerolls: 0 })

  // The button sits under the tickets; when the new first ticket has scrolled
  // above the screen (stacked tickets on a phone), bring it back into view.
  const rerollClick = () => {
    onReroll()
    requestAnimationFrame(() => {
      const el = ticketsRef.current
      if (el && el.getBoundingClientRect().top < 0)
        el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    })
  }

  return (
    <section className="screening" aria-labelledby="screening-title">
      <div className="screening__head">
        <h2 id="screening-title" ref={headingRef} tabIndex={-1} className="screening__title">
          오늘의 상영작
        </h2>
        {corrected && <span className="stamp">1회 교정 반영</span>}
      </div>

      {/* One curator line and the filtered axes up front; the quoted sentences
          fold away so the tickets lead. The claim notice is never folded. */}
      <div className="reading">
        <p className="reading__line">
          {curatorLine(result)}
        </p>
        {result.appliedAxes.length > 0 && (
          <div className="reading__axes">
            <span className="reading__axes-label" id="reading-axes">
              걸러 낸 요소
            </span>
            <ul className="tags" aria-labelledby="reading-axes">
              {result.appliedAxes.map((k) => (
                <li key={k} className="tag tag--axis">
                  {k}
                </li>
              ))}
            </ul>
          </div>
        )}
        {/* Mounted with the result so the sentence is announced when it appears. */}
        <div className="reading__rating" role="status">
          {ratingChanged && (
            <div className="notice notice--caution">
              <SlidersHorizontal size={18} aria-hidden="true" />
              <p className="notice__text">{RATING_RECALC_NOTICE}</p>
            </div>
          )}
        </div>
        {notice && (
          <div className={`notice notice--${notice.tone}`} role="status">
            <Icon size={18} aria-hidden="true" />
            <div>
              <p className="notice__text">{notice.text}</p>
              {notice.hint && <p className="notice__hint">{notice.hint}</p>}
            </div>
          </div>
        )}
        <details className="reading__more">
          <summary>
            <ChevronDown size={16} aria-hidden="true" className="reading__chev" />
            일기에서 읽어 낸 근거 보기
          </summary>
          <div className="reading__detail">
            {result.topic.length > 0 && (
              <>
                <p className="reading__detail-label">눈여겨본 문장</p>
                <ul className="quotes">
                  {result.topic.map((t, i) => (
                    <li key={i}>“{clip(t)}”</li>
                  ))}
                </ul>
              </>
            )}
            {result.appliedAxes.length === 0 && (
              <p className="reading__detail-note">따로 뺀 요소는 없어요.</p>
            )}
            <p className="reading__aside">
              짐작이 빗나갔다면 일기 문장을 고쳐 다시 골라 보세요. 감정을 단정하지 않고, 적힌
              표현만으로 골라요.
            </p>
          </div>
        </details>
      </div>

      {hasItems && (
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
            <button
              type="button"
              className="btn btn--ghost"
              disabled={next.mode === 'none'}
              onClick={rerollClick}
            >
              {next.Icon && <next.Icon size={16} aria-hidden="true" />}
              {next.text}
            </button>
            {next.mode === 'restart' && (
              <p className="reroll__note">조건에 맞는 작품을 모두 보여 드렸어요.</p>
            )}
            {next.mode === 'none' && (
              <p className="reroll__note">같은 조건에서는 지금 고른 작품이 전부예요.</p>
            )}
            <p className="sr-only" role="status">
              {announce}
            </p>
          </div>
        </>
      )}

      {!hasItems && (
        <div className="screening__empty">
          <button type="button" className="btn btn--ghost" onClick={onEdit}>
            <PenLine size={16} aria-hidden="true" />
            일기 문장 고치기
          </button>
        </div>
      )}

      {(hasItems || corrected) && (
        <CorrectionPanel
          key={runId}
          appliedAxes={result.appliedAxes}
          corrected={corrected}
          extraAxes={result.extraAxes}
          onApply={onCorrect}
        />
      )}

      <div className="screening__actions">
        {saved ? (
          <p className="saved" role="status">
            <BookmarkCheck size={18} aria-hidden="true" />
            일기장에 담았어요.
            <button type="button" className="link-btn" onClick={onOpenJournal}>
              일기장 보기
            </button>
          </p>
        ) : (
          <button type="button" className="btn btn--ghost" onClick={onSave}>
            <BookmarkPlus size={16} aria-hidden="true" />
            이 일기를 일기장에 담기
          </button>
        )}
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
