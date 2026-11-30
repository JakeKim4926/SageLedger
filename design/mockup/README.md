# SageLedger 디자인 시안 (확정안)

동작하는 디자인 시안이에요. 백엔드 없이 가짜 데이터로 화면·상태·상호작용을 확인해요.
실제 서비스 구현(`web/`)과는 별개이고, 서비스 코드·API·배포 설정에 영향을 주지 않아요.

## 실행

```bash
cd design/mockup
npm install
npm run dev        # http://localhost:5173 → 디자인 프리뷰 페이지
npm run typecheck  # 타입 검사
npm run build      # 타입 검사 + 빌드
npm run qa         # 검수 (아래 '검수' 참고)
npm run icons      # 파비콘·홈 화면 아이콘을 public/ 에 다시 만들기
```

## 검수

`scripts/qa.mjs` 가 빌드된 시안을 띄워 자동으로 확인해요. 처음 한 번 `npx playwright install chromium webkit` 이 필요해요.

| 명령 | 확인 범위 |
|---|---|
| `npm run qa` | Chromium, 확정안 |
| `npm run qa -- --webkit` | + **WebKit(iPhone 13 에뮬레이션)** — 아이폰이 없을 때 iOS Safari 엔진으로 확인 (Windows 에서도 돌아가요) |
| `npm run qa -- --all-dirs` | + A·B 비교안 |

확인 항목: 7개 폭(320~1440)과 폰 가로 화면(844×390, 667×375)의 가로 넘침, 768 미만 폭의 44px 터치 영역, PC 1440 표 스크롤, 색 대비 두 가지(axe-core WCAG AA + **엄격 4.5:1 — 큰 글자도 예외 없이, 비활성 요소만 제외**), S9 캡처(준비 완료·높이·잘림), 화면 값 = 묶음 값(미납 칸·요약·잔액·S4 한 달 줄 수와 잔액), iOS 위험 지점(입력칸 16px, 바텀 시트 뒤 화면 고정·스크롤 위치 복원), axe-core 접근성 전체 규칙(WCAG 2.2 A·AA), 키보드 포커스 표시, S5·S8 누르기 흐름, 아이콘 파일. 하나라도 실패하면 종료 코드 1. 전체(`--all-dirs`)는 15분쯤 걸려요.

에뮬레이션은 실기기를 대신하지 못해요(주소창이 줄었다 늘어나는 동작, 실제 키보드, 홈 바 영역). 실기기가 생기면 `npm run dev -- --host` 로 띄워 같은 와이파이의 폰으로 열어 보세요.

## 화면 주소

| 주소 | 화면 |
|---|---|
| `/` | 디자인 프리뷰 — 화면 × 방향 × 폭(360·390·430·768·1280·1440)을 한 번에 |
| `?screen=foundations` | 기초 — 원색, 상황별 색 지정표, 글꼴 단계, 아이콘, 로고·앱 아이콘, 모서리·간격 |
| `?screen=components` | 컴포넌트 — 8장 공통 컴포넌트 × 모든 상태 (마우스 올림·누름·포커스는 `data-force` 로 재현) |
| `?dir=a&screen=deposits` | S3 개인 입금 내역 (표 보기) |
| `?dir=a&screen=deposits&view=members` | S3 회원별 보기 |
| `?dir=a&screen=deposits&me=m01` | S3 내 이름 강조 (`me=none` 이면 선택 없음). 표의 회원 머리·칸, 회원별 보기의 줄을 누르면 그 회원이 내 이름 + [되돌리기] 토스트 (마우스·포커스가 있으면 멈춤, 키보드로 바꾸면 머리 줄을 떠날 때부터 4초, 엑셀 토스트와는 한 번에 하나). 마우스를 올리면 지금 미납 여부 말풍선, 폰은 선택기 밑 미납 한 줄 |
| `?dir=a&screen=deposits&year=2025` | 연도 선택 |
| `?screen=login` | S1 비밀번호 입력. 시안 비밀번호 `fit-demo` → 홈, 그 밖은 틀림. `&state=wrong\|blocked\|checking` 으로 상태를 바로 봐요 |
| `?dir=a&screen=home` | S2 홈 |
| `?screen=ledger` | S4 입출금 내역 (마지막 달). `month=YYYY-MM\|all`, `cat=분류`, `seq=순번`(그 거래를 금색 선으로 표시하고 화면 가운데로). 전체 기간은 최근 달이 위, 한 달 안은 장부 순서 |
| `?screen=stats` | S5 통계. `period=this\|last\|all\|custom`, `from`·`to=YYYY-MM`. 마우스는 차트를 누르면 바로 이동, 터치는 고르기만 하고 카드 아래 링크로 이동 |
| `?screen=deposits&view=members&member=m03` | 통계(회원별 납부)에서 온 회원을 회원별 보기에서 금색 선으로 표시 (내 이름 선택은 그대로) |
| `?screen=deposits&year=2026&month=2026-06` | 통계(납부율)에서 고른 달 행에 이번 달과 같은 골드 위아래 선 |
| `…&state=loading\|error\|offline\|forbidden\|nodata` | 그룹 화면(S2~S6)의 불러오는 중·실패·다른 모임·장부 없음. `?screen=<없는 이름>` 은 404, `excel=fail` 은 엑셀 실패. 전체 목록은 [../states.md](../states.md) |
| `?screen=admin` | S7 관리자 대시보드 — 모임 카드 5개(전송 가능·완료·반영 필요·잠김·장부 없음). 모임 이름을 누르면 `admin=1` 로 그 모임 장부 |
| `?screen=share&group=fit` | S8 공유 미리보기. `device=phone\|pc`(없으면 마우스 기기 = PC). `group=badminton` 이미 보냄, `group=test` 반영 필요. `month=2026-10` 이면 직전 달 보내기 (`group=fit` 이미 보냄, `group=test` 처음). `month=2026-09` 이면 직전 달이 바뀌어 보낼 수 없는 안내 (36번) |
| `?screen=rules` | S6 회칙·공지 (마크다운). `&state=empty` 는 빈 회칙 |
| `?dir=a&screen=capture` | S9 캡처 전용 화면 (1200px) |
| `…&fixture=stress` | 검수용: 긴 모임 이름 + 큰 금액 |
| `…&fixture=example` | 규격 예시 묶음 그대로 |

