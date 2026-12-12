export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__credits">
          <img
            src={`${import.meta.env.BASE_URL}tmdb.svg`}
            alt="TMDB"
            width="96"
            height="12"
            className="site-footer__tmdb"
          />
          <p lang="en">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
          <p>OTT 시청 정보 제공 · JustWatch</p>
          <p>
            글꼴 고운바탕 ·{' '}
            <a href={`${import.meta.env.BASE_URL}FONT-LICENSES.txt`} className="site-footer__link">
              SIL Open Font License 1.1
            </a>
          </p>
        </div>
        <p className="site-footer__notice">
          <strong>시제품 안내</strong>
          기기 내 시험 카탈로그(전체관람가 40편) 동작 · 광고 및 외부 전송 없음
        </p>
      </div>
    </footer>
  )
}
