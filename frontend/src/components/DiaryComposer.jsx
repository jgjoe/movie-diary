import { useId, useLayoutEffect, useState } from 'react'
import { Lock } from 'lucide-react'
import { EXAMPLES } from '../lib/examples.js'
import { AI_ENABLED, IS_ANDROID_APP } from '../lib/features.js'
import { LOADING_COPY } from './screeningCopy.js'
import { privacyNote } from './appCopy.js'

const MAX = 2000

// The page grows with the diary instead of offering a resize grip; past the
// CSS max-height it scrolls inside the ruled paper.
function useAutoHeight(ref, value) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [ref, value])
}

function today() {
  return new Date().toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })
}

export default function DiaryComposer({
  value,
  onChange,
  undo: keptUndo,
  onUndoChange,
  onSubmit,
  textareaRef,
  dirty = false,
  busy = false,
  online = AI_ENABLED,
  app = IS_ANDROID_APP,
}) {
  const empty = !value.trim()
  const dateId = useId()
  const noteId = useId()
  // What was on the page before an example replaced it, until the next edit.
  // App owns it so deleting a diary clears it too; alone, the composer keeps it.
  const [ownUndo, setOwnUndo] = useState(null)
  const undo = onUndoChange ? keptUndo : ownUndo
  const setUndo = onUndoChange ?? setOwnUndo
  useAutoHeight(textareaRef, value)
  const submit = (e) => {
    e.preventDefault()
    if (!empty && !busy) onSubmit()
  }
  const fillExample = (text) => {
    const mine = value.trim() && !EXAMPLES.some((ex) => ex.text === value)
    if (mine && undo === null) setUndo(value)
    onChange(text)
  }
  return (
    <form className="composer" onSubmit={submit} aria-busy={busy}>
      <div className="page">
        <div className="page__head">
          <p id={dateId} className="page__date">
            {today()}
          </p>
          <span className="page__count" aria-live="off">
            {value.length.toLocaleString('ko-KR')} / {MAX.toLocaleString('ko-KR')}
          </span>
        </div>
        <textarea
          id="diary"
          ref={textareaRef}
          className="page__text"
          aria-label="오늘 일기"
          aria-describedby={`${dateId} ${noteId}`}
          value={value}
          maxLength={MAX}
          rows={7}
          placeholder="퇴근길에 비가 왔다. 오늘은 조용한 영화가 보고 싶다…"
          onChange={(e) => {
            setUndo(null)
            onChange(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
          }}
        />
        <p id={noteId} className="page__privacy">
          <Lock size={14} aria-hidden="true" />
          <span>{privacyNote(app)[online ? 'online' : 'local']}</span>
        </p>
      </div>

      <div className="composer__row">
        <div className="examples" role="group" aria-labelledby="examples-label">
          <span id="examples-label" className="examples__label">
            예시 일기
          </span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className={`chip chip--quiet${value === ex.text ? ' is-on' : ''}`}
              aria-pressed={value === ex.text}
              onClick={() => fillExample(ex.text)}
            >
              {ex.label}
            </button>
          ))}
        </div>
        <button type="submit" className="btn btn--lamp" disabled={empty || busy}>
          {dirty ? '고친 일기로 다시 고르기' : '오늘의 상영작 고르기'}
        </button>
      </div>
      {undo !== null && (
        <p className="composer__undo">
          쓰던 일기를 예시로 바꿨어요.
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              onChange(undo)
              setUndo(null)
            }}
          >
            쓰던 일기 되돌리기
          </button>
        </p>
      )}
      {/* Always mounted so the polite live region announces the change. */}
      <p className="composer__status" role="status">
        {busy ? LOADING_COPY.submit : ''}
        {!busy && dirty && <span className="sr-only">일기를 고쳤어요. 고친 내용으로 다시 고를 수 있어요.</span>}
      </p>
    </form>
  )
}
