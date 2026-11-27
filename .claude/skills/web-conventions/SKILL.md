---
name: web-conventions
description: SageLedger 웹(`web/`)의 폴더 구조, 의존 방향, 명명 규칙, 새 화면·API 추가 절차. `web/` 아래 파일을 만들거나 고칠 때, React 화면·컴포넌트·hook 을 추가할 때, Hono API 라우트·미들웨어·Durable Object 를 추가할 때, Claude Design 시안을 코드로 옮길 때 반드시 먼저 확인해라. 파일을 "그때그때 편한 곳"에 만들어 구조가 무너지는 것을 막는다.
---

# 웹 코드 컨벤션

기준 문서: `docs/spec.md` 4장(웹 기능), 6장(화면 S1~S9), 7장(기술 스택·API).
웹은 **보기 전용**이다. 계산은 PC(Python)가 하고, 웹은 받은 데이터를 보여주고 공유 상태 하나만 바꾼다.

## 폴더 구조 (고정)

```
web/
  src/
    shared/              # server·client 공용. 외부 import 없음
      contract.ts        #   contracts/bundle.schema.json 에서 만든 타입
      time.ts            #   KST 기준 날짜·월말 계산
      money.ts           #   금액 포맷
      api.ts             #   API 응답 모양 (server 가 보내고 client 가 읽는 것)
    server/              # Hono Worker
      index.ts           #   앱 생성, 미들웨어·라우트 등록만
      routes/            #   auth.ts, groups.ts, admin.ts, pc.ts — HTTP 입출력만
      middleware/        #   requireGroup, requireAdmin, requirePcToken, noStore, originCheck
      services/          #   규칙: session, shareState(공유 버튼 상태·완료 표시), upload
      storage/           #   KV·Durable Object 접근만 (ledgerStore, authStore …)
    durable-objects/     # LoginGuard(로그인 차단) 하나만
    client/              # React
      main.tsx
      app/               #   라우팅, 레이아웃(PC 상단 메뉴·모바일 하단 탭), 인증 가드
      pages/             #   화면 하나 = 파일 하나 (S1~S9). 조립만
      features/          #   기능 단위: auth, home(S2 요약), deposits, cashbook, stats, rules, share, admin
        <기능>/
          components/
          hooks/
          <기능>.ts      #     그 기능의 순수 함수 (표시 규칙)
      components/ui/     #   디자인 토큰 기반 공용 부품 (Button, Table, Sheet, Dialog, Toast …)
      lib/
        api.ts           #   모든 API 호출
        session.ts       #   이 기기의 로그인 기억 (마지막으로 간 곳, 로그인 풀림 신호). 여러 기능이 같이 쓴다
      styles/tokens.css  #   디자인 토큰 (CSS 변수)
  test/                  # Vitest (@cloudflare/vitest-plugin, 실제 Workers 런타임)
  public/                # 그대로 복사되는 정적 파일 (파비콘·앱 아이콘만, 데이터 금지)
  scripts/               # Node 로 돌리는 도구 (비밀값 생성, 로컬 데이터, qa)
  index.html             # Vite 진입 HTML
  vite.config.ts
  wrangler.jsonc
```

새 최상위 폴더를 만들지 않는다. 위 구조에 맞는 자리가 없으면 먼저 사용자에게 묻고, 합의되면 이 스킬을 고친다.

## 의존 방향 (어기면 안 됨)

```
client:  pages → features → components/ui, lib → shared
server:  routes → services → storage → shared
         middleware → services
```

- `features/A` 는 `features/B` 를 import 하지 않는다. 둘 다 필요하면 `pages` 에서 조립하거나, 정말 공통이면 `components/ui`·`lib` 로 올린다.
- `components/ui` 는 `features` 를 모른다 (도메인 단어가 들어간 부품은 ui 가 아니다).
- `client` 와 `server`, `durable-objects` 는 서로 import 하지 않는다. 공유할 것은 `shared` 로. 예외: Worker 진입점(`server/index.ts`)과 바인딩 타입(`server/env.ts`)은 Durable Object 클래스를 import 한다.
- 경로 파라미터 검사(`checkIds`)는 파라미터가 든 경로 패턴에 건다 (`/groups/:id/*`, `/groups/:id/avatars/:memberId`). Hono 는 `*` 나 다른 패턴의 미들웨어에서 그 파라미터를 주지 않는다.
- `shared` 는 아무것도 import 하지 않는다 (순수 TypeScript).
- `routes` 는 KV·Durable Object 를 직접 건드리지 않는다. 항상 `services` → `storage` 를 거친다.

## 클라이언트 규칙