기본은 **확정안**(`dir=c`)이에요. `dir=a`(친근), `dir=b`(전문가)는 Phase 2 비교용으로 남겨 뒀어요.

## 구조

```
src/
  styles/tokens.css    디자인 토큰 — 유일한 기준 (Tailwind theme + CSS 변수)
  copy.ts              문구 (A 문장형 / B 라벨형)
  fixtures/            업로드 묶음 규격 JSON (기본·11/30 캡처·검수용·규격 예시·SCM) + 타입, admin.ts(대시보드 응답)
  public/              파비콘·홈 화면 아이콘·site.webmanifest (scripts/make-icons.mjs 로 만듦)
  lib/                 URL 상태, 방향, 표기, 표시 도우미(계산 없음)
  components/          공통 컴포넌트 (상단 영역·메뉴·하단 탭, 버튼, 입력칸, 세그먼트, 필터 칩, 바텀 시트, 대화 상자, 드롭다운, 툴팁,
                       토스트, 스켈레톤, 빈 상태, 배지, 안내 상자, 공유 버튼 4상태, 금액, 아바타, 카드, 차트 카드, 범례)
  screens/             S1 비밀번호 ~ S9 캡처 (S7 관리자 대시보드, S8 공유 미리보기 포함)
  preview/             디자인 프리뷰 페이지
  catalog/             기초·컴포넌트 페이지 (디자인 확인용, 서비스 화면 아님)
```

## 규칙

- 상태 재현: `tokens.css` 의 `@custom-variant` 로 `hover:` · `active:` · `focus-visible:` 가 `data-force="hover|active|focus"` 에도 반응해요. 화면 코드는 평소처럼 쓰고, 컴포넌트 페이지만 `data-force` 를 붙여요. 실제 마우스 올림은 `(hover: hover)` 기기에서만.

- **색·글꼴·간격 값을 컴포넌트에 직접 쓰지 않아요.** `tokens.css` 의 토큰(`bg-ink`, `text-fg-muted`, `rounded-md`, `h-(--sl-row-h)` …)만 써요. Tailwind 기본 색상표는 꺼 뒀어요(`--color-*: initial`).
- **색은 모든 방향 공통**이에요. `data-direction` 은 글꼴·모서리·여백·밀도·아바타 크기만 바꾸고, 토큰으로 못 나타내는 구조 차이(카드/구분선, 알약/밑줄, 표 열 선, 이중선, 로고)는 `lib/direction.ts` 의 `Traits` 한 곳에서만 정해요 ([01-color.md](../foundations/01-color.md), [00-directions.md](../foundations/00-directions.md)).
- **PC와 모바일은 같은 컴포넌트**예요. 배치만 화면 폭(768 / 1024)에 따라 바뀌어요.
- 표 안의 바탕색은 미납(`bg-warn-tint`)과 내 이름 강조(`bg-gold-tint`) 두 가지뿐이에요.
- 글꼴은 npm 패키지(`wanted-sans`, `pretendard`)의 가변 분할 woff2 를 써요. 둘 다 SIL OFL.
- 차트는 spec 7.1 대로 Recharts (선·막대·계단). 가로 막대(지출 분류·회원별 납부)는 이름·아바타·값을 줄마다 읽기 쉽게 HTML 로 그려요. 색은 `--color-chart-*` 토큰을 읽어 써요 (`components/Chart.tsx`).
- 회칙은 spec 7.1 과 같이 `marked` 로 바꾸고 `DOMPurify` 로 위험한 HTML 을 지워요. 본문 모양은 `tokens.css` 의 `.sl-prose` 한 곳.

