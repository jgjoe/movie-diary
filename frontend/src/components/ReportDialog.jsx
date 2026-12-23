import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { submitRecommendationReport } from '../lib/reportClient.js'
import { REPORT_CATEGORIES, extractSafeReasonText, reportItemKey } from '../lib/reportSchema.js'
import { APP_TARGET } from '../lib/features.js'
import { REPORT_DONE, reportErrorMessage, reportPrivacyNote } from './reportCopy.js'

// Reports still on their way: key -> { category, request }. Closing the sheet
// does not take a report back, so opening it again for the same pick shows and
// joins that request, never a second one.
const inFlight = new Map()

const keyOf = ({ item }) => reportItemKey(item.id, item.reason)

function send(target, category) {
  const { item, source, diary } = target
  const key = keyOf(target)
  if (!inFlight.has(key)) {
    const request = submitRecommendationReport({
      category,
      movieId: item.id,
      title: item.title,
      rating: item.rating ?? null,
      source,
      reasonText: extractSafeReasonText(item.reason, diary, category),
      appTarget: APP_TARGET,
    }).finally(() => inFlight.delete(key))
    inFlight.set(key, { category, request })
  }
  return inFlight.get(key)
}

export function ReportForm({ target, reportedCategory = null, onReported, onClose }) {
  const [joined] = useState(() => inFlight.get(keyOf(target)) ?? null)
  const [category, setCategory] = useState(joined?.category ?? null)
  // 'idle' | 'sending' | 'done'
  const [progress, setProgress] = useState(joined ? 'sending' : 'idle')
  const phase = reportedCategory ? 'done' : progress
  const [error, setError] = useState(null)
  const sending = phase === 'sending'

  const settle = (result) => {
    if (!result.ok) setError(reportErrorMessage(result.code))
    setProgress(result.ok ? 'done' : 'idle')
  }

  // The form that sent the report records it, even after it was closed; a
  // reopened one only follows along.
  useEffect(() => {
    joined?.request.then(settle)
  }, [joined])

  const submit = async (e) => {
    e.preventDefault()
    if (!category || phase !== 'idle') return
    setError(null)
    setProgress('sending')
    const result = await send(target, category).request
    if (result.ok) onReported(target.item, category)
    settle(result)
  }

  return (
    <div className="info report">
      <button type="button" className="sheet__close" aria-label="닫기" onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
      <h2 id="report-title" className="sheet__title">
        이 추천 신고하기
      </h2>
      <p className="report__movie">{target.item.title}</p>
      {phase !== 'done' && (
        <form onSubmit={submit}>
          <fieldset className="report__options" disabled={sending} aria-describedby="report-note">
            <legend className="sr-only">신고 사유</legend>
            {REPORT_CATEGORIES.map((c) => (
              <label key={c.id} className="report__option">
                <input
                  type="radio"
                  name="report-category"
                  value={c.id}
                  checked={category === c.id}
                  onChange={() => setCategory(c.id)}
                />
                {c.label}
              </label>
            ))}
          </fieldset>
          <p id="report-note" className="report__note" aria-live="polite">
            {reportPrivacyNote(category)}
          </p>
          {error && (
            <p className="store-error" role="alert">
              {error}
            </p>
          )}
          {/* aria-disabled while sending: the button keeps keyboard focus. */}
          <button
            type="submit"
            className="btn btn--lamp report__action"
            disabled={!category}
            aria-disabled={sending || undefined}
          >
            {sending ? '보내고 있어요…' : '신고 보내기'}
          </button>
        </form>
      )}
      {/* Mounted from the start so the sentence is announced when it appears. */}
      <p className="report__done" role="status">
        {phase === 'done' ? REPORT_DONE : null}
      </p>
      {phase === 'done' && (
        <button type="button" className="btn btn--ghost report__action" onClick={onClose} autoFocus>
          닫기
        </button>
      )}
    </div>
  )
}

// target: { item, source, diary }, kept as it was when the sheet opened, so a
// reroll that lands meanwhile cannot change what is being reported.
export default function ReportDialog({ target, reportedCategory = null, onReported, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (target && !dialog.open) dialog.showModal()
    if (!target && dialog.open) dialog.close()
  }, [target])
  // Every way out closes the dialog first, so onClose runs once, after the
  // browser has given focus back.
  const close = () => ref.current?.close()

  return (
    <dialog
      ref={ref}
      className="sheet sheet--report"
      aria-labelledby="report-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      {target && (
        <ReportForm
          target={target}
          reportedCategory={reportedCategory}
          onReported={onReported}
          onClose={close}
        />
      )}
    </dialog>
  )
}
