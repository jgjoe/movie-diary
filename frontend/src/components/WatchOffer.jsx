import { ExternalLink } from 'lucide-react'
import { ottOffer, watchLink } from '../lib/movieMedia.js'

const heading = { flatrate: '구독으로 볼 수 있어요', rent: '대여로 볼 수 있어요' }

// Korean streaming services from TMDB's JustWatch data: subscriptions first,
// rentals only when no subscription has the film.
export default function WatchOffer({ movie, compact = false }) {
  const offer = ottOffer(movie?.ott)
  if (!offer) return null
  const link = watchLink(movie)
  const shown = compact ? offer.names.slice(0, 3) : offer.names
  const more = offer.names.length - shown.length
  return (
    <div className={`ott${compact ? ' ott--compact' : ''}`}>
      <p className="ott__label">{heading[offer.kind]}</p>
      <ul className="ott__list">
        {shown.map((name) => (
          <li key={name} className="ott__badge">
            {name}
          </li>
        ))}
        {more > 0 && <li className="ott__more">외 {more}곳</li>}
      </ul>
      <p className="ott__source">
        정보 제공 JustWatch
        {link && (
          <>
            <span aria-hidden="true"> · </span>
            <a className="ott__link" href={link} target="_blank" rel="noopener noreferrer">
              가격·화질 더 보기
              <ExternalLink size={13} aria-hidden="true" />
              <span className="sr-only"> (새 창)</span>
            </a>
          </>
        )}
      </p>
    </div>
  )
}
