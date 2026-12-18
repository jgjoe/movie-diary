---
name: 오늘극장
description: 오늘 쓴 일기로 볼 만한 영화를 이 기기 안에서 골라 주는 서비스
colors:
  house: "#16110e"
  house-raised: "#1f1814"
  house-high: "#2a211b"
  line: "#3a2e26"
  line-strong: "#57473b"
  text: "#f1e8dc"
  text-2: "#c9baa7"
  text-3: "#a29280"
  lamp: "#e8b25a"
  lamp-bright: "#f2c475"
  lamp-ink: "#2b1d08"
  velvet: "#8e302c"
  paper: "#f3eadc"
  paper-rule: "#e3d6c3"
  ink: "#2a211b"
  ink-2: "#66564a"
  kept: "#9ccf9f"
  caution: "#e8b25a"
  hold: "#eb9a85"
  rating-all: "#2f9a52"
  rating-12: "#7a6f1e"
  rating-15: "#a4561f"
  rating-18: "#a8403b"
typography:
  display:
    fontFamily: "'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  curator:
    fontFamily: "'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "'Apple SD Gothic Neo', 'Pretendard', 'Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Nanum Gothic', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.65
  diary:
    fontFamily: "'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: "2rem"
  button:
    fontFamily: "'Apple SD Gothic Neo', 'Pretendard', 'Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Nanum Gothic', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
  label:
    fontFamily: "'Apple SD Gothic Neo', 'Pretendard', 'Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Nanum Gothic', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
rounded:
  radius: "14px"
  radius-sm: "8px"
  control: "10px"
  field: "12px"
  sheet: "16px"
  tag: "6px"
  pill: "999px"
spacing:
  gutter: "20px"
  gutter-narrow: "16px"
  main-top: "40px"
  main-bottom: "72px"
  main-top-narrow: "28px"
  main-bottom-narrow: "56px"
components:
  button-lamp:
    backgroundColor: "{colors.lamp}"
    textColor: "{colors.lamp-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "46px"
  button-lamp-hover:
    backgroundColor: "{colors.lamp-bright}"
  button-lamp-disabled:
    backgroundColor: "{colors.house-high}"
    textColor: "{colors.text-3}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "0 20px"
    height: "46px"
  button-ghost-hover:
    backgroundColor: "{colors.house-high}"
  button-danger:
    backgroundColor: "{colors.hold}"
    textColor: "#2b0f08"
    rounded: "{rounded.control}"
  button-danger-hover:
    backgroundColor: "#f2b09f"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.text-2}"
    rounded: "{rounded.pill}"
    padding: "0 13px"
    height: "34px"
  chip-on:
    backgroundColor: "{colors.lamp}"
    textColor: "{colors.lamp-ink}"
  diary-page:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.diary}"
    rounded: "{rounded.radius}"
    padding: "18px 22px 14px"
  ticket:
    backgroundColor: "{colors.house-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.radius}"
  search-input:
    backgroundColor: "{colors.house-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    padding: "0 46px"
    height: "50px"
  sheet:
    backgroundColor: "{colors.house-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  tab-bar:
    backgroundColor: "#120e0b"
    textColor: "{colors.text-3}"
    height: "58px"
---

# Design System: 오늘극장

## Overview

**Creative North Star: "심야의 작은 상영관"**

오늘극장은 불 꺼진 작은 상영관에 일기장 한 장만 등불 아래 놓인 장면을 화면으로 옮긴다. 바탕은 따뜻한 검은 갈색(`--house`)이고, 빛은 호박색 등불(`--lamp`) 한 가지뿐이다. 일기를 쓰는 곳만 종이색(`--paper`)으로 밝고, 추천 결과는 절취선과 펀치 구멍이 있는 종이 입장권(`.ticket`)으로 나온다. 로고(`frontend/public/logo.svg`)도 같은 이야기를 한다. 호박색 입장권에 그믐달이 뚫려 있다.

화면은 조용하고 손으로 쓰는 느낌을 지킨다. 장식은 등불이 비치는 방향(위쪽 호박빛, 아래쪽 벨벳빛의 `radial-gradient`)과 종이의 결 정도에 그친다. 기본 포스터는 색면과 선 모티프로 그린 타이포그래피 포스터(`PosterPlaceholder`)다. 온라인에서는 등급에 따라 TMDB 포스터도 쓴다.

이 North Star는 `frontend/src/App.css` 첫 줄 주석("a small dark auditorium, one lit diary page, paper-stub tickets")과 로고 주석("an amber admit-one ticket with a late-night crescent")에서 가져온 것이다. 사용자 인터뷰로 확정한 이름은 아니다.

**Key Characteristics:**
- 어두운 갈색 극장, 빛은 호박색 등불 하나(`--lamp`)
- 밝은 면은 일기 종이(`.page`) 하나뿐
- 결과는 절취선 입장권(`.ticket`), 포스터는 타이포그래피 또는 TMDB 이미지
- 화면을 그릴 때 외부 도메인 요청은 TMDB 포스터(`image.tmdb.org`) 외 0건, 오프라인/기본 빌드 0건이다. 고운바탕과 아이콘은 사이트에 함께 담는다.
- 작은 화면에서는 한 손 하단 탭 바(`.tab-bar`)와 44px 터치 영역

## Colors

