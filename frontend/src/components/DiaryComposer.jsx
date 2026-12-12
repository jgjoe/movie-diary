import { useLayoutEffect } from 'react'
import { Lock } from 'lucide-react'
import { EXAMPLES } from '../lib/examples.js'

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

export default function DiaryComposer({ value, onChange, onSubmit, textareaRef, dirty = false }) {
  const empty = !value.trim()
  useAutoHeight(textareaRef, value)
  const submit = (e) => {
    e.preventDefault()
    if (!empty) onSubmit()
  }
  return (
    <form className="composer" onSubmit={submit}>
      <div className="page">
        <div className="page__head">
          <label htmlFor="diary" className="page__date">
            {today()}
          </label>
          <span className="page__count" aria-live="off">
            {value.length.toLocaleString('ko-KR')} / {MAX.toLocaleString('ko-KR')}
          </span>
        </div>
        <textarea
          id="diary"
          ref={textareaRef}
          className="page__text"
          value={value}
          maxLength={MAX}
          rows={7}
          placeholder="오늘 있었던 일, 마음에 남은 장면, 보고 싶은 분위기나 피하고 싶은 장면을 편하게 적어 주세요."
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
          }}
        />
        <p className="page__privacy">
          <Lock size={14} aria-hidden="true" />
          이 글은 이 기기에서만 읽어요. 어디로도 보내지 않아요.
        </p>
      </div>

      <div className="composer__row">
        <div className="examples" role="group" aria-labelledby="examples-label">
          <span id="examples-label" className="examples__label">
            예시로 채워 보기
          </span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              className="chip chip--quiet"
              onClick={() => onChange(ex.text)}
            >
              {ex.label}
            </button>
          ))}
        </div>
        <button type="submit" className="btn btn--lamp" disabled={empty}>
          {dirty ? '고친 일기로 다시 고르기' : '오늘의 상영작 고르기'}
        </button>
      </div>
      {/* Always mounted so the polite live region announces the change. */}
      <p className="composer__dirty" role="status">
        {dirty && '일기를 고쳤어요. 버튼을 누르면 고친 내용으로 다시 골라 드려요.'}
      </p>
    </form>
  )
}
