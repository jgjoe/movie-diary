import { Search } from 'lucide-react'
import PosterPlaceholder, { RatingMark } from './PosterPlaceholder.jsx'
import { ratingInfo } from './ratingCopy.js'
import { splitReason } from '../lib/prototypeRecommender.js'

export default function Ticket({ item, meta, order, onOpen }) {
  const { tags, sentence } = splitReason(item.reason)
  const rating = item.rating ?? meta?.rating ?? null
  const info = ratingInfo(rating)
  const movie = { id: item.id, title: item.title, group: meta?.group, topics: meta?.topics, rating }
  const byline = [meta?.year, meta?.director && `${meta.director} 감독`].filter(Boolean).join(' · ')
  return (
    <article className="ticket" aria-labelledby={`ticket-${item.id}`}>
      <div className="ticket__poster">
        <PosterPlaceholder movie={movie} size="md" showTitle={false} showRating={false} />
      </div>
      <div className="ticket__body">
        <p className="ticket__order">{order}번째 상영작</p>
        <h3 id={`ticket-${item.id}`} className="ticket__title">
          {item.title}
        </h3>
        {(info || byline) && (
          <p className="ticket__rating">
            {info && (
              <>
                <RatingMark rating={rating} size="sm" decorative />
                <span>{info.label}</span>
              </>
            )}
            {info && byline && <span aria-hidden="true">·</span>}
            {byline && <span className="ticket__byline">{byline}</span>}
          </p>
        )}
        <div className="ticket__why">
          <p className="ticket__why-label">고른 이유</p>
          {tags.length > 0 && (
            <ul className="tags" aria-label="맞춘 단서">
              {tags.map((t) => (
                <li key={t} className="tag">
                  {t}
                </li>
              ))}
            </ul>
          )}
          <p className="ticket__reason">{sentence}</p>
        </div>
        {item.synopsis && (
          <p className="ticket__synopsis">
            <span className="ticket__synopsis-label">소개</span>
            {item.synopsis}
          </p>
        )}
        {onOpen && (
          <button
            type="button"
            className="ticket__open link-btn"
            aria-haspopup="dialog"
            aria-label={`${item.title} 자세히 보기 · 시청처 찾기`}
            onClick={() => onOpen(item.id)}
          >
            <Search size={15} aria-hidden="true" />
            자세히 보기 · 시청처 찾기
          </button>
        )}
      </div>
    </article>
  )
}
