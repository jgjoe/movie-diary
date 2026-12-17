import { useState } from 'react'
import { Check } from 'lucide-react'
import { AXES, correctionAxes } from '../lib/prototypeRecommender.js'
import { axisLabel, axisPhrase, josa } from '../lib/axisLabels.js'

// Scenes to take out, once per diary. The engine keys stay internal; the
// chips say what a person would say.
export default function CorrectionPanel({ status, appliedAxes, corrected, extraAxes, onApply, busy = false }) {
  const [picked, setPicked] = useState([])
  const toggle = (k) =>
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const chosen = correctionAxes(picked, appliedAxes)

  if (corrected) {
    const removed = axisPhrase(extraAxes)
    return (
      <section className="correction correction--done" aria-labelledby="correction-title">
        <h3 id="correction-title" className="correction__title">
          <Check size={16} aria-hidden="true" />
          {status === 'honored'
            ? `${josa(removed || '고른 장면', '을/를')} 빼고 다시 골랐어요`
            : '고른 장면이 모두 빠졌는지는 확인하지 못했어요'}
        </h3>
        <p className="correction__text">더 빼고 싶으면 새 일기로 시작해 주세요.</p>
      </section>
    )
  }

  return (
    <section className="correction" aria-labelledby="correction-title">
      <h3 id="correction-title" className="correction__title">
        빼고 싶은 장면이 있나요?
      </h3>
      <p className="correction__text">고르면 그 장면이 없는 영화로 한 번 더 골라 드려요.</p>
      <div className="axis-chips" role="group" aria-label="뺄 장면">
        {AXES.map((k) => {
          const applied = appliedAxes.includes(k)
          const on = chosen.includes(k)
          return (
            <button
              key={k}
              type="button"
              className={`chip chip--axis${on ? ' is-on' : ''}${applied ? ' is-applied' : ''}`}
              aria-pressed={applied ? undefined : on}
              disabled={applied}
              onClick={() => toggle(k)}
            >
              {(on || applied) && <Check size={14} aria-hidden="true" />}
              {axisLabel(k)}
              {applied && <span className="chip__note">{status === 'honored' ? '이미 뺐어요' : '제외 미확인'}</span>}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className="btn btn--ghost"
        disabled={!chosen.length || busy}
        onClick={() => chosen.length && onApply(chosen)}
      >
        빼고 다시 고르기
      </button>
    </section>
  )
}
