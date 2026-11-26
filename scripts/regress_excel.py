"""실제 데이터 회귀 검사: 엑셀 시절 계산 결과 == JSON 계산 결과 (로컬 전용, 웹 전환 전까지 사용).

케이스마다 같은 장부·거래내역으로
  엑셀 경로: SageLedger.planner.build_plan 을 그대로 돌려 계획한 셀을 openpyxl 사본에 적용 → JSON 으로 변환
  JSON 경로: 엑셀 장부 → JSON 변환 → apply_transactions
를 만들어 개인 입금 칸·입출금 행·잔액을 비교한다.

실제 데이터는 workdir(세션 임시 폴더)에만 둔다. 출력에는 이름·금액을 찍지 않는다 (개수·일치 여부만).
상세 차이는 workdir/out-regress/<case>.json 에 남는다 (실제 데이터이므로 확인 후 지운다).

    uv run python scripts/regress_excel.py --workdir <dir> [--cases <dir>/cases.json]

workdir 에는 config/ 의 groups.yml·sheet_mapping.yml·category_rules.yml, .env, 입력 파일이 있어야 한다.
cases.json: [{"id": "fit-1030", "group": "fit", "before": "<장부.xlsx>", "kakao": "<거래내역.xlsx>"}, ...]
없으면 그룹마다 groups.yml 의 최신 장부·거래내역으로 케이스 하나씩 만든다.

엑셀 경로(커밋된 planner.py)에는 캐시백 규칙이 없다. 그래서 JSON 쪽 캐시백 행은 빼고, 순번은 비교하지 않으며,
잔액은 "JSON 잔액 == 은행 잔액" 과 "엑셀 잔액 + 캐시백 합 == JSON 잔액" 으로 확인한다.
"""
from __future__ import annotations

import argparse
import builtins
import contextlib
import copy
import dataclasses
import io
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from openpyxl import load_workbook  # noqa: E402

from SageLedger.config import DEFAULT_DUES, load_group  # noqa: E402
from SageLedger.config_loader import load_yaml  # noqa: E402
from SageLedger.decryptor import ensure_readable_excel  # noqa: E402
from SageLedger.kakao_parser import parse_kakaobank_transactions  # noqa: E402
from SageLedger.ledger import ledger_balance  # noqa: E402
from SageLedger.ledger_compute import apply_transactions  # noqa: E402
from SageLedger.ledger_convert import convert  # noqa: E402
from SageLedger.planner import _numeric, build_plan  # noqa: E402

_IF_RE = re.compile(r'^=IF\(([A-Z]+)(\d+)="수입",([A-Z]+)(\d+)\+([A-Z]+)(\d+),[A-Z]+\d+-[A-Z]+\d+\)$')
ENTRY_FIELDS = ("date", "date_raw", "kind", "category", "detail", "amount", "amount_raw", "balance_fixed")


def excel_path(group, txs, mapping, rules, out_xlsx: Path):
    """엑셀 시절 계산을 그대로 돌리고 계획한 셀을 사본에 쓴다 (Excel 프로그램은 띄우지 않음)."""
    buf = io.StringIO()
    orig_input = builtins.input
    builtins.input = lambda *_a, **_k: ""  # 메모 X 질문: 빈칸 (= 검토로 남김)
    try:
        with contextlib.redirect_stdout(buf):  # planner 가 회원 이름을 출력하므로 숨긴다
            plan = build_plan(group, txs, mapping, rules)
    finally:
        builtins.input = orig_input

    readable = ensure_readable_excel(group.ledger_path, password=group.read_pw,
                                     suffix=group.ledger_path.suffix)
    wb = load_workbook(readable, data_only=False)
    values = load_workbook(readable, data_only=True)
    for ri in plan.row_inserts:
        wb[ri.sheet].insert_rows(ri.at_row, ri.count)
    for fc in plan.formats:
        ws = wb[fc.sheet]
        last_col = ws.max_column if fc.whole_row else fc.col_end
        for c in range(1 if fc.whole_row else fc.col_start, last_col + 1):
            ws.cell(fc.dst_row, c)._style = copy.copy(ws.cell(fc.src_row, c)._style)
    for cw in plan.cells:
        wb[cw.sheet].cell(cw.row, cw.col).value = cw.value
    out_xlsx.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_xlsx)

    balance = None  # 합계 수식 사슬을 엑셀처럼 다시 계산
    if plan.transaction_sheet and plan.last_transaction_row and plan.balance_col:
        ws, wv, memo = wb[plan.transaction_sheet], values[plan.transaction_sheet], {}

        def w(r: int) -> int:
            if r not in memo:
                f = ws.cell(r, plan.balance_col).value
                m = _IF_RE.match(f) if isinstance(f, str) else None
                if m:
                    amt = _numeric(ws[f"{m.group(5)}{m.group(6)}"].value) or 0
                    prev = w(int(m.group(4)))
                    memo[r] = prev + amt if ws[f"{m.group(1)}{m.group(2)}"].value == "수입" else prev - amt
                else:
                    memo[r] = int(round(wv.cell(r, plan.balance_col).value))
            return memo[r]
        balance = w(plan.last_transaction_row)
    return plan, balance


def by_name(ledger: dict) -> dict:
    names = {m["id"]: m["name"] for m in ledger["members"]}
    return {names[mid]: slots for mid, slots in ledger["dues"]["deposits"].items()}


def compare_deposits(a: dict, b: dict) -> tuple[int, int, list]:
    da, db = by_name(a), by_name(b)
    diffs, total = [], 0
    for name in sorted({*da, *db}):
        sa, sb = da.get(name, {}), db.get(name, {})
        for ym in sorted({*sa, *sb}):
            total += 1
            if sa.get(ym) != sb.get(ym):
                diffs.append({"member": name, "ym": ym, "excel": sa.get(ym), "json": sb.get(ym)})
    return total - len(diffs), total, diffs


