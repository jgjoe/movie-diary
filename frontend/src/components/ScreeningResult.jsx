import { forwardRef } from 'react'
import { BookmarkCheck, BookmarkPlus, CircleAlert, CircleCheck, PauseCircle, PenLine } from 'lucide-react'
import Ticket from './Ticket.jsx'
import CorrectionPanel from './CorrectionPanel.jsx'
import { claimNotice } from '../lib/prototypeRecommender.js'

const noticeIcon = { kept: CircleCheck, caution: CircleAlert, hold: PauseCircle }

function clip(s, n = 60) {
  return s.length > n ? s.slice(0, n).trimEnd() + '…' : s
}

const ScreeningResult = forwardRef(function ScreeningResult(
  { runId, result, corrected, saved, saveError, metaFor, onCorrect, onSave, onOpenJournal, onEdit, onNew },
  headingRef,
) {
  const notice = claimNotice(result)
  const Icon = notice ? noticeIcon[notice.tone] : null
  const hasItems = result.items.length > 0

  return (
    <section className="screening" aria-labelledby="screening-title">
      <div className="screening__head">
        <h2 id="screening-title" ref={headingRef} tabIndex={-1} className="screening__title">
          오늘의 상영작
        </h2>
        {corrected && <span className="stamp">1회 교정 반영</span>}
      </div>

      <div className="reading">
        <h3 className="reading__title">일기에서 읽어 낸 것</h3>
        <dl className="reading__list">
          <div>
            <dt>고른 방향</dt>
            <dd>
              {result.intentPhrase
                ? `${result.intentPhrase}으로 골라 봤어요.`
                : '바라는 방향이 뚜렷하지 않아 고루 골랐어요.'}
            </dd>
          </div>
          <div>
            <dt>눈여겨본 문장</dt>
            <dd>
              <ul className="quotes">
                {result.topic.map((t, i) => (
                  <li key={i}>“{clip(t)}”</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt>걸러 낸 요소</dt>
            <dd>
              {result.appliedAxes.length ? (
                <ul className="tags">
                  {result.appliedAxes.map((k) => (
                    <li key={k} className="tag tag--axis">
                      {k}
                    </li>
                  ))}
                </ul>
              ) : (
                '따로 뺀 요소는 없어요.'
              )}
            </dd>
          </div>
        </dl>
        {notice && (
          <div className={`notice notice--${notice.tone}`} role="status">
            <Icon size={18} aria-hidden="true" />
            <div>
              <p className="notice__text">{notice.text}</p>
              {notice.hint && <p className="notice__hint">{notice.hint}</p>}
            </div>
          </div>
        )}
        <p className="reading__aside">
          짐작이 빗나갔다면 일기 문장을 고쳐 다시 골라 보세요. 감정을 단정하지 않고, 적힌 표현만으로
          골라요.
        </p>
      </div>

      {hasItems && (
        <div className="tickets">
          {result.items.map((item, i) => (
            <Ticket key={item.id} item={item} meta={metaFor(item.id)} order={i + 1} />
          ))}
        </div>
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
    </section>
  )
})

export default ScreeningResult
