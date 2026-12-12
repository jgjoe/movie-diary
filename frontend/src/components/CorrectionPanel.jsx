import { useState } from 'react'
import { Check, LockKeyhole } from 'lucide-react'
import { AXES, correctionAxes } from '../lib/prototypeRecommender.js'

export default function CorrectionPanel({ appliedAxes, corrected, extraAxes, onApply }) {
  const [picked, setPicked] = useState([])
  const toggle = (k) =>
    setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
  const chosen = correctionAxes(picked, appliedAxes)

  if (corrected) {
    return (
      <section className="correction correction--done" aria-labelledby="correction-title">
        <h3 id="correction-title" className="correction__title">
          <LockKeyhole size={16} aria-hidden="true" />
          1회 교정을 반영했어요
        </h3>
        <p className="correction__text">
          고른 요소({extraAxes.join(', ')})를 더 빼고 다시 골랐어요. 교정은 일기 한 편에 한
          번만 할 수 있고, 새 일기를 쓰면 다시 열려요.
        </p>
      </section>
    )
  }

  return (
    <section className="correction" aria-labelledby="correction-title">
      <h3 id="correction-title" className="correction__title">
        이 중 빼고 싶은 것이 있나요?
      </h3>
      <p className="correction__text">
        고르면 그 요소가 없는 작품으로 한 번 더 골라 드려요. 한 번만 고칠 수 있어요.
      </p>
      <div className="axis-chips" role="group" aria-label="뺄 요소">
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
              {k}
              {applied && <span className="chip__note">이미 걸렀어요</span>}
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className="btn btn--ghost"
        disabled={!chosen.length}
        onClick={() => chosen.length && onApply(chosen)}
      >
        {chosen.length ? `${chosen.join(', ')} 빼고 다시 고르기` : '뺄 요소를 골라 주세요'}
      </button>
    </section>
  )
}
