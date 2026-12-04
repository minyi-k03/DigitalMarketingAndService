---
version: 1.0
name: Ticket Stub (A안)
status: current
supersedes: docs/DESIGN-notion.md
adoptedAt: 2026-12-01
description: 무료체험을 '기한이 찍힌 입장권'으로 보는 구독컷의 화면 디자인 기준. 콘크리트 회색 바탕 위에 종이 티켓을 놓고, 절취선 스텁에 D-숫자를 크게 찍는다. 형광 마커는 안전 만료일과 급한 기록에만, 경보색은 결제 예정일에만 쓴다.

colors:
  concrete: "#edeff3"
  paper: "#fdfdfe"
  field: "#ffffff"
  ink: "#1d2129"
  ink-soft: "#596070"
  ink-faint: "#8a909a"
  line: "#cfd4dc"
  stub: "#e3e6ec"
  perforation: "#b9bfc9"
  track: "#dfe2e7"
  bar-empty: "#d3d7dd"
  marker: "#ffe55a"
  alarm: "#f2431e"
  alarm-text: "#c93212"
  on-ink: "#ffffff"
  scrim: "rgba(21, 23, 28, 0.42)"

typography:
  numeral-xl:   { fontFamily: Barlow Condensed, fontSize: 72px, fontWeight: 800, lineHeight: 0.95 }
  numeral-lg:   { fontFamily: Barlow Condensed, fontSize: 64px, fontWeight: 800, lineHeight: 0.95 }
  numeral-md:   { fontFamily: Barlow Condensed, fontSize: 52px, fontWeight: 800, lineHeight: 0.95 }
  numeral-sum:  { fontFamily: Barlow Condensed, fontSize: 40px, fontWeight: 800, lineHeight: 1 }
  monogram:     { fontFamily: Barlow Condensed, fontSize: 28px, fontWeight: 800, lineHeight: 1 }
  heading-1:    { fontFamily: IBM Plex Sans KR, fontSize: 28px, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.015em }
  heading-2:    { fontFamily: IBM Plex Sans KR, fontSize: 18px, fontWeight: 700, lineHeight: 1.35, letterSpacing: -0.015em }
  ticket-name:  { fontFamily: IBM Plex Sans KR, fontSize: 19px, fontWeight: 700, lineHeight: 1.3, letterSpacing: -0.015em }
  body:         { fontFamily: IBM Plex Sans KR, fontSize: 15px, fontWeight: 400, lineHeight: 1.6 }
  body-lg:      { fontFamily: IBM Plex Sans KR, fontSize: 16px, fontWeight: 400, lineHeight: 1.6 }
  date-value:   { fontFamily: IBM Plex Sans KR, fontSize: 16px, fontWeight: 600, lineHeight: 1.5, fontVariantNumeric: tabular-nums }
  button:       { fontFamily: IBM Plex Sans KR, fontSize: 15px, fontWeight: 600, lineHeight: 1.5 }
  caption:      { fontFamily: IBM Plex Sans KR, fontSize: 13px, fontWeight: 400, lineHeight: 1.5 }

rounded:
  bar: 3px
  tag: 8px
  step: 9px
  button: 10px
  field: 12px
  callout: 12px
  monogram: 12px
  ticket: 16px
  panel: 18px
  dialog: 20px

spacing:
  xxs: 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 28px
  xxl: 32px

layout:
  container-wide: 1040px
  container-narrow: 640px
  gutter-desktop: 24px
  gutter-mobile: 16px
  breakpoint-grid: 720px
  breakpoint-mobile: 560px
  breakpoint-narrow: 480px
  tap-target: 44px

motion:
  ease: "cubic-bezier(0.22, 0.8, 0.3, 1)"
  press: 160ms
  hover: 320ms
  sheet: 320ms
  toast: 300ms
  tear: 700ms
  roll: 600ms
  rail-fill: 1100ms
---

# 구독컷 디자인 기준: 티켓 스텁 (A안)

2026-12-01에 `docs/DESIGN-notion.md`(Notion 분석 기준)를 대체했다. 이 문서는 색·글꼴·모양·컴포넌트·모션만 정하고 화면별 배치는 정하지 않는다. 화면 배치는 TASK와 와이어프레임을 따르고, 아래 "참고 시안"은 이 기준을 적용한 예시다.

