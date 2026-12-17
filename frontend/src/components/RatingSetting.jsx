import { useId } from 'react'
import { RatingMark } from './PosterPlaceholder.jsx'

// The one catalog setting. It lives under the diary page and above the shelf,
// never between the visitor and the page they are writing on.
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
        <span className="rating-setting__title">청소년관람불가 작품 포함</span>
        <span className="rating-setting__state" aria-hidden="true">
          {on ? '켜짐' : '꺼짐'}
        </span>
        <span className="switch" aria-hidden="true">
          <span className="switch__thumb" />
        </span>
      </button>
      <p id={descId} className="rating-setting__desc">
        극장에서 청소년관람불가로 개봉한 {adultCount}편도 추천과 둘러보기에 넣어요. 기본은
        꺼져 있고, 아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만 골라요. 이 설정은 이
        기기에만 저장돼요.
      </p>
      {warning && (
        <p className="rating-setting__desc rating-setting__warn" role="alert">
          {warning}
        </p>
      )}
    </div>
  )
}
