# 오늘극장 (DiaryFilm)

오늘 쓴 일기에서 상황과 분위기, 보고 싶은 이야기와 피하고 싶은 장면을 읽고 영화 **최대 3편**을 추천 이유와 함께 보여 줍니다. 감정을 따로 선택할 필요가 없습니다. 오늘극장은 광고 없이 운영하는 비상업 개인 프로젝트입니다.

- [라이브 웹 · Cloudflare Pages](https://diaryfilm.pages.dev)에서 온라인 추천을 이용할 수 있습니다.
- [GitHub Pages · 로컬 전용 데모 배포 주소](https://jgjoe.github.io/movie-diary/)는 [main 브랜치에서 자동 배포](.github/workflows/deploy.yml)됩니다. 이 브랜치를 같은 설정으로 빌드하면 `VITE_RECOMMEND_API`가 없어 브라우저 안에서만 180편을 대상으로 추천합니다. 현재 공개된 GitHub Pages 버전에는 이 브랜치의 장면 교정과 재추천 기능이 없습니다.

## 일기로 영화 고르기

“기분이 별로”는 오늘의 기분을 설명합니다. “무서운 건 빼 줘”는 공포 장면을 제외해 달라는 요청입니다. 오늘극장은 두 표현을 구분하고 **폭력·공포·상실·비극·로맨스·갈등** 여섯 가지 기준으로 피하고 싶은 내용을 걸러 냅니다.

- **빼고 싶은 장면이 있나요?** 추천을 받은 뒤 일기 한 건당 한 번, 제외할 장면을 추가로 고를 수 있습니다. 조건을 확인할 수 없으면 지켰다고 표시하지 않으며, 안전한 후보가 없으면 추천을 보류합니다.
- **다른 영화 보기**를 누르면 이미 보여 준 영화를 빼고 다시 고릅니다.
- **내 일기장**에 일기와 추천 기록을 저장하고 같은 브라우저에서 다시 읽을 수 있습니다. 회원가입은 필요 없습니다.
- **둘러보기**에서 제목을 검색하거나 등급과 주제로 작품을 좁힐 수 있습니다. 상세 시트에서 키노라이츠·네이버 검색으로 이동할 수 있고, 온라인에서는 정보가 있는 작품의 한국 OTT 구독·대여 시청처도 확인할 수 있습니다.

## 관람등급과 아동 동반

[검수 카탈로그](frontend/src/data/catalog.v2.json)는 영화진흥위원회(KOFIC) 자료로 국내 관람등급을 확인한 180편입니다.

| 조건 | 검수 카탈로그에서 고르는 범위 |
| --- | --- |
| 기본 | 전체·12세·15세 관람가 155편 |
| ‘청소년관람불가 영화도 보기’ 켜기 | 극장 개봉 청소년관람불가 25편을 추가한 180편 |
| 일기에서 아이와 함께 본다는 단서를 감지 | 설정과 관계없이 전체관람가 중 아동 적합성 검수를 통과한 작품만 추천 |

청소년관람불가 영화의 포스터는 항상 제목을 조판한 대체 화면으로 표시합니다. 이 설정을 켜도 TMDB에서 성인물(`adult`)로 분류한 작품은 차단합니다.

## 추천 방식

라이브 웹은 같은 출처의 [`POST /api/recommend`](frontend/functions/api/recommend.js)로 일기를 보냅니다. Cloudflare Pages Functions가 규칙 분석과 Workers AI(`@cf/google/gemma-4-26b-a4b-it`)의 판단을 합쳐 두 경로 중 하나를 선택합니다.

| 경로 | 조건과 처리 방식 |
| --- | --- |
| 일반 추천 `ai-tmdb` | 규칙과 AI가 모두 아동 비동반으로 판단하고 제외 요청·불확실성·교정이 없을 때 사용합니다. AI가 제안한 후보를 TMDB v3에서 병렬로 검증합니다. 제목·개봉 연도·한국 등급을 대조하고 포스터와 한국 OTT 정보(JustWatch)를 조회합니다. |
| 검수 작품 추천 `ai-catalog` | 제외 요청·불확실성·교정·아동 동반 중 하나라도 있으면 검수 풀로 한정합니다. `safetyFilter`가 등급과 제외 조건을 고정된 규칙으로 검사한 뒤 통과한 후보에서 AI가 고릅니다. 부족한 자리는 같은 후보군의 순위로 보충하고, 미리 연결한 TMDB ID로 포스터와 시청처를 조회합니다. |

일반 추천은 카탈로그 밖의 영화도 찾습니다. 등급이 미확인이거나 제한상영가인 작품은 제외합니다. 같은 TMDB ID로 검수한 KOFIC 등급이 있으면 두 등급 중 더 엄격한 쪽을 적용합니다.

앱을 연 뒤 오프라인이 되거나 한도 초과·장애로 온라인 추천 요청이 실패하면 [브라우저의 규칙·랭킹 엔진](frontend/src/lib/hybridRecommender.js)이 검수한 180편에서 자동으로 다시 고릅니다. [Workers Free 플랜](https://developers.cloudflare.com/workers-ai/platform/pricing/)은 하루 10,000 Neurons를 넘으면 추가 AI 호출을 차단하므로 초과 요금은 0원입니다.

세부 조건은 [추천 계약](docs/plan/stage1/contracts.md)에 정리했습니다. 현재 웹 추천은 `frontend/functions/`에서 처리합니다. 기존 FastAPI·Cloud Run용 [backend](backend/main.py)는 0단계 개편 상태로 보관하며, 일기 추천 요청에는 개편 안내와 HTTP 503을 반환합니다.

## 개인정보와 외부 API

일기 입력 화면에 한 줄로 처리 방식을 알립니다. 푸터의 **개인정보 · 이용 안내**에서 국외 처리위탁 항목, 보관 기간, 이용 연령(만 14세 이상)을 확인할 수 있습니다.

- **일기 원문**은 온라인 추천을 요청할 때 HTTPS로 Cloudflare에 전송합니다. 추천 함수는 원문을 기록하지 않고 응답에 `no-store`를 적용합니다. [Workers AI의 일반 추론 정책](https://developers.cloudflare.com/workers-ai/platform/data-usage/)에 따라 처리에 필요한 기간이 지나면 입출력을 보관하지 않으며 AI 학습에 사용하지 않습니다.
- **TMDB**에는 영화 ID나 후보 제목으로 조회합니다. [검색어 필터](frontend/src/recommendation/hybrid/hybridProtocol.js)는 연락처·URL 등을 먼저 걸러 내고, 검수 카탈로그의 공식 제목은 허용 목록으로 처리합니다. 그 밖의 제목은 일기와 겹치는 2자 이상 토큰이나 연속 3자 조각(슬라이딩 트라이그램)이 있으면 차단합니다. 짧은 일기는 더 짧은 조각도 비교합니다.
- **`TMDB_API_KEY`**는 라이브 환경에서 Cloudflare Pages의 암호화된 비밀로만 보관합니다. [`GET /api/tmdb-movie?id=…`](frontend/functions/api/tmdb-movie.js)는 카탈로그에 등록된 ID만 허용하고 성공 응답의 캐시 유효 시간을 24시간으로 설정합니다.

[frontend/wrangler.toml](frontend/wrangler.toml)의 `[vars]`에 `VITE_RECOMMEND_API = "/api/recommend"`를 지정하고 `[ai]`에 `AI`를 바인딩합니다. Edge 런타임에서 TMDB 요청의 `redirect: 'error'`가 동작하도록 `compatibility_flags = ["fetch_redirect_error"]`를 설정합니다.

## 로컬 실행과 검증

각 명령 묶음은 저장소 루트에서 시작합니다. `VITE_RECOMMEND_API`를 비워 두면 API 키 없이 기기 내 추천을 실행할 수 있습니다.

```sh
cd frontend
npm ci
npm run dev
```

프런트엔드 테스트 129개와 정적 검사, 프로덕션 빌드는 의존성 설치 후 실행합니다.

```sh
cd frontend
npm test
npm run lint
npm run build
```

기존 백엔드 테스트 8개는 Python 환경에서 실행합니다.

```sh
cd backend
pip install -r requirements.txt
pytest -q
```

카탈로그 검증과 교차 검증에는 Python과 프런트엔드 의존성이 필요합니다. [교차 검증 결과](docs/plan/stage1/results.md)에서 Vite Worker 번들과 Node의 분석·추천 결과는 진단 120건과 회귀 56건, 총 176건 모두 일치했습니다.

```sh
python evaluation/validate_catalog.py --mode option1 --catalog frontend/src/data/catalog.v2.json
node evaluation/crosscheck.mjs
```

## 출처와 라이선스

- 영화 정보·포스터는 TMDB에서 제공합니다. This product uses the TMDB API but is not endorsed or certified by TMDB.
- 한국 시청처 정보는 JustWatch에서 제공합니다.
- 검수 카탈로그의 관람등급은 영화진흥위원회(KOFIC) 자료를 따릅니다.
- 글꼴은 고운바탕(SIL Open Font License 1.1)을 사용합니다.

## 만든 사람

**Jigwan Joe** · Backend · Frontend

- GitHub [@jgjoe](https://github.com/jgjoe)
- Email jigwan.joe@gmail.com
