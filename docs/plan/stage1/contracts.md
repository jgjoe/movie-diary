# 기기 내 추천 계약

정본은 `frontend/src/recommendation/contracts/`의 analysis, movie, recommendation JSON Schema와 같은 모듈의 JS 실행 코드다. 로컬 전용 모드에서는 일기와 추론 결과를 기기 밖으로 보내지 않는다.

## 분석

Worker에 `{id, diary, catalog, options?}`를 보내면 `{id, analysis, recommendation}` 또는 `{id, error:"invalid_input"}`를 받는다. 공백뿐인 일기는 거부한다. 분석용 문자열은 NFC와 공백·활용형을 정리하고 원문 UTF-16 위치를 유지한다. span은 시작 포함, 끝 제외인 절 범위다. 인용문과 현실 사건은 요청의 연결을 끊는다. 열거는 공통 서술어를 공유한다.

`toBenchFields()`는 topic, emotion, intent, avoid만 반환한다. topic은 일기 원문에 그대로 들어 있는 비공백 문자열 1~2개다. 첫 구간부터 영화 요청이거나 단문이라도 원문을 사용한다. 미정은 방향 가중치를 제거한다.

avoid에는 확정 축만 들어간다. uncertain_avoid 배열의 각 항목은 reason, candidate_axes, span을 갖는다.

| reason | 의미 | 처리 |
|---|---|---|
| ambiguous_target | 대상의 축이 모호함 | 후보 모두 차단 |
| unmapped_target | 대응하는 축을 알 수 없음 | 추천 보류 |
| ambiguous_scope | 이중 부정 등 범위 불명 | 후보 모두 차단 |
| conflicting_request | 같은 축에 대한 상반된 요청 | 확정에서 빼고 후보 모두 차단 |

## 영화와 표시

카탈로그는 `{evaluation_eligible, movies}`다. FixtureMovieCatalog는 JSON 또는 객체를 받아 중복 ID 전체, 스키마 위반, 미조정 작품을 제거한다. discover는 목록, search는 제목 부분 검색, getDetails는 ID 조회, getKeywords는 주제, getAvailability는 검토된 HTTPS 링크를 반환한다. 조회 결과는 내부용이다. UI에는 recommend가 선별한 items만 사용한다.

모든 모드에서 한국 등급의 `kr_rating.verified === true`가 필요하다. 광고 연령은 사용하지 않는다. `options`의 기본값은 `{ mode: 'all_safe', includeAdultRated: false }`다.

| 상황 | 허용 등급 |
|---|---|
| `all_safe` 또는 모드 생략 | `ALL` |
| `option1` 추천에서 `analysis.companion_child !== false` | `ALL` |
| `option1` 추천에서 `analysis.companion_child === false` 또는 일기 분석 없는 카드 색인(`createBrowseIndex()`) | `ALL`, `12`, `15`. `includeAdultRated === true`일 때만 `18` 추가 |

`ALL`은 항상 `child_suitability === 'safe'`여야 한다. `analyzeDiary()`는 아동 동반 단서를 boolean `companion_child`로 반환한다. 구 분석과 호환되도록 선택 필드로 두며, 누락·null·문자열 등 boolean 이외의 값은 동반으로 처리한다(fail-closed).

`display()`와 `toDisplayCard()`는 검증된 등급을 `rating` 문자열로, 미확인 등급을 `null`로 반환한다. `toDisplayCard()` 카드에는 원본에 있는 `year`(1888~2100 정수)와 `director`도 포함한다. 일기장은 등급을 보존하고 구 기록의 등급 생략을 허용한다. `runRecommendation`, `runCorrection`, `runReroll`, `hasMoreCandidates`는 기존 인자 뒤에 `options`를 받는다.

`option1` 카탈로그는 최소 150편이며 ID와 제목·연도 쌍은 각각 고유해야 한다. 작품별로 KOFIC 또는 KMRB 등급 근거, 독립 검토자 2인, 표시 가능한 줄거리가 필요하다. OTT 링크는 저장하지 않고 `display_safety.ott`를 safe로 두지 않는다. `buildOttSearchLinks({ title, year })`는 키노라이츠와 네이버 검색 링크를 `{ label, href }` 배열로 반환한다. 제목이 비면 빈 배열이다. 아동 동반, 성인 등급 제외, 성인 등급 포함 후보군마다 아래 경계와 잔여 편수 기준을 적용한다.

제목 미확인은 제외하고 포스터는 placeholder, 줄거리와 OTT 링크는 null로 대체한다. 적용 축 전부의 avoid_review가 safe여야 한다. present와 unknown은 탈락한다.

기존 all_safe 2단계 공식 카탈로그는 실제 영화 36편 이상으로 시작하고 필요하면 60편으로 확장한다. 연령 미확인 사용자에게 표시 가능한 적격작에서 6축 × 4방향 각각에 safe와 present가 모두 있어야 한다. 방향별로 0~2축을 제외하는 모든 조합에서 최소 3편이 남아야 한다.

