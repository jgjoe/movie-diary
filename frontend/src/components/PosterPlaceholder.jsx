// Typographic stand-in for a poster that has not been reviewed for display.
// Colour follows the series (group); a quiet line motif follows the topics.
// Everything is drawn inline, so no image or font is ever requested.
import { motifFor } from '../lib/posterMotif.js'

const fields = ['velvet', 'teal', 'ochre', 'moss', 'dusk', 'plum']

function fieldFor(key) {
  let h = 0
  for (const ch of String(key)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return fields[h % fields.length]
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

export function RatingMark({ size = 'md' }) {
  return (
    <span className={`rating-mark rating-mark--${size}`} role="img" aria-label="전체관람가">
      전체
    </span>
  )
}

export default function PosterPlaceholder({ movie, size = 'md' }) {
  const field = fieldFor(movie.group && movie.group !== '단독' ? movie.group : movie.id)
  const motif = motifFor(movie.topics)
  const long = movie.title.length > 14
  return (
    <div className={`poster poster--${field} poster--${size}`} data-motif={motif} aria-hidden="true">
      <svg className="poster__art" viewBox="0 0 200 300" preserveAspectRatio="xMidYMin slice">
        <Motif kind={motif} />
      </svg>
      <div className="poster__frame">
        <span className="poster__house">오늘극장</span>
        <span className={`poster__title${long ? ' poster__title--long' : ''}`}>
          {movie.title}
        </span>
        <span className="poster__foot">
          {movie.rating !== null && <RatingMark size="sm" />}
          {movie.topics?.length ? (
            <span className="poster__topics">{movie.topics.slice(0, 2).join(' · ')}</span>
          ) : null}
        </span>
      </div>
    </div>
  )
}
