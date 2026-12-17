// Typographic stand-in for a poster that has not been reviewed for display.
// Colour follows the series (group); a quiet line motif follows the topics.
// Everything is drawn inline; the only download is the bundled serif title face.
import { motifFor } from '../lib/posterMotif.js'
import { ratingInfo } from './ratingCopy.js'

const fields = ['velvet', 'teal', 'ochre', 'moss', 'dusk', 'plum']

// FNV-1a with a final avalanche: Hangul code points share their high bits, so
// a plain multiply-and-add hash piled most of the shelf onto two fields.
function fieldFor(key) {
  let h = 0x811c9dc5
  for (const ch of String(key)) {
    h ^= ch.codePointAt(0)
    h = Math.imul(h, 0x01000193)
  }
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return fields[(h >>> 0) % fields.length]
}

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.2, vectorEffect: 'non-scaling-stroke' }

function Motif({ kind }) {
  switch (kind) {
    case 'stage':
      return (
        <>
          {Array.from({ length: 11 }, (_, i) => (
            <circle key={i} cx={20 + i * 16} cy={62} r={2.6} fill="currentColor" />
          ))}
          <path {...line} d="M0 76 Q50 126 100 76 Q150 126 200 76" />
          <path {...line} d="M0 88 Q50 134 100 88 Q150 134 200 88" opacity="0.6" />
        </>
      )
    case 'waves':
      return [72, 92, 112, 132].map((y, i) => (
        <path key={y} {...line} opacity={1 - i * 0.18} d={`M-10 ${y} Q15 ${y - 12} 40 ${y} T90 ${y} T140 ${y} T190 ${y} T240 ${y}`} />
      ))
    case 'hills':
      return (
        <>
          <circle {...line} cx="148" cy="50" r="18" />
          <path {...line} d="M0 118 Q50 74 100 104 T200 88" />
          <path {...line} d="M0 140 Q60 102 120 128 T200 118" opacity="0.6" />
        </>
      )
    case 'stars':
      return (
        <>
          <ellipse {...line} cx="100" cy="86" rx="86" ry="26" transform="rotate(-12 100 86)" />
          {[
            [156, 40, 7],
            [48, 106, 8],
            [128, 108, 5],
            [88, 68, 3.5],
          ].map(([x, y, s]) => (
            <path key={`${x}-${y}`} fill="currentColor" d={`M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z`} />
          ))}
        </>
      )
    case 'window':
      return (
        <>
          <path {...line} d="M66 132V78a34 34 0 0 1 68 0v54Z" />
          <path {...line} d="M100 44v88M66 96h68" opacity="0.7" />
          <path {...line} d="M54 132h92" />
        </>
      )
    default:
      return (
        <>
          <path d="M88 0h24l62 300H26Z" fill="currentColor" opacity="0.35" />
          <path {...line} d="M88 0 26 300M112 0l62 300" opacity="0.7" />
        </>
      )
  }
}

// Round rating mark for ALL / 12 / 15 / 18. Unknown values draw nothing.
// `decorative` hides it when the text beside it already names the rating.
export function RatingMark({ rating = 'ALL', size = 'md', decorative = false }) {
  const info = ratingInfo(rating)
  if (!info) return null
  return (
    <span
      className={`rating-mark rating-mark--${size} rating-mark--r${rating}`}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': info.label })}
    >
      {info.mark}
    </span>
  )
}

// The poster sits next to real text that already names the film, so callers
// switch off whatever that text repeats: a ticket keeps only mood and topics
// (title and rating are in its body), a shelf drops the topics its caption lists.
export default function PosterPlaceholder({
  movie,
  size = 'md',
  showTitle = true,
  showRating = true,
  showTopics = true,
}) {
  const field = fieldFor(movie.group && movie.group !== '단독' ? movie.group : movie.id)
  const motif = motifFor(movie.topics)
  const long = movie.title.length > 14
  const rating = showRating && ratingInfo(movie.rating) !== null
  const topics = showTopics && movie.topics?.length ? movie.topics.slice(0, 2).join(' · ') : null
  return (
    <div
      className={`poster poster--${field} poster--${size}${showTitle ? '' : ' poster--untitled'}`}
      data-motif={motif}
      aria-hidden="true"
    >
      <svg className="poster__art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMin slice">
        <Motif kind={motif} />
      </svg>
      <div className="poster__frame">
        <span className="poster__house">오늘극장</span>
        {showTitle && (
          <span className={`poster__title${long ? ' poster__title--long' : ''}`}>
            {movie.title}
          </span>
        )}
        {(rating || topics) && (
          <span className="poster__foot">
            {rating && <RatingMark rating={movie.rating} size="sm" />}
            {topics && <span className="poster__topics">{topics}</span>}
          </span>
        )}
      </div>
    </div>
  )
}
