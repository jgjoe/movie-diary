import { Flag, Search } from 'lucide-react'
import { RatingMark } from './PosterPlaceholder.jsx'
import MoviePoster from './MoviePoster.jsx'
import WatchOffer from './WatchOffer.jsx'
import { ratingInfo } from './ratingCopy.js'
import { ORDINALS } from './screeningCopy.js'
import { HIDDEN_REASON } from './reportCopy.js'
import { splitReason } from '../lib/prototypeRecommender.js'
import { mergeMovie } from '../lib/movieMedia.js'

const INTENTS = new Set(['위로', '이어가기', '해소', '기분전환', '미정'])

// Year, director and rating on one wrapping line. The dots are drawn by CSS
// before each item, so a wrap never leaves a lone dot at the end of a line.
export function MovieMeta({ movie, className = '' }) {
  const info = ratingInfo(movie.rating)
  const parts = [movie.year, movie.director && `${movie.director} 감독`].filter(Boolean)
  if (!info && !parts.length) return null
  return (
    <p className={`movie-meta ${className}`.trim()}>
      {info && (
        <span className="movie-meta__item">
          <RatingMark rating={movie.rating} size="sm" decorative />
          {info.label}
        </span>
      )}
      {parts.map((p) => (
        <span key={p} className="movie-meta__item">
          {p}
        </span>
      ))}
    </p>
  )
}

// A pick's report state: the quiet button, or what already happened. Nothing
// without onReport, which only AI results get.
export function ReportControl({ title, category, onReport, label }) {
  if (category)
    return (
      <span className="report-state">
        <Flag size={14} aria-hidden="true" />
        신고됨
      </span>
    )
  if (!onReport) return null
  return (
    <button
      type="button"
      className="report-open link-btn"
      aria-haspopup="dialog"
      aria-label={`${title} 추천 신고`}
      onClick={onReport}
    >
      <Flag size={14} aria-hidden="true" />
      {label}
    </button>
  )
}

export default function Ticket({ item, meta, order, onOpen, onReport, reportedCategory = null }) {
  const hidden = reportedCategory === 'inappropriate'
  const { tags, sentence } = hidden
    ? { tags: [], sentence: HIDDEN_REASON }
    : splitReason(item.reason)
  // Only the topics the diary shared with the film; the intent is engine
  // vocabulary and one-letter topics match too loosely to show.
  const topics = tags.filter((t) => !INTENTS.has(t) && [...t].length > 1)
  const movie = mergeMovie(meta, item, { rating: item.rating ?? meta?.rating ?? null })
  return (
    <article className="ticket" aria-labelledby={`ticket-${item.id}`}>
      <div className="ticket__poster">
        <MoviePoster movie={movie} size="md" showTitle={false} showRating={false} />
      </div>
      <div className="ticket__body">
        <p className="ticket__order">{ORDINALS[order - 1] ?? `${order}번째`} 상영작</p>
        <h3 id={`ticket-${item.id}`} className="ticket__title">
          {item.title}
        </h3>
        <MovieMeta movie={movie} />
        <div className="ticket__why">
          <p className="ticket__why-label">고른 이유</p>
          {topics.length > 0 && (
            <ul className="tags" aria-label="일기와 겹친 주제">
              {topics.map((t) => (
                <li key={t} className="tag">
                  {t}
                </li>
              ))}
            </ul>
          )}
          <p className={`ticket__reason${hidden ? ' is-hidden' : ''}`}>{sentence}</p>
        </div>
        {item.synopsis && (
          <p className="ticket__synopsis">
            <span className="ticket__synopsis-label">소개</span>
            {item.synopsis}
          </p>
        )}
        <WatchOffer movie={movie} compact />
        <div className="ticket__actions">
          {onOpen && (
            <button
              type="button"
              className="ticket__open link-btn"
              aria-haspopup="dialog"
              aria-label={`${item.title} 자세히 보기`}
              onClick={() => onOpen(item.id)}
            >
              <Search size={15} aria-hidden="true" />
              자세히 보기
            </button>
          )}
          <ReportControl
            title={item.title}
            category={reportedCategory}
            onReport={onReport && (() => onReport(item))}
            label="추천 신고"
          />
        </div>
      </div>
    </article>
  )
}