알려진 방향은 일치해야 한다. 방향 55점, 주제와 톤의 일치도 35점, 검토를 통과해 표시할 수 있는 세 자산 비율 10점으로 계산한다. 미정이면 45점으로 나눈다. 분석 시 전체 절에서 추출한 선호 범주는 로컬 분석 객체에 연결한 WeakMap에만 둔다. 직렬화한 분석을 다시 전달하면 topic에서 문맥만 복원한다.

명시 선호가 있으면 일치도에 톤 80%(요청 9 대 문맥 1), 직접 일치한 태그 비율 20%를 반영한다. 없으면 직접 일치율과 문맥 일치율의 절반 중 큰 값을 쓴다. preferences.js는 각 톤에 대해 주제나 근거가 직접 일치하면 1점, 관련 태그만 일치하면 0.5점으로 계산한다. 요청 톤 일치, 문맥·태그 일치, 그 외 순으로 완화한다. 아동 동반 단서가 없으면 ALL 등급의 유아 전용 추정작은 점수의 10%만 적용하고 마지막에 둔다. 각 단계에서 새 그룹을 우선해 0~3편을 반환한다.

`option1`은 액션과 범죄·스릴러·SF·직장·청춘·공포·스포츠·역사 톤에 표시 가능한 소개도 사용한다. 액션의 위기·구조·수사·모험 단서는 관련 일치(0.5점)로만 본다. 제외한 장르는 가산하지 않는다. `all_safe`는 기존 톤과 정렬을 유지한다.

rank.js는 의도가 미정이고 명시 선호(requested)가 없을 때만 주제와 톤이 모두 일치하지 않는 작품(tier === 2)의 동점을 기본 톤으로 가른다. 주제나 근거에 따뜻함·유쾌함·행복 등의 단서가 있으면 1점을 더하고 비극·상실·공포·폭력 중 present인 축마다 1점을 뺀다. 기본 톤이 높은 작품을 우선하며 반환 점수는 바뀌지 않는다. 직렬화한 분석 객체를 전달하면 requested가 비므로 의도가 미정일 때 tier === 2에 항상 적용한다. `option1`에서 `companion_child === false`일 때만 같은 단계·점수·기본 톤에서 12·15·18세를 ALL보다 앞에 둔다. 모든 단계의 최종 동점 기준은 ID 오름차순이다. reason에는 방향과 일치 태그, 조정된 근거만 쓴다.

`avoid_claim_status`가 honored일 때만 전체 ‘지킴’을 표시한다. 확정 제외와 반환작이 있고 불확실성이 없어야 한다. none은 요청 없음, unconfirmed는 불확실하거나 증거가 부족한 경우다. applied_axes는 실제 적용 축이다. 정답 확정·후보 축 하나라도 빠지거나 안전하지 않은 작품이 포함되거나, 정답 또는 예측에 불확실성이 남거나, 빈 결과인데 honored이면 그 일기에서 오표시 1건으로 센다.

## 온라인 1C 확장

`recommendHybrid(diary, options)`는 기존 요약 결과에 `source`를 추가한다. `VITE_RECOMMEND_API`가 비었거나 무효이면 통신 없이 `local-only`를 반환한다. 온라인 빌드는 `POST /api/recommend`로 일기와 `includeAdultRated`, 아동 동반 유지 여부 `forceChildSafe`, 기존 제외 축 `baseAvoidAxes`, 교정 축 `extraAxes`, 불확실성·보류 유지 여부 `preserveUncertain`과 `preserveHold`, 재추천 제외 목록 `excludeIds`와 `excludeTitles`를 전송한다. JSON 본문이 UTF-8 기준 16,384바이트를 넘으면 `excludeTitles`에서 오래된 항목부터 줄이고, 그래도 넘으면 `excludeIds`도 같은 순서로 줄인다. Workers AI는 일기와 제외 제목을, TMDB는 후보 제목 또는 영화 ID를 받는다. 서버는 요청을 기록하지 않고 응답에 no-store를 적용한다.

웹은 단일 `/`로 시작하는 같은 출처 경로 또는 사용자 정보 없는 절대 HTTPS URL을 허용한다. Android 모드는 절대 HTTPS URL(예: `https://diaryfilm.pages.dev/api/recommend`)이 없으면 빌드를 중단하고 `VITE_BASE_PATH`와 관계없이 base를 `/`로 고정한다. 영화 정보 주소는 추천 API와 같은 디렉터리의 `tmdb-movie`다. 두 요청은 `credentials: 'omit'`, `redirect: 'error'`를 사용한다.

두 API는 다음 출처만 허용한다. 이 검사는 브라우저의 교차 출처 접근을 제한하며 앱의 신원을 인증하지 않는다.

