import { useRef } from 'react'
import { X } from 'lucide-react'

// Plain credits and a short privacy and terms sheet. Nothing here loads from
// another domain.
export default function SiteFooter() {
  const ref = useRef(null)
  const close = () => ref.current?.close()
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__credits">
          <p>관람등급 · 영화진흥위원회(KOFIC) 기준으로 확인</p>
          <p>
            글꼴 고운바탕 ·{' '}
            <a href={`${import.meta.env.BASE_URL}FONT-LICENSES.txt`} className="site-footer__link">
              SIL Open Font License 1.1
            </a>
          </p>
        </div>
        <div className="site-footer__notice">
          <p>일기와 기록은 이 기기 안에만 저장되며 외부 전송과 광고가 없어요.</p>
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
            <div>
              <dt>기기 안에만 저장해요</dt>
              <dd>
                일기, 일기장 기록, 청소년관람불가 포함 설정은 이 브라우저 저장 공간에만 남아요.
                회원가입이 없고, 일기를 서버로 보내지 않아요. 추천도 이 기기 안에서 골라요.
              </dd>
            </div>
            <div>
              <dt>지우는 방법</dt>
              <dd>
                일기장의 ‘지우기’와 ‘전체 지우기’로 기록을 지울 수 있어요. 브라우저에서 이 사이트
                데이터를 지우면 설정까지 모두 사라지고, 되돌릴 수 없어요.
              </dd>
            </div>
            <div>
              <dt>외부 검색 링크</dt>
              <dd>
                작품 상세의 ‘키노라이츠에서 찾기’, ‘네이버에서 찾기’는 영화 제목(네이버는 개봉
                연도 포함)만 검색어로 담아 새 창으로 이동해요. 이동한 뒤에는 그 사이트의
                개인정보 처리방침과 이용약관이 적용돼요.
              </dd>
            </div>
            <div>
              <dt>접속 기록</dt>
              <dd>
                이 사이트를 내려 주는 호스팅 서비스가 보통의 웹 서버처럼 접속 기록(IP 주소,
                접속 시각, 브라우저 정보)을 남길 수 있어요. 오늘극장은 따로 분석·광고 도구를
                쓰지 않아요.
              </dd>
            </div>
          </dl>
          <button type="button" className="btn btn--ghost info__done" onClick={close}>
            닫기
          </button>
        </div>
      </dialog>
    </footer>
  )
}