def compare_entries(a: list, b: list) -> tuple[int, int, list]:
    diffs = []
    for i in range(max(len(a), len(b))):
        x, y = (a[i] if i < len(a) else None), (b[i] if i < len(b) else None)
        bad = ["<missing>"] if x is None or y is None else [f for f in ENTRY_FIELDS if x.get(f) != y.get(f)]
        if bad:
            diffs.append({"row": i, "fields": bad, "excel": x, "json": y})
    total = max(len(a), len(b))
    return total - len(diffs), total, diffs


def roster_and_tiers(groups_yml: Path, group: str) -> tuple[list[dict], dict]:
    data = load_yaml(groups_yml)
    tiers = {**DEFAULT_DUES, **(data.get("dues") or {})}
    roster = [{"name": str(m["name"]).strip(), "status": str(m.get("status", "취직")).strip()}
              for m in data["groups"][group]["members"]]
    return roster, tiers


def run_case(case: dict, wd: Path, mapping: dict, rules: dict) -> dict:
    g = case["group"]
    base = load_group(g, groups_path=wd / "config/groups.yml", env_path=wd / ".env")
    group = dataclasses.replace(base, ledger_path=wd / case["before"], kakao_path=wd / case["kakao"])
    roster, tiers = roster_and_tiers(wd / "config/groups.yml", g)
    txs = parse_kakaobank_transactions(group.kakao_path, password=group.kakao_pw)

    out = wd / "out-regress"
    plan, excel_balance = excel_path(group, txs, mapping, rules, out / f"{case['id']}.xlsx")
    excel_json, _ = convert(g, out / f"{case['id']}.xlsx", None, mapping, roster, tiers)

    before, check = convert(g, group.ledger_path, group.read_pw, mapping, roster, tiers)
    after, res = apply_transactions(before, txs, rules, source_file=group.kakao_path.name)

    kept = len(before["cashbook"]["entries"])  # 기존 행은 그대로, 새 행 중 캐시백만 뺀다
    new_rows = after["cashbook"]["entries"][kept:]
    json_entries = after["cashbook"]["entries"][:kept] + [
        e for e in new_rows if e.get("category") != "캐시백"]
    cashback = sum(e["amount"] for e in new_rows if e.get("category") == "캐시백")
    dep = compare_deposits(excel_json, after)
    ent = compare_entries(excel_json["cashbook"]["entries"], json_entries)
    review_keys = lambda rs: sorted((r["when"] or "", r["name"], r["amount"]) for r in rs)  # noqa: E731
    excel_reviews = [{"when": r.when.strftime("%Y-%m-%d %H:%M") if r.when else None, "name": r.name,
                      "amount": r.amount} for r in plan.reviews]

    r = {
        "id": case["id"],
        "convert_balance_rows_mismatched": check["balance_rows_mismatched"],
        "deposits": f"{dep[0]}/{dep[1]}",
        "entries": f"{ent[0]}/{ent[1]}",
        "reviews_same": review_keys(excel_reviews) == review_keys(res.reviews),
        "months_same": excel_json["dues"]["months"] == after["dues"]["months"],
        "json_balance_eq_bank": res.balance_ok,
        "excel_plus_cashback_eq_json": (excel_balance or 0) + cashback == ledger_balance(after),
        "new_cashback_rows": sum(1 for e in new_rows if e.get("category") == "캐시백"),
    }
    r["member_columns_eq_labels"] = check["member_columns"] == check["deposit_label_columns"]
    r["PASS"] = (dep[0] == dep[1] and ent[0] == ent[1] and r["months_same"] and r["reviews_same"]
                 and r["excel_plus_cashback_eq_json"] and r["convert_balance_rows_mismatched"] == 0
                 and r["member_columns_eq_labels"])
    detail = {"deposits": dep[2], "entries": ent[2],
              "reviews": {"excel": excel_reviews, "json": res.reviews}}
    (out / f"{case['id']}.json").write_text(json.dumps(detail, ensure_ascii=False, indent=1, default=str),
                                            encoding="utf-8")
    return r


def default_cases(wd: Path) -> list[dict]:
    data = load_yaml(wd / "config/groups.yml")
    cases = []
    for g in data.get("groups") or {}:
        try:
            group = load_group(g, groups_path=wd / "config/groups.yml", env_path=wd / ".env")
        except FileNotFoundError:
            continue
        cases.append({"id": g, "group": g, "before": str(group.ledger_path.relative_to(wd)),
                      "kakao": str(group.kakao_path.relative_to(wd))})
    return cases


def main() -> None:
    p = argparse.ArgumentParser(description="엑셀 계산 결과와 JSON 계산 결과 비교 (실제 데이터, 로컬 전용)")
    p.add_argument("--workdir", required=True)
    p.add_argument("--cases", default=None)
    a = p.parse_args()
    wd = Path(a.workdir).resolve()
    os.chdir(wd)  # groups.yml 의 상대 glob 이 workdir 기준으로 풀리도록
    sys.setrecursionlimit(10000)
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    mapping = load_yaml(wd / "config/sheet_mapping.yml")
    rules = load_yaml(wd / "config/category_rules.yml")
    cases = json.loads(Path(a.cases).read_text(encoding="utf-8")) if a.cases else default_cases(wd)
    results = [run_case(c, wd, mapping, rules) for c in cases]
    for r in results:
        print(json.dumps(r, ensure_ascii=False))
    print(f"PASS {sum(r['PASS'] for r in results)}/{len(results)}")
    sys.exit(0 if all(r["PASS"] for r in results) else 1)


if __name__ == "__main__":
    main()