- **API 호출은 `lib/api.ts` 에서만.** 컴포넌트·hook 안에서 `fetch` 를 쓰지 않는다. 함수는 `shared/contract.ts` 타입을 반환한다.
- 그룹 데이터는 한 번 받아(`GET /api/groups/:id`) 그룹 화면들이 같이 쓴다. 화면마다 다시 받지 않는다.
- **상태 위치**
  - 필터·기간·연도·선택한 탭 → URL (공유·뒤로 가기가 되게)
  - "내 이름" 선택 → localStorage (try/catch 로 감싼다)
  - 전역 상태 라이브러리(Redux 등)는 쓰지 않는다
- **계산하지 않는다.** 웹에서 하는 일은 표시용 합계, 포맷, 정렬·필터뿐이다. 회비 나누기·미납 판정·잔액 계산이 필요해 보이면 PC 쪽에서 데이터에 넣어야 할 것이다 → `contract-change` 스킬.
- **"이번 달"은 묶음의 `generated_at` 기준** (spec 4.2 화면의 기준일). 화면에서 `new Date()` 로 이번 달을 정하지 않는다.
- 표시 규칙(칸 상태 판정, 금액·날짜 포맷, 공유 버튼 상태 문구)은 컴포넌트에 쓰지 말고 `features/<기능>/<기능>.ts` 나 `shared` 의 순수 함수로 빼고 테스트한다.
- 아이콘·로고의 `size` 숫자(16·18·20·24·48 등 시안 값)는 SVG 크기라 예외로 직접 쓴다.
- Recharts 차트 모양 숫자(차트 높이, margin, 점 반지름, 선 굵기, 막대 최대 폭, 축 폭)도 Recharts 가 숫자를 받아서 예외로 직접 쓴다. 토큰이 있는 값(색, 글자 크기 `--text-caption`, 막대 끝 `--radius-mark`, `--sl-mark-stroke`)은 `features/stats/chartKit.ts` 가 CSS 변수에서 읽는다.
- **스타일은 토큰만.** 색·글꼴·간격·모서리는 `styles/tokens.css` 와 Tailwind theme 에 있는 값만 쓴다. 컴포넌트에 hex·px 값을 직접 적지 않는다 (Tailwind 임의 값 `bg-[#...]` 금지).
- 반응형: 같은 컴포넌트에서 Tailwind 반응형 클래스로 배치만 바꾼다. 모바일용·PC용 컴포넌트를 따로 복제하지 않는다 (바텀 시트 ↔ 대화 상자처럼 부품이 달라지는 경우만 예외).
- 접근성: 클릭되는 것은 `<button>`·`<a href>`, 입력은 `<label>` 과 함께, 아이콘만 있는 버튼은 `aria-label`. `div` 에 `onClick` 을 달지 않는다. 예외: 차트 그림을 감싼 `div` 는 마우스·터치로 누르는 보조 동작만 하고 `aria-hidden` 으로 숨긴다 (Recharts `accessibilityLayer={false}`). 같은 곳으로 가는 링크와 "표로 보기"를 카드에 반드시 둔다.
- 문구는 한국어, "~해요" 말투. 지금은 다국어를 하지 않으므로 문구를 별도 파일로 빼지 않는다.

## 서버 규칙

- 모든 `/api/*` 응답에 `noStore` 미들웨어 (`Cache-Control: no-store`).
- 그룹 데이터 경로에는 `requireGroup` (세션 그룹 = 요청 그룹, 관리자는 통과), 관리자 경로에는 `requireAdmin`, PC 경로(`/api/pc/*`)에는 `requirePcToken`.
- 쿠키로 인증하는 POST 에는 `originCheck`.
- 시각은 `shared/time.ts` 의 KST 함수로만 다룬다. `new Date()` 를 그대로 월 판단에 쓰지 않는다.
- 에러 응답과 로그에 장부 내용·비밀번호·토큰을 넣지 않는다.

## 명명

| 대상 | 규칙 | 예 |
|---|---|---|
| 컴포넌트 파일 | PascalCase, 파일 하나에 컴포넌트 하나 | `DepositTable.tsx` |
| hook | `use` + PascalCase | `useGroupBundle.ts` |
| 그 외 모듈 | camelCase | `shareState.ts`, `money.ts` |
| 화면 | `<이름>Page.tsx` | `DepositsPage.tsx` |
| props 타입 | `<컴포넌트>Props` | `DepositTableProps` |
| export | named export 만 (default export 금지) | `export function DepositTable` |
| 테스트 | `web/test/`, `*.test.ts(x)` | `shareState.test.ts` |

## 새 화면 추가

