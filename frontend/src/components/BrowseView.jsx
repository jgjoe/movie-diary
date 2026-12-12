import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import PosterPlaceholder from './PosterPlaceholder.jsx'
import MovieDialog from './MovieDialog.jsx'

const QUICK = ['가족', '우정', '모험', '자연', '음악', '성장']

export default function BrowseView({ index }) {
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const results = useMemo(() => index.search(query), [index, query])
  const selected = selectedId ? index.get(selectedId) : null

  return (
    <section className="view view--wide" aria-labelledby="browse-title">
      <div className="view__head">
        <h1 id="browse-title" className="view__title">
          둘러보기
        </h1>
        <p className="view__lede">
          기기에 들어 있는 시험 카탈로그 {index.cards.length}편이에요. 모두 전체관람가로 확인한
          작품이에요.
        </p>
      </div>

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

      <div className="quick" role="group" aria-label="주제로 바로 찾기">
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

      <p className="result-count" aria-live="polite">
        {query.trim() ? `‘${query.trim()}’ ${results.length}편` : `전체 ${results.length}편`}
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
            시험 카탈로그에는 {index.cards.length}편만 들어 있어요. 다른 제목이나 주제로 찾아보세요.
          </p>
        </div>
      )}

      <MovieDialog movie={selected} onClose={() => setSelectedId(null)} />
    </section>
  )
}
