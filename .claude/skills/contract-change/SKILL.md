---
name: contract-change
description: SageLedger 의 장부 데이터 규격(그룹 JSON, 업로드 묶음, 통계·요약 형식)을 바꿀 때 따라야 하는 절차. 필드 추가·삭제·이름 변경·자료형 변경, `ledger.json` 구조 변경, `contracts/` 스키마 수정, Python 계산 결과나 웹이 읽는 데이터 모양이 바뀌는 작업이면 반드시 이 스킬을 먼저 확인해라. Python 과 TypeScript 중 한쪽만 고쳐서 규격이 어긋나는 것을 막는다.
---

# 데이터 규격 변경 절차

장부 데이터 규격은 PC(Python)가 만들고 웹(Worker + React)이 읽는다. 한쪽만 바꾸면 업로드가 거부되거나 화면이 깨진다.
기준 문서: `docs/spec.md` 2장(데이터), 7.3(API), 7.4(폴더 구조).

## 바꿔야 하는 곳 (전부)

| # | 위치 | 할 일 |
|---|---|---|
| 1 | `contracts/bundle.schema.json` | 규격 수정. 단일 기준이다 |
| 2 | `docs/spec.md` 2장 | 예시 JSON 과 설명 갱신 (PC 원본 `ledger.json` 구조가 바뀌면 `SageLedger/ledger*.py` 와 `tests/factories.py` 도) |
| 3 | Python (`SageLedger/`) | 생성·변환·계산 코드, 엑셀 → JSON 변환기 |
| 4 | TypeScript (`web/src/`) | 타입(`shared/contract.ts`), Worker 의 `schema_version` 확인, 화면에서 읽는 곳 |
| 5 | 예시 데이터 (fixture) | Python 테스트용과 웹 테스트용 모두. **가짜 데이터만** |
| 6 | `schema_version` | 호환되지 않는 변경이면 올린다 (아래) |

아직 `contracts/` 나 `web/` 이 없으면(웹 전환 초기), 있는 쪽만 고치고 없는 쪽은 `docs/spec.md` 에 반영해 둔다.

## 순서

1. **변경 분류**
   - 호환: 선택 필드 추가 → `schema_version` 그대로
   - 비호환: 필드 삭제·이름 변경·자료형 변경·필수 필드 추가·의미 변경 → `schema_version` +1
2. **스키마 먼저** (`contracts/`) 고치고 예시 데이터를 새 규격에 맞춘다.
3. **Python** 을 고친다. 비호환이면 기존 `data/<그룹>/ledger.json` 을 새 버전으로 옮기는 변환을 같이 만든다 (실제 데이터는 로컬에서만 실행, `history/` 에 스냅샷 남긴 뒤).
4. **TypeScript** 를 고친다. Worker 는 모르는 `schema_version` 업로드를 거부해야 한다.
5. **검증**
   - Python: `uv run pytest` (규격 검증 테스트 포함)
   - 웹: `npm test` (Vitest, Workers 환경)
   - 같은 예시 데이터가 양쪽 검증을 모두 통과하는지
   - 계산 결과가 바뀌는 변경이면 실제 데이터 회귀 검사 (로컬 전용, 결과에 실제 이름을 남기지 않음)
6. **배포 순서**: 비호환 변경은 웹(Worker)을 먼저 배포해 새 버전을 받을 수 있게 한 뒤 PC 에서 업로드한다. 반대로 하면 업로드가 거부된다.
7. 커밋 전에 `reviewer` 에이전트로 3번 항목(데이터 규격)을 검토받는다.

## 하지 말 것

- 스키마를 거치지 않고 Python 이나 TypeScript 에만 필드를 추가하지 않는다.
- 실제 회원 데이터로 fixture 를 만들지 않는다.
- 웹으로 올리는 묶음에 PC 전용 값(`kakao_pw_env`, 비밀번호 관련 값)을 넣지 않는다.
