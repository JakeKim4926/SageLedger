# SageLedger 디자인 시안 (Phase 2 · 확정안)

동작하는 디자인 시안이에요. 백엔드 없이 가짜 데이터로 화면·상태·상호작용을 확인해요.
실제 서비스 구현(`web/`)과는 별개이고, 서비스 코드·API·배포 설정에 영향을 주지 않아요.

## 실행

```bash
cd design/mockup
npm install
npm run dev        # http://localhost:5173 → 디자인 프리뷰 페이지
npm run typecheck  # 타입 검사
npm run build      # 타입 검사 + 빌드
```

## 화면 주소

| 주소 | 화면 |
|---|---|
| `/` | 디자인 프리뷰 — 화면 × 방향(A/B) × 폭(360·390·430·768·1280·1440)을 한 번에 |
| `?dir=a&screen=deposits` | S3 개인 입금 내역 (표 보기) |
| `?dir=a&screen=deposits&view=members` | S3 회원별 보기 |
| `?dir=a&screen=deposits&me=m01` | S3 내 이름 강조 (`me=none` 이면 선택 없음) |
| `?dir=a&screen=deposits&year=2025` | 연도 선택 |
| `?dir=a&screen=home` | S2 홈 |
| `?dir=a&screen=capture` | S9 캡처 전용 화면 (1200px) |
| `…&fixture=stress` | 검수용: 긴 모임 이름 + 큰 금액(잔액 12,345,678원) |

기본은 **확정안**(`dir=c`)이에요. `dir=a`(친근), `dir=b`(전문가)는 Phase 2 비교용으로 남겨 뒀어요.

## 구조

```
src/
  styles/tokens.css    디자인 토큰 — 유일한 기준 (Tailwind theme + CSS 변수)
  copy.ts              문구 (A 문장형 / B 라벨형)
  fixtures/            가짜 데이터 — 기본(11/26), 캡처 시나리오(11/30), 검수용(stress)
  lib/                 URL 상태, 방향, 표기, 표시용 파생값
  components/          공통 컴포넌트 (상단 영역·메뉴·하단 탭, 세그먼트, 바텀 시트, 툴팁, 아바타 …)
  screens/             S2 홈, S3 입금(표·회원별), S9 캡처
  preview/             디자인 프리뷰 페이지
```

## 규칙

- **색·글꼴·간격 값을 컴포넌트에 직접 쓰지 않아요.** `tokens.css` 의 토큰(`bg-ink`, `text-fg-muted`, `rounded-md`, `h-(--sl-row-h)` …)만 써요. Tailwind 기본 색상표는 꺼 뒀어요(`--color-*: initial`).
- **색은 모든 방향 공통**이에요. `data-direction` 은 글꼴·모서리·여백·밀도·아바타 크기만 바꾸고, 토큰으로 못 나타내는 구조 차이(카드/구분선, 알약/밑줄, 표 열 선, 이중선, 로고)는 `lib/direction.ts` 의 `Traits` 한 곳에서만 정해요 ([01-color.md](../foundations/01-color.md), [00-directions.md](../foundations/00-directions.md)).
- **PC와 모바일은 같은 컴포넌트**예요. 배치만 화면 폭(768 / 1024)에 따라 바뀌어요.
- 표 안의 바탕색은 미납(`bg-warn-tint`)과 내 이름 강조(`bg-gold-tint`) 두 가지뿐이에요.
- 글꼴은 npm 패키지(`wanted-sans`, `pretendard`)의 가변 분할 woff2 를 써요. 둘 다 SIL OFL.

## 가짜 데이터 메모

- 기본(`fixtures/base.ts`): F. I. T, 회원1~12, 기준일 2026-11-26. 회원11 4월 가입, 회원3 9·10월 미납, 회원12 7~10월 미납, 회원8 6월에 6만 원 일시납, 회원5·10 월 1만 원, 회원7 긴 이름.
- S9(`fixtures/capture-1130.ts`): 11/30 정산 시나리오. 회원3·12가 11/28·29에 2만 원씩 냈어요. 실제 규칙(spec 2.2, `planner.py`)은 "마지막으로 기입된 달의 다음 달부터 채우고 앞의 빈 달은 건너뜀"이라 회원3은 9월, 회원12는 7월이 채워져요. 미납은 브리프와 같은 "회원3 2개월, 회원12 4개월", 수입은 350,000원이에요.
- 사진 아바타 4개는 실제 사람이 아닌 회색 실루엣 그림이에요.
