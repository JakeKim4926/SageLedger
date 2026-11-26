---
name: ledger-regression
description: SageLedger 장부 계산 로직(SageLedger/ledger_compute.py, ledger_convert.py, ledger.py 의 회비·잔액 규칙)을 바꾼 뒤 실제 데이터로 결과가 이전과 같은지 확인하는 절차. 계산 규칙 수정, 거래내역 파서·이름 매칭 수정, 엑셀 → JSON 변환 수정 후 커밋 전에 반드시 이 스킬을 따른다. 실제 회원 데이터를 다루므로 임시 폴더 사용과 정리 규칙이 들어 있다.
---

# 실제 데이터 회귀 검사

단위 테스트(`uv run pytest`)는 규칙별로 가짜 데이터로 확인한다. 이 검사는 **실제 데이터에서 결과가 이전과 같은지 하나만** 본다 (docs/spec.md 7.5). 같은 규칙을 여기서 다시 테스트하지 않는다.

## 언제

- 계산 결과가 바뀔 수 있는 코드를 고쳤을 때만. 화면·문서·테스트만 고쳤으면 하지 않는다.
- 웹 전환(명세 10장 6단계) 전: 엑셀 시절 계산과 비교 (`scripts/regress_excel.py`).
- 웹 전환 후: 엑셀 시절 코드가 지워지면 이 스킬을 "직전 JSON 결과와 비교" 방식으로 고친다.

## 절차

1. **작업 폴더를 세션 임시 폴더에 만든다.** 레포 안에 실제 데이터를 두지 않는다.
   ```
   <임시폴더>/regress/
     config/groups.yml, config/sheet_mapping.yml, config/category_rules.yml   ← 원래 폴더의 것 복사
     .env                                                                    ← 원래 폴더의 것 복사
     input/<그룹>/ ...                                                       ← 장부·거래내역 복사
     cases.json   (선택)
   ```
   `cases.json` 이 없으면 그룹마다 최신 장부·거래내역으로 케이스 하나씩 만든다. 과거 달까지 보려면
   `[{"id": "fit-0930", "group": "fit", "before": "<장부>", "kakao": "<거래내역>"}]` 형식으로 적는다.
2. 실행 (임시 파일도 작업 폴더 안에 생기도록 TMP 지정):
   ```
   TMP=<작업폴더>/tmp TEMP=<작업폴더>/tmp uv run python scripts/regress_excel.py --workdir <작업폴더> [--cases <작업폴더>/cases.json]
   ```
3. 판정: 마지막 줄 `PASS n/n`. 케이스별 `deposits`, `entries` 가 모두 같은 숫자(예: `906/906`)여야 한다.
   - `json_balance_eq_bank: false` 는 메모 'X' 입금처럼 사람이 답해야 하는 항목이 있는 달이면 정상이다 (비대화식으로 돌리므로). 엑셀 경로도 똑같이 어긋났는지(`excel_plus_cashback_eq_json: true`) 확인한다.
   - 실패하면 `<작업폴더>/out-regress/<케이스>.json` 에서 차이를 본다. **사용자에게 보고할 때 이름·금액을 옮겨 적지 않는다** (회원 번호·개수로).
4. **정리**: 끝나면 작업 폴더를 통째로 지운다 (암호가 풀린 사본이 들어 있다).

## 알려진 차이 (실패 아님)

- 커밋된 엑셀 경로(`planner.py`)에는 캐시백 규칙이 없다. 스크립트가 새 캐시백 행을 빼고 비교하고, 잔액은 "엑셀 + 캐시백 = JSON" 으로 확인한다.
- 검토 사유 문구는 비교하지 않는다 (일시·이름·금액만).
