const tabs = [
  { id: 'today', label: '오늘' },
  { id: 'journal', label: '내 일기장' },
  { id: 'browse', label: '둘러보기' },
]

export default function SiteHeader({ active, onChange, journalCount }) {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button type="button" className="brand" onClick={() => onChange('today')}>
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            width="28"
            height="28"
            className="brand__mark"
          />
          <span className="brand__name">오늘극장</span>
        </button>
        <nav aria-label="주요 화면">
          <ul className="tabs">
            {tabs.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="tabs__item"
                  aria-current={active === t.id ? 'page' : undefined}
                  onClick={() => onChange(t.id)}
                >
                  {t.label}
                  {t.id === 'journal' && journalCount > 0 && (
                    <span className="tabs__count" aria-label={`${journalCount}개`}>
                      {journalCount > 99 ? '99+' : journalCount}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}
