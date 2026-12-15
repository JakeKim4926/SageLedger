# autoloop — 자율 개발 루프 설계

이슈에서 배포까지 개발 루프를 사람 없이 돌리고, 사람의 판단이 필요한 곳에서만 비동기로 묻는 루프를 설계하고 실험하는 문서 모음이다. 루프 자신도 실험으로 고친다. 첫 시범 대상은 장부 사이트에서 들어가는 실시간 마피아 게임이다.

장부 개발에 지금 쓰는 루프([`../loop-design.svg`](../loop-design.svg), 루트 README의 "하네스 및 개발 루프")와는 별개다. 장부 기능의 기준 문서는 계속 [`../spec.md`](../spec.md)다.

![Autoloop Design](autoloop-design.svg)

네 개의 루프와 하나의 원장으로 이뤄진다. 그림은 목표 아키텍처이고, 단계마다 필요한 것만 만든다. 각 루프의 설명은 [01_ARCHITECTURE.md](01_ARCHITECTURE.md), 단계별 범위는 [02_ROADMAP.md](02_ROADMAP.md)에 있다.

## 문서

| 문서 | 내용 | 상태 |
|---|---|---|
| [00_INVARIANTS.md](00_INVARIANTS.md) | 어떤 단계에서도 지킬 최상위 조건 | 확정 |
| [01_ARCHITECTURE.md](01_ARCHITECTURE.md) | 목표 아키텍처와 결정 기록 | 확정 |
| [02_ROADMAP.md](02_ROADMAP.md) | 단계별 범위, 넘어가는 조건, 구성 요소 원장 | 확정 |
| [specs/EVALUATION.md](specs/EVALUATION.md) | 평가 과제, 지표, 채택 기준 | Phase 0 범위 확정. runner 구현 내용은 3.1절 |
| [specs/GAME_SPEC.md](specs/GAME_SPEC.md) | 마피아 게임 명세 v1 (검증 인터페이스 포함). 평가 과제의 지시문으로 그대로 쓴다 | v1 (2026-12-12 확정, 2026-12-15까지 보완). B0 첫 시행 전에 커밋을 적어 고정한다(EVALUATION 2.1) |
| [specs/GAME_SPEC_DECISIONS.md](specs/GAME_SPEC_DECISIONS.md) | GAME_SPEC을 쓰며 사람이 정한 질문과 답. 평가용 저장소에는 넣지 않는다 | v1 |
| [specs/MAFIA_DESIGN_REQUEST.md](specs/MAFIA_DESIGN_REQUEST.md) | 마피아 게임 화면 시안을 Claude Design에 부탁하는 요청문 | 초안. 캐릭터 그림은 받음(`design/mafia/characters/`) |
| specs/CONTRACT_SCHEMA.md · STATE_MACHINE.md · POLICY.md | 계약, 상태 전이, 결정권·위험·예산 | Phase 1 시작 때 작성 |
| specs/SELF_IMPROVEMENT.md | 루프 자기 개선 | Phase 3 시작 때 작성 |
| [notes/](notes/README.md) | 기술 노트(블로그 원고) | 0편 초안 |
| [research/](research/) | 설계 근거가 된 조사 보고서와 분야별 조사 노트 | 참고 |

명세는 그 명세가 필요한 단계를 시작할 때 쓴다. 아직 쓰지 않은 명세의 합의 사항은 [결정 기록](01_ARCHITECTURE.md#결정-기록)에 남겨 두었다.
