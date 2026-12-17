import { useRef } from 'react'
import { X } from 'lucide-react'
import { AI_ENABLED } from '../lib/features.js'

// Online builds send the diary to Cloudflare Workers AI when a visitor asks
// for films; the sheet lists what the Personal Information Protection Act
// asks for an overseas transfer. Local builds say nothing leaves the browser.
function sections({ online, adultCount }) {
  return [
    {
      title: '회원가입 없이, 이 브라우저에만 저장해요',
      body: `일기, 일기장, 청소년관람불가 설정은 이 브라우저에만 남아요. 쓰던 일기는 이 탭을 닫을 때까지만 임시로 남겨 둬요.${
        online ? '' : ' 추천도 이 브라우저 안에서 골라서, 일기를 밖으로 보내지 않아요.'
      }`,
    },
    online && {
      title: '추천할 때 일기를 보내는 곳 (국외 처리위탁)',
      table: [
        ['보내는 항목', '입력한 일기 원문, 청불 영화 포함 여부, 빼고 싶은 장면 선택, 이미 보여 드린 영화 식별자·제목(다시 고르기·다른 영화 보기 시), 아동 동반 조건 유지 여부'],
        ['받는 곳', 'Cloudflare, Inc. (privacyquestions@cloudflare.com)'],
        ['나라', '미국 등 Cloudflare 글로벌 네트워크'],
        [
          '언제·어떻게',
          '‘오늘의 상영작 고르기’나 ‘고친 일기로 다시 고르기’, ‘빼고 다시 고르기’, ‘다른 영화 보기’, ‘처음 추천으로 돌아가기’를 누를 때마다 일기 원문을 HTTPS로 한 번 보내요. 추천을 기다리거나 결과가 열린 상태에서 청소년관람불가 설정을 바꿀 때도 같은 방식으로 한 번 더 보내요.',
        ],
        ['목적', '일기에 어울리는 영화를 고르기 위한 분석(Cloudflare Workers AI)'],
        ['보관 기간', '응답을 만든 직후 버려요. 저장하지 않고 AI 학습에도 쓰지 않아요.'],
        ['거부하려면', '추천을 받지 않으면 일기는 밖으로 나가지 않아요. 이때는 추천을 받을 수 없어요.'],
      ],
      note: '근거: 개인정보 보호법 제15조 제1항 제4호(계약 이행), 제28조의8 제1항 제3호 가목',
    },
    online && {
      title: '민감한 내용은 적지 말아 주세요',
      body: '이름·연락처·주소처럼 누군지 알 수 있는 정보나 건강·종교·정치 성향 같은 민감한 정보(개인정보 보호법 제23조)는 일기에 적지 말아 주세요.',
    },
    online && {
      title: '포스터 이미지',
      body: '영화 포스터는 TMDB(image.tmdb.org)에서 불러와요. 이때 접속 IP와 브라우저 정보가 TMDB에 전달될 수 있어요. 청소년관람불가 영화는 포스터를 불러오지 않아요.',
    },
    {
      title: '청소년관람불가 설정',
      body: `기본은 꺼져 있어요. 켜면 청소년관람불가 영화 ${adultCount}편도 추천과 둘러보기에 넣어요. 아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만 골라요.`,
    },
    {
      title: '이용 나이',
      body: '만 14세 이상이 이용하는 서비스예요.',
    },
    {
      title: '지우는 방법',
      body: '일기장의 ‘지우기’와 ‘전체 지우기’로 일기를 지울 수 있어요. 브라우저에서 이 사이트 데이터를 지우면 설정까지 모두 사라지고, 되돌릴 수 없어요.',
    },
    {
      title: '다른 사이트로 가는 링크',
      body: `작품 상세의 ‘키노라이츠에서 찾기’, ‘네이버에서 찾기’${
        online ? ', ‘가격·화질 더 보기’' : ''
      }는 영화 제목(네이버는 개봉 연도 포함)만 담아 새 창으로 열어요. 옮겨 간 뒤에는 그 사이트의 개인정보 처리방침과 이용약관이 적용돼요.`,
    },
    {
      title: '접속 기록과 광고',
      body: online
        ? 'Cloudflare Pages가 접속 기록(IP 주소, 접속 시각, 브라우저 정보)을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.'
        : '이 사이트를 올려 둔 호스팅 서비스가 접속 기록(IP 주소, 접속 시각, 브라우저 정보)을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.',
    },
  ].filter(Boolean)
}

export default function SiteFooter({ online = AI_ENABLED, adultCount = 25 }) {
  const ref = useRef(null)
  const close = () => ref.current?.close()
  const base = import.meta.env.BASE_URL
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__credits">
          <p>{online
            ? '관람등급 · 영화진흥위원회(KOFIC)·TMDB 기준'
            : '관람등급 · 영화진흥위원회(KOFIC) 기준으로 확인'}</p>
          <p>
            글꼴 고운바탕 ·{' '}
            <a href={`${base}FONT-LICENSES.txt`} className="site-footer__link">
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
          <p>
            {online
              ? '일기는 이 브라우저에만 저장돼요. 광고는 없어요.'
              : '일기는 이 브라우저에만 저장되고 밖으로 보내지 않아요. 광고는 없어요.'}
          </p>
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
            {sections({ online, adultCount }).map((s) => (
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
          <button type="button" className="btn btn--ghost info__done" onClick={close}>
            닫기
          </button>
        </div>
      </dialog>
    </footer>
  )
}