- 웹은 `Origin`이 요청 URL의 출처와 같고 `Sec-Fetch-Site`가 없거나 `same-origin`이어야 한다. `Origin`이 없으면 `same-origin`이 필수다.
- Android는 `Origin: https://localhost`와 `Sec-Fetch-Site` 누락 또는 `cross-site` 조합만 허용한다. 실제 요청에서 허용된 Android 응답에만 오류를 포함해 `Access-Control-Allow-Origin: https://localhost`를 붙인다.
- `OPTIONS`는 위 판정에 더해 명시적인 `Origin`과 정확한 `Access-Control-Request-Method`가 필요하다. 요청 헤더 목록은 생략하거나 추천 POST는 Content-Type, 영화 GET은 Accept만 지정할 수 있다. 성공하면 204로 허용 출처, 해당 메서드와 OPTIONS, 허용 헤더, `Access-Control-Max-Age: 7200`을 반환한다. `Vary`는 Origin, Sec-Fetch-Site, Access-Control-Request-Method, Access-Control-Request-Headers다.
- 출처나 사전 요청 검증 실패는 403, 미지원 메서드는 405와 `Allow`로 응답하며 둘 다 출처 허용 헤더를 생략한다. 와일드카드와 자격 증명 허용 헤더는 사용하지 않는다. 모든 응답에 `nosniff`를 설정하고 사전 요청 성공 외에는 `Vary: Origin, Sec-Fetch-Site`을 적용한다. 영화 정보 성공 응답 외에는 모두 `Cache-Control: no-store`다.

서버는 16초 안에 응답한다. 규칙과 AI가 모두 아동 비동반으로 판단하고 제외·불확실성·교정이 없을 때만 `ai-tmdb`로 추천한다. TMDB 검색 전에 일기 복사·연락처·URL 등 부적절한 후보 제목을 거른다. 정규화 제목과 개봉 연도(±1)를 대조하고 adult 작품과 미확인·제한상영 등급을 제외한다. TMDB 한국 등급과 같은 ID의 KOFIC 검수 등급 중 더 엄격한 값을 적용한다. 이 경로의 ALL은 TMDB 한국 등급을 뜻하며 아동 동반 추천에는 사용하지 않는다. ID는 `tmdb-정수`다.

나머지는 `ai-catalog`로 기존 검수 풀에서만 고른다. 상충 축은 불확실 후보로 차단하고 AI가 파악한 미대응 제외는 보류한다. 규칙의 unmapped_target은 관용구임을 확인할 수 없으면 보류한다. 관용구로 판단해 추천해도 이 경로를 유지하고 지켰다고 표시하지 않는다. 규칙이나 교정으로 이 경로가 확정되면 첫 호출은 신호만 추출한다. 일반 일기는 첫 호출에서 후보 네 편도 받는다. 안전 후보가 없으면 빈 목록을 반환한다. AI 선택이 부족하면 rank로 보충한다. 응답의 `status`와 `appliedAxes`는 각각 avoid_claim_status와 applied_axes다.

온라인 응답에는 `companion_child`가 있다. 카드에는 `tmdbId`, `ott`(flatrate와 rent 배열), `justWatchLink`를 추가할 수 있다. 청불 포스터는 placeholder다. `GET /api/tmdb-movie?id=정수`는 등록된 ID만 받고 네 필드(tmdbId, poster, ott, justWatchLink)를 24시간 캐시한다. 웹은 `public, max-age=86400`, Android는 `private, max-age=86400`을 적용한다. 청불 포스터는 이 조회에서 null이다.

클라이언트는 19초 초과, 요청 실패, `getIncludeAdultRated()`와 요청 시점의 설정 불일치, 허용 등급 위반 시 현재 설정으로 `local-fallback`을 반환한다. 호출자가 `signal`을 취소하면 결과를 폐기하고 AbortError를 전달한다.

같은 일기의 교정·재추천·관람등급 변경 시 아동 동반 판정은 유지한다. 서버와 로컬 모두 검수된 전체관람가 중 아동 적합 작품만 허용한다. 로컬 대체 추천에도 기존 제외 축과 새 교정을 함께 적용하며 미확인 상태를 지켰다고 바꾸지 않는다.

Cloudflare Pages 외부 공개 전 대시보드에서 /api/*에 WAF Rate Limiting Rule을 설정해 모든 isolate에 공통으로 적용한다. 앱은 IP별로 분당 추천 12회, 영화 정보 60회, 두 API 합산 OPTIONS 60회를 isolate 메모리에서 제한한다. 지원 환경에서는 IP의 SHA-256 해시를 키에 써서 PoP 단위로도 분당 횟수를 센다. 캐시 갱신은 원자적이지 않으며 실패하면 메모리 제한만 유지한다.
