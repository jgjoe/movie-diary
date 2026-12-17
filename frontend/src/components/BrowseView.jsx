import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import PosterPlaceholder from './PosterPlaceholder.jsx'
import MovieDialog from './MovieDialog.jsx'
import { RATING_ORDER, RATINGS } from './ratingCopy.js'

const QUICK = ['가족', '우정', '모험', '자연', '음악', '성장']

export default function BrowseView({ index, includeAdultRated, adultCount, setting }) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState('any')
  const [selectedId, setSelectedId] = useState(null)
  // An adult filter left over from before the setting was switched off
  // falls back to every rating instead of an empty shelf.
  const rating = picked === '18' && !includeAdultRated ? 'any' : picked
  const ratings = RATING_ORDER.filter((r) => r !== '18' || includeAdultRated)
  const results = useMemo(() => {
    const found = index.search(query)
    return rating === 'any' ? found : found.filter((c) => c.rating === rating)
  }, [index, query, rating])
  const selected = selectedId ? index.get(selectedId) : null
  const q = query.trim()
  const filterLabel = rating === 'any' ? null : RATINGS[rating].label

  return (
    <section className="view view--wide" aria-labelledby="browse-title">
      <div className="view__head">
        <h1 id="browse-title" className="view__title">
          둘러보기
        </h1>
        <p className="view__lede">
          오늘극장 목록{' '}
          <strong className="view__count">{index.cards.length}편</strong>을 보여 드려요. 모두
          영화진흥위원회 관람등급을 확인한 극장 개봉작이에요.
          {includeAdultRated
            ? ` 청소년관람불가 ${adultCount}편도 함께 있어요.`
            : ` 청소년관람불가 ${adultCount}편은 아래 설정을 켜면 함께 보여요.`}
        </p>
      </div>

      {setting}

      <form className="search" role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="browse-q" className="sr-only">
          제목이나 주제로 찾기
        </label>
        <Search size={18} aria-hidden="true" className="search__icon" />
        <input
          id="browse-q"
          type="search"
          className="search__input"
          value={query}
          placeholder="제목이나 주제로 찾기 (예: 바다, 우정)"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="search__clear"
            aria-label="검색어 지우기"
            onClick={() => setQuery('')}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </form>

      <div className="filters">
        <div className="filters__row">
          <span className="filters__label" id="filter-rating">
            관람등급
          </span>
          <div
            className={`rating-filter rating-filter--${ratings.length + 1}`}
            role="group"
            aria-labelledby="filter-rating"
          >
            {['any', ...ratings].map((r) => (
              <button
                key={r}
                type="button"
                className={`chip${rating === r ? ' is-on' : ''}`}
                aria-pressed={rating === r}
                aria-label={r === 'any' ? '모든 등급' : RATINGS[r].label}
                onClick={() => setPicked(r)}
              >
                {r === 'any' ? '모두' : RATINGS[r].filter}
              </button>
            ))}
          </div>
        </div>
        <div className="filters__row">
          <span className="filters__label" id="filter-topic">
            주제
          </span>
          <div className="quick" role="group" aria-labelledby="filter-topic">
            {QUICK.map((t) => (
              <button
                key={t}
                type="button"
                className={`chip chip--quiet${query === t ? ' is-on' : ''}`}
                aria-pressed={query === t}
                onClick={() => setQuery(query === t ? '' : t)}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <p className="result-count" aria-live="polite">
        {[q && `‘${q}’`, filterLabel].filter(Boolean).join(' · ') || '전체'} {results.length}편
      </p>

      {results.length ? (
        <ul className="shelf">
          {results.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="shelf__item"
                onClick={() => setSelectedId(m.id)}
                aria-label={`${m.title} 자세히 보기`}
                aria-haspopup="dialog"
              >
                {/* The poster carries title and rating; the caption adds only
                    the topics, so nothing is printed twice. */}
                <PosterPlaceholder movie={m} size="sm" showTopics={false} />
                <span className="shelf__topics">{m.topics.slice(0, 3).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p className="empty__title">찾는 작품이 없어요</p>
          <p className="empty__text">
            지금 오늘극장 목록에는 {index.cards.length}편이 있어요. 다른 제목이나 주제, 관람등급으로
            찾아보세요.
          </p>
        </div>
      )}

      <MovieDialog movie={selected} onClose={() => setSelectedId(null)} />
    </section>
  )
}
