# SageLedger

소모임 회비 장부 서비스입니다. Python 명령어가 은행 거래내역으로 검증된 장부를 만들고, 회원은 Cloudflare Workers 위의 웹에서 비밀번호로 들어와 장부를 봅니다.

![Python 3.11](https://img.shields.io/badge/Python-3.11-3776AB) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6) ![React 19](https://img.shields.io/badge/React-19-61DAFB) ![Hono](https://img.shields.io/badge/Hono-4-E36002) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020)

운영 중인 서비스는 비밀번호로 보호되어 있어 공개 데모는 없습니다. 자세한 내용은 [기능명세](docs/spec.md)에 있습니다.

## 개요

카카오뱅크 모임통장으로 회비를 걷는 모임은 엑셀 장부를 손으로 관리했습니다. 입금마다 누구 돈인지 찾고, 몇 달 치를 한 번에 낸 회비를 나누고, 월말 요약을 단톡방에 올리는 일이었습니다. SageLedger 는 이 과정을 자동화하며, Python 장부 엔진과 명령어, Cloudflare Workers 의 Hono API, React 웹으로 이루어져 있습니다.

## 핵심 엔지니어링

### 멱등 반영과 잔액 정합성 검증
거래내역 파일은 기간이 겹치고 회비는 바뀔 수 있어서, 중복을 칸이 아니라 입금 단위로 판정해 이미 반영한 입금으로 칸을 다시 채우지 않습니다. 반영 후 장부 잔액이 은행 잔액과 다르면 저장도 업로드도 하지 않습니다.
[코드](SageLedger/ledger_compute.py) · [테스트](tests/test_ledger_compute.py) · [잔액 불일치 중단 테스트](tests/test_pc_commands.py)

### 무계정 접근 제어와 IP별 로그인 차단
세션은 그룹의 현재 비밀번호 해시와 묶인 서명 쿠키라서, 비밀번호를 바꾸면 기존 세션이 무효가 됩니다(반영 지연은 [한계](#한계) 참고). IP별 Durable Object 가 비밀번호를 확인하기 전에 시도를 먼저 기록하므로, 같은 IP 에서 동시에 보낸 요청도 차단 한도를 넘지 못합니다.
[미들웨어](web/src/server/middleware/index.ts) · [로그인 차단](web/src/durable-objects/LoginGuard.ts) · [테스트 (Workers 런타임)](web/test/api.test.ts)

### Python·TypeScript 데이터 계약
Python 이 만들고 웹이 읽는 데이터를 JSON Schema 하나로 정의합니다. 같은 예시 데이터를 pytest 가 검증하고 `tsc` 가 타입을 확인하며, Worker 는 모르는 규격 버전을 거부합니다.
[스키마](contracts/bundle.schema.json) · [Python 테스트](tests/test_contract.py) · [TS 테스트](web/test/contract.test.ts)

## 시스템 아키텍처

```mermaid
flowchart LR
  Bank[은행 거래내역] --> CLI[관리자 명령어 · Python]
  CLI <--> Ledger[(로컬 JSON 장부)]
  CLI -- 업로드 토큰 --> API[Worker API · Hono]
  CLI --> Chat[PC 카카오톡]
  API <--> KV[(Cloudflare KV)]
  API --> Guard[로그인 차단 · Durable Object]
  Web[React 웹] -- 서명된 쿠키 --> API
```

- **PC가 계산하고, 웹은 보여준다.** 장부 규칙은 모두 관리자 PC 에서 돌고, Worker 는 그룹마다 미리 계산된 묶음 하나만 내려주므로 키-값 저장소로 충분합니다.
- **웹 화면과 단톡방 이미지를 같은 컴포넌트로 그린다.** 월말 단톡방 이미지는 헤드리스 브라우저가 웹과 같은 React 컴포넌트를 찍은 것이며, 데이터 묶음보다 먼저 업로드합니다.

## 하네스 및 개발 루프

Claude Code 로 개발하며, [`CLAUDE.md`](CLAUDE.md)·스킬·reviewer 에이전트·pre-commit 훅으로 아래 루프를 운영합니다.

```mermaid
flowchart TB
  subgraph RELEASE["④ 통합 · 배포"]
    direction LR
    PRE(합치기 전 검사<br/>reviewer 전체 · CSP):::main --> OKM(합칠 내용 확인):::human
    OKM --> DEV(develop 병합):::main
    DEV --> APR(배포 승인):::human
    APR --> DEPLOY(main 병합<br/>로컬 배포):::main
    DEPLOY --> POST(배포 후 검증<br/>비로그인 확인):::main
    POST --> PHONE(폰 확인):::human
  end
  subgraph VERIFY["③ 검증 · 커밋"]
    direction LR
    REG(실제 데이터 회귀<br/>계산 변경 시):::tool --> REV(reviewer<br/>읽기 전용 검토):::sub
    REV --> HOOK(pre-commit 훅):::gate
    HOOK --> COMMIT(작업 브랜치 커밋):::main
  end
  subgraph IMPL["② 구현 · 테스트 — 영역별"]
    direction LR
    PY(Python 계산 · 명령어):::main --> PYT(pytest · Ruff):::tool
    WEB(웹 화면 · API):::main --> WEBT(npm run check<br/>npm run qa):::tool
    CON(데이터 규격):::main --> CONT(양쪽 규격 테스트):::tool
    PYT -. 실패 .-> PY
    WEBT -. 실패 .-> WEB
    CONT -. 실패 .-> CON
  end
  subgraph START["① 시작 · 계획"]
    direction LR
    REQ(요청):::human --> READ(명세 · 시안 확인<br/>기존 패턴 조사):::main
    READ -- 미정 --> ASK(질문 · Claude Design<br/>시안 요청):::human
    ASK --> READ
    READ -- 정해짐 --> PLAN(계획 승인):::human
  end
  subgraph LEG["범례"]
    direction LR
    L1(사람):::human ~~~ L2(Main):::main ~~~ L3(서브에이전트):::sub ~~~ L4(도구 · 자동):::tool ~~~ L5(강제 게이트):::gate ~~~ L6(실패 복귀):::fail
  end

  LEG ~~~ START
  START --> IMPL
  IMPL -- 통과 --> VERIFY
  VERIFY --> RELEASE
  VERIFY -. 회귀 불일치 · 리뷰 지적 · 커밋 차단 .-> IMPL
  RELEASE -. 검사 실패 · 배포 후 문제 → 롤백 후 수정 .-> IMPL

  classDef human stroke-width:3px
  classDef main stroke-width:1.5px
  classDef sub stroke-width:1.5px,stroke-dasharray:2 3
  classDef tool stroke:#9ca3af,stroke-width:1.5px,stroke-dasharray:6 4
  classDef gate stroke:#ef4444,stroke-width:3px
  classDef fail stroke:#ef4444,stroke-width:1.5px,stroke-dasharray:5 4,color:#ef4444
  linkStyle 12,13,14,28,29 stroke:#ef4444,stroke-width:1.5px
```

굵은 테두리 = 사람, 실선 = Main(Claude Code), 점선 = 서브에이전트(지침으로만 요구), 회색 파선 = 도구·자동 검사(실행 여부는 지침), 빨간 굵은 테두리 = 강제 게이트, 빨간 점선 화살표 = 실패 시 복귀.

| 통제 | 수준 | 근거 |
|---|---|---|
| 개인정보·비밀값 검사, Ruff·pytest, `web/`·`contracts/` 가 스테이징된 커밋만 `npm run check` | 강제 게이트 (로컬, `core.hooksPath` 를 설정한 클론에서만) | [훅](.githooks/pre-commit), [개인정보 검사](scripts/check_private.py) |
| 규격 변경 절차와 양쪽 규격 테스트 | 지침 + 자동 검사 | [절차](.claude/skills/contract-change/SKILL.md) |
| 보안·장부 체크리스트를 가진 읽기 전용 reviewer | 지침 | [reviewer](.claude/agents/reviewer.md) |
| 계산 로직 변경 후 실제 데이터 회귀 검사 | 지침, 로컬 전용 | [스킬](.claude/skills/ledger-regression/SKILL.md) |

강제되는 것은 로컬 pre-commit 훅뿐이며, `--no-verify` 로 건너뛸 수 있습니다(지침으로만 금지). PR 에서 도는 CI 는 없고, reviewer 검토와 회귀 검사를 실제로 했는지는 강제하지 않습니다.

## 테스트와 검증

- **장부 규칙과 명령어 실패 흐름** ([tests/](tests/))
- **API 보안:** 인증, 다른 그룹 차단, 로그인 차단, 공유 시점 ([web/test/](web/test/))
- **데이터 계약:** Python·TypeScript 양쪽
- **화면 품질:** 가로 넘침, 터치 영역, 접근성, 대비 ([검수 스크립트](web/scripts/qa.mjs))

```bash
uv run pytest
cd web
npm run check              # tsc + ESLint + Vitest (Workers 런타임)
npm run qa                 # 개발 서버 실행과 Microsoft Edge 필요
```

## 설치 및 실행

Python 3.11 과 [uv](https://docs.astral.sh/uv/), Node.js 24 가 필요합니다. 테스트와 로컬 웹은 가짜 데이터만 씁니다.

```bash
git config core.hooksPath .githooks
uv sync && uv run pytest

cd web && npm install
npm run dev:secrets        # 로컬 개발용 비밀값 생성
npm run dev                # http://localhost:5173
npm run dev:seed           # 다른 터미널에서: 가짜 그룹 업로드
```

실제 매달 반영(`sage.py`)에는 Windows, PC 카카오톡, Microsoft Edge, 은행 거래내역, 로컬 전용 `.env`·`config/groups.yml` 이 추가로 필요합니다 ([예시](.env.example)).

## 한계

- **관리자 PC 한 대, Windows 전용:** 원본은 관리자 PC 한 대에만 있고, 단톡방 전송은 카카오톡 창을 조작하는 방식이라 실제 전송 여부를 확인하지 못합니다.
- **결과적 일관성:** Cloudflare KV 는 다른 지역에 늦게 반영될 수 있습니다(명세 기준 최대 약 60초). 그동안은 바꾸기 전 비밀번호와 세션이 통할 수 있고, 캡처 → 묶음 업로드 순서도 다른 지역에서 읽히는 순서까지 보장하지는 않습니다.
- **이전 진행 중:** 엑셀 시절 스크립트(`app.py`, `pipeline.py`)가 남아 있고 Ruff 검사 대상이 아닙니다.

## 문서와 라이선스

[기능명세](docs/spec.md) · [디자인](design/README.md) · [에이전트 지침](CLAUDE.md) · [웹 규칙](.claude/skills/web-conventions/SKILL.md)

공개 저장소이지만 라이선스 파일이 없어, 재사용 라이선스를 부여하지 않습니다.