따뜻한 검은 갈색 세 단계 위에 호박색 등불 하나, 알림 상태색 세 가지와 관람등급 배지색 네 가지을 더한 팔레트다. 모든 토큰은 `frontend/src/index.css`의 `:root` CSS 변수이고, `color-scheme: dark`이다.

### Primary
- **등불 호박색** (`--lamp` #e8b25a): 주 버튼(`.btn--lamp`), 켜진 칩(`.chip.is-on`), 현재 탭 밑줄, 포커스 링, 선택 영역 배경, 입력 caret, `.stamp`·`.ticket__order` 글자. 화면에서 유일한 강조색이다.
- **밝은 등불** (`--lamp-bright` #f2c475): `.btn--lamp` hover.
- **등불 위 글자** (`--lamp-ink` #2b1d08): 호박색 면 위의 글자색(버튼, 켜진 칩, 선택 영역, 탭 바 개수 배지).

### Secondary
- **벨벳** (`--velvet` #8e302c): 일기 textarea의 caret, `.app` 아래쪽 은은한 빛(`rgba(142, 48, 44, 0.07)`).

### Neutral
- **극장 바닥** (`--house` #16110e): 페이지 배경, `theme-color`, 입장권 펀치 구멍 안쪽.
- **올린 면** (`--house-raised` #1f1814): 입장권, 펼친 근거 `.reading__detail`, `.entry`, `.device-note`, 검색 입력, 상세 시트. `.reading` 자체는 면 없이 바탕 위에 놓인다.
- **높은 면** (`--house-high` #2a211b): 태그, 개수 배지, ghost 버튼 hover, 비활성 주 버튼.
- **선** (`--line` #3a2e26) / **진한 선** (`--line-strong` #57473b): 테두리, 구분선, 입장권 절취선(`2px dashed var(--line-strong)`), 스크롤바 thumb.
- **글자 3단계** (`--text` #f1e8dc, `--text-2` #c9baa7, `--text-3` #a29280): 본문, 보조 문장, 라벨·메타.
- **일기 종이** (`--paper` #f3eadc), **종이 줄** (`--paper-rule` #e3d6c3), **잉크** (`--ink` #2a211b, `--ink-2` #66564a): `.page`(일기장)에서만 쓴다.
- 토큰 없이 쓰는 값: 푸터·탭 바 배경 `#120e0b`, 일기장 머리줄 `#d9c9b2`, textarea placeholder `#7a6a5c`, 포스터 글자 `#f6ecdf`.

### 상태색
- **지킴** (`--kept` #9ccf9f): `.notice--kept`, `.mark--honored`, 저장 완료(`.saved`).
- **주의** (`--caution` #e8b25a, 등불과 같은 값): `.notice--caution`, `.mark--unconfirmed`.
- **보류·오류** (`--hold` #eb9a85): `.notice--hold`, `.form-error`, `.store-error`, `.device-note__warn`, `.btn--danger` 배경, `.icon-btn` hover, 제외 축 태그(`.tag--axis`, 글자 #f1b8a8).
- **관람등급** 원형 배지 `.rating-mark`에 전체(`--rating-all` #2f9a52), 12(`--rating-12` #7a6f1e), 15(`--rating-15` #a4561f), 청불(`--rating-18` #a8403b)을 글자와 함께 표시한다.
- 알림 상태 면은 같은 색의 45% 테두리와 7~8% 배경으로 만든다(예: `rgba(156, 207, 159, 0.45)` / `0.08`).

### 포스터 색면
`PosterPlaceholder`가 시리즈(`group`, 단독이면 `id`)의 해시로 여섯 색면 중 하나를 고른다. 각 modifier가 `--p1`→`--p2` 170° 그라디언트를 정의한다.

| class | `--p1` | `--p2` |
|---|---|---|
| `.poster--velvet` | #7f2c29 | #4c1917 |
| `.poster--teal` | #215457 | #123334 |
| `.poster--ochre` | #8c6823 | #573f12 |
| `.poster--moss` | #43603a | #263a21 |
| `.poster--dusk` | #33426a | #1c2541 |
| `.poster--plum` | #5b3250 | #361d30 |

**The One Lamp Rule.** 강조색은 `--lamp` 하나다. 새 강조가 필요하면 굵기·크기·`--house-raised` 면으로 해결하고, 두 번째 채도 높은 색을 들이지 않는다. 상태색(`--kept`, `--caution`, `--hold`)은 상태를 알릴 때만 쓴다. 관람등급 네 색도 배지에만 쓰며 버튼과 포커스 강조는 등불색으로 유지한다.

**The Lit Page Rule.** 밝은 종이색(`--paper`)은 일기를 쓰는 `.page` 한 곳에만 쓴다. 다른 카드를 종이색으로 만들지 않는다.

## Typography

**두 목소리.** 제목·포스터·일기는 붓으로 쓴 듯한 명조 `--font-serif`, 나머지 UI는 기기 한글 산세리프 `--font`가 맡는다.

- **`--font-serif`** = 'Gowun Batang', 'AppleMyungjo', 'Batang', '바탕', 'Noto Serif KR', serif. 고운바탕(SIL OFL 1.1) 400·700을 `@fontsource/gowun-batang`에서 woff2 unicode-range 조각으로 가져와 `frontend/src/fonts/gowun-batang.css`(woff2 소스만 남긴 사본)로 번들한다. 조각은 화면에 그 글자가 나올 때만 같은 사이트에서 내려받는다. 교체 동안(`font-display: swap`)은 기기의 명조가 대신한다.
- **`--font`** = 'Apple SD Gothic Neo', 'Pretendard', 'Malgun Gothic', '맑은 고딕', 'Noto Sans KR', 'Nanum Gothic', system-ui, sans-serif. 본문·라벨·버튼·칩·메타. 내려받는 글꼴 파일이 없다.
- 쓰는 곳(serif): `.brand__name`, `.today__title`·`.view__title`, `.screening__title`, `.reading__line`, `.quotes`, `.ticket__title`, `.sheet__title`, `.poster__title`, `.page__text`(일기), `.entry__day`·`.entry__diary`(일기장). 고운바탕은 400·700뿐이므로 serif 제목은 700, 일기와 큐레이터 문장은 400이다. 800을 serif에 쓰지 않는다(가짜 굵기).

`body`는 `word-break: keep-all`과 `overflow-wrap: anywhere`로 한국어 어절 단위 줄바꿈을 지키면서 긴 문자열 넘침을 막는다. 큰 제목은 `text-wrap: balance`, 소개 문장은 `text-wrap: pretty`를 쓴다.

### Hierarchy
- **Display** (serif 700, 1.875rem, line-height 1.3, -0.02em; 560px 이하 1.625rem): 화면 제목 `.today__title`, `.view__title`.
- **Sheet title** (serif 700, 1.625rem, 1.3, -0.02em): 상세 시트 `.sheet__title`.
- **Headline** (serif 700, 1.5rem, -0.02em): `.screening__title`("오늘의 상영작").
- **Title** (serif 700, 1.375rem, 1.35, -0.02em): 입장권 제목 `.ticket__title`. 브랜드 `.brand__name`은 serif 700, 1.1875rem, -0.01em.
- **Curator** (serif 400, 1.125rem, 1.6, `--text-2`; 560px 이하 1.0625rem): 결과 위 한 줄 `.reading__line`.
- **Section** (sans 800, 1.0625rem): `.correction__title`, `.empty__title`(700).
- **Body** (sans 400, 1rem, 1.65): 기본 본문. 긴 문단은 line-height를 올린다(`.ticket__reason` 1.7, `.sheet__note` 1.75, `.entry__diary` serif 1.8). 소개 문장 폭은 `max-width: 34em`.
- **Diary** (serif 400, 1.0625rem, line-height 2rem): 일기 textarea. 2rem 간격의 종이 줄 배경과 행간이 맞물린다.
- **Button** (sans 700, 0.9375rem/15px): `.btn`, `.link-btn`(600). `.btn--sm`은 0.875rem.
- **Label** (sans 600, 0.8125rem/13px): `.tag`, `.examples__label`, `.reading__axes-label`, `.ticket__order`(700), 메타 문구. 가장 작은 글자는 0.75rem(`.mark`, `.chip__note`, 탭 바 라벨, 개수 배지 `.tabs__count`, 일기장 순번)과 0.6875rem(`.tab-bar__count`)이다.
- **Poster** (container query 단위): `.poster__title` serif 700, 11.5cqi, line-height 1.25, -0.02em; 14자를 넘는 제목은 `.poster__title--long` 9cqi. `.poster__house` max(9px, 5.4cqi), 자간 0.12em. `.poster__topics` max(10px, 5.6cqi), line-height 1.35. 560px 이하 입장권의 가로형 포스터는 더 촘촘한 단계(긴 제목 7cqi, 극장명 max(9px, 4.2cqi))를 쓴다.

숫자(글자 수, 편 수, 개수 배지, 일기장 날짜)는 `font-variant-numeric: tabular-nums`로 쓴다.

**The Bundled Serif Rule.** 내려받는 글꼴은 사이트 안에 번들한 고운바탕 하나다. 글꼴을 다른 도메인(CDN·Google Fonts)에서 불러오지 않는다. 두 번째 글꼴을 들이기 전에 빌드 `dist/assets/*.woff2` 합계와 첫 화면 실제 전송 바이트를 잰다. 2026-12-13 실측: 고운바탕만 쓸 때 첫 화면 글꼴 11개 177,664B(전체 전송 317,587B), 모든 화면을 돌아도 32개 556,520B. IBM Plex Sans KR 400·600·700을 본문에 더하면 첫 화면 글꼴 36개 541,004B(전체 779,420B), CSS gzip 45KB→143KB로 늘어 들이지 않았다. 고지는 `frontend/public/FONT-LICENSES.txt`(OFL 전문)와 푸터 "글꼴 고운바탕 · SIL Open Font License 1.1" 링크다.

## Layout

- **셸:** `.site-header__inner`, `.main`, `.site-footer__inner`가 `max-width: 1040px` 가운데 정렬이다. 좌우 여백은 `.app`의 `--gutter-l`/`--gutter-r` = `max(20px, env(safe-area-inset-left/right))`, 560px 이하에서는 `max(16px, …)`.
- **읽기 단:** 오늘 화면(`.today`)과 일기장(`.view`)은 `max-width: 720px` 한 단이다. 둘러보기(`.view--wide`)는 셸 너비 전체를 쓴다.
- **결과 열:** `.screening`은 입장권 줄과 같은 폭 한 열(`max-width: 1000px`, 860px 이하 720px)이고, 머리·큐레이터 문장·알림·입장권·교정·행동 줄이 모두 같은 왼쪽·오른쪽 끝에 맞는다. 블록 자체에는 따로 `max-width`를 걸지 않고, 글 폭만 제한한다(큐레이터 문장 `.reading__line` 40em, 펼친 근거 `.reading__detail` 720px).
- **세로 리듬:** `.main` 패딩 40px/72px(560px 이하 28px/56px). 결과 영역 `.screening`은 위로 56px 띄우고, 머리에 32px 패딩과 `--line` 위 선을 둔다. 묶음 안은 6–16px, 묶음 사이는 20–28px(큐레이터 묶음→입장권 24px, 입장권→교정 28px).
- **입장권:** `.tickets`는 가로 3장(gap 20px, 한 장 `max-width: 340px`, 포스터 `16 / 9`). 860px 이하는 세로로 쌓고 한 장이 가로형(포스터 132px, `2 / 3` + 본문)이 된다. 560px 이하는 다시 세로형이 되고 포스터는 `aspect-ratio: 5 / 2` 가로 띠가 된다.
- **교정 상자:** 861px 이상에서는 축 칩과 실행 버튼이 한 줄(버튼 오른쪽 끝)에 놓인다.
- **둘러보기 선반:** `.shelf`는 `repeat(auto-fill, minmax(156px, 1fr))`, gap 24px/16px. 560px 이하는 2열, gap 20px/12px.
- **상세 시트:** `.sheet`는 목표 폭 `--sheet-w` 760px(`.sheet--info` 600px, `.sheet--license` 680px)를 safe area 안쪽 폭으로 자른다. 본문은 220px 포스터 + 정보 2단(gap 24px). 560px 이하는 1단, 포스터 140px.
- **헤더:** sticky, 높이 60px(560px 이하 56px), 위쪽 `env(safe-area-inset-top)` 패딩.

### Breakpoints
| 조건 | 바뀌는 것 |
|---|---|
| `min-width: 861px` | 교정 상자의 칩과 실행 버튼 한 줄 |
| `max-width: 860px` | 결과 열 720px, 입장권 세로 쌓기, 가로형 입장권 |
| `max-width: 640px` | 상단 `.top-nav` 숨김 → 하단 `.tab-bar`(58px), 44px 터치 영역(근거 펼치기 포함), `.btn` 줄바꿈, 예시 칩 한 줄 grid, `scroll-padding-bottom` |
| `max-width: 560px` | 좁은 여백, 헤더 56px, 세로형 입장권과 5:2 포스터, 일기장 스텁이 위 띠로, 선반 2열, 시트 1단, `.sheet__facts` 1열 |
| `prefers-reduced-motion: reduce` | 아래 Motion 참고 |

### 가림 방지
- `html { scroll-padding-top: calc(61px + env(safe-area-inset-top) + 12px) }`: 헤더(60px + 1px 선) 아래로 포커스와 앵커 스크롤이 멈춘다. `.screening`, `.screening__title`의 `scroll-margin-top: 8px`은 이 값에 더해진다.
- 640px 이하 `html { scroll-padding-bottom: calc(59px + env(safe-area-inset-bottom) + 12px) }`: Tab 포커스가 하단 탭 바(58px + 1px 선) 위에서 멈춘다.
- 640px 이하 `.app { padding-bottom: calc(var(--tabbar-h) + 1px + env(safe-area-inset-bottom)) }`: 푸터 안내와 마지막 버튼이 탭 바에 덮이지 않는다.
- 시트(`<dialog class="sheet">`): 모달은 edge-to-edge 뷰포트 전체에 고정되므로 `inset`을 상·하 `env(safe-area-inset-*) + 24px`, 좌·우 `env(safe-area-inset-*) + 16px`로 좁히고 `margin: auto`로 그 안에서 가운데 정렬한다. `max-height`와 폭 상한도 같은 값으로 빼서, 위아래 inset이 달라도(예: 상태바 32px, 3버튼 내비바 48px) 시트와 스크롤 끝 줄이 시스템 바에 가리지 않는다. UA `max-width`는 `none`으로 끈다. 변형 시트는 `--sheet-w`만 바꾼다(`test/sheetSafeArea.test.js`).
- `index.html`의 viewport는 `viewport-fit=cover`이고, 헤더·여백·탭 바가 각각 `env(safe-area-inset-*)`을 받는다.

## Elevation & Depth

깊이는 대부분 면의 밝기 단계(`--house` → `--house-raised` → `--house-high`)와 1px 선으로 만든다. 드리우는 그림자는 실제로 떠 있는 것(종이, 시트, hover한 포스터, 탭 바)에만 쓰고, 모두 offset과 부드러운 blur를 가진 검은 그림자다. 탭 바만 위쪽으로 드리운다. offset 없는 링은 포커스 표시(종이, 검색 입력)와 포스터 안쪽 테두리에만 쓴다.

### Shadow Vocabulary
- **일기 종이** (`.page`): `0 1px 0 rgba(255,255,255,0.5) inset, 0 -24px 48px -36px rgba(120,85,40,0.25) inset, 0 18px 40px -18px rgba(0,0,0,0.7), 0 2px 6px rgba(0,0,0,0.35)`. 왼쪽 위 등불 하이라이트와 오른쪽 아래 접힘은 배경 `radial-gradient` 두 겹으로 만든다.
- **일기 종이 포커스** (`.page:focus-within`): `0 0 0 2px var(--lamp), 0 18px 40px -18px rgba(0,0,0,0.7)`.
- **선반 포스터 hover** (`.shelf__item:hover .poster`): `0 12px 24px -12px rgba(0,0,0,0.8)` + `translateY(-3px)`.
- **상세 시트** (`.sheet`): `0 30px 60px -20px rgba(0,0,0,0.8)`, backdrop `rgba(10,7,5,0.74)`.
- **하단 탭 바** (`.tab-bar`): `0 -12px 24px -16px rgba(0,0,0,0.8)`.
- **검색 포커스** (`.search__input:focus`): 테두리 `--lamp` + `0 0 0 3px rgba(232,178,90,0.2)`.
- **포스터 안쪽 테두리** (`.poster`): `0 1px 0 rgba(255,255,255,0.1) inset, 0 0 0 1px rgba(0,0,0,0.25) inset`.

**The Lit From Above Rule.** 빛은 위에서 온다. `.app` 배경 위쪽 호박빛, 포스터 `::before`의 위쪽 spotlight, 종이의 왼쪽 위 하이라이트가 모두 같은 방향이다. 아래쪽에서 비추는 빛이나 색 있는 glow 그림자를 만들지 않는다.

## Shapes

- **모서리:** 큰 면은 `--radius`(14px: 종이, 입장권, `.correction`, `.entry`, `.empty`, `.device-note`), 작은 요소는 `--radius-sm`(8px: 브랜드 버튼, `.icon-btn`, `.skip-link`). 토큰 없이 쓰는 값은 버튼·`.notice`·`.confirm`·`.store-error`·`.shelf__item`·`.reading__detail` 10px, 검색 입력 12px, 시트 16px, `.tag`·`.stamp`·`.mark` 6px, 칩·개수 배지 999px, 포스터 8px(안쪽 틀 4px).
- **입장권:** 포스터와 본문 사이에 `2px dashed var(--line-strong)` 절취선, 그 양 끝에 `--house`색 20px 원(`::before`/`::after`)을 반쯤 걸쳐 펀치 구멍을 낸다. 레이아웃이 바뀌면 절취선과 구멍이 위(세로형)↔왼쪽(가로형)으로 옮겨 간다. 일기장 `.entry`도 같은 절취선으로 날짜 스텁과 본문을 나눈다.
- **포스터:** 기본 `aspect-ratio: 2 / 3`(데스크톱 입장권 16 / 9, 860px 이하 가로형 입장권 2 / 3, 560px 이하 입장권 5 / 2). `overflow: clip`과 흐름 안의 `.poster__frame`(margin 7px, 1px 테두리 + 안쪽 outline)을 쓰므로 비율은 최소값이다. 긴 제목은 잘리지 않고 포스터가 길어진다. 모티프 SVG는 `mask-image`로 제목 블록 전에 사라진다.
- **점선 = 아직 아님:** 비활성 ghost 버튼과 이미 적용된 축 칩(`.chip.is-applied`)은 테두리를 dashed로 바꾼다. 빈 상태(`.empty`)도 1px dashed 테두리다. 2px dashed `--line-strong`은 절취선 전용이다.

## Components

### Buttons
손에 잡히는 단단한 버튼. `.btn`은 inline-flex, `min-height: 46px`, `padding: 0 20px`, 10px 모서리, 700/15px, 아이콘과 8px 간격.
- **`.btn--lamp`** (주 행동: "오늘의 상영작 고르기", "일기 쓰러 가기"): `--lamp` 배경, `--lamp-ink` 글자. hover `--lamp-bright`. disabled는 `--house-high` 배경, `--text-3` 글자, `cursor: not-allowed`.
- **`.btn--ghost`** (보조: 일기장에 담기, 교정 실행, 문장 고치기): 투명 배경, `--line-strong` 테두리. hover `--house-high` 배경 + `--text-3` 테두리. disabled는 `--text-3` 글자 + dashed 테두리.
- **`.btn--danger`** (되돌릴 수 없는 삭제 확인): `--hold` 배경, #2b0f08 글자, hover #f2b09f.
- **`.btn--sm`**: 36px(640px 이하 44px), `0 14px`, 0.875rem.
- 누를 때 `translateY(1px)`. 640px 이하에서는 `white-space: normal`, 가운데 정렬, `text-wrap: balance`, line-height 1.35, 위아래 10px 패딩으로 긴 라벨을 화면 안에서 줄바꿈한다. 그 위 너비에서는 `white-space: nowrap`.
- **`.link-btn`**: 밑줄 텍스트 버튼(600, 15px, `text-underline-offset: 4px`, 밑줄색 `--line-strong` → hover `--lamp`).
- **`.icon-btn`**: 아이콘 + 짧은 라벨(지우기). hover에서 `--hold` 글자와 8% 배경.

### Chips
가벼운 알약형 선택지. `.chip`은 `min-height: 34px`(640px 이하 44px, 패딩 15px), `0 13px`, 999px, `--line-strong` 테두리, `--text-2` 글자, 600/14px.
- hover: `--text-3` 테두리, `--text` 글자. 누를 때 `scale(0.96)`.
- **`.is-on`** (`aria-pressed="true"`): `--lamp` 면, `--lamp-ink` 글자, 체크 아이콘.
- **`.is-applied`** (이미 걸러진 축, `disabled`): dashed 테두리, `--text-3` 글자, `.chip__note` "이미 뺐어요".
- 쓰임: 예시 채우기(`.chip--quiet`), 둘러보기 빠른 주제, 교정 축(`.chip--axis`). `--quiet`·`--axis`는 선택자용 표식이고 따로 스타일이 없다.
- 640px 이하 예시 채우기(`.examples`)는 라벨 한 줄 + 칩 3개 한 줄 grid(`repeat(3, auto)`, 칩 13px·좌우 8px)다. 320px에서도 2+1로 꺾이지 않는다.

### Diary page (Signature)
`DiaryComposer`의 `.page`. 종이색 면, 14px 모서리, 위의 종이 그림자. 머리줄(`.page__head`)에 날짜 라벨과 `0 / 2,000` 글자 수, 아래 `#d9c9b2` 선. textarea `.page__text`는 테두리 없는 투명 면에 2rem 간격 종이 줄(`--paper-rule`)이 `background-attachment: local`로 글과 함께 스크롤된다. 우하단 리사이즈 손잡이는 없고(`resize: none`), `DiaryComposer`가 글에 맞춰 높이를 늘리며(최소 7줄), `min(60vh, 16줄)`을 넘으면 종이 안에서 얇은 `#cdbca5` 스크롤바로 스크롤된다. caret `--velvet`, 선택 영역 #e8c98f. 포커스는 textarea outline 대신 종이 전체에 호박색 2px 링을 두른다. 잠금 아이콘 옆에 기본 빌드는 브라우저 안에서 추천한다는 안내를, 온라인은 추천 시 AI가 읽는다는 안내를 둔다. 예시로 쓰던 글을 바꾸면 다음 편집 전까지 “쓰던 일기 되돌리기”를 제공한다. 결과를 받은 뒤 글을 수정하면 버튼은 “고친 일기로 다시 고르기”로 바뀐다.

### RatingSetting
일기 입력란 아래와 둘러보기 선반 위에 등급 배지, “청소년관람불가 영화도 보기”, 스위치를 한 줄에 둔다. 버튼은 `role="switch"`와 `aria-checked`로 상태를 알리고 자세한 설명은 `aria-describedby`와 개인정보 시트에 둔다. 기본은 꺼짐(155편)이며 켜면 청불 25편을 더한다. 설정은 이 브라우저에만 저장하고 아이 동반 추천은 항상 전체관람가로 제한한다.

### Ticket (Signature)
`Ticket.jsx`의 `.ticket`. `--house-raised` 위에 아주 옅은 위쪽 그라디언트, 1px `--line`, 14px 모서리. 위에서부터 포스터, 절취선과 펀치 구멍, 본문(`n번째 상영작` 호박색 라벨 → serif 제목 → 관람등급 배지와 명칭·연도·감독 → "고른 이유" 태그와 문장 → 제공되는 경우 소개와 한국 OTT 배지). `onOpen`이 있으면 "자세히 보기" 버튼(`.ticket__open`)으로 작품 상세를 연다.

### Poster placeholder
`PosterPlaceholder.jsx`의 `.poster`. 검수된 포스터 이미지를 쓰지 않는 자리에 색면(위 표) + 선 모티프(`stage`·`waves`·`hills`·`stars`·`window`·`beam`, `lib/posterMotif.js`가 주제어로 고름) + "오늘극장" 극장명 + 제목 + 하단(관람등급 배지, 주제 최대 2개)을 그린다. `aria-hidden="true"`이고 제목은 옆 텍스트가 따로 읽어 준다. 크기와 글자는 `container-type: inline-size` 기준 `cqi`로 비례한다. 주제는 말줄임 없이 줄바꿈한다.

`MoviePoster`는 온라인에서 허용된 TMDB 포스터를 보여 준다. 이미지가 없거나 로드에 실패하면 기본 포스터를 쓴다. 등급이 `18`이거나 없으면 URL이 있어도 요청하지 않고 항상 `PosterPlaceholder`로 그린다.

`WatchOffer`는 한국 OTT 구독 서비스를 먼저 보여 주고 구독처가 없을 때만 대여처를 표시한다. 입장권은 배지 세 개까지와 나머지 개수를, 상세는 전체를 보여 준다. 시청처 아래에 JustWatch 출처를 밝힌다.
- **겹침 끄기:** `showTitle`·`showRating`·`showTopics`로 옆 텍스트가 이미 말하는 것을 뺀다. 입장권은 제목·등급을 빼고(본문에 있음) 주제만, 둘러보기 선반은 주제를 빼고(캡션 `.shelf__topics`에 있음) 제목·등급만, 상세 시트는 셋 다 뺀다. 제목이 없으면 `.poster--untitled`가 하단 줄을 바닥에 붙이고 모티프를 더 아래까지 보인다.
- **색 분산:** `fieldFor()`는 FNV-1a + 마지막 avalanche 해시다. 40편 기준 velvet 4 · teal 6 · ochre 9 · moss 7 · dusk 6 · plum 8편이고, 같은 시리즈(지브리 등)는 같은 색면을 공유한다.

### Reading, notices, correction
- **`.reading`** 추천이 있을 때만 큐레이터 문장을 한 줄 보여 준다. AI 연결 실패로 브라우저에서 골랐을 때는 그 사실을 알린다. “어떤 문장을 보고 골랐는지 보기”에서 근거를 펼친다. 상태 알림은 접지 않는다.
- **`.notice`**: 아이콘 + 굵은 문장 + 힌트. `--kept`/`--caution`/`--hold` 세 톤, `role="status"`.
- **`.correction`** 장면 칩과 “빼고 다시 고르기” 버튼을 둔다. 한 번 교정하면 뺀 장면을 알려 주고 추가 교정은 새 일기에서 시작하도록 안내한다.

### Journal
`.entry`는 상영 기록 한 장이다. 왼쪽 7rem 날짜 스텁(`.entry__stub`, 종이색 2.5% 틴트, serif `12.13` + `2026 · 일요일`; 형식이 다르면 원문 그대로), 입장권과 같은 2px 절취선과 펀치 구멍, 오른쪽 본문(`.entry__main`). 본문은 표식(`.mark`: `.mark--honored` 뺀 장면, `.mark--unconfirmed` 넉넉히 뺀 장면), serif로 3줄 접힌 일기(`.is-clamped`), 호박색 순번이 붙은 그날의 상영작 `ol` 순서다. 560px 이하는 스텁이 위 띠가 되고 절취선·구멍이 위로 옮겨 간다. 종이색 면(`--paper`)은 쓰지 않는다. 삭제는 모달 없이 그 자리의 `.confirm` 줄(`role="alertdialog"`, `--hold` 45% 테두리, 확인 버튼에 `autoFocus`)로 묻는다. 위에 `.device-note`로 저장 위치를 알린다.

### Navigation
탭과 URL의 `?tab=today|browse|journal`을 동기화한다. 값이 없거나 잘못되면 오늘을 열고 다른 쿼리와 해시는 보존한다.

- **`.top-nav` / `.tabs`** (641px 이상): 헤더 오른쪽 텍스트 탭, 높이 60px, `--text-3` → 현재 탭 `--text` + 아래 2px `--lamp` 밑줄. 일기장 개수 `.tabs__count`.
- **`.tab-bar`** (640px 이하): 화면 아래 고정, 3칸 grid, 칸마다 `min-height: var(--tabbar-h)`(58px), lucide 아이콘 22px(stroke 1.8) + 12px 라벨. 배경 #120e0b, 위 1px `--line`. 현재 칸은 위쪽 가운데 2px 호박색 막대 + 호박색 아이콘. 누를 때 아이콘 `scale(0.9)`. 개수 배지 `.tab-bar__count`는 호박색 면. 두 nav 중 하나만 표시되므로 보조기기가 둘을 함께 만나지 않는다.

### Inputs
`.search__input`: 50px, 12px 모서리, `--house-raised` 면, `--line-strong` 테두리, 좌우 46px 패딩(왼쪽 돋보기, 오른쪽 지우기 버튼 34px, 640px 이하 44px). 포커스는 브라우저 outline 대신 `--lamp` 테두리와 20% 링. 브라우저 기본 지우기 버튼은 숨긴다.

### Sheet
`MovieDialog.jsx`의 네이티브 `<dialog class="sheet">`. `showModal()`로 열고 Escape·backdrop 클릭·닫기 버튼(40px, 640px 이하 44px)으로 닫는다. 제목과 등급, 연도·감독, 소개, 오늘극장 한마디, 주제, 어울리는 때를 값이 있는 만큼 보여 준다. "볼 수 있는 곳 찾기"에서 키노라이츠는 제목으로, 네이버는 제목과 개봉 연도로 검색한다. 시청처와 가격은 이동한 사이트에서 확인하도록 안내한다.

### Footer
`SiteFooter`는 등급 기준과 글꼴 라이선스를 안내한다. 온라인 빌드에는 TMDB 로고와 비보증 고지, 시청처 정보 출처인 JustWatch를 함께 표시한다. “개인정보 · 이용 안내” 시트는 브라우저 저장과 삭제, 외부 검색, 청불 설정을 설명한다. 온라인에서는 추천 시 일기 전송과 AI 처리, TMDB 포스터 요청에 대해서도 알린다.

### Motion
- 색 변화: `160ms ease-out`(버튼, 칩, 상단 탭, 근거 펼치기 글자와 화살표 회전), 탭 바 150ms.
- 누름: 버튼 `translateY(1px)` 120ms, 칩 `scale(0.96)` 100ms, 탭 바 아이콘 `scale(0.9)` 100ms.
- **입장권 발권** (단 하나의 주연 모션): `@keyframes issue`, 240ms `cubic-bezier(0.16, 1, 0.3, 1)`, `clip-path: inset(0 0 100% 0)` → `inset(0)`과 `translateY(-8px)` → 0. 둘째·셋째 장은 60ms·120ms 늦게 나온다.
- 시트 등장: `@keyframes sheet-in` 220ms 같은 곡선, opacity 0 + `translateY(10px) scale(0.98)`에서.
- 선반 포스터 hover: `transform` 200ms 같은 곡선 + 그림자.
- 결과·일기로 이동하는 `scrollIntoView`는 `behavior: 'smooth'`, reduced-motion이면 `'auto'`(`App.jsx` `reducedMotion()`).
- **reduced-motion:** `index.css`가 모든 animation·transition을 0.01ms로, `scroll-behavior`를 auto로 줄인다. `App.css`가 `.ticket` 애니메이션을 끄고, 칩·버튼 누름 transform과 탭 바 아이콘 scale을 없앤다.

### Accessibility
- 포커스: 전역 `:focus-visible { outline: 2px solid var(--lamp); outline-offset: 3px }`. 헤더 탭은 offset -6px, 탭 바는 -4px로 안쪽에 그린다.
- `.skip-link` "본문으로 건너뛰기": 평소 화면 밖(top -48px), 포커스하면 top 12px에 호박색으로 헤더 위(z-index 60)에 나타난다.
- 터치 영역: 640px 이하에서 `.chip`, `.link-btn`, `.icon-btn`, `.btn--sm`, `.reading__more > summary` 최소 44px, `.search__clear`·`.sheet__close` 44×44. `.btn`은 원래 46px, 탭 바 칸은 58px.
- 결과가 나오면 `.screening__title`(`tabIndex={-1}`)에 포커스를 옮기고 헤더 아래로 스크롤한다. 오류·저장 실패는 `role="alert"`.
- 브라우저 표면: `::selection` 호박색, 스크롤바 `--line-strong`/`--house`, `-webkit-text-size-adjust: 100%`.

## Do's and Don'ts

### Do:
- **Do** 새 색은 `index.css` `:root` 변수에서 고르고, 강조는 `--lamp`(#e8b25a) 하나로 둔다.
- **Do** 떠 있는 면에는 위 Shadow Vocabulary의 그림자만 쓰고, 나머지 깊이는 `--house-raised`/`--house-high`와 1px `--line`으로 만든다.
- **Do** 640px 이하의 새 컨트롤은 최소 44px 높이로 만들고, 화면 아래에 붙는 요소는 `env(safe-area-inset-bottom)`과 `--tabbar-h`를 계산에 넣는다.
- **Do** 고정·sticky 요소의 높이를 바꾸면 `html`의 `scroll-padding-top`/`scroll-padding-bottom` 값도 같이 바꾼다.
- **Do** 새 애니메이션은 `prefers-reduced-motion: reduce`에서 끄거나 transform을 없앤다. 주연 모션은 입장권 발권 하나로 둔다.
- **Do** 긴 한국어 제목과 라벨(최장 27자 "핑크퐁 시네마 콘서트 2: 원더스타 콘서트 대작전")을 320px에서 확인한다. 고정 높이로 자르지 말고 높이가 늘어나게 둔다.
- **Do** 일기는 자유 글쓰기와 예시 채우기(`.chip--quiet`)로만 받는다.
- **Do** 제외 조건은 `claimNotice()`의 판정을 지키되 사람이 말하듯 쓴다. `honored`일 때만 어떤 장면을 뺐다고 확정한다. `unconfirmed`이면 무엇이 불확실한지 알리고 0편이면 보류한다. 이때 장면 칩을 펼치고 일기장에 담기는 숨긴다. 교정 뒤에도 확인하지 못한 조건을 지켰다고 말하지 않는다.
- **Do** `toDisplayCard()`의 `display_safety` 판정에 따라 안전한 제목과 소개만 표시한다. 검증된 관람등급은 배지와 명칭으로 함께 전달한다.
- **Do** 외부 검색 링크는 `target="_blank" rel="noopener noreferrer"`로 열고 새 창임을 알린다. 일기 내용은 검색어에 넣지 않는다.

### Don't:
- **Don't** 감정·기분을 고르는 UI(감정 버튼, 이모지 척도, 기분 선택 칩)를 만들지 않는다. 오늘 화면은 "기분을 고를 필요 없이" 쓰는 곳이다.
- **Don't** `avoid_claim_status`가 `'honored'`가 아닌데 "지켰어요" 같은 확정 문구나 `.notice--kept`·`.mark--honored` 스타일을 쓰지 않는다.
- **Don't** 로컬 카탈로그에서 `display_safety`를 통과하지 않은 소개·시청처·포스터를 노출하지 않는다. 온라인에서도 `18` 포스터는 항상 placeholder로 고정한다.
- **Don't** 외부 웹폰트, CDN 아이콘, 분석·광고 스크립트를 넣지 않는다. 외부 도메인 요청은 TMDB 포스터(`image.tmdb.org`) 외 0건, 오프라인/기본 빌드 0건이다. 기본 빌드에서는 일기를 기기 밖으로 보내지 않는다.
- **Don't** `--lamp` 말고 두 번째 강조색이나 그라디언트 글자를 쓰지 않는다. `--paper`를 일기 종이 밖에 쓰지 않는다.
- **Don't** 삭제 확인에 모달을 띄우지 않는다. 그 자리의 `.confirm` 줄로 묻는다.
- **Don't** 포스터나 카드에 고정 높이와 `overflow: hidden`을 함께 걸어 제목·등급·주제를 자르지 않는다. 포스터 주제를 말줄임으로 자르지 않는다.
- **Don't** 640px 이하에서 `.btn`에 `white-space: nowrap`을 다시 걸지 않는다(교정 버튼 라벨이 320px 화면을 넘친다).
- **Don't** `tailwind.config.js`의 `theme.extend`(dark #0f172a, primary #6366f1, accent #8b5cf6, Pretendard)를 쓰지 않는다. 예전 버전의 값이고 지금 화면은 `@tailwind base`(Preflight)만 불러온다.
