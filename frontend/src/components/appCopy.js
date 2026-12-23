// Every sentence that says where the diary lives or how a link opens, for the
// web build and the Android app. Plain functions of (app, online) so the
// node:test suite can check both builds; the web wording must not change.

export function saveFailedMessage(app = false) {
  return app
    ? '일기장에 담지 못했어요. 앱 저장 공간이 가득 찼거나 막혀 있어요. 오래된 일기를 지운 뒤 다시 해 주세요.'
    : '일기장에 담지 못했어요. 브라우저 저장 공간이 가득 찼거나 막혀 있어요. 오래된 일기를 지운 뒤 다시 해 주세요.'
}

export function journalNote(app = false) {
  return app
    ? {
        where: '이 기기에만 저장돼요.',
        blocked: '지금은 이 기기에 저장할 수 없어 일기를 담거나 지울 수 없어요.',
      }
    : {
        where: '이 브라우저에만 저장돼요.',
        blocked: '지금은 이 브라우저에 저장할 수 없어 일기를 담거나 지울 수 없어요.',
      }
}

export function adultPrefFailure(on, app = false) {
  if (app)
    return on
      ? '설정을 저장하지 못해 앱을 다시 열기 전까지만 적용돼요.'
      : '꺼 둔 설정을 저장하지 못했어요. 앱을 다시 열면 다시 켜질 수 있어요.'
  return on
    ? '설정을 저장하지 못해 새로고침 전까지만 적용돼요.'
    : '꺼 둔 설정을 저장하지 못했어요. 새로고침하면 다시 켜질 수 있어요.'
}

// Other-host links: a new tab on the web, the phone's own browser app in the
// Android WebView (Capacitor hands every other host to the system).
export function externalLinkCopy(app = false) {
  return app
    ? {
        mark: '앱 밖에서 열림',
        verb: '앱 밖에서 열어요',
      }
    : {
        mark: '새 창',
        verb: '새 창으로 열어요',
      }
}

// The one visible line on what happens to the diary; the info sheet below it
// has the rest.
export function footerNotice({ online }) {
  return online
    ? '일기는 추천할 때 AI가 읽고 따로 저장하지 않아요.'
    : '일기를 밖으로 보내지 않아요.'
}

// Read out with the diary field (sr-only), before anything is written or sent.
export function privacyNote({ online, app = false }) {
  return online
    ? `${footerNotice({ online })} 이름·연락처 같은 개인정보는 적지 말아 주세요.`
    : `${footerNotice({ online })} 추천도 ${app ? '이 기기' : '이 브라우저'} 안에서 골라요.`
}

// The full policy and the contact routes, the same as public/privacy.html. The
// app opens the published page outside itself; a same-host link would
// replace the app's WebView.
export const PUBLIC_POLICY_URL = 'https://diaryfilm.pages.dev/privacy.html'
export const CONTACT_URL = 'https://github.com/jgjoe/movie-diary/issues'
export const CONTACT_NOTE =
  '오늘극장 GitHub 저장소의 Issues에도 문의할 수 있어요. 이슈는 누구나 볼 수 있으니 일기 내용이나 연락처 같은 개인정보는 적지 말아 주세요.'

export function policyLinks({ app = false, base = '/' } = {}) {
  return {
    policy: app ? PUBLIC_POLICY_URL : `${base}privacy.html`,
    email: 'jigwan.joe@gmail.com',
    contact: CONTACT_URL,
    mark: externalLinkCopy(app).mark,
    note: CONTACT_NOTE,
  }
}

// The overseas transfer table, shared word for word with public/privacy.html.
export const TRANSFER_TABLE = [
  ['보내는 항목', '입력한 일기 원문, 청불 영화 포함 여부, 빼고 싶은 장면 선택, 이미 보여 드린 영화 식별자·제목(다시 고르기·다른 영화 보기 시), 아동 동반 조건 유지 여부'],
  ['받는 곳', 'Cloudflare, Inc. (privacyquestions@cloudflare.com)'],
  ['나라', '미국 등 Cloudflare 글로벌 네트워크'],
  [
    '언제·어떻게',
    '‘오늘의 상영작 고르기’나 ‘고친 일기로 다시 고르기’, ‘빼고 다시 고르기’, ‘다른 영화 보기’, ‘처음 추천으로 돌아가기’를 누를 때마다 일기 원문을 HTTPS로 한 번 보내요. 추천을 기다리거나 결과가 열린 상태에서 오늘 화면의 청소년관람불가 설정을 바꾸면 그 추천에 썼던 일기 원문을 같은 방식으로 한 번 더 보내요. 입력란을 고치거나 비웠더라도 ‘새 일기 쓰기’로 결과를 닫기 전까지는 그 원문을 보내요.',
  ],
  ['목적', '일기에 어울리는 영화를 고르기 위한 분석(Cloudflare Workers AI)'],
  ['보관 기간', '응답을 만든 직후 버려요. 저장하지 않고 AI 학습에도 쓰지 않아요.'],
  ['거부하려면', '추천을 받지 않으면 일기는 밖으로 나가지 않아요. 이때는 추천을 받을 수 없어요.'],
]
export const TRANSFER_BASIS = '근거: 개인정보 보호법 제15조 제1항 제4호(계약 이행), 제28조의8 제1항 제3호 가목'

