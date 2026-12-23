import { useEffect, useRef, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import MoviePoster from './MoviePoster.jsx'
import WatchOffer from './WatchOffer.jsx'
import { MovieMeta, ReportControl } from './Ticket.jsx'
import { buildOttSearchLinks } from '../lib/ottSearchLinks.js'
import { mergeMovie, ottOffer, posterSrc } from '../lib/movieMedia.js'
import { splitReason } from '../lib/prototypeRecommender.js'
import { IS_ANDROID_APP, tmdbMovieUrl } from '../lib/features.js'
import { externalLinkCopy } from './appCopy.js'
import { HIDDEN_REASON } from './reportCopy.js'
import tmdbIds from '../data/catalogTmdbIds.json' with { type: 'json' }

const directionLabel = {
  위로: '마음을 다독이고 싶을 때',
  이어가기: '지금 기분을 이어 가고 싶을 때',
  해소: '속을 시원하게 풀고 싶을 때',
  기분전환: '기분을 바꾸고 싶을 때',
}

// One lookup per catalog film per page load; failures are simply not kept.
const fetched = new Map()

// A catalog film opened without a poster or streaming list asks the configured
// /api/tmdb-movie (online builds only). Nothing is shown if it fails.
function useTmdbExtra(movie) {
  const needed = movie && !posterSrc(movie) && !ottOffer(movie.ott)
  const tmdbId = needed && Object.hasOwn(tmdbIds, movie.id) ? tmdbIds[movie.id] : null
  const url = tmdbMovieUrl(tmdbId)
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!url || fetched.has(url)) return
    const controller = new AbortController()
    fetch(url, { credentials: 'omit', redirect: 'error', signal: controller.signal, headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || typeof data !== 'object') return
        fetched.set(url, { poster: data.poster, ott: data.ott, justWatchLink: data.justWatchLink })
        setTick((n) => n + 1)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [url])
  return url ? (fetched.get(url) ?? null) : null
}

export default function MovieDialog({
  movie: base,
  onClose,
  onReport,
  reportedCategory = null,
  app = IS_ANDROID_APP,
}) {
  const ref = useRef(null)
  const extra = useTmdbExtra(base)
  const movie = base ? mergeMovie(base, extra) : null

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (base && !dialog.open) dialog.showModal()
    if (!base && dialog.open) dialog.close()
  }, [base])

  const external = externalLinkCopy(app)
  const links = movie ? buildOttSearchLinks({ title: movie.title, year: movie.year }) : []
  const topics = Array.isArray(movie?.topics) ? movie.topics : []
  const when = (Array.isArray(movie?.directions) ? movie.directions : [])
    .map((d) => directionLabel[d])
    .filter(Boolean)
    .join(', ')
  const reason =
    reportedCategory === 'inappropriate'
      ? HIDDEN_REASON
      : movie?.reason
        ? splitReason(movie.reason).sentence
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
            <MoviePoster
              movie={movie}
              size="lg"
              showTitle={false}
              showRating={false}
              showTopics={false}
            />
          </div>
          <div className="sheet__info">
            <h2 id="sheet-title" className="sheet__title">
              {movie.title}
            </h2>
            <MovieMeta movie={movie} className="sheet__meta" />
            {movie.synopsis && <p className="sheet__synopsis">{movie.synopsis}</p>}
            {(reason || topics.length > 0 || when) && (
              <dl className="sheet__facts">
                {reason && (
                  <div>
                    <dt>고른 이유</dt>
                    <dd>{reason}</dd>
                  </div>
                )}
                {topics.length > 0 && (
                  <div>
                    <dt>주제</dt>
                    <dd>
                      <ul className="tags">
                        {topics.map((t) => (
                          <li key={t} className="tag">
                            {t}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                )}
                {when && (
                  <div>
                    <dt>어울리는 때</dt>
                    <dd>{when}</dd>
                  </div>
                )}
              </dl>
            )}
            <section className="watch" aria-labelledby="watch-title">
              <h3 id="watch-title" className="watch__title">
                볼 수 있는 곳
              </h3>
              <WatchOffer movie={movie} app={app} />
              {links.length > 0 && (
                <div className="watch__links">
                  {links.map((l) => (
                    <a
                      key={l.label}
                      className="btn btn--ghost btn--sm"
                      href={l.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${l.label}에서 찾기 (${external.mark})`}
                    >
                      {l.label}에서 찾기
                      <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </section>
            {(onReport || reportedCategory) && (
              <div className="sheet__report">
                <ReportControl
                  title={movie.title}
                  category={reportedCategory}
                  onReport={onReport}
                  label="이 추천 신고"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}
