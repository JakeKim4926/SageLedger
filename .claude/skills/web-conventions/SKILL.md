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
      features/          #   기능 단위: auth, deposits, cashbook, stats, rules, share, admin
        <기능>/
          components/
          hooks/
          <기능>.ts      #     그 기능의 순수 함수 (표시 규칙)
      components/ui/     #   디자인 토큰 기반 공용 부품 (Button, Table, Sheet, Dialog, Toast …)
      lib/
        api.ts           #   모든 API 호출
      styles/tokens.css  #   디자인 토큰 (CSS 변수)
  test/                  # Vitest (@cloudflare/vitest-plugin, 실제 Workers 런타임)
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
- 표시 규칙(칸 상태 판정, 금액·날짜 포맷, 공유 버튼 상태 문구)은 컴포넌트에 쓰지 말고 `features/<기능>/<기능>.ts` 나 `shared` 의 순수 함수로 빼고 테스트한다.
- **스타일은 토큰만.** 색·글꼴·간격·모서리는 `styles/tokens.css` 와 Tailwind theme 에 있는 값만 쓴다. 컴포넌트에 hex·px 값을 직접 적지 않는다 (Tailwind 임의 값 `bg-[#...]` 금지).
- 반응형: 같은 컴포넌트에서 Tailwind 반응형 클래스로 배치만 바꾼다. 모바일용·PC용 컴포넌트를 따로 복제하지 않는다 (바텀 시트 ↔ 대화 상자처럼 부품이 달라지는 경우만 예외).
- 접근성: 클릭되는 것은 `<button>`·`<a href>`, 입력은 `<label>` 과 함께, 아이콘만 있는 버튼은 `aria-label`. `div` 에 `onClick` 을 달지 않는다.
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

## 강제 (설정됨)

- `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `noUnused*`
- `eslint.config.js`: 위 의존 방향(shared·routes/middleware·services·storage·client 각각)을 `no-restricted-imports` 로 막고, `export default` 를 금지한다 (Worker 진입점 `src/server/index.ts` 만 예외). 규칙을 바꾸면 이 스킬도 같이 고친다.
- `npm run check` = tsc + ESLint + Vitest. 커밋 훅이 `web/`·`contracts/` 가 바뀐 커밋에서 돌린다.
- 테스트 비밀값은 `test/constants.ts`(가짜 값)와 `vitest.config.ts` 의 Miniflare 바인딩. 시각에 따라 달라지는 테스트는 `vi.setSystemTime` 으로 고정한다.
- 화면을 만들 때(4단계) 접근성 린트(jsx-a11y)를 추가한다. Prettier 는 쓰지 않는다 (ESLint 로 충분).

라우터 등 아직 정하지 않은 라이브러리는 뼈대 단계에서 정하고 이 스킬에 적는다. 정하지 않은 라이브러리를 임의로 추가하지 않는다.