> **적용 상태 (2026-12-02)**: `src/web/` 전체(사용자 화면과 관리 콘솔)에 적용했다. 이전 토큰 이름은 지웠다. PWA 아이콘·`favicon.svg`·`logo-mark.svg`도 2026-12-04에 새 색으로 바꿨다.

## 1. 개요

구독컷의 주제는 '기한이 있는 무료체험을 결제 전에 끊는 것'이다. 그래서 화면의 기본 부품은 **입장권**이다.

- 체험 하나는 종이 티켓 한 장이다. 오른쪽 스텁에는 안전 만료까지 남은 날을 `D-2`처럼 크게 찍는다.
- 티켓과 스텁 사이는 둥근 점선 절취선이고, 위아래가 반원으로 파여 있다.
- 해지는 '자르기'다. 해지 브릿지에는 가위와 절취선이 한 번 나오고, 해지를 시작하면 스텁이 찢겨 떨어진다.

바탕은 따뜻한 크림색이 아니라 차가운 콘크리트 회색이다. 종이(`paper`)가 바탕 위에 떠 보이도록 그림자 대신 면의 밝기 차이로 구분한다. 색으로 말하는 것은 두 가지뿐이다. 형광 마커는 '여기까지는 안전하다', 경보색은 '이날 결제된다'를 뜻한다.

**핵심 특징**
- 콘크리트 `concrete` 바탕, 종이 `paper` 티켓, 그림자 없음
- 숫자는 Barlow Condensed, 나머지는 IBM Plex Sans KR
- 화면마다 기억에 남는 요소는 하나: 목록·상세는 D-숫자 스텁, 해지 브릿지는 절취선과 가위
- 주 버튼은 파란색이 아니라 먹색 `ink`
- 모서리는 부드럽게(티켓 16px, 버튼 10px), 위계에 따라 다르게

## 2. 색

| 토큰 | 값 | 쓰는 곳 |
| :--- | :--- | :--- |
| `concrete` | #edeff3 | 페이지 바탕 |
| `paper` | #fdfdfe | 티켓·시트·패널 면 |
| `field` | #ffffff | 입력 칸, 모노그램 타일, 단계 번호 칸 |
| `ink` | #1d2129 | 본문, 제목, 주 버튼 면, 선택된 탭 밑줄, 시간 레일 채움 |
| `ink-soft` | #596070 | 보조 글자(라벨, 설명, 비활성 탭, 게시 중단 티켓 글자) |
| `ink-faint` | #8a909a | 글자가 아닌 보조 표시(목록 끝의 `›`, 검색 아이콘). 읽어야 하는 글자에는 쓰지 않는다 |
| `line` | #cfd4dc | 구분선, 입력 칸 테두리, 게시 중단 티켓의 점선 외곽 |
| `stub` | #e3e6ec | 일반 스텁 면 |
| `perforation` | #b9bfc9 | 스텁 절취선(3px 둥근 점선) |
| `track` | #dfe2e7 | 시간 레일의 빈 트랙 |
| `bar-empty` | #d3d7dd | 해지 난이도 막대의 빈 칸 |
| `marker` | #ffe55a | 안전 만료일 밑줄 칠, 급한 기록의 스텁, 카탈로그 카드의 체험 기간 스텁, 안내 callout, 선택한 사유 줄, 로그아웃 소개 티켓의 로그인 스텁 |
| `alarm` | #f2431e | 결제 예정일 표시(레일 눈금), '어려움' 난이도 막대, 경보 태그 테두리 |
| `alarm-text` | #c93212 | 경보색 글자(결제 예정일 값, 오류 문구, 결제 확인 필요 스텁 문구) |
| `on-ink` | #ffffff | 먹색 면 위 글자(주 버튼, 토스트) |
| `scrim` | rgba(21,23,28,.42) | 시트·다이얼로그 뒤 가림막 |

