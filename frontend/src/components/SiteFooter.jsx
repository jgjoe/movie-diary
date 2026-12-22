import { useRef, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { AI_ENABLED, IS_ANDROID_APP } from '../lib/features.js'
import { footerNotice, policyLinks, privacySections } from './appCopy.js'
import { createLicenseLoader } from '../lib/fontLicense.js'

const hangul = /[가-힣]/

// The file is hard-wrapped near 72 columns, which leaves ragged half lines on
// a 320px phone. Wrapped prose is joined back; headings, list items, rules,
// short lines and a switch between Korean and English keep their own line.
function reflow(text) {
  const out = []
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const prev = out.length ? out[out.length - 1] : null
    const joins =
      prev !== null &&
      prev.length >= 50 &&
      line.trim() !== '' &&
      hangul.test(prev) === hangul.test(line) &&
      !/^[-=]{3,}/.test(prev) &&
      !/^(?:[-=]{3,}|- |\d+\)|[A-Z][A-Z ]+$)/.test(line)
    if (joins) out[out.length - 1] = `${prev} ${line.trim()}`
    else out.push(line)
  }
  return out.join('\n')
}

const licenseHref = `${import.meta.env.BASE_URL}FONT-LICENSES.txt`

// One shared read per page load; a failed read is retried the next time the
// sheet opens.
const licenseLoader = createLicenseLoader(() =>
  fetch(licenseHref, { credentials: 'omit' })
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.text()
    })
    .then(reflow),
)

function LicenseSheet({ sheetRef, status, text }) {
  const close = () => sheetRef.current?.close()
  return (
    <dialog
      ref={sheetRef}
      className="sheet sheet--license"
      aria-labelledby="license-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="info license">
        <button type="button" className="sheet__close" aria-label="닫기" onClick={close}>
          <X size={20} aria-hidden="true" />
        </button>
        <h2 id="license-title" className="sheet__title">
          글꼴 라이선스
        </h2>
        <p className="license__lede">고운바탕 · SIL Open Font License&nbsp;1.1</p>
        {status === 'ready' ? (
          <pre className="license__text">
            {text}
          </pre>
        ) : (
          <p className="license__status" role="status">
            {status === 'error'
              ? '라이선스 전문을 불러오지 못했어요. 고운바탕은 SIL Open Font License 1.1에 따라 함께 담아 제공해요.'
              : '라이선스 전문을 불러오고 있어요…'}
          </p>
        )}
        <button type="button" className="btn btn--ghost info__done" onClick={close}>
          닫기
        </button>
      </div>
    </dialog>
  )
}

export default function SiteFooter({ online = AI_ENABLED, adultCount = 25, app = IS_ANDROID_APP }) {
  const ref = useRef(null)
  const licenseRef = useRef(null)
  // Only the latest open may report a failure.
  const licenseRequest = useRef(0)
  const [license, setLicense] = useState(() => {
    const text = licenseLoader.cached()
    return text === null ? { status: 'idle', text: '' } : { status: 'ready', text }
  })
  const close = () => ref.current?.close()
  const base = import.meta.env.BASE_URL
  const links = policyLinks({ app, base })

  // A same-host link would replace the app's WebView, so the text opens in a
  // sheet. Modified clicks on the web still open the plain file.
  const openLicense = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    licenseRef.current?.showModal()
    const ready = licenseLoader.cached()
    if (ready !== null) {
      setLicense({ status: 'ready', text: ready })
      return
    }
    const request = ++licenseRequest.current
    setLicense({ status: 'loading', text: '' })
    licenseLoader.load().then(
      (text) => setLicense({ status: 'ready', text }),
      () => {
        // A late failure never replaces a text that has since arrived.
        if (request === licenseRequest.current && licenseLoader.cached() === null)
          setLicense({ status: 'error', text: '' })
      },
    )
  }

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__credits">
          <p>{online
            ? '관람등급 · 영화진흥위원회(KOFIC)·TMDB 기준'
            : '관람등급 · 영화진흥위원회(KOFIC) 기준으로 확인'}</p>
          <p>
            글꼴 고운바탕 ·{' '}
            <a
              href={licenseHref}
              className="site-footer__link"
              aria-haspopup="dialog"
              onClick={openLicense}
            >
              SIL Open Font License 1.1
            </a>
          </p>
          {online && (
            <>
              <p className="site-footer__tmdb">
                <img
                  src={`${base}tmdb.svg`}
                  alt="TMDB"
                  width="88"
                  height="11"
                  className="site-footer__tmdb-logo"
                />
                <span lang="en">
                  This product uses the TMDB API but is not endorsed or certified by TMDB.
                </span>
              </p>
              <p>볼 수 있는 곳 정보 · JustWatch</p>
            </>
          )}
        </div>
        <div className="site-footer__notice">
          <p>{footerNotice({ online, app })}</p>
          <button
            type="button"
            className="link-btn site-footer__info"
            aria-haspopup="dialog"
            onClick={() => ref.current?.showModal()}
          >
            개인정보 · 이용 안내
          </button>
        </div>
      </div>

      <dialog
        ref={ref}
        className="sheet sheet--info"
        aria-labelledby="info-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
      >
        <div className="info">
          <button type="button" className="sheet__close" aria-label="닫기" onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
          <h2 id="info-title" className="sheet__title">
            개인정보 · 이용 안내
          </h2>
          <dl className="info__list">
            {privacySections({ online, adultCount, app }).map((s) => (
              <div key={s.title}>
                <dt>{s.title}</dt>
                {s.body && <dd>{s.body}</dd>}
                {s.table && (
                  <dd>
                    <dl className="info__table">
                      {s.table.map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {s.note && <p className="info__note">{s.note}</p>}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          <p className="info__note">
            개인정보 처리에 관한 문의는 이메일(<a className="site-footer__link" href={`mailto:${links.email}`}>{links.email}</a>)로 보내 주세요.
          </p>
          <div className="info__links">
            <a className="btn btn--ghost btn--sm" href={links.policy} target="_blank" rel="noopener noreferrer">
              개인정보처리방침 전문
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only"> ({links.mark})</span>
            </a>
            <a className="btn btn--ghost btn--sm" href={links.contact} target="_blank" rel="noopener noreferrer">
              문의하기 (GitHub Issues)
              <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only"> ({links.mark})</span>
            </a>
          </div>
          <p className="info__note">{links.note}</p>
          <button type="button" className="btn btn--ghost info__done" onClick={close}>
            닫기
          </button>
        </div>
      </dialog>

      <LicenseSheet sheetRef={licenseRef} status={license.status} text={license.text} />
    </footer>
  )
}
