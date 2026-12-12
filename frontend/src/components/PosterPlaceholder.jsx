// Typographic stand-in for a poster that has not been reviewed for display.
const fields = ['velvet', 'teal', 'ochre', 'moss', 'dusk', 'plum']

function fieldFor(key) {
  let h = 0
  for (const ch of String(key)) h = (h * 31 + ch.codePointAt(0)) >>> 0
  return fields[h % fields.length]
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
  const long = movie.title.length > 14
  return (
    <div className={`poster poster--${field} poster--${size}`} aria-hidden="true">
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
