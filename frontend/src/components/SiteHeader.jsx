import { BookOpen, Clapperboard, PenLine } from 'lucide-react'
import { TABS } from '../lib/tabs.js'

const icons = { today: PenLine, journal: BookOpen, browse: Clapperboard }

function Count({ n, className }) {
  if (!(n > 0)) return null
  return (
    <span className={className} aria-label={`${n}개`}>
      {n > 99 ? '99+' : n}
    </span>
  )
}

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
        <nav aria-label="주요 화면" className="top-nav">
          <ul className="tabs">
            {TABS.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="tabs__item"
                  aria-current={active === t.id ? 'page' : undefined}
                  onClick={() => onChange(t.id)}
                >
                  {t.label}
                  {t.id === 'journal' && <Count n={journalCount} className="tabs__count" />}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  )
}

// One-handed navigation for small screens. Only one of the two navs is
// displayed at a time, so assistive technology never meets both.
export function TabBar({ active, onChange, journalCount }) {
  return (
    <nav aria-label="주요 화면" className="tab-bar">
      <ul className="tab-bar__list">
        {TABS.map((t) => {
          const Icon = icons[t.id]
          return (
            <li key={t.id}>
              <button
                type="button"
                className="tab-bar__item"
                aria-current={active === t.id ? 'page' : undefined}
                onClick={() => onChange(t.id)}
              >
                <span className="tab-bar__icon">
                  <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                  {t.id === 'journal' && <Count n={journalCount} className="tab-bar__count" />}
                </span>
                <span className="tab-bar__label">{t.label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
