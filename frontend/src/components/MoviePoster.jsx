import { useState } from 'react'
import PosterPlaceholder from './PosterPlaceholder.jsx'
import { posterSrc } from '../lib/movieMedia.js'

// A TMDB poster when one came with the film, the typographic placeholder
// otherwise. Adult-rated films and broken images always get the placeholder.
// The film's title is real text next to the poster, so the image is silent.
export default function MoviePoster({ movie, size = 'md', ...placeholder }) {
  const src = posterSrc(movie)
  const [failed, setFailed] = useState(null)
  if (!src || failed === src) return <PosterPlaceholder movie={movie} size={size} {...placeholder} />
  return (
    <div className={`poster-img poster-img--${size}`} aria-hidden="true">
      <img className="poster-img__bg" src={src} alt="" loading="lazy" decoding="async" />
      <img
        className="poster-img__fg"
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(src)}
      />
    </div>
  )
}
