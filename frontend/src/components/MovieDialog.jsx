import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import PosterPlaceholder, { RatingMark } from './PosterPlaceholder.jsx'

const directionLabel = {
  위로: '마음을 다독이고 싶을 때',
  이어가기: '지금 기분을 이어 가고 싶을 때',
  해소: '속을 시원하게 풀고 싶을 때',
  기분전환: '기분을 바꾸고 싶을 때',
}

export default function MovieDialog({ movie, onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (movie && !dialog.open) dialog.showModal()
    if (!movie && dialog.open) dialog.close()
  }, [movie])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {movie && (
        <div className="sheet__body">
          <button type="button" className="sheet__close" aria-label="닫기" onClick={onClose}>
            <X size={20} aria-hidden="true" />
          </button>
          <div className="sheet__poster">
            <PosterPlaceholder movie={movie} size="lg" showTitle={false} showRating={false} showTopics={false} />
          </div>
          <div className="sheet__info">
            <h2 id="sheet-title" className="sheet__title">
              {movie.title}
            </h2>
            {movie.rating && (
              <p className="ticket__rating">
                <RatingMark size="sm" /> 전체관람가 · 영화진흥위원회 등급 확인
              </p>
            )}
            <p className="sheet__note">{movie.note}</p>
            <dl className="sheet__facts">
              <div>
                <dt>주제</dt>
                <dd>
                  <ul className="tags">
                    {movie.topics.map((t) => (
                      <li key={t} className="tag">
                        {t}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt>어울리는 때</dt>
                <dd>
                  {movie.directions
                    .map((d) => directionLabel[d])
                    .filter(Boolean)
                    .join(', ')}
                </dd>
              </div>
              <div>
                <dt>줄거리</dt>
                <dd>{movie.synopsis ?? '검수 전이라 아직 보여 드리지 않아요.'}</dd>
              </div>
              <div>
                <dt>볼 수 있는 곳</dt>
                <dd>
                  {movie.ott ? (
                    <a href={movie.ott} target="_blank" rel="noopener noreferrer">
                      JustWatch에서 확인
                    </a>
                  ) : (
                    '시청처 정보는 확인 중이에요.'
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </dialog>
  )
}
