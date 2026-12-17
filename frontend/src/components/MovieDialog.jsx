import { useEffect, useRef } from 'react'
import { ExternalLink, X } from 'lucide-react'
import PosterPlaceholder, { RatingMark } from './PosterPlaceholder.jsx'
import { ratingInfo } from './ratingCopy.js'
import { buildOttSearchLinks } from '../lib/ottSearchLinks.js'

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

  const info = movie ? ratingInfo(movie.rating) : null
  const byline = movie
    ? [movie.year, movie.director && `${movie.director} 감독`].filter(Boolean).join(' · ')
    : ''
  const links = movie ? buildOttSearchLinks({ title: movie.title, year: movie.year }) : []
  const when = movie
    ? movie.directions
        .map((d) => directionLabel[d])
        .filter(Boolean)
        .join(', ')
    : ''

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
            {(info || byline) && (
              <p className="ticket__rating sheet__meta">
                {info && (
                  <>
                    <RatingMark rating={movie.rating} size="sm" decorative />
                    <span>{info.label}</span>
                  </>
                )}
                {info && byline && <span aria-hidden="true">·</span>}
                {byline && <span>{byline}</span>}
              </p>
            )}
            {movie.synopsis && <p className="sheet__synopsis">{movie.synopsis}</p>}
            <dl className="sheet__facts">
              {movie.note && (
                <div>
                  <dt>오늘극장 한마디</dt>
                  <dd>{movie.note}</dd>
                </div>
              )}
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
              {when && (
                <div>
                  <dt>어울리는 때</dt>
                  <dd>{when}</dd>
                </div>
              )}
            </dl>
            {links.length > 0 && (
              <section className="watch" aria-labelledby="watch-title">
                <h3 id="watch-title" className="watch__title">
                  볼 수 있는 곳 찾기
                </h3>
                <div className="watch__links">
                  {links.map((l) => (
                    <a
                      key={l.label}
                      className="btn btn--ghost btn--sm"
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${l.label}에서 찾기 (새 창)`}
                    >
                      {l.label}에서 찾기
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  ))}
                </div>
                <p className="watch__hint">
                  새 창에서 검색 결과가 열려요. 영화 제목과 개봉 연도만 넘기고, 일기는 보내지 않아요. 시청처와
                  가격은 이동한 사이트에서 확인해 주세요.
                </p>
              </section>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
