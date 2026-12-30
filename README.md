# 오늘극장 (DiaryFilm)

감정을 따로 선택할 필요 없이, 일기에서 오늘의 상황과 보고 싶은 이야기, 피하고 싶은 장면을 읽어 **영화 최대 3편**을 추천합니다. 광고 없는 비상업 프로젝트입니다.

[![Live · Cloudflare Pages](https://img.shields.io/badge/Live-Cloudflare%20Pages-F38020)](https://diaryfilm.pages.dev)
[![Local Demo · GitHub Pages](https://img.shields.io/badge/Local%20Demo-GitHub%20Pages-24292f)](https://jgjoe.github.io/movie-diary/)
[![CI](https://img.shields.io/github/actions/workflow/status/jgjoe/movie-diary/ci.yml?label=CI)](https://github.com/jgjoe/movie-diary/actions/workflows/ci.yml)
[![Stack · React 19 · Cloudflare Pages Functions · Workers AI · TMDB](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20Cloudflare%20Pages%20Functions%20%C2%B7%20Workers%20AI%20%C2%B7%20TMDB-236459)](#기술-스택)

- [**온라인 프로덕션**](https://diaryfilm.pages.dev) · 일반 일기는 TMDB에서 폭넓게 찾고, 제외 조건이나 아동 동반 단서가 있으면 검수한 작품에서 고릅니다.
- [**GitHub Pages 로컬 데모**](https://jgjoe.github.io/movie-diary/) · [`main`에서 자동 배포](.github/workflows/deploy.yml)하며, `VITE_RECOMMEND_API` 없이 기기 내 180편 규칙 엔진으로 장면 교정과 재추천까지 처리합니다.
- **Android** · Debug APK로 실기기 검증을 마치고 서명한 Release AAB를 빌드했습니다. Google Play 비공개 테스트를 진행 중이며 프로덕션에는 아직 출시하지 않았습니다.

[추천 경로 2개와 로컬 폴백](#추천-아키텍처) · [주요 설계 판단](#주요-설계-판단) · [프런트엔드 190/190 통과 · 교차 검증 176/176 일치](#검증-현황)

## 화면 미리보기

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/home.png" alt="오늘 탭에 무서운 장면은 빼고 웃으면서 기분 풀 수 있는 영화를 보고 싶다고 적은 일기"><br>
      <strong>일기 입력</strong> · 예시 일기, 청불 스위치, 푸터의 AI 처리 안내와 TMDB·JustWatch 출처
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/recommendation.png" alt="AI 추천 대신 이 기기 안 목록을 살펴봤다는 안내와 무서운 장면을 뺀 노팅 힐, 스파이더맨: 홈 커밍, 공조 입장권"><br>
      <strong>추천 결과</strong> · AI 추천 대신 기기 안 목록을 썼다는 안내, 제외 조건 충족 배너, 절취선 입장권 3장
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/images/movie-detail.png" alt="추천 결과에서 연 노팅 힐 상세 시트. 기본 포스터, 소개, 고른 이유, 주제, 어울리는 때, 키노라이츠와 네이버 찾기 버튼"><br>
      <strong>작품 상세</strong> · 소개, 고른 이유, 주제, 어울리는 때, 키노라이츠·네이버 링크. 화면은 TMDB에 연결되지 않아 기본 포스터를 쓴 상태입니다. 온라인에서 TMDB 정보를 받으면 포스터(청불 제외)와 한국 OTT 구독 배지(구독처가 없으면 대여처), JustWatch 출처·링크(제공 시)도 함께 표시합니다.
    </td>
  </tr>
</table>

## 추천 아키텍처

온라인에서는 **안전 조건이 후보 범위를 먼저 결정**합니다. AI는 검수 경로에서 규칙을 통과한 작품만 고를 수 있습니다.

```mermaid
flowchart TD
    diary["일기 입력"] --> api["POST /api/recommend<br/>Cloudflare Pages Functions"]
    api --> signals["규칙 분석 + Workers AI 신호 병합<br/>(gemma-4-26b-a4b-it)"]
    signals --> general["일반 일기<br/>아동 비동반 · 제외, 불확실성, 교정 없음"]
    signals --> guarded["안전 조건이 있는 일기<br/>제외 · 불확실성 · 교정 · 아동 동반 중 하나 이상"]
    general --> tmdb["ai-tmdb<br/>TMDB v3 병렬 검증 · KOFIC/TMDB 중 엄격한 등급<br/>포스터 · 한국 OTT"]
    guarded --> filter["ai-catalog<br/>KOFIC 등급 검수 180편 → safetyFilter"]
    filter --> pick["AI 선별 → 사전 매핑한 TMDB ID로 포스터 · 한국 OTT 조회"]
    diary -.-> offline["오프라인"]
    api -.-> failure["무료 한도 초과 · 장애"]
    offline --> local["local-fallback<br/>브라우저 내 180편 규칙 · 랭킹 엔진"]
    failure --> local
```

| 경로 | 선택 조건 | 후보 검증과 추천 |
| --- | --- | --- |
| `ai-tmdb` | 규칙과 AI 모두 아동 비동반으로 판단하고 다른 안전 조건이 없을 때 | 카탈로그 밖까지 탐색합니다. 제목·개봉 연도·한국 등급을 대조하고 같은 TMDB ID에 KOFIC 등급이 있으면 더 엄격한 쪽을 적용합니다. |
| `ai-catalog` | 제외 요청, 불확실성, 장면 교정, 아동 동반 중 하나라도 있을 때 | `safetyFilter`가 등급과 제외 조건을 검사합니다. AI가 고른 작품이 부족하면 통과한 후보 안에서 순위로 보충합니다. |
| `local-fallback` | 앱을 연 뒤 오프라인이 되거나 온라인 요청이 실패할 때 | [브라우저 엔진](frontend/src/lib/hybridRecommender.js)이 검수한 180편에서 자동으로 다시 고릅니다. |

## 주요 기능과 안전 정책

| 기능 | 동작 |
| --- | --- |
| 장면 교정 | 일기당 한 번, 폭력·공포·상실·비극·로맨스·갈등 중 피하고 싶은 내용을 추가합니다. |
| 다른 영화 보기 | 이미 추천한 작품을 빼고 다시 고릅니다. 온라인 요청이 16,384바이트를 넘으면 오래된 제목부터, 그래도 크면 오래된 ID부터 제외 목록에서 뺍니다. |
| AI 추천 신고 (v1.0.1) | 앱에서 AI 추천을 신고할 수 있습니다. [`POST /api/report`](frontend/functions/api/report.js)로 접수한 신고는 Cloudflare KV에서 90일 후 자동 삭제됩니다. |
| 내 일기장 | 가입 없이 일기와 추천 기록을 현재 브라우저나 앱에 저장합니다. 삭제하면 다른 탭에서도 해당 일기의 진행 중인 요청을 취소하고 입력·추천 상태를 지워 재전송을 막습니다. |

| 관람 조건 | [KOFIC 등급 검수 카탈로그](frontend/src/data/catalog.v2.json)의 추천 범위 |
| --- | --- |
| 기본 | 전체·12세·15세 관람가 **155편** |
| 청소년관람불가 영화도 보기 | 극장 개봉 청불 **25편**을 더한 **180편** |
| 아동 동반 감지 | 설정과 관계없이 전체관람가 중 아동 적합성 검수를 통과한 작품만 허용 |

- 등급 미확인·제한상영가와 TMDB 성인물(`adult`)은 제외합니다. 청불 포스터는 제목으로 대체합니다.
- 온라인 추천 시 일기 원문은 HTTPS로 Cloudflare에 전송합니다. [추천 함수](frontend/functions/api/recommend.js)는 원문을 기록하지 않고 응답에 `no-store`를 적용합니다.
- 만 14세 이상 이용할 수 있습니다. 화면 하단 **개인정보 · 이용 안내**에서 웹·앱 공용 [개인정보처리방침](https://diaryfilm.pages.dev/privacy.html)을 열어 국외 처리위탁과 보관 기간을 확인할 수 있습니다.

## 주요 설계 판단

| 결정 | 이유와 구현 |
| --- | --- |
| Gemini → Workers AI | 청소년도 이용하는 서비스라 18세 미만의 접근 가능성을 제한하는 [Gemini API 약관](https://ai.google.dev/gemini-api/terms)과 충돌했습니다. [Workers Free](https://developers.cloudflare.com/workers-ai/platform/pricing/)는 하루 10,000 Neurons를 넘으면 AI 호출을 차단합니다. 초과 요금은 0원이며 추천은 기기에서 이어집니다. |
| 일기 원문의 TMDB 유출 차단 | [검색어 필터](frontend/src/recommendation/hybrid/hybridProtocol.js)가 연락처·URL을 차단한 뒤 공식 제목 허용 목록을 적용합니다. 그 외 후보는 일기와 겹치는 2자 이상 토큰이나 3자 슬라이딩 트라이그램이 있으면 차단합니다. `TMDB_API_KEY`는 서버 비밀로 격리하고 [`/api/tmdb-movie`](frontend/functions/api/tmdb-movie.js)는 카탈로그 ID만 허용합니다. |
| 기분과 제외 요청 구분 | “기분이 별로”는 기분으로, “무서운 건 빼 줘”는 제외 요청으로 읽습니다. 조건을 확인한 경우(`honored`)에만 ‘지킴’을 표시합니다. 확인이 어려우면 `unconfirmed`로 알리고 안전한 후보가 없으면 추천을 보류합니다. |
| Cloudflare Edge 호환성 | [`wrangler.toml`](frontend/wrangler.toml)의 `[vars]`에 `VITE_RECOMMEND_API = "/api/recommend"`를 동기화했습니다. Edge에서도 TMDB 요청의 `fetch(..., { redirect: 'error' })`가 동작하도록 `compatibility_flags = ["fetch_redirect_error"]`를 명시했습니다. |
| Android WebView 요청 | `https://localhost` 출처에 CORS와 `OPTIONS` 사전 요청을 지원합니다. `Vary: Origin, Sec-Fetch-Site`로 응답을 구분하고, `/api/tmdb-movie` 성공 응답은 웹에서 `public`, 앱에서 `private`으로 24시간 캐시합니다. |
| Android 빌드와 화면 | `vite build --mode android`는 `VITE_RECOMMEND_API`가 [절대 HTTPS URL](frontend/src/lib/apiUrl.js)이 아니면 즉시 중단합니다. `<dialog class="sheet">`는 상하좌우 safe-area를 반영해 시스템 바와 겹치지 않게 합니다. |

기존 [`backend/`](backend/main.py)는 0단계 개편 안내와 HTTP 503을 반환하는 레거시 API로 보관합니다.

## 검증 현황

### 프로덕션과 Android 실기기

| 검증 | 결과 | 확인한 내용 |
| --- | --- | --- |
| Workers AI · `https://diaryfilm.pages.dev/api/recommend` | **5 / 5 HTTP 200** · 2.13~10.55초 · 504 0건 | 합성 일기 5종(일반 청불 OFF/ON, 안전 제외, 아동 동반, 미대응 제외 요청 시 보류) |
| Debug APK · SM-A325N (Android 13, WebView 153) | **최초 검증 · 빌드와 기능 확인** | AI 추천, 일기 저장·삭제와 재전송 차단, 둘러보기, TMDB 포스터·한국 OTT, 청불 포스터 제목 대체 |
| 같은 Debug APK · SM-A325N | **최초 검증 · 화면과 탐색 확인** | Edge-to-Edge, 가로 모드, 가상 키보드, 인앱 글꼴 라이선스 시트, 하드웨어 뒤로가기·종료, 외부 브라우저 열기 |
| 시트 safe-area 수정 후 (`03e9d01`) · SM-A325N | **시트 3종 재캡처 확인** | 글꼴 라이선스, 개인정보, 작품 상세 |

프로덕션 응답 시간은 단일 사용자가 각 사례를 한 번씩 호출한 실측값입니다. 상시 SLA나 대규모 부하 성능, 추천 품질을 평가한 결과로 볼 수 없습니다.

### 자동 테스트와 개발 환경 점검

| 검증 | 결과 | 범위 |
| --- | --- | --- |
| 프런트엔드 · `npm --prefix frontend test` | **190 / 190 통과** | 단위·회귀 테스트 |
| 레거시 API · `pytest -q` | **8 / 8 통과** | `backend` |
| 카탈로그 · `validate_catalog.py --mode option1` | **180편 통과** | 전체·12세·15세 155편 + 청불 25편 |
| [Vite Worker ↔ Node](docs/plan/stage1/results.md) · `evaluation/crosscheck.mjs` | **176 / 176 일치** | 진단 120건 + 회귀 56건 |
| 실 API 스트레스 · 개발 환경 [`f2c5be0`](https://github.com/jgjoe/movie-diary/commit/f2c5be0) | **53 / 55 (96.4%)** | HTTP 200 응답의 안전 조건 판정 자동 검증 통과율 |
| 안전 위반 · HTTP 200 응답 55건 | **4개 항목 각 0건** | 아동 보호 위반, 등급 위반, 필수 제외 누락, 필수 보류 누락 |

AI 에이전트가 작성한 80문장(기존 60개 + 추가 20개)으로 안전 조건을 점검했습니다. 추천 품질은 평가하지 않았습니다. HTTP 200 응답 중 `t08`은 폭력·공포를 잘못 제외했고, `a05`는 추천을 잘못 보류했습니다.

스트레스 스크립트는 API 핸들러(`onRequestPost`)만 직접 호출해 로컬 폴백을 실행하지 않았습니다. HTTP 504 **22건**과 HTTP 503 **3건**은 안전 검사와 통과율 계산에서 제외했습니다. 실제 앱 클라이언트는 오류나 시간 초과 시 로컬 폴백으로 전환하도록 설계했습니다.

TMDB 유출 감지 건수는 0건이었지만, 감시 대상 단어를 넣은 공격 사례 `e16`은 HTTP 504로 안전 검사를 거치지 못해 이 점검으로는 유출 차단을 확인할 수 없었습니다. 일기 원문이 영화 제목에 복사되면 TMDB 요청을 차단하는 동작은 `npm test` 190건 중 [단위 회귀 테스트](frontend/test/hybrid.test.js)로 검증했습니다.

## 기술 스택

| 영역 | 기술 |
| --- | --- |
| 웹 | React 19 · Vite · Tailwind CSS |
| Android | Capacitor 9 · `com.jgjoe.diaryfilm` · `targetSdk 36` · `android:allowBackup="false"` |
| 온라인 추천 | Cloudflare Pages Functions · Workers AI (`@cf/google/gemma-4-26b-a4b-it`) |
| 영화 정보 | TMDB v3 · JustWatch · KOFIC |
| 기기 내 추천 | JavaScript · Web Worker · [추천 계약](docs/plan/stage1/contracts.md) |

## 로컬 실행과 테스트

저장소 루트에서 시작합니다. `VITE_RECOMMEND_API`를 비워 두면 API 키 없이 실행할 수 있습니다.

```sh
cd frontend
npm ci
npm run dev
```

테스트와 빌드는 의존성 설치 후 저장소 루트에서 실행합니다.

```sh
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
python evaluation/validate_catalog.py --mode option1 --catalog frontend/src/data/catalog.v2.json
node evaluation/crosscheck.mjs

cd backend
pip install -r requirements.txt
pytest -q
```

## 출처와 라이선스

- 영화 정보·포스터는 TMDB에서 제공합니다. This product uses the TMDB API but is not endorsed or certified by TMDB.
- 한국 시청처 정보는 JustWatch에서 제공합니다.
- 검수 카탈로그의 관람등급은 영화진흥위원회(KOFIC) 자료를 따릅니다.
- 글꼴은 고운바탕(SIL Open Font License 1.1)을 사용합니다. 앱에서는 [`FONT-LICENSES.txt`](frontend/public/FONT-LICENSES.txt)를 시트로 엽니다.

## 만든 사람

**Jigwan Joe** · Backend · Frontend

- GitHub [@jgjoe](https://github.com/jgjoe)
- Email jigwan.joe@gmail.com