// Online builds send the diary to Cloudflare Workers AI when a visitor asks
// for films; the sheet lists what the Personal Information Protection Act
// asks for an overseas transfer. Local builds say nothing leaves the device.
export function privacySections({ online, adultCount, app = false }) {
  const agent = app ? '기기·앱 정보' : '브라우저 정보'
  const link = externalLinkCopy(app)
  return [
    app
      ? {
          title: '회원가입 없이, 이 기기에만 저장해요',
          body: `일기, 일기장, 청소년관람불가 설정은 이 기기의 앱 안에만 남아요. 쓰던 일기는 앱을 닫을 때까지만 임시로 남겨 둬요. Android 자동 백업(Google Drive)과 기기 간 전송에서도 앱 데이터를 빼 두었어요.${
            online ? '' : ' 추천도 이 기기 안에서 골라서, 일기를 밖으로 보내지 않아요.'
          }`,
        }
      : {
          title: '회원가입 없이, 이 브라우저에만 저장해요',
          body: `일기, 일기장, 청소년관람불가 설정은 이 브라우저에만 남아요. 쓰던 일기는 이 탭을 닫을 때까지만 임시로 남겨 둬요.${
            online ? '' : ' 추천도 이 브라우저 안에서 골라서, 일기를 밖으로 보내지 않아요.'
          }`,
        },
    online && {
      title: '추천할 때 일기를 보내는 곳 (국외 처리위탁)',
      table: TRANSFER_TABLE,
      note: TRANSFER_BASIS,
    },
    online && {
      title: '민감한 내용은 적지 말아 주세요',
      body: '이름·연락처·주소처럼 누군지 알 수 있는 정보나 건강·종교·정치 성향 같은 민감한 정보(개인정보 보호법 제23조)는 일기에 적지 말아 주세요.',
    },
    online && {
      title: '추천 신고',
      body: '직접 신고를 보내면 운영자가 AI 추천 품질과 필터를 개선하는 데 사용해요. 일기 원문은 보내지 않아요. 부적절한 표현 신고에 담기는 AI 추천 문구에는 일기와 관련된 표현이 있을 수 있어요.',
      table: [
        ['보내는 항목', '선택한 신고 사유, 영화 제목·식별자·관람등급, 추천 출처, 앱 환경(웹 또는 Android)을 HTTPS로 보내요. ‘불쾌하거나 부적절한 표현’을 선택한 경우에만 AI 추천 문구를 함께 보낼 수 있어요.'],
        ['국외 처리위탁', '추천과 같은 수탁자인 Cloudflare, Inc.가 미국 등 Cloudflare 글로벌 네트워크에서 처리해요.'],
        ['보관 기간', '신고 내용은 Cloudflare KV에 최대 90일 보관한 뒤 자동으로 삭제해요. IP 주소는 분당 요청 횟수를 제한하는 데 사용하며 신고 내용에 저장하지 않아요.'],
        ['거부하려면', '신고를 보내지 않으면 신고 내용은 전송되지 않아요. 신고하지 않아도 추천을 이용할 수 있어요.'],
      ],
    },
    online && {
      title: '포스터 이미지',
      body: `영화 포스터는 TMDB(image.tmdb.org)에서 불러와요. 이때 접속 IP와 ${agent}가 TMDB에 전달될 수 있어요. 청소년관람불가 영화는 포스터를 불러오지 않아요.`,
    },
    {
      title: '청소년관람불가 설정',
      body: `기본은 꺼져 있어요. 켜면 청소년관람불가 영화 ${adultCount}편도 추천에 넣어요. 아이와 함께 볼 영화라고 적으면 켜 두어도 전체관람가만 골라요.`,
    },
    {
      title: '이용 나이',
      body: '만 14세 이상이 이용하는 서비스예요.',
    },
    {
      title: '지우는 방법',
      body: `일기장의 ‘지우기’와 ‘전체 지우기’로 일기를 지울 수 있어요. 이때 그 일기로 열어 둔 추천 결과와 같은 내용의 쓰던 일기도 함께 지워${
        online ? '서 다시 보내지 않아' : ''
      }요. 일기장에 담지 않은 추천 결과와 쓰던 일기는 ‘새 일기 쓰기’를 누르거나 ${app ? '앱을' : '이 탭을'} 닫으면 지워져요. ${
        app
          ? '기기 설정에서 앱 데이터를 지우거나 앱을 삭제하면 설정까지 모두 사라지고, 되돌릴 수 없어요.'
          : '브라우저에서 이 사이트 데이터를 지우면 설정까지 모두 사라지고, 되돌릴 수 없어요.'
      }`,
    },
    {
      title: '다른 사이트로 가는 링크',
      body: `작품 상세의 ‘키노라이츠에서 찾기’는 영화 제목을, ‘네이버에서 찾기’는 영화 제목과 개봉 연도를 담아 ${link.verb}.${
        online ? ` 추천 결과와 작품 상세의 ‘가격·화질 더 보기’는 TMDB 작품 번호와 지역 정보를 담아 TMDB의 시청처 페이지를 ${link.verb}.` : ''
      } 일기는 넘기지 않아요. 옮겨 간 뒤에는 그 사이트의 개인정보 처리방침과 이용약관이 적용돼요.`,
    },
    {
      title: '접속 기록과 광고',
      body: online
        ? `Cloudflare Pages가 접속 기록(IP 주소, 접속 시각, ${agent})을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.`
        : `${app ? '앱이 연결하는' : '이 사이트를 올려 둔'} 호스팅 서비스가 접속 기록(IP 주소, 접속 시각, ${agent})을 남길 수 있어요. 오늘극장은 분석 도구와 광고를 쓰지 않아요.`,
    },
  ].filter(Boolean)
}
