# SageLedger

소모임 회비 장부 서비스입니다. 관리자 PC 의 Python 명령어가 카카오뱅크 모임통장 거래내역으로 검증된 JSON 장부를 만들고, 회원은 Cloudflare Workers 웹에 그룹 비밀번호로 들어와 장부를 봅니다.

![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6) ![React 19](https://img.shields.io/badge/React-19-61DAFB) ![Hono](https://img.shields.io/badge/Hono-4-E36002) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%7C%20KV%20%7C%20Durable%20Objects-F38020)

## 개요

카카오뱅크 모임통장으로 매달 회비를 걷는 모임은 엑셀 장부를 손으로 관리했습니다. 입금마다 누구 돈인지 찾고, 몇 달 치를 한 번에 낸 회비를 달마다 나누고, 월말 요약을 단톡방에 올리는 일이었습니다. SageLedger 는 이 일을 자동화합니다. 설계 원칙은 **"PC가 계산하고, 웹은 보여준다"** 입니다. 장부 계산은 모두 관리자 PC 한 대의 Python 이 하고, Worker 는 인증한 뒤 미리 만든 그룹별 묶음을 내려주기만 합니다. 몇몇 모임이 비밀번호로 보호된 전용 도메인에서 쓰고 있어 공개 데모는 없습니다. 기능과 결정 사항은 [기능명세](docs/spec.md)에 정리되어 있습니다.

**진행 상태:** Python 계산 코어, PC 명령어([`sage.py`](sage.py)), 웹 화면 9개를 구현해 배포했습니다. 모든 모임을 엑셀 방식에서 옮기는 작업은 진행 중이며, 끝날 때까지 엑셀 시절 스크립트([`app.py`](app.py), [`pipeline.py`](pipeline.py), [`kakao_send.py`](kakao_send.py))를 남겨 둡니다 (명세 10장 6단계).

## 핵심 엔지니어링

| 문제 | 해결 방법 | 근거 |
|---|---|---|
| **같은 은행 데이터를 다시 반영해도 장부가 맞아야 한다.** 거래내역 파일은 기간이 겹치고, 반영 사이에 회원 상태(곧 회비)가 바뀔 수 있다. 칸 하나가 틀리면 돈 계산이 틀린다. | 이미 반영한 파일은 `imports` 이력으로 걸러 아무것도 바꾸지 않는다. 그날 날짜로 채운 칸 금액의 합이 입금액 이상이면 이미 반영된 입금으로 본다. 칸이 아니라 입금 단위로 판정하므로 회비가 바뀐 뒤 다시 넣어도 두 번 채우지 않는다. 몰아서 낸 회비는 달마다 그 달에 적용되는 회비로 나눈다. 반영 후 장부 잔액이 은행의 거래 후 잔액과 다르면 저장도 업로드도 하지 않는다. 저장할 때마다 스냅샷을 남겨 `undo` 로 되돌릴 수 있다. | [`ledger_compute.py`](SageLedger/ledger_compute.py), [`pc_commands.py`](SageLedger/pc_commands.py) · [`tests/`](tests/) 의 `test_rerun_after_status_change_does_not_refill`, `test_apply_balance_mismatch_errors_without_saving` |
| **Python 과 TypeScript 가 같은 데이터 규격을 써야 한다.** 묶음은 Python 이 만들고 Worker 와 React 가 읽는다. 한쪽만 바뀌면 업로드가 거부되거나 화면이 깨진다. | [`contracts/`](contracts/bundle.schema.json) 의 JSON Schema 하나가 기준이다. 공용 가짜 예시 묶음을 pytest 가 `jsonschema` 로 검증하고, `tsc` 가 TS `Bundle` 타입과 맞는지 확인한다. PC 는 올리기 전에 검증하고, Worker 는 다른 `schema_version`, 그룹 ID 불일치, 너무 큰 요청을 거부한다. 호환되지 않는 변경은 버전을 올리고(현재 3) 배포 순서를 정한다. | [`test_contract.py`](tests/test_contract.py), [`contract.test.ts`](web/test/contract.test.ts), [`upload.ts`](web/src/server/services/upload.ts), 명세 2.3 |
| **계정 없이 서버리스 엣지에서 접근을 통제해야 한다.** 회원은 모두가 함께 쓰는 그룹 비밀번호 하나로만 들어온다. 무차별 대입을 막고, 그룹끼리 서로 못 보게 하고, 비밀번호를 바꾸면 모두 로그아웃돼야 한다. | HMAC 으로 서명한 `HttpOnly; Secure; SameSite=Strict` 쿠키에 그 그룹 PBKDF2 해시의 지문을 넣어, 비밀번호를 바꾸면 기존 세션이 무효가 된다. IP별(IPv6 는 /64) Durable Object 가 비밀번호를 확인하기 *전에* 실패 1회를 먼저 기록해 두므로, 동시에 보낸 요청도 한도를 넘지 못한다. 그룹 경로는 모두 세션의 그룹과 `:id` 를 대조하고, 관리자 경로는 관리자 세션, PC 경로는 별도 업로드 토큰을 요구한다. 쿠키로 인증하는 POST 는 같은 출처의 `Origin` 헤더가 있어야 하고, 모든 `/api/*` 응답은 `no-store` 다. | [`middleware/index.ts`](web/src/server/middleware/index.ts), [`LoginGuard.ts`](web/src/durable-objects/LoginGuard.ts), [`services/auth.ts`](web/src/server/services/auth.ts) · Workers 런타임에서 도는 [`api.test.ts`](web/test/api.test.ts) |
| **일부만 실패해도 올라간 데이터가 어긋나면 안 된다.** 단톡방 이미지와 그에 맞는 데이터를 결과적 일관성(eventual consistency)만 보장하는 KV 에 두 번에 나눠 올린다. | 캡처 이미지 → 묶음 순서로 올리므로, 묶음이 보이면 그에 맞는 이미지도 이미 올라가 있다. 캡처가 실패하면 묶음을 올리지 않고, 다시 올리는 명령어를 그대로 알려준다. 그 달을 공유할 수 있는지는 서버가 KST 기준으로 정한다 (Worker 는 UTC 로 돈다). 새 묶음이 올라와도 직전 달을 다시 보낼 수 있게 직전 달 요약과 캡처를 따로 보관한다. 이미지는 헤드리스 Edge(Playwright)가 웹과 같은 React 컴포넌트를 그려서 찍는다. | [`shareState.ts`](web/src/server/services/shareState.ts), [`time.ts`](web/src/shared/time.ts), [`pc_capture.py`](SageLedger/pc_capture.py) · `test_capture_failure_uploads_nothing_but_keeps_saved_ledger` |

## 주요 기능

- **매달 반영** (`sage.py apply <그룹>`): 암호가 걸린 거래내역을 풀어 읽고, 입금을 회원과 맞추고, 회비를 나눕니다. 누구 돈인지 모르는 입금, 회비가 아닌 입금(메모 'X'), 분류 규칙에 없는 지출은 그 자리에서 묻고, 답한 분류는 그룹 규칙으로 기억합니다. 미리보기를 보여주고, 잔액이 맞지 않으면 멈춥니다.
- **되돌리기와 이력**: 스냅샷으로 마지막 저장을 되돌립니다. 되돌린 반영은 같은 파일로 다시 반영할 수 있습니다.
- **그룹·회원 관리**: 가입월·탈퇴월, 상태 변경(적용 시작월부터만 회비가 바뀜), 이름 변경, 아바타, 비밀번호 변경을 지원합니다.
- **회원용 웹**: 잔액·미납 요약, 월 × 회원 입금 표, 입출금 내역(한 달·한 해·전체 기간), 원하는 기간의 통계(요약 카드 + 차트 8개), 회칙 페이지(DOMPurify 로 위험한 HTML 을 걸러낸 마크다운)를 보여주고, 엑셀 파일을 브라우저에서 바로 만들어 내려받게 합니다.
- **월말 정산**: 관리자 대시보드에서 서버가 정한 공유 상태를 봅니다. `sage.py share --all` 은 PC 카톡(pywinauto)으로 모임마다 캡처와 요약 문구를 보내고, 그 달을 보낸 것으로 표시합니다.

## 구조

```mermaid
flowchart LR
  subgraph PC["관리자 PC (Windows, Python)"]
    X[카카오뱅크 거래내역 .xlsx] --> A[sage.py apply]
    A --> L[("그룹별 ledger.json<br/>+ history 스냅샷")]
    L --> B[build_bundle + JSON Schema 검증]
    B --> C[Playwright·Edge 로 /capture 캡처]
    C --> U[pc_api 업로드: 캡처 → 묶음]
    S[sage.py share] --> K[PC 카카오톡]
  end
  subgraph CF["Cloudflare"]
    W[Worker · Hono /api/*] --> KV[(KV: 묶음, 캡처,<br/>비밀번호 해시, 공유 상태)]
    W --> DO[Durable Object: LoginGuard]
    SA[정적 자산 · React SPA]
  end
  U -- 업로드 토큰 --> W
  S -- 업로드 토큰 --> W
  M[회원·관리자 브라우저] -- 서명된 쿠키 --> W
  M --> SA
```

원본은 PC 의 `ledger.json` 이고, KV 에는 사본만 있습니다. 그룹마다 묶음 하나를 한 번에 덮어쓰므로, 새 장부와 옛 통계가 섞여 보이는 순간이 없습니다. 회원은 웹에서 데이터를 바꿀 수 없고, 웹에서 바뀌는 값은 관리자의 공유 완료 표시 하나뿐입니다. PC 는 KV 에 직접 접근하지 않고 관리자 API 만 씁니다. 주요 선택과 그 대가는 명세에 적어 두었습니다. 웹이 읽기 전용이라 D1 은 쓰지 않았고, 데이터를 쓰는 곳이 PC 하나뿐이라 KV 반영 지연을 받아들였으며, 그룹 비밀번호 최소 6자는 알고 감수한 위험입니다 ([명세 2.4~2.5, 5장](docs/spec.md)). `web/` 의 계층(`routes → services → storage`, 양쪽이 같이 쓰는 `shared/`)은 [`web-conventions`](.claude/skills/web-conventions/SKILL.md) 에 정리되어 있습니다.

## AI 에이전트 활용 개발

커밋 대부분(작성 시점 136개 중 121개)을 Claude Code 와 함께 작성했습니다. 이 프로젝트에서 에이전트의 주요 위험은 실제 회원·금융 데이터가 git 에 들어가는 것, Python 과 TypeScript 규격이 어긋나는 것, 장부 계산이 아무도 모르게 바뀌는 것, 디자인에 없는 화면을 지어내는 것입니다. 작업 순서는 명세 먼저([`docs/spec.md`](docs/spec.md), 결정마다 날짜 기록), 다음 디자인 시안([`design/mockup`](design/mockup/)), 그다음 브랜치에서 구현 → 검토 → `develop` → `main` 입니다.

| 위험 | 통제 | 강제 수준 | 근거 |
|---|---|---|---|
| 실제 이름·장부·비밀값 커밋 | pre-commit 훅: 데이터 경로를 막고, 로컬 설정에서 읽은 회원 이름과 `.env` 값이 스테이징된 내용에 있는지 검사한 뒤 Ruff·pytest 실행. `web/`·`contracts/` 가 스테이징되면 `npm run check` 도 실행 | 로컬 **강제 게이트**. 클론마다 켜야 하고(`core.hooksPath`), `--no-verify` 는 지침으로만 금지 | [`.githooks/pre-commit`](.githooks/pre-commit), [`check_private.py`](scripts/check_private.py) |
| Python·TS 규격 불일치 | `contract-change` 절차 + 양쪽 규격 테스트 | 지침 + 자동 검사 | [스킬](.claude/skills/contract-change/SKILL.md), 위 테스트 |
| 계산 변경으로 실제 결과가 달라짐 | `ledger-regression`: 실제 데이터를 임시 폴더에서 옛 엑셀 경로와 새 JSON 경로로 각각 돌려 칸·행·잔액 비교 | 지침 + 수동 (로컬 전용, CI 에서는 돌리지 않음) | [스킬](.claude/skills/ledger-regression/SKILL.md), [`regress_excel.py`](scripts/regress_excel.py) |
| 검토 없는 보안·계산 변경 | 커밋 전 읽기 전용 `reviewer` 서브에이전트가 체크리스트(다른 그룹 차단, 쿠키, 장부 계산, 규격, 개인정보)로 검토 | 지침 (관례로 실행). 지적 일부는 테스트가 됨 (`직전 달 경계 (reviewer 지적)`) | [`reviewer.md`](.claude/agents/reviewer.md), [`api.test.ts`](web/test/api.test.ts) |
| 디자인에 없는 상태·문구를 지어냄 | 시안에 없는 상태는 구현 전에 디자이너에게 돌려보냄 | 지침 + 사람 승인 | [`CLAUDE.md`](CLAUDE.md), [`design/states.md`](design/states.md) |
| 깨진 배포 | `main` 에 push 하면 GitHub Actions 가 `npm run check` 를 통과한 뒤에만 `wrangler deploy` 실행 | 그 워크플로에서만 게이트. 지금은 결제 문제로 Actions 가 막혀, 같은 검사를 거쳐 로컬에서 배포 | [`deploy-web.yml`](.github/workflows/deploy-web.yml), [배포 스킬](.claude/skills/deploy/SKILL.md) |

한계: 모든 게이트는 개발자 PC 에서만 실행됩니다. 브랜치나 PR 에서 도는 CI 는 없고, reviewer 검토나 실제 데이터 회귀를 정말 돌렸는지 강제하는 장치도 없습니다.

## 테스트와 검증

| 단계 | 검증하는 것 | 명령 |
|---|---|---|
| Python 단위 테스트 (가짜 데이터만) | 회비 나누기, 적용 시작월이 있는 상태 변경, 가입·탈퇴, 미납 판정, 중복 반영 방지, 월말 요약·통계, 묶음에 PC 전용 값이 빠지는지, 명령어 흐름(잔액 불일치 시 중단, 되돌리기, 캡처 → 묶음 순서, 공유 건너뛰기) | `uv run pytest` |
| 웹 (`@cloudflare/vitest-plugin` 으로 Workers 런타임에서 Vitest) | 401·403 경계, 쿠키 변조·만료, 비밀번호 변경 시 세션 무효, 로그인 차단의 동시 요청·IPv6 /64, Origin 확인, KST 월 경계의 공유 상태 전이, 화면 쪽 표시 로직 | `cd web && npm run check` (tsc + ESLint + Vitest) |
| 규격 | 공용 예시 묶음이 JSON Schema(Python)와 TS 타입(`tsc`)을 모두 통과 | 위에 포함 |
| 화면 검수 (로컬 개발 서버) | 7개 폭에서 가로 넘침 없음, 44px 터치 영역, axe-core WCAG 2.2 A·AA, 4.5:1 대비, 포커스 표시, 화면 값 = 묶음 값 | `cd web && npm run qa` (Playwright + 설치된 Edge) |
| 실제 데이터 회귀 (비공개, 로컬 전용) | 엑셀 시절 결과 = JSON 경로 결과 | `ledger-regression` 스킬 |

명세에는 실현 가능성 검증(spike) 때 실제 데이터 13개 케이스에서 JSON 계산이 엑셀 결과와 완전히 일치했다고 기록되어 있습니다 ([명세 8장](docs/spec.md), [`spike/v5-json`](spike/v5-json/)). 그 데이터는 비공개라 이 저장소만으로는 다시 확인할 수 없습니다. 웹은 계산하지 않으므로 계산 규칙은 Python 에서만 테스트합니다 (명세 7.5).

## 시작하기

Python 3.11 과 [uv](https://docs.astral.sh/uv/), Node.js(CI 는 24)가 필요합니다. 테스트와 로컬 웹은 가짜 데이터만 씁니다.

```bash
git config core.hooksPath .githooks    # 커밋 훅(게이트) 켜기
uv sync && uv run pytest && uv run ruff check .

cd web && npm install && npm run check
npm run dev:secrets                    # 개발용 값으로 로컬 .dev.vars 생성
npm run dev                            # Vite + Worker, http://localhost:5173
npm run dev:seed                       # 다른 터미널에서: 가짜 그룹 업로드 (web/scripts/dev-constants.mjs)
```

실제 반영 흐름(`uv run python sage.py --help`)에는 Windows, 암호가 걸린 카카오뱅크 거래내역, 로그인된 PC 카카오톡, Microsoft Edge, 로컬 전용 `config/groups.yml`·`.env` 가 필요합니다 ([`.env.example`](.env.example), [`groups.example.yml`](config/groups.example.yml) 참고). 모두 저장소에는 없습니다.

## 한계와 계획

- **관리자 PC 한 대, Windows 전용:** 원본은 관리자 PC 한 대에만 있습니다. 단톡방 자동 전송은 카카오톡 창을 조작하는 방식이라 실제로 전송됐는지 확인하지 못합니다.
- **결과적 일관성:** 비밀번호를 바꾼 뒤 최대 60초 동안은 옛 비밀번호가 통할 수 있습니다 (KV 반영 지연). 드물게 지역 간 반영 지연으로 캡처와 묶음이 어긋날 수 있는데, 이 경우도 명세에 적고 감수했습니다 (명세 4.4).
- **운영에서 아직 확인하지 않은 것** (명세 8장): PBKDF2(2만 회)와 관리자 대시보드가 무료 플랜 CPU 10ms 안에 드는지, 무료 플랜에서 Durable Object 를 쓸 수 있는지, `CF-Connecting-IP` 동작.
- **엑셀 시절 코드:** 아직 남아 있고 Ruff 검사 대상에서 빠져 있습니다. 다음 계획은 이전을 마치고 이 코드를 지운 뒤, 회귀 검사 스킬을 직전 JSON 결과와 비교하는 방식으로 바꾸는 것입니다 (명세 10장).

## 라이선스

라이선스 파일이 없습니다. 비공개 저장소이며 모든 권리를 보유합니다.
