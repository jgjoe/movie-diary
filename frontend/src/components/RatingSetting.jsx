import { useId } from 'react'
import { RatingMark } from './PosterPlaceholder.jsx'

// The one catalog setting, as a single compact line under the diary page and
// above the shelf. What it does in detail lives in the footer's info sheet.
export default function RatingSetting({ on, onChange, adultCount, warning }) {
  const descId = useId()
  return (
    <div className={`rating-setting${on ? ' is-on' : ''}`}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={descId}
        className="rating-setting__toggle"
        onClick={() => onChange(!on)}
      >
        <RatingMark rating="18" size="sm" decorative />
        <span className="rating-setting__title">청소년관람불가 영화도 보기</span>
        <span className="switch" aria-hidden="true">
          <span className="switch__thumb" />
        </span>
      </button>
      <p id={descId} className="sr-only">
        켜면 청소년관람불가 {adultCount}편도 추천과 둘러보기에 넣어요. 아이와 함께 볼 영화라고 적으면
        켜 두어도 전체관람가만 골라요.
      </p>
      {warning && (
        <p className="rating-setting__warn" role="alert">
          {warning}
        </p>
      )}
    </div>
  )
}
