---
name: deploy
description: SageLedger 웹(Worker + 화면)을 ledger.sageastro.co.kr 에 로컬에서 배포하는 절차와 배포 후 확인 목록. 사용자가 "배포하자", "올려 줘", "운영에 반영" 이라고 하거나, develop 을 main 에 합친 뒤 웹을 실제 주소에 올려야 할 때 반드시 이 스킬을 따른다. GitHub Actions 자동 배포가 돌지 않을 때(결제 문제 등)의 기본 경로다.
---

# 웹 배포 (로컬)

기준: `docs/spec.md` 7.1(배포), 7.5(배포 후 확인), 8장(실제 배포에서 확인할 것).
운영 주소는 하나(`ledger.sageastro.co.kr`)다. **운영에 올라간 것 = `origin/main` 의 한 커밋** 이 되도록 한다.

## 규칙

- **`origin/main` 커밋에서만 배포한다.** develop·작업 브랜치·메인 폴더(커밋 안 된 수정이 있을 수 있음)에서 배포하지 않는다.
- **배포 전에 사용자에게 묻는다.** 배포할 커밋, 지난 배포 이후 바뀐 것(`web/`·`contracts/`), 검사 결과를 보여주고 "배포할까요?" 에 답을 받은 뒤에만 배포한다. 한 번 받은 승인을 다음 배포에 쓰지 않는다.
- **비밀값은 다루지 않는다.** `AUTH_SALT`·`ADMIN_HASH`·`SESSION_KEY`·`UPLOAD_TOKEN_HASH` 는 사용자가 `web/scripts/make-secrets.mjs` + `wrangler secret put` 으로 직접 넣는다. 게임 출입증 키 `GAME_SIGN_KEY` 도 같다 (`web/scripts/make-game-key.mjs`, 게임 회원을 등록하기 전에). 관리자 비밀번호·업로드 토큰 원문을 묻거나 입력하지 않는다.
- 되돌리기(`wrangler rollback`)도 배포다. 같은 방식으로 묻고 한다.

## 절차

1. 최신 main 확인
   ```sh
   git fetch origin
   git log --oneline -5 origin/main
   ```
2. 세션 임시 폴더에 `origin/main` 을 따로 꺼낸다 (detached, 메인 폴더를 건드리지 않음)
   ```sh
   git worktree add --detach <임시 폴더>/deploy-main origin/main
   cd <임시 폴더>/deploy-main/web
   npm ci
   npm run check      # tsc + ESLint + Vitest. 실패하면 멈추고 보고
   # 보안 헤더·CSP 는 develop 에 합치기 전 npm run qa:csp 로 확인했는지 본다 (로컬 KV·개발 서버가 필요해 이 임시 폴더에서는 돌리지 않는다)
   npx wrangler whoami   # Cloudflare 로그인·계정 확인 (안 돼 있으면 사용자에게 wrangler login 을 부탁)
   ```
3. 사용자에게 배포 승인 받기 (커밋, 바뀐 것, 검사 결과, 계정)
4. 배포
   ```sh
   npm run deploy     # vite build → wrangler deploy
   npx wrangler deployments list --name sageledger   # 새 버전이 100% 인지 확인
   ```
5. 임시 폴더 정리: `git worktree remove <임시 폴더>/deploy-main`

## 배포 후 확인

**Claude 가 하는 것 (로그인 없이 볼 수 있는 것만, 운영 주소에 비밀번호를 넣지 않는다)**

| 확인 | 기대 |
|---|---|
| `GET /` | 200, 화면 HTML. 장부 데이터가 들어 있지 않음 |
| `GET /api/groups/<형식에 맞는 아무 ID, 예: nogroup>` (쿠키 없이) | 401, `Cache-Control: no-store` |
| `GET /api/admin/dashboard` (쿠키 없이) | 401 |
| `PUT /api/pc/groups/<형식에 맞는 아무 ID>` (토큰 없이) | 401 |
| 없는 화면 주소 (`/deposits` 등) | 200, 같은 화면 HTML (SPA) |
| `GET /capture` (S9 를 만든 뒤) | 200, 로그인 없이 열림, 데이터 없음 |
| 화면 JS·CSS 파일 | 가짜 데이터(`회원1` 등 fixture 이름)·비밀값 이름이 들어 있지 않음 |
| `GET /` 응답 헤더 | `Content-Security-Policy`(`frame-ancestors 'none'` 포함)·`X-Content-Type-Options: nosniff`·`Referrer-Policy: same-origin` 이 있음 (`web/public/_headers`, spec 5장) |

**사용자에게 부탁하는 것 (spec 7.5)**: 실제 폰에서 로그인 → 장부 조회 → 다른 그룹 주소로 바꿔 403 확인. 관리자 로그인 → 대시보드. 새로 만든 화면은 폰(아이폰·안드로이드)과 PC 에서 한 번씩.

spec 8장 "실제 배포에서 확인할 것" 표에서 "미확인" 인 항목을 같이 알려주고, 확인되면 그 표의 결과 칸을 고친다 (PBKDF2·대시보드 CPU 시간은 `wrangler tail` 로그로 확인).

## 자동 배포와의 관계

`main` push 시 GitHub Actions(`.github/workflows/deploy-web.yml`)도 같은 `npm run deploy` 를 돈다. **그래서 main 에 push 하는 것 자체가 배포다** — Actions 가 막혀 있어도 main push 전에 배포 승인을 받는다 (결제가 풀리는 순간 push 가 곧 배포가 된다). Actions 가 동작하면 이 스킬은 수동 재배포·되돌리기용이다.
