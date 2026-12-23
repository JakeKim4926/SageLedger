# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.
- Do not write, modify, execute, or create code unless I explicitly approve the coding step first.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## 5. Pattern-Aware Changes

**Follow existing patterns before creating or modifying code. Verify after changes.**

- Before creating anything new, search for an existing pattern.
- Before modifying anything, explain the current pattern.
- Prefer reuse over new structure unless a new pattern is clearly needed.
- After modifying anything, prove it still builds and tests.
- If verification cannot be run, state what should be checked manually.

These guidelines are working if:
- new code follows existing project patterns, and completed changes are backed by build/test verification.
---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

---

# SageLedger 프로젝트 규칙

모임 회비 장부 서비스. **PC(Python)가 계산하고, 웹(Cloudflare)은 보여준다.** 기능·구조·결정사항의 기준은 `docs/spec.md` 다. 명세와 다르게 구현해야 하면 먼저 묻고, 합의되면 명세도 같이 고친다.

## 폴더

| 경로 | 내용 |
|---|---|
| `SageLedger/`, `sage.py` | Python 계산·관리. `sage.py` 가 웹 전환 후 PC 명령어 (`ledger*.py`, `pc_*.py`) |
| `app.py`, `pipeline.py` | 엑셀 시절 명령 (이전 때까지 매달 정리에 사용, 이후 삭제) |
| `web/` | Worker(Hono) + React 화면 (예정) |
| `contracts/` | Python·TypeScript 공용 데이터 규격 (예정) |
| `docs/spec.md` | 기능명세 |
| `spike/` | 실현 가능성 검증 코드 (참고용, 가짜 데이터) |
| `data/`, `input/`, `output/` | **실제 데이터. git 제외, 로컬 전용** |

## 개인정보 (가장 중요)

- 실제 회원 이름, 거래내역, 장부, 비밀번호는 PC 로컬(`data/`, `input/`, `config/groups.yml`, `.env`)에만 둔다. git 에는 절대 넣지 않는다.
- 웹(Cloudflare)에는 화면에 보여줄 최소한만, 비밀번호 뒤에 올린다 (`docs/spec.md` 2.3~2.5).
- 테스트·예시 데이터·스킬·문서·커밋 메시지에는 가짜 데이터만 쓴다 (예: 회원1, 회원2).
- 실제 데이터로 검증할 때는 세션 임시 폴더에서 하고, 끝나면 사본을 지운다.
- 커밋 전에 `.githooks/pre-commit` 이 경로와 내용을 검사한다. 새 체크아웃에서는 한 번 설치한다: `git config core.hooksPath .githooks`. 훅을 건너뛰지 않는다 (`--no-verify` 금지).

## 명령

- Python: `uv sync`, `uv run pytest`, `uv run ruff check .` (Ruff 는 웹 전환 후 새로 쓴 코드만 검사, `pyproject.toml` 의 include)
- PC 명령어: `uv run python sage.py --help` (반영·되돌리기·업로드·그룹·회원 관리)
- 실제 데이터 회귀: `ledger-regression` 스킬 (로컬 전용)
- 웹: `cd web && npm install` (처음 한 번), `npm run check` (tsc + ESLint + Vitest), `npm run dev`

## 작업 규칙

- `web/` 을 만들거나 고칠 때는 `web-conventions` 스킬의 폴더 구조·의존 방향을 따른다.
- **디자인이 시안(`design/mockup`)에 없는 경우(화면 상태·모양·문구 등) Claude 가 정하지 않는다. 반드시 사용자를 통해 Claude Design 에 질문하고**, 시안에 들어온 뒤 구현한다.
- 데이터 규격(그룹 JSON, 업로드 묶음)을 바꿀 때는 `contract-change` 스킬을 따른다.
- 계산 로직을 바꾸면 `ledger-regression` 스킬로 실제 데이터 결과가 기존과 같은지 확인한다.
- 기능 구현이나 규격 변경을 마치면 커밋 전에 `reviewer` 에이전트로 검토받는다.
- 사용자에게 쓰는 모든 글(답변, 도구 호출 사이의 중간 진행 보고, 작업 완료 보고, 승인 요청, 다음 단계 상자의 요약·질문·버튼)은 한국어로 쓴다. 기술 용어와 코드 식별자만 원문을 유지한다. 지시나 앞선 메시지가 영어여도, 대화 요약 뒤에도 그렇다.
