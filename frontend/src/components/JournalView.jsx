import { useState } from 'react'
import { BookOpen, ChevronDown, Trash2 } from 'lucide-react'
import MovieDialog from './MovieDialog.jsx'
import { splitReason } from '../lib/prototypeRecommender.js'
import { axisPhrase } from '../lib/axisLabels.js'
import { mergeMovie } from '../lib/movieMedia.js'
import { IS_ANDROID_APP } from '../lib/features.js'
import { journalNote } from './appCopy.js'

function removedMark(entry) {
  if (entry.status === 'unconfirmed')
    return { key: 'removed', className: 'mark mark--unconfirmed', text: '제외 일부 미확인' }
  const removed = axisPhrase(entry.appliedAxes)
  if (!removed) return null
  if (entry.status === 'honored')
    return { key: 'removed', className: 'mark mark--honored', text: `뺀 장면 · ${removed}` }
  return null
}

function ConfirmRow({ text, confirmLabel, onConfirm, onCancel }) {
  return (
    <div className="confirm" role="alertdialog" aria-label={text}>
      <p className="confirm__text">{text}</p>
      <div className="confirm__actions">
        <button type="button" className="btn btn--danger btn--sm" onClick={onConfirm} autoFocus>
          {confirmLabel}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={onCancel}>
          그대로 두기
        </button>
      </div>
    </div>
  )
}

// '2026년 12월 13일 일요일' → a big '12.13' on the stub with year and weekday
// beneath; anything else is shown as written.
function stubDate(date) {
  const m = /(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*(\S+)?/.exec(date ?? '')
  if (!m) return null
  return { day: `${m[2]}.${m[3].padStart(2, '0')}`, sub: [m[1], m[4]].filter(Boolean).join(' · ') }
}

function Entry({ entry, onDelete, onOpenMovie }) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const stub = stubDate(entry.date)
  const marks = [removedMark(entry)].filter(Boolean)
  return (
    <li className="entry">
      {/* The stub torn off at the perforation: when this screening happened. */}
      <div className="entry__stub">
        {stub ? (
          <p className="entry__date">
            <span className="sr-only">{entry.date}</span>
            <span className="entry__day" aria-hidden="true">
              {stub.day}
            </span>
            <span className="entry__sub" aria-hidden="true">
              {stub.sub}
            </span>
          </p>
        ) : (
          <p className="entry__date entry__date--raw">{entry.date ?? '날짜 기록 없음'}</p>
        )}
      </div>

      <div className="entry__main">
        {marks.length > 0 && (
          <div className="entry__marks">
            {marks.map((m) => (
              <span key={m.key} className={m.className}>
                {m.text}
              </span>
            ))}
          </div>
        )}

        <p className={`entry__diary${open ? '' : ' is-clamped'}`}>{entry.diary || '(본문 없음)'}</p>

        {entry.movies.length > 0 && (
          <div className="entry__movies">
            <p className="entry__movies-label">그날의 상영작</p>
            <ol className={open ? 'entry__movie-list is-open' : 'entry__movie-list'}>
              {entry.movies.map((m) => (
                <li key={m.id}>
                  {/* A kept record stays as written even with adult titles
                      switched off; the mark only says what it was. */}
                  <span className="entry__movie-title">
                    <button
                      type="button"
                      className="entry__movie-open"
                      aria-haspopup="dialog"
                      onClick={() => onOpenMovie(m)}
                    >
                      {m.title}
                    </button>
                    {m.rating === '18' && (
                      <span className="mark mark--adult">
                        <span aria-hidden="true">청불</span>
                        <span className="sr-only">청소년관람불가</span>
                      </span>
                    )}
                  </span>
                  {open && m.reason && (
                    <span className="entry__movie-reason">{splitReason(m.reason).sentence}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        )}

        {confirming ? (
          <ConfirmRow
            text="이 일기를 지울까요? 지우면 되돌릴 수 없어요."
            confirmLabel="지우기"
            onConfirm={() => onDelete(entry.id)}
            onCancel={() => setConfirming(false)}
          />
        ) : (
          <div className="entry__actions">
            <button
              type="button"
              className="link-btn"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              <ChevronDown size={16} aria-hidden="true" className={open ? 'is-flipped' : ''} />
              {open ? '접기' : '펼쳐 보기'}
            </button>
            <button type="button" className="icon-btn" onClick={() => setConfirming(true)}>
              <Trash2 size={16} aria-hidden="true" />
              <span>지우기</span>
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

export default function JournalView({
  entries,
  storageOk,
  storeError,
  onDelete,
  onDeleteAll,
  onWrite,
  metaFor = () => null,
  app = IS_ANDROID_APP,
}) {
  const [confirmAll, setConfirmAll] = useState(false)
  const note = journalNote(app)
  // A kept film opens with what the journal stored, filled in from today's
  // catalog card when the film is still on the list. Only its place is kept,
  // so an open sheet follows the journal when a reported sentence is removed.
  const [opened, setOpened] = useState(null)
  const kept = opened
    ? entries.find((e) => e.id === opened.entryId)?.movies.find((m) => m.id === opened.movieId)
    : null
  const openMovie = kept
    ? mergeMovie(metaFor(kept.id), {
        id: kept.id,
        title: kept.title,
        rating: kept.rating,
        year: kept.year,
        reason: kept.reason,
      })
    : null
  return (
    <section className="view" aria-labelledby="journal-title">
      <div className="view__head">
        <h1 id="journal-title" className="view__title">
          내 일기장
        </h1>
        {storageOk && <p className="view__note">{note.where}</p>}
      </div>

      {!storageOk && (
        <p className="store-error" role="alert">
          {note.blocked}
        </p>
      )}

      {storeError && (
        <p className="store-error" role="alert">
          {storeError}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="empty">
          <BookOpen size={28} aria-hidden="true" />
          <p className="empty__title">아직 담긴 일기가 없어요</p>
          <p className="empty__text">‘일기장에 담기’를 누르면 여기에 모여요.</p>
          <button type="button" className="btn btn--lamp" onClick={onWrite}>
            일기 쓰러 가기
          </button>
        </div>
      ) : (
        <>
          <div className="journal-bar">
            <p className="journal-bar__count">일기 {entries.length}개</p>
            {confirmAll ? (
              <ConfirmRow
                text={`일기 ${entries.length}개를 모두 지울까요? 되돌릴 수 없어요.`}
                confirmLabel="모두 지우기"
                onConfirm={() => {
                  onDeleteAll()
                  setConfirmAll(false)
                }}
                onCancel={() => setConfirmAll(false)}
              />
            ) : (
              <button type="button" className="icon-btn" onClick={() => setConfirmAll(true)}>
                <Trash2 size={16} aria-hidden="true" />
                <span>전체 지우기</span>
              </button>
            )}
          </div>
          <ol className="entries">
            {entries.map((e) => (
              <Entry
                key={e.id}
                entry={e}
                onDelete={onDelete}
                onOpenMovie={(m) => setOpened({ entryId: e.id, movieId: m.id })}
              />
            ))}
          </ol>
        </>
      )}
      <MovieDialog movie={openMovie} onClose={() => setOpened(null)} />
    </section>
  )
}
