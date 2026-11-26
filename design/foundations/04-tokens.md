# 04. 디자인 토큰 초안

Phase 2 시안에서 이 구조를 그대로 CSS 변수 + Tailwind theme 으로 옮겨요. **컴포넌트에는 색·글꼴·간격 값을 직접 쓰지 않고 토큰만 써요.**

## 1. 구조

```
원색 토큰 (primitive)        →  의미 토큰 (semantic)            →  컴포넌트
--sl-n-800, --sl-gold-400       --sl-text-primary, --sl-btn-primary-bg     <Button variant="primary">
```

- 방향 전환: 최상위 요소의 `data-direction="a" | "b"` 에 따라 **모양 토큰(글꼴·모서리·여백·밀도·아바타)만** 바뀌어요. 색 토큰은 공통이에요.
- Tailwind theme 은 값을 갖지 않고 `var(--sl-…)` 만 가리켜요. 그래서 기준은 CSS 변수 한 곳이에요.
- 이름 규칙: `--sl-<분류>-<대상>-<속성>-<상태>` (예: `--sl-btn-primary-bg-hover`).

## 2. 토큰 목록

### 색

2차부터 **색 토큰은 A·B 공통**이에요. 원색·의미 토큰 전체는 [01-color.md](01-color.md). 방향(`data-direction`)으로 바뀌는 것은 글꼴·모서리·여백·밀도·아바타 크기뿐이에요.

### 글꼴

| 토큰 | A | B |
|---|---|---|
| `--sl-font-sans` | Wanted Sans Variable 계열 | Pretendard Variable 계열 |
| `--sl-text-<단계>-size / -line / -weight / -tracking` | 02-typography.md 2장 A | 02-typography.md 2장 B |

### 간격·모양·움직임

| 토큰 | A | B | 비고 |
|---|---|---|---|
| `--sl-space-1 … 16` | 4·8·12·16·20·24·32·40·48·64 | 같음 | 4px 단위 |
| `--radius-sm` | 10px | 2px | 칩, 작은 표시 |
| `--radius-md` | 14px | 4px | 버튼·입력·카드 |
| `--radius-lg` | 20px | 6px | 바텀 시트·대화 상자 |
| `--radius-pill` | 999px | 4px | 메뉴·세그먼트 (B는 알약 대신 각진 모양) |
| `--sl-row-h` | 48px (모바일 44) | 40px | 입금 표 행 높이 |
| `--sl-avatar-head` | 40px (모바일 32) | 24px | 표 머리 아바타 |
| `--sl-gap-section` | PC 40 / 모바일 28 | PC 28 / 모바일 20 | 영역 간격 |
| `--sl-shadow-overlay` | `0 8px 24px rgb(29 30 32 / 0.10)` | `0 6px 16px rgb(29 32 37 / 0.12)` | 시트·대화 상자·토스트만 |
| `--sl-shadow-card` | none | none | 카드는 그림자 없음 |
| `--sl-duration-fast` | 150ms | 150ms | 상태 변화 |
| `--sl-duration-sheet` | 240ms | 240ms | 바텀 시트 |
| `--sl-ease` | `cubic-bezier(0.2, 0, 0, 1)` | 같음 | |

움직임 줄이기 설정(`prefers-reduced-motion`)이면 이동 애니메이션은 끄고 색 변화만 남겨요.

### 배치

| 토큰 | 값 | 비고 |
|---|---|---|
| 화면 폭 기준 | 360 / 390 / 430 / 768 / 1280 / 1440 | 검수 폭 |
| 구간 | 모바일 < 768 ≤ 태블릿 < 1024 ≤ PC | 하단 탭 ↔ 상단 메뉴 전환은 1024 |
| `--sl-touch-min` | 44px | 모바일 터치 영역 |
| `--sl-tabbar-h` | 56px + `env(safe-area-inset-bottom)` | 하단 탭 |
| `--sl-topbar-h` | 모바일 52px / PC 64px | 상단 영역 (+ `safe-area-inset-top`) |
| `--sl-content-max` | 1400px | 1440에서 회원 12명 표가 가로 스크롤 없이 들어가는 폭 |
| `--sl-prose-max` | 680px | 회칙 본문 폭 |

S3 표 가로 폭 계산(PC 1440): 월 열 68 + 회원 12 × 96 + 합계 열 108 = 1328px ≤ 콘텐츠 안쪽 1336px(1400 − 좌우 32) → 스크롤 없음. Windows 스크롤바(약 17px)가 있어도 1423 ≥ 1400 이라 같아요. 1280에서는 안쪽 폭이 약 1200px 이라 표 영역 안에서만 가로 스크롤(의뢰서 허용 범위).

실제 값은 `design/mockup/src/styles/tokens.css` 가 기준이에요. 이 문서와 다르면 tokens.css 를 따라요.

## Phase 5 에서 더한 토큰

컴포넌트에 남아 있던 고정 값을 토큰으로 옮겼어요 (`design/mockup/src/styles/tokens.css`).

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `--radius-mark` | 4px | 차트 막대 끝 (방향과 상관없이 같음) |
| `--radius-key` | 3px | 범례·툴팁의 작은 색 표시 |
| `--tracking-label` | 0.06em | B 방향의 작은 라벨 |
| `--sl-line-double` | 3px | 총계 이중선, B 로고 밑줄 (`border-double` 은 3px 이상이어야 두 줄) |
| `--sl-mark-stroke` | 1.5px | 차트 수입 막대의 골드 테두리 (01-color 2.9) |
