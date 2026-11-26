"""V5 스파이크: 기존 엑셀 장부 -> 장부 JSON (schema.json).

시트 좌표는 config/sheet_mapping.yml 을 그대로 쓴다. 합계/총계/잔액 수식 열은 저장하지 않고,
잔액은 opening_balance + 수입 - 지출 로 다시 계산해 엑셀 캐시값과 대조한다 (integrity).

    uv run python spike/v5-json/excel_to_json.py <group> <ledger.xlsx> <out.json> [--groups ..] [--env ..]
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from openpyxl import load_workbook  # noqa: E402

from SageLedger.config import DEFAULT_DUES  # noqa: E402
from SageLedger.config_loader import load_yaml  # noqa: E402
from SageLedger.decryptor import ensure_readable_excel  # noqa: E402
from SageLedger.excel_writer import REVIEW_SHEET  # noqa: E402
from SageLedger.planner import _MONTH_LABEL_RE, _numeric  # noqa: E402

_BAL_RE = re.compile(r'^=IF\(E(\d+)="수입",W(\d+)\+S(\d+),W(\d+)-S(\d+)\)$')


def _date_fields(v) -> dict:
    """셀 날짜 -> {'date': 'YYYY-MM-DD'} (시각이 있으면 ISO datetime). 날짜가 아닌 값은 date_raw 로."""
    if v is None:
        return {"date": None}
    if isinstance(v, datetime):
        return {"date": v.date().isoformat() if v.time() == datetime.min.time() else v.isoformat()}
    if hasattr(v, "isoformat"):
        return {"date": v.isoformat()}
    return {"date": None, "date_raw": str(v)}


def _amount(v) -> dict:
    out = {"amount": _numeric(v)}
    if isinstance(v, str):
        out["amount_raw"] = v
    return out


def _signed(kind, amount) -> int:
    return (amount or 0) if kind == "수입" else -(amount or 0)


def read_members_config(group: str, groups_path) -> tuple[list[dict], dict]:
    data = load_yaml(groups_path)
    dues = {**DEFAULT_DUES, **(data.get("dues") or {})}
    members = [{"name": str(m["name"]).strip(), "status": str(m.get("status", "취직")).strip()}
               for m in data["groups"][group]["members"]]
    return members, dues


def _read_deposits(ws, cfg) -> tuple[list[str], dict, dict]:
    header_row = int(cfg["member_header_row"])
    month_col = int(cfg["month_col"])
    start_row = int(cfg["start_month_row"])

    # planner._plan_personal 과 같은 규칙으로 회원 열을 찾는다.
    member_cols: dict[str, tuple[int, int]] = {}
    for c in range(1, ws.max_column + 1):
        nm = ws.cell(header_row, c).value
        lab = ws.cell(header_row + 1, c).value
        lab2 = ws.cell(header_row + 1, c + 1).value if c + 1 <= ws.max_column else None
        if nm and str(nm).strip() != "합계" and lab == "입금일" and lab2 == "입금액":
            member_cols[str(nm).strip()] = (c, c + 1)

    boundary = None
    for r in range(start_row, ws.max_row + 1):
        if str(ws.cell(r, month_col).value).strip() == "총계":
            boundary = r
            break
    if boundary is None:
        raise ValueError("개인 입금 내역에 '총계' 행이 없습니다 (월칸 범위를 정할 수 없음).")

    row_ym: dict[int, str] = {}
    prev = None
    for r in range(start_row, boundary):
        m = _MONTH_LABEL_RE.search(str(ws.cell(r, month_col).value or ""))
        if not m:
            raise ValueError(f"개인 입금 내역 {r}행 월 라벨을 해석할 수 없습니다.")
        idx = int(m.group(1)) * 12 + int(m.group(2)) - 1
        if prev is not None and idx != prev + 1:
            raise ValueError(f"개인 입금 내역 {r}행 월이 연속이 아닙니다.")
        prev = idx
        row_ym[r] = f"{idx // 12:04d}-{idx % 12 + 1:02d}"

    deposits: dict[str, dict] = {}
    for name, (dc, ac) in member_cols.items():
        slots = {}
        for r, ym in row_ym.items():
            d, a = ws.cell(r, dc).value, ws.cell(r, ac).value
            if d is None and a is None:
                continue
            slots[ym] = {**_date_fields(d), **_amount(a)}
        deposits[name] = slots

    months = {"first": row_ym[start_row], "last": row_ym[boundary - 1]}
    return list(member_cols), months, deposits


def _read_cashbook(ws, wsv, cfg) -> tuple[dict, dict]:
    cols = {k: int(v) for k, v in cfg["columns"].items()}
    start = int(cfg["start_row"])

    last = start - 1
    for r in range(start, ws.max_row + 1):
        if ws.cell(r, cols["date"]).value is not None:
            last = r

    entries = []
    opening = 0
    running = 0
    checked = mismatched = 0
    for r in range(start, last + 1):
        g = lambda k: ws.cell(r, cols[k]).value  # noqa: E731
        seq = g("seq")
        e = {
            "seq": int(seq) if isinstance(seq, (int, float)) else seq,
            **_date_fields(g("date")),
            "kind": g("type"),
            "category": g("summary"),
            "detail": g("detail"),
            **_amount(g("amount")),
        }
        bal = g("balance")
        is_std = isinstance(bal, str) and _BAL_RE.match(bal.replace(" ", ""))
        if r == start:
            opening = (_numeric(bal) or 0) - _signed(e["kind"], e["amount"])
            running = opening + _signed(e["kind"], e["amount"])
        elif is_std:
            running += _signed(e["kind"], e["amount"])
        else:
            running = _numeric(bal) or 0
            e["balance_fixed"] = running
        cached = wsv.cell(r, cols["balance"]).value
        if isinstance(cached, (int, float)):
            checked += 1
            if int(round(cached)) != running:
                mismatched += 1
        entries.append(e)

    integrity = {"balance_rows_checked": checked, "balance_rows_mismatched": mismatched,
                 "balance_fixed_rows": sum(1 for e in entries if "balance_fixed" in e),
                 "excel_cached_last_balance": (int(round(wsv.cell(last, cols["balance"]).value))
                                               if isinstance(wsv.cell(last, cols["balance"]).value,
                                                             (int, float)) else None)}
    return {"opening_balance": opening, "entries": entries}, integrity


def _read_reviews(wb) -> list[dict]:
    if REVIEW_SHEET not in wb.sheetnames:
        return []
    ws = wb[REVIEW_SHEET]
    out = []
    r = 5
    while ws.cell(r, 2).value is not None or ws.cell(r, 4).value is not None:
        when = ws.cell(r, 1).value  # 엑셀이 'YYYY-MM-DD HH:MM' 문자열을 날짜로 바꿔 저장하기도 한다
        when = when.strftime("%Y-%m-%d %H:%M") if isinstance(when, datetime) else (when or None)
        out.append({"when": when, "name": ws.cell(r, 2).value,
                    "amount": _numeric(ws.cell(r, 3).value) or 0, "reason": ws.cell(r, 4).value})
        r += 1
    return out


def convert(group: str, ledger_path, read_pw, mapping: dict, members_cfg: list[dict],
            dues: dict) -> tuple[dict, dict]:
    """엑셀 장부 -> (장부 JSON dict, integrity 정보)."""
    src = Path(ledger_path)
    readable = ensure_readable_excel(src, password=read_pw, suffix=src.suffix)
    wb = load_workbook(readable, data_only=False)
    wbv = load_workbook(readable, data_only=True)

    sheet_members, months, deposits = _read_deposits(
        wb[mapping["personal_deposit_sheet"]["name"]], mapping["personal_deposit_sheet"])
    tcfg = mapping["transaction_sheet"]
    cashbook, integrity = _read_cashbook(wb[tcfg["name"]], wbv[tcfg["name"]], tcfg)

    cfg_by_name = {m["name"]: m for m in members_cfg}
    members = []
    for name in sheet_members + [m["name"] for m in members_cfg if m["name"] not in sheet_members]:
        c = cfg_by_name.get(name)
        members.append({"name": name, "active": c is not None,
                        "status": c["status"] if c else None,
                        "monthly_due": int(dues[c["status"]]) if c else None})

    ledger = {"schema_version": 1, "group": group, "members": members,
              "dues": {"months": months, "deposits": deposits},
              "cashbook": cashbook, "reviews": _read_reviews(wb), "imports": []}
    integrity["deposit_slots"] = sum(len(s) for s in deposits.values())
    integrity["cashbook_rows"] = len(cashbook["entries"])
    wb.close()
    wbv.close()
    return ledger, integrity


def main() -> None:
    p = argparse.ArgumentParser(description="엑셀 장부 -> 장부 JSON")
    p.add_argument("group")
    p.add_argument("ledger")
    p.add_argument("out")
    p.add_argument("--groups", default="config/groups.yml")
    p.add_argument("--env", default=".env")
    p.add_argument("--mapping", default="config/sheet_mapping.yml")
    a = p.parse_args()

    from dotenv import load_dotenv
    if Path(a.env).exists():
        load_dotenv(a.env)
    gcfg = load_yaml(a.groups)["groups"][a.group]
    members_cfg, dues = read_members_config(a.group, a.groups)
    ledger, integrity = convert(a.group, a.ledger, os.environ.get(gcfg["read_pw_env"]) or None,
                                load_yaml(a.mapping), members_cfg, dues)
    Path(a.out).write_text(json.dumps(ledger, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(integrity, ensure_ascii=False))


if __name__ == "__main__":
    main()
