# SageLedger 디자인 작업 영역

웹 화면(spec 6장 S1~S9)의 디자인 기준을 두는 곳이에요. 서비스 코드(`SageLedger/`, `app.py`, 이후 `web/`)와 분리되어 있고, 여기 있는 것은 서비스 동작에 영향을 주지 않아요.

## 기준 (Source of Truth)

| 무엇 | 어디 | 상태 |
|---|---|---|
| 디자인 기초 (방향, 색, 글꼴, 로고, 토큰 초안) | `design/foundations/` | Phase 1 — A·B 두 방향 초안 |
| 동작하는 시안 (React + TypeScript + Tailwind) | `design/mockup/` | S1~S9 확정안 + 기초·컴포넌트 페이지 ([실행 방법](mockup/README.md)) |
| 비교용 캔버스 | Claude Design 캔버스 (탐색·비교 전용, 기준 아님) | 첫 페이지 "최종 (Phase 5)" 이 최신. 그 뒤 S3 수정은 "4단계 상태" 페이지 32~35번 (`design/mockup` 에 반영됨, 2026-11-30) |
| 마피아 게임 캐릭터 그림 | `design/mafia/characters/` | 21개, 배경 없는 SVG와 `silhouette/` 실루엣. 출처는 Claude Design 캔버스 "SD 신수 캐릭터 도감" 버전 2 (2026-12-15). ID와 이름은 [GAME_SPEC](../docs/autoloop/specs/GAME_SPEC.md) 2장 |

최종 기준은 `design/mockup/` 의 React 컴포넌트와 디자인 토큰이에요. 캔버스는 A·B를 나란히 보는 용도로만 써요.

## 정한 것

- 세션에 걸려 있던 사내 디자인 시스템(EchoQuant, 다크·블루·영문 UI)은 쓰지 않아요. 의뢰서 기준으로 새로 정의해요.
- 두 방향(A 친근 / B 전문가)은 **토큰 이름이 같고 값만 달라요.** 그래서 Phase 2 시안은 컴포넌트 하나에 토큰만 바꿔 A·B를 전환할 수 있어요.
- 업로드 묶음 규격(`develop` 의 `contracts/`)은 디자인 작업에서 고치지 않아요. 바꿀 게 생기면 요청으로 남겨요. 기준 spec 은 `develop` 의 `docs/spec.md`.
- 레포 현황: 지금은 Python(uv, openpyxl)만 있고 `web/` 은 아직 없어요. 시안의 기술 스택은 spec 7.1(React + TS + Vite + Tailwind + Recharts)을 그대로 따라요.

## 단계

| Phase | 내용 | 상태 |
|---|---|---|
| 1 | 디자인 기초 A·B | 완료 (2차 색 규칙 반영) |
| 2 | S3 → S2 → S9 (A·B, 390·1440) | 완료 → **확정안 결정** ([결과 보고](phase2-report.md), [확정안](foundations/00-directions.md)) |
| — | **A·B 선택 / 섞기 결정** | 사용자 |
| 3 | 기초·컴포넌트 페이지 (상황별 색 견본, 모든 상태) | 완료 ([보고](phase3-report.md)) |
| 4 | 나머지 화면 — ① S1·S4·S6 → ② S5 통계 → ③ S7·S8·아이콘 | ①·② 확인 완료, ③ 완료 ([보고](phase4-report.md)) |
| 5 | 디자인 QA | 완료 ([보고](phase5-report.md)) |

## 문서

- [00 방향 해석](foundations/00-directions.md)
- [01 색 — 팔레트와 상황별 색 지정표](foundations/01-color.md)
- [02 글꼴과 크기 단계](foundations/02-typography.md)
- [03 로고](foundations/03-logo.md)
- [04 디자인 토큰 초안](foundations/04-tokens.md)
- [Phase 2 결과 보고](phase2-report.md)
- [Phase 3 결과 보고](phase3-report.md)
- [Phase 4 결과 보고](phase4-report.md)
- [Phase 5 결과 보고 — 디자인 QA](phase5-report.md)
- [서비스 상태 12가지 — 4단계 구현용 (모양·문구·서버 응답·시안 주소)](states.md) — S3 수정(누르면 내 이름·말풍선은 미납만·회원별 보기 기호)도 여기에
