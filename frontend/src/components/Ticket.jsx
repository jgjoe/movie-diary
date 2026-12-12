import PosterPlaceholder, { RatingMark } from './PosterPlaceholder.jsx'
import { splitReason } from '../lib/prototypeRecommender.js'

export default function Ticket({ item, meta, order }) {
  const { tags, sentence } = splitReason(item.reason)
  const movie = { id: item.id, title: item.title, group: meta?.group, topics: meta?.topics, rating: meta?.rating ?? null }
  return (
    <article className="ticket" aria-labelledby={`ticket-${item.id}`}>
      <div className="ticket__poster">
        <PosterPlaceholder movie={movie} size="md" />
      </div>
      <div className="ticket__body">
        <p className="ticket__order">{order}번째 상영작</p>
        <h3 id={`ticket-${item.id}`} className="ticket__title">
          {item.title}
        </h3>
        {movie.rating && (
          <p className="ticket__rating">
            <RatingMark size="sm" /> 전체관람가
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
        <dl className="ticket__facts">
          <div>
            <dt>줄거리</dt>
            <dd>{item.synopsis ?? '검수 전이라 아직 보여 드리지 않아요.'}</dd>
          </div>
          <div>
            <dt>볼 수 있는 곳</dt>
            <dd>
              {item.ott ? (
                <a href={item.ott} target="_blank" rel="noopener noreferrer">
                  JustWatch에서 확인
                </a>
              ) : (
                '시청처 정보는 확인 중이에요.'
              )}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  )
}