## 가짜 데이터 — 업로드 묶음 규격 그대로

시안 데이터는 전부 **웹 업로드 묶음 규격**(`develop` 의 `contracts/bundle.schema.json`, schema_version 3: `summary.unpaid[].months` 가 미납 달 목록, 입금 칸마다 납부 시점 `timing`)을 통과하는 JSON 이에요. 미납·잔액·월 수입/지출·납부 진행·월말 요약은 시안이 계산하지 않고 묶음 값을 그대로 그려요 (미납 칸도 빈칸을 판정하지 않고 S3 는 `unpaid[].months`, S9 는 `summary.unpaid[].months` 목록의 달만 그려요). 시안이 직접 하는 것은 표시용 합계(입금 표의 월 합계·총계, S4 분류 합계, S5 기간 요약)와 spec 4.5 가 웹에 맡긴 정렬·필터(S5 큰 지출 TOP 5 = 기간 안 `cashbook` 지출을 금액순으로)뿐이에요.
- 규격(`contracts/`)은 시안 쪽에서 고치지 않아요. 바꿀 게 생기면 요청으로 남겨요.

| `?fixture=` | 파일 | 내용 |
|---|---|---|
| `base` (기본) | `src/fixtures/bundles/base.json` | 의뢰서 9장: F. I. T, 회원1~12, 기준일 11/26. 회원11 4월 가입, 회원3 9·10월 미납, 회원12 7~10월 미납, 회원8 6/2 에 3개월치(회비 단위로 6·7·8월에 2만 원씩), 회원5 월 1만 원, **회원10 7월부터 1만 원(상태 변경, `dues[]` 이력)**, 회원7 긴 이름, 회원6 2025년 3월 25,000원(예전 장부에서 옮긴 "회비와 다른 금액" 기록). 입출금은 2025-01 ~ 2026-11 (87줄, 분류 8가지), `stats.monthly` 23개월 |
| (캡처 기본) | `src/fixtures/bundles/capture-1130.json` | 11/30 월말 정산. 회원3·12가 11/28·29에 2만 원씩 냄 → "마지막으로 기입된 달의 다음 달부터" 규칙대로 9월·7월이 채워짐. `summary` 미납 = 회원3 2개월, 회원12 4개월 |
| `stress` | `src/fixtures/bundles/stress.json` | 긴 모임 이름, 월회비 10만 원(연 합계 7자리), 잔액 8자리, 긴 세부 내역, `review_count` 3 |
| `scm` | `src/fixtures/bundles/scm.json` | `base` 와 같은 장부에 모임 이름만 SCM (대시보드에 모임이 여럿 보이게) |
| `fresh` | `src/fixtures/bundles/fresh.json` | 막 시작한 모임: 회원만 있고 입출금·통계·회칙 없음 |
| `nodue` | `src/fixtures/bundles/nodue.json` | 그달 회비를 낼 회원이 0명 (모두 다음 달 가입) |
| `example` | `src/fixtures/contract/bundle.example.json` | `develop` 의 `contracts/examples/bundle.example.json` 을 그대로 복사 (회원 4명, 9~12월, 3개월뿐이라 S5 작년은 빈 상태) |

- 기준일("이번 달")은 묶음의 `generated_at` 이 속한 날이에요 (spec 4.2). 브라우저 시각은 쓰지 않아요.
- 타입: `src/fixtures/types.ts` (규격과 같은 모양). 규격이 바뀌면 이 파일과 JSON 을 같이 고쳐요.
- 관리자 대시보드 응답(`src/fixtures/admin.ts`)은 `develop` 의 `DashboardRow`·`ShareState` 모양 그대로예요. 공유 상태는 서버가 판단하는 값이라, 네 가지가 한 화면에 보이도록 모임마다 정해 뒀어요.
- 사진 아바타: `has_avatar` 인 회원에게 회색 실루엣 그림을 넣어요. 실제로는 `/api/groups/:id/avatars/:memberId` 에서 받아요.
- **4단계(`web/`)로 옮길 때**: `src/lib/ledger.ts` 의 표시 도우미(칸 모양, 그 달 회비, 표시용 합계)만 참고하고, 값은 항상 묶음에서 읽어요.