**규칙**
- **마커는 '안전'과 '지금 할 일'에만 쓴다.** 안전 만료일 값, 안전 만료가 임박한 기록의 스텁, 사용자가 먼저 읽어야 할 안내(callout), 방금 고른 줄. 장식이나 카테고리 구분에 쓰지 않는다.
- **예외: 카탈로그 카드의 체험 기간 스텁은 마커다**(사용자 결정 2026-12-01). 카탈로그는 아직 기록이 없는 '입장권 진열대'라서 내 체험의 급한 기록과 같은 화면에 함께 놓이지 않는다. 게시 중단 카드의 스텁은 비운 채로 둔다.
- **경보색은 '결제'에만 쓴다.** 결제 예정일, 결제 확인이 필요한 상태(`MISSED_BILLED`), 해지 난이도 '어려움', 입력 오류.
- **글자에는 `alarm` 대신 `alarm-text`를 쓴다.** `alarm`(#f2431e)은 종이 바탕에서 대비가 약 3.7:1이라 16px 글자에 부족하다. `alarm-text`(#c93212)는 약 5.3:1이다. 시안 PNG는 `alarm` 글자로 그렸으므로 포팅 때 이 규칙을 따른다. 접근성 기준 자체(`D-05`)는 미확정이다.
- 마커와 경보색을 한 요소에 함께 칠하지 않는다.
- 색이 늘어나야 할 것 같으면 먼저 굵기·크기·위치로 구분할 수 있는지 본다.

## 3. 글꼴

| 글꼴 | 역할 |
| :--- | :--- |
| **Barlow Condensed** 800 (700) | 숫자 전용. D-숫자, 지킨 금액·건수 합계, 서비스 이니셜 모노그램, 해지 단계 번호. 좁고 굵어서 스텁 안에 큰 숫자가 들어간다 |
| **IBM Plex Sans KR** 400·500·600·700 | 한글 본문·제목·버튼·라벨 전부 |

| 토큰 | 크기·굵기 | 쓰는 곳 |
| :--- | :--- | :--- |
| `numeral-xl` | 72 / 800 | 체험 상세의 큰 스텁, 로그아웃 소개 티켓 스텁 |
| `numeral-lg` | 64 / 800 | 내 체험 목록 스텁 |
| `numeral-md` | 52 / 800 | 카탈로그 카드 스텁 |
| `numeral-sum` | 40 / 800 | 내 체험 상단 합계(원 지켰어요, 건 진행 중) |
| `monogram` | 28 / 800 | 서비스 이니셜 타일(카드는 22px) |
| `heading-1` | 28 / 700 | 화면 제목 |
| `heading-2` | 18 / 700 | 시트·패널 제목 |
| `ticket-name` | 19 / 700 | 티켓의 서비스 이름 |
| `body` | 15 / 400, 줄간격 1.6 | 기본 본문 |
| `body-lg` | 16 / 400 | 해지 브릿지 안내 문장처럼 꼭 읽어야 하는 문장 |
| `date-value` | 16 / 600, `tabular-nums` | 시작·안전 만료·결제 예정 날짜 값 |
| `button` | 15 / 600 (큰 버튼 16) | 버튼 |
| `caption` | 13 / 400 | 날짜 라벨, 스텁 아래 설명 |

360px(≤560px)에서는 숫자를 한 단계씩 줄인다: 목록 스텁 64→46, 상세 스텁 72→50, 합계 40→34, 제목 28→24(상세 24→20).

**규칙**
- D-숫자의 `D-`도 같은 글꼴로 쓴다. 단위가 한글이면(`일`, `원`) 숫자보다 작은 IBM Plex Sans KR로 붙인다.
- 날짜는 `12/03 목`처럼 월/일과 요일을 쓴다(`MM/DD 요일`). 연도는 필요할 때만.
- 대문자 영문 라벨, 머리글 위 작은 라벨(eyebrow), 가운뎃점으로 이은 메타 문자열(`A · B · C`)을 쓰지 않는다.
- 제목 안의 한 단어만 색·기울임으로 강조하지 않는다.
- 본문 한 줄은 약 34em(한글 기준 화면 폭 600px 안팎)을 넘기지 않는다.

**글꼴 불러오기**: 시안은 Google Fonts에서 불러온다. 포팅 때 자체 호스팅(woff2 하위 집합)으로 할지 Google Fonts로 할지 정한다(아래 "포팅 메모").

## 4. 모양

| 토큰 | 값 | 쓰는 곳 |
| :--- | :--- | :--- |
| `bar` | 3px | 난이도 막대 칸, 레일 트랙 |
| `tag` | 8px | 상태·분야 태그 |
| `step` | 9px | 해지 단계 번호 칸 |
| `button` | 10px | 모든 버튼 |
| `field` | 12px | 입력 칸, 검색 칸, 링크 복사 칸 |
| `callout` | 12px | 마커 안내 상자 |
| `monogram` | 12px | 이니셜 타일 |
| `ticket` | 16px | 티켓 |
| `panel` | 18px | 시트(해지 방법), 사유 목록, 행동 패널, 간편 등록 패널 |
| `dialog` | 20px | 중앙 다이얼로그(모바일 바텀시트는 위쪽만 22px) |

알약형(9999px)은 쓰지 않는다. 모서리는 '안에 담긴 것이 클수록 크게'가 원칙이다.

**절취 노치**: 티켓은 스텁 경계의 위·아래를 반원으로 파낸다. `--stub`(스텁 폭)과 `--r`(노치 반지름)을 티켓마다 지정하고 `mask`의 두 `radial-gradient`로 구현한다.

| 티켓 | `--stub` | `--r` |
| :--- | :--- | :--- |
| 내 체험 목록 | 148px (모바일 96px) | 9px (8px) |
| 체험 상세 | 150px (104px) | 10px (9px) |
| 카탈로그 카드 | 104px | 9px |
| 로그아웃 소개 | 168px | 11px |

## 5. 레이아웃과 간격

- 간격 토큰은 이전 기준과 같은 4px 단위(`xxs` 4 ~ `xxl` 32)를 그대로 쓴다.
- 목록 화면(카탈로그, 내 체험)은 `container-wide` 1040px, 한 기록을 다루는 화면(체험 상세, 해지 브릿지)은 600~640px 한 열.
- 바깥 여백은 PC 24px, 모바일 16px. 360px에서 가로 스크롤이 생기면 안 된다.
- 카탈로그 카드는 2열이고 720px 아래에서 1열이 된다.
- 카탈로그 상세는 PC에서 2열(왼쪽 정보, 오른쪽 고정 '1초 간편 등록' 패널)이고, 모바일에서는 등록 패널을 정보 위로 올린다. 이 배치는 T26 화면과 다르므로 포팅 때 확인한다.
- 정보 묶음은 카드를 여러 장 쌓지 않고 한 장의 종이 안에서 구분선(`line`)으로 나눈다.
- 글은 왼쪽 정렬이다. 가운데 정렬은 스텁 안 숫자, 빈 상태 안내, 보조 링크 한 줄에만 쓴다.

## 6. 깊이

그림자를 쓰지 않는다. 면은 `concrete` 위의 `paper`, `paper` 안의 `stub`처럼 밝기 차이로 구분한다. 예외는 움직이는 동안의 두 가지다.

- 찢겨 떨어지는 스텁: `0 10px 24px -10px rgba(21,23,28,.35)`
- 다이얼로그·바텀시트: 가림막 `scrim`으로 뒤를 눌러 준다(그림자 대신)

## 7. 컴포넌트

### 티켓 `ticket`
- 왼쪽 본문(`main`)과 오른쪽 스텁(`stub`) 2열. 본문 안쪽 여백 18×22px(모바일 14×16px).
- 본문: 서비스 이름(`ticket-name`) + 오른쪽에 월 가격(`ink-soft`), 날짜 3종, 행동.
- 스텁: 왼쪽 경계 3px 둥근 점선(`perforation`), 면 `stub`, 가운데 D-숫자와 그 아래 `caption`(예: '안전 만료까지').
- **급한 기록 `ticket.hot`**: 스텁 면을 `marker`로 칠하고 설명 글자를 `ink`로 바꾼다. 급한 기준(며칠 남았을 때)은 화면 로직이 정하며 이 문서가 정하지 않는다.
- **결제 확인 필요 (`MISSED_BILLED`)**: 스텁에 숫자 대신 '확인 필요'를 `alarm-text` 22px 700(모바일 17px)으로 쓰고 아래에 '결제 예정일이 지났어요'를 붙인다. 태그 '결제 확인 필요'는 `alarm` 테두리를 쓴다.
- **게시 중단 `ticket.stopped`**: 면을 비우고(`transparent`) 1.5px `line` 점선 외곽만 남긴다. 글자는 `ink-soft`, 모노그램은 테두리·글자 모두 `ink-faint`, 스텁에는 숫자 대신 '게시 중단'을 쓴다. 가입·추적 행동을 두지 않는다(`D-13`).

### 날짜 3종 `dates`
- `<dl>` 3칸: 시작 / 안전 만료 / 결제 예정. 라벨은 `caption`·`ink-soft`, 값은 `date-value`.
- 안전 만료 값에는 형광펜으로 그은 것처럼 아래쪽 9px만 `marker`로 칠한다(`box-shadow: inset 0 -9px 0`).
- 결제 예정 값은 `alarm-text`.

### 버튼
| 종류 | 모양 | 쓰는 곳 |
| :--- | :--- | :--- |
| 주 버튼 `btn` | `ink` 면, `on-ink` 글자, `button` 반지름 | 화면당 하나. 해지하러 가기, 오늘부터 추적 시작, 해지 페이지 열기 |
| 보조 버튼 `ghost` | 투명 면, 1.5px `ink` 테두리 | 링크 복사, 제보 버튼, 결제 확인 상태의 선택지 |
| 글자 링크 `lnk` | 밑줄(오프셋 3px), 500 | 계속 쓸래요, 해지 방법 보기 |

- 버튼 글자 끝에 `→`를 붙이지 않는다. 뒤로 가기 링크의 `← 체험 상세`만 예외다.
- 눌림은 `scale(0.97)`, 키보드 포커스는 3px `ink` 외곽선(간격 3px).
- 터치 대상은 44px 이상.

### 모노그램 `mono`
로고 파일이 없는 서비스의 첫 글자 타일. `field` 면, 1.5px `ink` 테두리, Barlow Condensed 800. 크기 52px(상세)·40px(카드)·46·44px(모바일). 서비스마다 다른 색을 칠하지 않는다.

### 태그 `tag`
1.5px `ink` 테두리, 13px 600, 반지름 8px. 경보 태그는 테두리와 글자를 `alarm`/`alarm-text`로.

### 안내 상자 `callout`
`marker` 면, 500 글자, 반지름 12px. 사용자가 이 화면에서 먼저 알아야 할 한 가지에만 쓴다(예: '이 화면에서는 체험 기록이 바뀌지 않아요'). 한 화면에 하나.

### 시트·패널 `sheet` `panel`
`paper` 면, 반지름 18px, 안쪽 여백 20×22px(모바일 좌우 16px). 안의 항목은 `line` 1px 구분선으로 나눈다(사실 목록 `facts`, 사유 목록). 시트 제목 오른쪽에 확인일 같은 보조 정보를 `caption`으로 둘 수 있다.

### 해지 단계 `steps`
실제 순서가 있는 내용에만 번호를 쓴다. 30px `field` 칸에 Barlow Condensed 번호, 칸 사이를 2px `line` 파선으로 잇는다.

### 분야 탭 `cats`
글자 탭. 선택된 탭은 `ink` 700, 아래 2px `ink` 밑줄이 선택한 탭으로 미끄러진다. 탭 줄 전체 아래 1px `line`. 모바일에서는 가로 스크롤(스크롤바 숨김).

### 검색·입력 칸
`field` 면, 1px `line` 테두리, 반지름 12px, 높이 46px. 자리표시 글자는 `ink-faint`보다 진한 #7b818b 이상.

### 해지 난이도 `diff`
16×7px 막대 3칸. 채운 칸은 `ink`, '어려움'이면 `alarm`, 빈 칸은 `bar-empty`. 막대 옆에 '쉬움·보통·어려움' 글자를 함께 쓴다(색만으로 구분하지 않는다).

### 시간 레일 `rail` (체험 상세)
시작일부터 결제 예정일까지 10px 트랙(`track`). 오늘까지 `ink`로 채우고, 안전 만료일 이후 구간은 `marker`, 결제 예정일에 `alarm` 눈금. 채움 끝 위에 '오늘' 표시.

### 절취선 `cut` (해지 브릿지)
안내(해지 방법)와 행동(사유 선택)을 가르는 한 곳에만 둔다. 2px `ink` 파선, 왼쪽에 가위 아이콘, 가운데 '여기서부터 해지를 시작해요'. 한 화면에 하나.

### 사유 목록 `reasons`
`ExitPoll` 사유 5개를 전체 폭 줄로 쌓는다(알약 버튼 아님). 줄 사이 `line` 구분선, 오른쪽 `›`(`ink-faint`). 고른 줄은 왼쪽부터 `marker`로 칠해진다.

### 토스트
`ink` 면, `on-ink` 14.5px 500, 반지름 12px, 아래 가운데 24px. 폭은 글자에 맞추고(`max-content`) 화면 폭 − 32px를 넘지 않는다. 버튼 이름과 같은 동사를 쓴다(버튼 '해지하러 가기' → '해지 페이지로 이동해요'). 버튼 자체의 짧은 확인은 토스트 대신 버튼 글자를 잠깐 바꾼다('링크 복사' → '복사됨', 1.4초).

### 다이얼로그·바텀시트
PC는 가운데 420px 다이얼로그(반지름 20px, 여백 24px), 560px 이하에서는 아래에서 올라오는 바텀시트(위쪽 반지름 22px, 손잡이 40×4px `line`). 뒤는 `scrim`.

## 8. 화면마다 하나의 강조

| 화면 | 기억에 남는 요소 | 나머지 |
| :--- | :--- | :--- |
| 카탈로그 | 카드의 노란 스텁과 체험 기간(예: `14일 무료체험`) | 조용한 글자 탭, 흰 검색 칸 |
| 카탈로그(로그아웃) | 소개 티켓의 노란 스텁(`1초 카카오로 시작`) = 로그인 버튼 | 소개 문장 한 줄 |
| 카탈로그 상세 | 간편 등록 패널 안의 미리보기 티켓 | 구분선으로 나눈 한 장의 정보 |
| 내 체험 | 목록 스텁의 D-숫자 | 합계 숫자 두 개 |
| 체험 상세 | 큰 스텁 + 시간 레일 | 사실 목록 |
| 해지 브릿지 | 절취선과 가위 | 번호 단계, 사유 목록 |
| 제휴 체험 라운지 | 카드의 노란 스텁과 체험 기간(카탈로그 카드와 같다) | 조용한 섹션 제목('지금 소개하는 체험', '전체 제휴 체험') |

한 화면에 강조를 둘 이상 두지 않는다. 새 화면(환불 템플릿, 관리 콘솔 등)을 만들 때도 먼저 강조 하나를 정하고 나머지는 `paper`·`line`·`ink`로 조용히 둔다. 관리 콘솔은 업무 화면이므로 티켓 부품 없이 표와 구분선만 써도 된다.

## 9. 모션

**원칙**
- 사용자의 동작에 답하는 모션만 넣는다(누르기, 열기, 고르기, 확인).
- 저절로 일어나는 장면은 화면당 한 번, 들어올 때 하나만.
- 섹션마다 아래에서 떠오르는 등장 효과, 모든 카드의 hover 효과는 쓰지 않는다.
- `prefers-reduced-motion: reduce`에서는 움직임을 끄고 결과 상태만 보여 준다. 모션이 꺼져도 모든 기능이 동작해야 한다.
- 이징은 하나: `cubic-bezier(0.22, 0.8, 0.3, 1)`.

| 화면 | 들어올 때(1회) | 사용자 동작에 대한 응답 |
| :--- | :--- | :--- |
| 내 체험 | D-숫자가 (n+6)에서 굴러 n에 멈춘다(600ms, 카드마다 90ms 간격) | '해지하러 가기': 스텁이 찢겨 오른쪽 아래로 떨어진다(700ms). 이동 뒤 돌아오면 스텁이 다시 찍힌다(450ms) |
| 체험 상세 | 시간 레일이 오늘까지 채워지고(1.1s) '오늘' 표시가 나타난다 | '계속 쓸래요': 다이얼로그/바텀시트가 열린다(320ms) |
| 카탈로그 | 없음 | 분야를 누르면 밑줄이 미끄러지고(340ms) 목록이 바로 바뀐다 |
| 카탈로그 상세 | 없음 | 시작일을 바꾸면 D-숫자가 굴러 바뀐다. '오늘부터 추적 시작'을 누르면 노란 티켓이 버튼 아래로 발권된다 |
| 해지 브릿지 | 절취선이 왼쪽에서 그어지고(900ms) 가위가 한 번 찰칵한다 | 사유를 누르면 그 줄이 칠해지고 절취선이 양쪽으로 갈라진다 |

**공통**
- hover는 마우스 환경(`hover: hover` and `pointer: fine`)의 티켓에만: 3px 들리고 스텁이 3px 오른쪽으로 당겨진다.
- 눌림 `scale(0.97)`(사유 줄은 0.99), 160ms.
- 토스트는 16px 아래에서 올라오며 나타난다(300ms).
- 기존 `src/web/`의 `AnimatedWon`(금액 카운트업)은 '숫자 굴리기'와 같은 역할이므로 포팅 때 하나로 합친다.

## 10. 문구

- 사용자가 아는 말로 쓴다. 버튼은 누르면 일어나는 일을 그대로 쓴다('오늘부터 추적 시작', '해지 페이지 열기').
- 같은 행동은 끝까지 같은 이름을 쓴다(버튼 '해지하러 가기' → 다음 화면 제목·토스트도 '해지').
- 오류는 무엇이 잘못됐고 어떻게 고치는지 쓰고 사과하지 않는다.
- 빈 상태는 다음 행동을 안내한다.
- 용어는 `Glossary.md`를 따른다(화면에는 '안전 만료일', '결제 예정일'처럼 한글로).

## 11. 하지 말 것

- 크림색 바탕 + 테라코타 강조, 검은 바탕 + 형광 강조 한 색 조합
- 같은 모양 카드를 여러 장 쌓고 모두 같은 옅은 그림자를 주는 것
- 그라데이션 배경 장식, 스티커처럼 흩어진 색 타일, 서비스마다 다른 색 모노그램
- 대문자 영문 라벨, 머리글 위 작은 라벨, 가운뎃점 메타 문자열, 버튼 끝 `→`
- 실제 순서가 아닌 내용에 01·02·03 번호 붙이기
- 마커·경보색을 장식으로 쓰기, 둘을 한 요소에 함께 쓰기
- 파란색 주 버튼(이전 기준의 `#0075de`)
- 알약형 버튼과 입력 칸
- 섹션마다 떠오르는 등장 효과, 화면 하나에 저절로 일어나는 장면 둘 이상

## 12. 참고 시안

`docs/design-proposals/`에 있다. `index.html`을 브라우저로 열면 모든 화면을 눌러 볼 수 있다(창 폭을 360px로 줄이면 모바일).

| 화면 | 파일 |
| :--- | :--- |
| 카탈로그 (`?guest`: 로그아웃) | `A-catalog.html`, `A-catalog-pc.png`·`-360.png`, `A-catalog-guest-*.png` |
| 카탈로그 상세 | `A-catalog-detail.html`, `A-catalog-detail-*.png` |
| 내 체험 | `A-ticket.html`, `A-ticket-*.png` |
| 체험 상세 (`?state=missed`: 결제 확인 필요) | `A-trial-detail.html`, `A-trial-detail-*.png`, `A-trial-detail-missed-*.png` |
| 해지 브릿지 (`?mode=guide`: 다음 달 결제 막기) | `A-bridge.html`, `A-bridge-poll-*.png`, `A-bridge-guide-*.png` |
| 공통 CSS·모션 | `a-soft.css`(이 문서의 토큰 값), `a-motion.js` |
| 모션 장면 캡처 | `motion-frames/` |
| 부드럽게 하기 전 첫 시안 | `v1-hard/` (비교용, 기준 아님) |

- 시안 HTML의 각 `<style>`에는 첫 시안 값이 남아 있고 `a-soft.css`가 덮어쓴다. **값이 다르면 이 문서가 기준이다.**
- 시안의 가격, 해지 단계, 해지 링크, 날짜는 모두 예시다(기준일 2026-12-01). 실제 값은 카탈로그 데이터(N5 직접 확인 결과)를 쓴다.
- B(플래너)·C(타임라인 레일) 시안은 채택하지 않은 방향이다.

## 13. 포팅 메모 (`src/web/` 적용)

2026-12-01에 토큰 → 공통 부품 → 사용자 화면 순서로 옮겼다. 새 부품: `src/web/ui/ticket.module.css`(티켓·스텁·날짜 3종·태그), `Stub.tsx`, `RollNumber.tsx`(이전 `AnimatedWon` 대체), `date-label.ts`(`MM/DD 요일`), `trials/stub.ts`(스텁 내용), `trials/rail.ts`(시간 레일). 스텁 숫자는 컨테이너 단위(`cqi`)로 스텁 폭에 맞춰 줄어든다. `logo-tone.ts`(서비스별 색)는 지웠다.

관리 콘솔은 2026-12-02에 옮겼다(8절: 티켓 부품 없이 종이 면·구분선·표). 상태 거르기는 8px 칩, '검수 대기' 숫자는 처리할 건이 있을 때 마커, 상태 점은 게시 중=먹색·검수 대기=마커·게시 중단=빈 원이다. 모든 관리 화면에 붙는 등록 버튼과 표 안에서 반복되는 '수정 완료'는 테두리 버튼이고, 먹색 주 버튼은 각 화면의 저장·등록·제출에만 쓴다. 그 뒤 아래 이전 토큰 이름은 `tokens.css`·`global.css`에서 지웠다.

PWA 아이콘·`favicon.svg`·`logo-mark.svg` 색은 2026-12-04에 바꿨다(먹색 바탕, 마커 스텁).

| 이전 토큰 (`tokens.css`) | 새 토큰 |
| :--- | :--- |
| `--color-canvas-soft` | `concrete` |
| `--color-surface`, `--color-canvas` | `paper` (입력 칸은 `field`) |
| `--color-ink` | `ink` |
| `--color-ink-secondary`, `--color-ink-muted` | `ink-soft` |
| `--color-ink-faint` | `ink-faint` |
| `--color-hairline`, `--color-field-border` | `line` |
| `--color-primary`(주 버튼) | `ink` 면 버튼 |
| `--color-secondary`(인디고 히어로) | 없음. 로그아웃 소개 티켓으로 대체 |
| `--color-accent-*`(스티커 팔레트) | 없음. `logo-tone.ts`의 서비스별 색 배정은 제거 대상 |
| `--radius-*`, `--shadow-soft` | 4절 반지름 토큰, 그림자 없음 |
| `--font-sans`(Inter) | IBM Plex Sans KR + 숫자용 Barlow Condensed |

포팅하면서 정한 것 (바꿀 수 있음)
1. 글꼴은 Google Fonts에서 불러온다(`src/web/index.html`, `display=swap`). 못 불러오면 시스템 글꼴로 보인다. 자체 호스팅으로 바꾸려면 한글 하위 집합 woff2가 필요하다.
2. 카탈로그 상세는 모바일에서 이름 → 등록 패널 → 정보 순서다(시안대로). 읽는 순서도 같도록 DOM 순서를 맞췄다.
3. 환불 템플릿은 시안 없이 8절 원칙(한 장의 종이, 글자 탭, 주 버튼 하나)으로 만들었다.
4. 목록에서 먹색 주 버튼은 급한 기록(스텁이 마커·경보)에만 쓰고, 나머지 기록의 주 행동은 테두리 버튼이다.
5. '해지하러 가기'는 스텁이 찢기는 동안(0.38초) 이동을 늦춘다. 새 탭 열기(수정 키)와 움직임 줄이기 설정에서는 바로 이동한다.