1. `docs/spec.md` 6장에 화면이 있는지 확인. 없으면 먼저 묻고 명세에 추가.
2. `pages/<이름>Page.tsx` 생성 — 데이터 받기와 feature 조립만.
3. 화면 고유 UI 는 `features/<기능>/components/`, 재사용 부품은 `components/ui/`.
4. `app/` 라우팅·메뉴에 등록 (PC 상단 메뉴, 모바일 하단 탭 둘 다).
5. 모바일 390 / PC 1440 에서 확인.

## 새 API 추가

1. `docs/spec.md` 7.3 API 표에 추가 (없는 API 를 만들지 않는다).
2. 요청·응답 모양이 데이터 규격에 닿으면 `contract-change` 스킬.
3. `routes/` 에 경로, 인증 미들웨어 지정 → `services/` 에 규칙 → 필요하면 `storage/`.
4. `lib/api.ts` 에 호출 함수 추가.
5. Vitest: 정상, 인증 없음(401), 다른 그룹(403), 잘못된 입력.

## Claude Design 시안 옮기기

- 시안의 색·글꼴·간격은 먼저 `styles/tokens.css` 와 Tailwind theme 로 옮기고, 컴포넌트는 그 토큰만 쓴다.
- 시안의 인라인 스타일을 그대로 복사하지 않는다. 같은 모양이 두 번 나오면 `components/ui` 부품으로 만든다.
- 시안에 있는 가짜 데이터는 테스트 fixture 로만 쓰고 화면 코드에 넣지 않는다.
- 시안의 `copy.ts`(문구 모음)는 옮기지 않는다. 문구는 컴포넌트 안에 쓴다 (위 클라이언트 규칙).
- 시안의 `src/lib/*` 는 이름 그대로 옮기지 않는다. 표시 규칙은 `features/<기능>/<기능>.ts`, 공용 포맷은 `shared/`, API 는 `client/lib/api.ts`. (루트 `.gitignore` 의 Python `lib/` 규칙은 `web/src/client/lib/` 만 예외로 풀어 두었다.)
- 시안의 확정안(`data-direction="c"`)만 옮긴다. A·B 값과 디자인 목록용(`data-catalog`, `data-force`) 장치는 옮기지 않는다.

### 화면 한 조각마다 도는 루프

0. 계획 승인: 조각을 시작하기 전에 만들 것을 사용자에게 보여 주고 승인받는다 (CLAUDE.md §1). **시안에 없는 상태**(로딩·오류·빈 데이터·세션 만료 등)는 Claude 가 정하지 않는다 — 목록을 만들어 사용자를 통해 Claude Design 에 요청하고, 시안에 들어온 뒤 구현한다.
1. 읽기: `docs/spec.md` 해당 절 + 시안 화면(`design/mockup/src/screens/`) + 시안 검수(`design/mockup/scripts/qa.mjs`)의 그 화면 항목
2. 구현: 표시 규칙 순수 함수와 Vitest → `components/ui` → `features` → `pages`
3. 자동 검사: `npm run check` → 개발 서버를 띄운 상태에서 `npm run qa -- --login=<그룹ID|admin> <화면 경로…>` (경로는 앞의 / 없이, 예: `g/fit/deposits`. 화면 주소는 spec 6장). 검사 항목은 `scripts/qa.mjs` 머리말이 기준이다.
   - **화면 값 = 묶음 값** 대조를 그 화면 조각에서 `qa.mjs` 에 추가한다 (시안 qa 의 같은 화면 항목을 옮긴다. 예: S3 미납 칸 수 = `unpaid[].months`, S2 잔액 = 마지막 `cashbook` 잔액).
   - S9 캡처는 고정 1200px 화면이라 폭별 검사 대신 캡처 검사(준비 완료 표시, 높이 1440 이하, 1200px 밖 요소 없음)를 S9 조각에서 `qa.mjs` 에 추가한다. `/capture` 는 로그인 없이 열리는 정적 화면이다 (spec 7.2).
   - W8 엑셀: 만든 파일을 다시 읽어 두 시트의 행 수·합계가 묶음과 같은지 Vitest 로 확인하고, 사용자가 엑셀로 한 번 열어 본다. ExcelJS 는 동적 import (첫 화면 용량).
4. 눈으로: 같은 가짜 데이터로 시안과 실제 화면을 390·1440 에서 나란히 본다 (픽셀 일치는 기준이 아님)
5. 검토: `reviewer` 에이전트에 **이 조각 변경만**(5·6절과 개인정보) 보게 한다 → 커밋 (커밋 훅이 `npm run check` 를 다시 돈다)

