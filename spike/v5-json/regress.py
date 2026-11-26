"""V5 스파이크 회귀 검사: 현재 엑셀 경로 vs JSON 경로 (실데이터는 workdir 에만 둔다).

케이스마다:
  A) 현재 엑셀 경로 = SageLedger.planner.build_plan (수정 없이 그대로) + 계획 셀을 openpyxl 로 사본에 적용
     (xlwings/Excel 은 띄우지 않는다. 잔액은 새 행의 합계 수식 =IF(..) 을 그대로 풀어 계산)
     -> excel_to_json 으로 읽은 결과  vs  JSON 경로 (excel_to_json(before) -> json 파일 -> compute)
  B) (after 가 있으면) 실제 엑셀이 계산·저장한 과거 산출물  vs  JSON 경로
  C) JSON 경로 결과 -> json_to_excel -> excel_to_json 왕복이 같은지

출력에는 이름/금액을 찍지 않는다 (개수/일치 여부만). 상세 diff 는 workdir/out/<case>/diff.json.

    uv run python spike/v5-json/regress.py --workdir <dir> --cases <dir>/cases.json
cases.json: [{"id": "fit-1030", "group": "fit", "before": "input/fit/..xlsx",
              "kakao": "input/fit/카카오뱅크..xlsx", "after": "prev_outputs/..xlsx"}, ...]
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

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1]))
sys.path.insert(0, str(HERE))

from openpyxl import load_workbook  # noqa: E402

from SageLedger.config import load_group  # noqa: E402
from SageLedger.config_loader import load_yaml  # noqa: E402
from SageLedger.decryptor import ensure_readable_excel  # noqa: E402
from SageLedger.kakao_parser import parse_kakaobank_transactions  # noqa: E402
from SageLedger.planner import _numeric, build_plan  # noqa: E402

import compute as jc  # noqa: E402
import excel_to_json as x2j  # noqa: E402
import json_to_excel as j2x  # noqa: E402

_IF_RE = re.compile(r'^=IF\(([A-Z]+)(\d+)="수입",([A-Z]+)(\d+)\+([A-Z]+)(\d+),[A-Z]+\d+-[A-Z]+\d+\)$')


# ---------------------------------------------------------------- 엑셀 경로 (xlwings 없이)
def excel_path(group, txs, mapping, rules, out_xlsx: Path):
    """build_plan 을 그대로 돌리고 계획의 셀 쓰기를 openpyxl 사본에 적용한다."""
    buf = io.StringIO()
    orig_input = builtins.input
    builtins.input = lambda *_a, **_k: ""  # 메모 X 세부내역 질문: 빈칸 (= 검토로 남김)
    try:
        with contextlib.redirect_stdout(buf):  # planner 가 회원 이름을 출력하므로 숨긴다
            plan = build_plan(group, txs, mapping, rules)
    finally:
        builtins.input = orig_input

    readable = ensure_readable_excel(group.ledger_path, password=group.read_pw,
                                     suffix=group.ledger_path.suffix)
    wb = load_workbook(readable, data_only=False)
    before_vals = load_workbook(readable, data_only=True)
    for ri in plan.row_inserts:  # excel_writer 와 같은 순서: 행 삽입 먼저
        wb[ri.sheet].insert_rows(ri.at_row, ri.count)
    for fc in plan.formats:  # 서식 복사: 표시형식이 날짜인 빈 행에 순번을 쓰면 날짜로 읽히므로 필요
        ws = wb[fc.sheet]
        last_col = ws.max_column if fc.whole_row else fc.col_end
        for c in range(1 if fc.whole_row else fc.col_start, last_col + 1):
            ws.cell(fc.dst_row, c)._style = copy.copy(ws.cell(fc.src_row, c)._style)
    for cw in plan.cells:
        wb[cw.sheet].cell(cw.row, cw.col).value = cw.value
    out_xlsx.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out_xlsx)

    # 잔액: 기존 행은 엑셀 캐시값, 새 행은 합계 수식을 그대로 평가 (엑셀 재계산 흉내).
    ledger_balance = None
    if plan.transaction_sheet and plan.last_transaction_row and plan.balance_col:
        ws, wv = wb[plan.transaction_sheet], before_vals[plan.transaction_sheet]
        memo: dict[int, int] = {}

        def W(r: int) -> int:
            if r in memo:
                return memo[r]
            f = ws.cell(r, plan.balance_col).value
            m = _IF_RE.match(f) if isinstance(f, str) else None
            if m:  # 엑셀처럼 수식 사슬 전체를 다시 계산
                kind = ws[f"{m.group(1)}{m.group(2)}"].value
                amt = _numeric(ws[f"{m.group(5)}{m.group(6)}"].value) or 0
                prev = W(int(m.group(4)))
                memo[r] = prev + amt if kind == "수입" else prev - amt
            else:
                memo[r] = int(round(wv.cell(r, plan.balance_col).value))
            return memo[r]

        ledger_balance = W(plan.last_transaction_row)
    return plan, ledger_balance


# ---------------------------------------------------------------- 비교
def cmp_deposits(a: dict, b: dict):
    diffs, total = [], 0
    names = list(dict.fromkeys([*a["dues"]["deposits"], *b["dues"]["deposits"]]))
    for mi, n in enumerate(names):
        sa, sb = a["dues"]["deposits"].get(n), b["dues"]["deposits"].get(n)
        if sa is None or sb is None:
            diffs.append({"member_idx": mi, "issue": "member column missing on one side"})
            total += len(sa or sb)
            continue
        for ym in sorted({*sa, *sb}):
            total += 1
            if sa.get(ym) != sb.get(ym):
                diffs.append({"member_idx": mi, "member": n, "ym": ym, "a": sa.get(ym), "b": sb.get(ym)})
    return total - len(diffs), total, diffs


ENTRY_FIELDS = ("seq", "date", "date_raw", "kind", "category", "detail", "amount", "amount_raw",
                "balance_fixed")


def cmp_entries(a: dict, b: dict):
    ea, eb = a["cashbook"]["entries"], b["cashbook"]["entries"]
    diffs = []
    for i in range(max(len(ea), len(eb))):
        x = ea[i] if i < len(ea) else None
        y = eb[i] if i < len(eb) else None
        if x is None or y is None:
            diffs.append({"row": i, "fields": ["<missing>"], "a": x, "b": y})
            continue
        bad = [f for f in ENTRY_FIELDS if x.get(f) != y.get(f)]
        if bad:
            diffs.append({"row": i, "fields": bad, "a": x, "b": y})
    total = max(len(ea), len(eb))
    return total - len(diffs), total, diffs


def cmp_reviews(ra: list, rb: list):
    key = lambda r: (r["when"], r["name"], r["amount"], r["reason"])  # noqa: E731
    la, lb = [key(r) for r in ra], [key(r) for r in rb]
    same = sum(1 for x, y in zip(la, lb) if x == y)
    return same, max(len(la), len(lb)), [] if la == lb else [{"a": la, "b": lb}]


def plan_reviews(plan) -> list[dict]:
    return [{"when": r.when.strftime("%Y-%m-%d %H:%M") if r.when else None, "name": r.name,
             "amount": r.amount, "reason": r.reason} for r in plan.reviews]


def fmt(t) -> str:
    return f"{t[0]}/{t[1]}"


def dump(path: Path, obj) -> dict:
    """JSON 파일로 쓰고 다시 읽는다 (JSON 이 원본이라는 가정을 그대로 검증)."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1), encoding="utf-8")
    return json.loads(path.read_text(encoding="utf-8"))