### develop 에 합치기 전 (조각 몇 개마다)

1. `reviewer` 전체 체크리스트로 `develop...HEAD` 검토
2. `npm run qa -- --webkit ...` (WebKit + iPhone 에뮬레이션) 한 번
3. `npm run build && npm run qa:csp` — 빌드한 화면에 보안 헤더가 붙고 S1~S6 에 CSP 위반이 없는지 (개발 서버는 `public/_headers` 를 적용하지 않아 `npm run qa` 로는 못 본다). 화면을 더하면 `scripts/qa-csp.mjs` 의 화면 목록에도 넣는다
4. 사용자에게 합칠 내용과 화면을 보여 주고 확인받은 뒤 합친다. 배포는 `deploy` 스킬 (main 에 push 하는 것도 배포 승인을 받은 뒤에만).

공유 버튼 4상태처럼 서버 시각으로 정해지는 상태는 Vitest(`test/shareState.test.ts`)로 확인하고, 화면은 그 시각의 상태 하나만 본다.

### 로컬 개발

- `npm run dev:secrets` (처음 한 번): 개발용 가짜 비밀값으로 `.dev.vars` 를 만든다. 값은 `scripts/dev-constants.mjs`.
- `npm run dev`: Vite + `@cloudflare/vite-plugin` — 화면과 Worker API 가 한 서버(`http://localhost:5173`)에서 돈다.
- `npm run dev:seed` (서버가 떠 있을 때): 가짜 묶음(`contracts/examples`, `design/mockup` fixture)을 PC 업로드 API 로 올리고 그룹 비밀번호를 등록한다. 아바타(`has_avatar` 회원)와 캡처는 자리용 그림(앱 아이콘)을 올린다. 로컬 KV 는 `.wrangler/state` 에 남는다.
- 포트는 5173 고정(`strictPort`). 시안 개발 서버(`design/mockup`)를 같이 띄우면 시안 쪽이 다른 포트로 뜬다.

## 강제 (설정됨)

- `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noUnused*`
- `eslint.config.js`: 의존 방향 일부를 `no-restricted-imports` 로 막는다 — shared, routes/middleware → storage, services → routes, storage → services, client → server, `components/ui` → `features`. `lib/api.ts` 밖의 `fetch` 도 막는다. `export default` 를 금지한다 (Worker 진입점 `src/server/index.ts` 만 예외). **`features` 끼리의 import 는 ESLint 가 못 막으므로 reviewer 가 본다.** 규칙을 바꾸면 이 스킬도 같이 고친다.
- API 응답 타입은 `shared/` 에 둔다 (client 가 server 를 import 할 수 없으므로). 지금 server 에 있는 응답 타입(`DashboardRow`, `ShareState` 등)은 그 화면(S7·S8) 조각에서 `shared/` 로 옮긴다.
- `npm run check` = tsc + ESLint + Vitest. 커밋 훅이 `web/`·`contracts/` 가 바뀐 커밋에서 돌린다.
- 테스트 비밀값은 `test/constants.ts`(가짜 값)와 `vitest.config.ts` 의 Miniflare 바인딩. 시각에 따라 달라지는 테스트는 `vi.setSystemTime` 으로 고정한다.
- 접근성은 `npm run qa` 의 axe 검사로 막는다. 접근성 린트(jsx-a11y)는 ESLint 10 을 지원하지 않아 넣지 않았다 (지원되면 추가). Prettier 는 쓰지 않는다 (ESLint 로 충분).
- 타입 검사는 둘로 나뉜다: `tsconfig.json`(Worker·테스트, Workers 타입) + `tsconfig.client.json`(화면, DOM 타입). `npm run typecheck` 가 둘 다 돈다.

## 정한 라이브러리 (4단계 뼈대)

| 용도 | 라이브러리 |
|---|---|
| 빌드·개발 서버 | Vite + `@cloudflare/vite-plugin` (Worker 와 화면을 한 서버로), `@vitejs/plugin-react` |
| 화면 | React, React Router (선언형 `BrowserRouter` 방식) |
| 스타일 | Tailwind CSS v4 (`@tailwindcss/vite`), 글꼴 Pretendard (npm `pretendard`, 가변 분할 woff2) |
| 화면 검수 | Playwright(설치된 Edge, `channel: "msedge"`. `--webkit` 은 WebKit + iPhone 13 에뮬레이션) + axe-core — `scripts/qa.mjs` |

나머지(Recharts, ExcelJS, marked + DOMPurify)는 그 화면을 만들 때 spec 7.1 대로 추가한다. 여기 없는 라이브러리를 임의로 추가하지 않는다.