# ---------------------------------------------------------------- 실행
def run_case(case: dict, wd: Path, mapping, rules) -> dict:
    out = wd / "out" / case["id"]
    g = case["group"]
    base = load_group(g, groups_path=wd / "config/groups.yml", env_path=wd / ".env")
    group = dataclasses.replace(base, ledger_path=wd / case["before"], kakao_path=wd / case["kakao"])
    members_cfg, dues = x2j.read_members_config(g, wd / "config/groups.yml")
    txs = parse_kakaobank_transactions(group.kakao_path, password=group.kakao_pw)

    # A-1) 엑셀 경로
    plan, excel_balance = excel_path(group, txs, mapping, rules, out / "excel_path.xlsx")
    excel_json, _ = x2j.convert(g, out / "excel_path.xlsx", None, mapping, members_cfg, dues)
    excel_json["reviews"] = plan_reviews(plan)

    # A-2) JSON 경로: 엑셀 -> JSON 파일 -> compute -> JSON 파일
    before_json, integ = x2j.convert(g, group.ledger_path, group.read_pw, mapping, members_cfg, dues)
    before_json = dump(out / "before.json", before_json)
    after_json, res = jc.compute(before_json, txs, rules, source_file=group.kakao_path.name)
    after_json = dump(out / "after.json", after_json)

    r = {"id": case["id"], "tx_count": len(txs),
         "convert_integrity": {k: v for k, v in integ.items() if k != "excel_cached_last_balance"},
         "before_balance_recomputed_eq_excel": jc.ledger_balance(before_json) == integ["excel_cached_last_balance"]}
    dep, ent, rev = (cmp_deposits(excel_json, after_json), cmp_entries(excel_json, after_json),
                     cmp_reviews(excel_json["reviews"], res["reviews"]))
    r["A"] = {
        "deposits": fmt(dep), "entries": fmt(ent), "reviews": fmt(rev),
        "months_eq": excel_json["dues"]["months"] == after_json["dues"]["months"],
        "written_eq": (plan.personal_written, plan.transaction_written)
                      == (res["personal_written"], res["transaction_written"]),
        "written": [res["personal_written"], res["transaction_written"]],
        "row_inserts": len(plan.row_inserts),
        "balance_excel_eq_json": excel_balance == res["ledger_balance"],
        "balance_json_eq_bank": res["ledger_balance"] == res["bank_balance"],
        "notes": [len(plan.notes), len(res["notes"])],
    }
    r["A"]["PASS"] = (dep[0] == dep[1] and ent[0] == ent[1] and rev[0] == rev[1]
                      and r["A"]["months_eq"] and r["A"]["written_eq"]
                      and r["A"]["balance_excel_eq_json"])
    diff = {"A": {"deposits": dep[2], "entries": ent[2], "reviews": rev[2]}}

    # B) 실제 엑셀 산출물과 비교
    if case.get("after"):
        real, rinteg = x2j.convert(g, wd / case["after"], group.read_pw, mapping, members_cfg, dues)
        dep, ent, rev = (cmp_deposits(real, after_json), cmp_entries(real, after_json),
                         cmp_reviews(real["reviews"], res["reviews"]))
        r["B"] = {"deposits": fmt(dep), "entries": fmt(ent), "reviews": fmt(rev),
                  "months_eq": real["dues"]["months"] == after_json["dues"]["months"],
                  "balance_real_excel_eq_json": rinteg["excel_cached_last_balance"] == res["ledger_balance"],
                  "real_excel_balance_rows_mismatched": rinteg["balance_rows_mismatched"]}
        r["B"]["PASS"] = (dep[0] == dep[1] and ent[0] == ent[1] and rev[0] == rev[1]
                          and r["B"]["months_eq"] and r["B"]["balance_real_excel_eq_json"])
        diff["B"] = {"deposits": dep[2], "entries": ent[2], "reviews": rev[2]}

    # C) JSON -> 엑셀 -> JSON 왕복
    j2x.export(after_json, out / "export.xlsx", mapping)
    back, _ = x2j.convert(g, out / "export.xlsx", None, mapping, members_cfg, dues)
    dep, ent, rev = (cmp_deposits(after_json, back), cmp_entries(after_json, back),
                     cmp_reviews(after_json["reviews"], back["reviews"]))
    r["C_roundtrip_PASS"] = (dep[0] == dep[1] and ent[0] == ent[1] and rev[0] == rev[1]
                             and back["dues"]["months"] == after_json["dues"]["months"]
                             and jc.ledger_balance(back) == jc.ledger_balance(after_json))
    diff["C"] = {"deposits": dep[2], "entries": ent[2], "reviews": rev[2]}

    (out / "diff.json").write_text(json.dumps(diff, ensure_ascii=False, indent=1, default=repr), encoding="utf-8")
    return r


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--workdir", required=True)
    p.add_argument("--cases", required=True)
    p.add_argument("--only", default=None, help="이 id 로 시작하는 케이스만")
    a = p.parse_args()
    wd = Path(a.workdir).resolve()
    os.chdir(wd)  # groups.yml 의 상대 glob 이 workdir 기준으로 풀리도록
    sys.setrecursionlimit(10000)  # 잔액 수식 사슬 평가
    mapping = load_yaml(wd / "config/sheet_mapping.yml")
    rules = load_yaml(wd / "config/category_rules.yml")
    cases = json.loads(Path(a.cases).read_text(encoding="utf-8"))
    results = [run_case(c, wd, mapping, rules) for c in cases
               if not a.only or c["id"].startswith(a.only)]
    for r in results:
        print(json.dumps(r, ensure_ascii=False))
    dump(wd / "out" / "summary.json", results)


if __name__ == "__main__":
    main()
