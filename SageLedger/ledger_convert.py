"""기존 엑셀 장부 → 장부 JSON. 웹 전환 때 그룹마다 한 번만 쓴다 (docs/spec.md 3.3).

시트 좌표는 config/sheet_mapping.yml 을 그대로 쓴다. 합계·총계 수식 열은 저장하지 않고,
잔액은 opening_balance + 수입 - 지출 로 다시 계산해 엑셀에 저장된 값과 대조한다.

엑셀에 없는 정보는 이렇게 정한다 (변환 후 사람이 ledger.json 에서 고칠 수 있다):
- 가입월: 처음 채워진 칸의 달. 칸이 없으면 장부에서 마지막으로 입금이 있던 달 (새 장부면 첫 달).
- 탈퇴월: groups.yml 명단에 없는 회원은 마지막 채워진 칸의 다음 달.
- 상태: 명단 회원은 groups.yml 의 status, 명단에 없는 회원은 입금액과 같은 회비 규칙의 상태.
"""
from __future__ import annotations

import re
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Optional

from openpyxl import load_workbook

from .config import DEFAULT_DUES
from .config_loader import load_yaml
from .decryptor import ensure_readable_excel
from .excel_writer import REVIEW_SHEET
from .ledger import SCHEMA_VERSION, due_at, signed_amount, ym_from_index, ym_index
from .planner import _MONTH_LABEL_RE, _numeric

_BAL_RE = re.compile(r'^=IF\(E(\d+)="수입",W(\d+)\+S(\d+),W(\d+)-S(\d+)\)$')


def _date_fields(v) -> dict:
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


def _read_deposits(ws, cfg) -> tuple[list[str], dict, dict]:
    header_row = int(cfg["member_header_row"])
    month_col = int(cfg["month_col"])
    start_row = int(cfg["start_month_row"])

    member_cols: dict[str, tuple[int, int]] = {}
    for c in range(1, ws.max_column + 1):
        nm = ws.cell(header_row, c).value
        lab = ws.cell(header_row + 1, c).value
        lab2 = ws.cell(header_row + 1, c + 1).value if c + 1 <= ws.max_column else None
        if nm and str(nm).strip() != "합계" and lab == "입금일" and lab2 == "입금액":
            member_cols[str(nm).strip()] = (c, c + 1)

    boundary = next((r for r in range(start_row, ws.max_row + 1)
                     if str(ws.cell(r, month_col).value).strip() == "총계"), None)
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
        row_ym[r] = ym_from_index(idx)

    deposits: dict[str, dict] = {}
    for name, (dc, ac) in member_cols.items():
        slots = {}
        for r, ym in row_ym.items():
            d, a = ws.cell(r, dc).value, ws.cell(r, ac).value
            if d is not None or a is not None:
                slots[ym] = {**_date_fields(d), **_amount(a)}
        deposits[name] = slots
    # 대조용: 회원 열 찾기 규칙과 별개로, 이름이 적힌 '입금일' 머리를 직접 센다 (열을 빠뜨렸는지 확인).
    # 이름 없는 예비 열(빈 회원 칸)은 세지 않는다.
    labels = sum(1 for c in range(1, ws.max_column + 1)
                 if ws.cell(header_row + 1, c).value == "입금일"
                 and str(ws.cell(header_row, c).value or "").strip() not in ("", "합계"))
    months = {"first": row_ym[start_row], "last": row_ym[boundary - 1]}
    return list(member_cols), months, deposits, labels


def _read_cashbook(ws, wsv, cfg) -> tuple[dict, dict]:
    cols = {k: int(v) for k, v in cfg["columns"].items()}
    start = int(cfg["start_row"])
    last = max((r for r in range(start, ws.max_row + 1) if ws.cell(r, cols["date"]).value is not None),
               default=start - 1)

    entries, opening, running, checked, mismatched, blank = [], 0, 0, 0, 0, 0
    for r in range(start, last + 1):
        def g(k, r=r):
            return ws.cell(r, cols[k]).value
        seq = g("seq")
        e = {"seq": int(seq) if isinstance(seq, (int, float)) else seq, **_date_fields(g("date")),
             "kind": g("type"), "category": g("summary"), "detail": g("detail"), **_amount(g("amount"))}
        bal = g("balance")
        is_formula = isinstance(bal, str) and _BAL_RE.match(bal.replace(" ", ""))
        if r == start:
            opening = (_numeric(bal) or 0) - signed_amount(e)
            running = opening + signed_amount(e)
        elif is_formula:
            running += signed_amount(e)
        elif _numeric(bal) is None:  # 잔액 칸이 비었거나 숫자가 아님: 0 으로 재설정하지 않고 이어서 계산
            running += signed_amount(e)
            blank += 1
        else:
            running = _numeric(bal)
            e["balance_fixed"] = running
        cached = wsv.cell(r, cols["balance"]).value
        if isinstance(cached, (int, float)):
            checked += 1
            mismatched += int(round(cached)) != running
        entries.append(e)
    return ({"opening_balance": opening, "entries": entries},
            {"balance_rows_checked": checked, "balance_rows_mismatched": mismatched,
             "balance_rows_blank": blank})


def _read_reviews(wb) -> list[dict]:
    if REVIEW_SHEET not in wb.sheetnames:
        return []
    ws, out, r = wb[REVIEW_SHEET], [], 5
    while ws.cell(r, 2).value is not None or ws.cell(r, 4).value is not None:
        when = ws.cell(r, 1).value
        when = when.strftime("%Y-%m-%d %H:%M") if isinstance(when, datetime) else (when or None)
        out.append({"when": when, "name": ws.cell(r, 2).value,
                    "amount": _numeric(ws.cell(r, 3).value) or 0, "reason": ws.cell(r, 4).value})
        r += 1
    return out


def _guess_status(slots: dict, tiers: dict[str, int]) -> str:
    """가장 많이 낸 금액과 같은 회비 규칙의 상태. 없으면 첫 상태."""
    amounts = Counter(s.get("amount") for s in slots.values() if s.get("amount"))
    by_amount = {v: k for k, v in tiers.items()}
    for amount, _ in amounts.most_common():
        if amount in by_amount:
            return by_amount[amount]
    return next(iter(tiers))


def convert(group_id: str, ledger_path: str | Path, read_pw: Optional[str], mapping: dict,
            roster: list[dict], tiers: dict[str, int], kakao_pw_env: str = "KAKAO_PASSWORD",
            now: Optional[datetime] = None) -> tuple[dict, dict]:
    """엑셀 장부 → (장부 JSON, 대조 결과). roster = groups.yml 의 [{name, status}]."""
    now = now or datetime.now()
    src = Path(ledger_path)
    readable = ensure_readable_excel(src, password=read_pw, suffix=src.suffix)
    wb = load_workbook(readable, data_only=False)
    wbv = load_workbook(readable, data_only=True)
    try:
        pcfg, tcfg = mapping["personal_deposit_sheet"], mapping["transaction_sheet"]
        sheet_names, months, deposits_by_name, labels = _read_deposits(wb[pcfg["name"]], pcfg)
        cashbook, check = _read_cashbook(wb[tcfg["name"]], wbv[tcfg["name"]], tcfg)
        reviews = _read_reviews(wb)
    finally:
        wb.close()
        wbv.close()

    status_by_name = {r["name"]: r["status"] for r in roster}
    names = sheet_names + [r["name"] for r in roster if r["name"] not in sheet_names]
    # 칸이 하나도 없는 회원의 가입월: 장부에서 마지막으로 입금이 있던 달 (새 장부면 첫 달)
    paid_dates = [s["date"][:7] for slots in deposits_by_name.values() for s in slots.values()
                  if s.get("date")]
    fallback_joined = max(paid_dates, key=ym_index) if paid_dates else months["first"]
    members, deposits = [], {}
    for i, name in enumerate(names, start=1):
        mid = f"m{i:02d}"
        slots = deposits_by_name.get(name, {})
        filled = sorted(slots, key=ym_index)
        joined = filled[0] if filled else fallback_joined
        left = None
        if name not in status_by_name:
            left = ym_from_index(ym_index(filled[-1]) + 1) if filled else joined
        status = status_by_name.get(name) or _guess_status(slots, tiers)
        members.append({"id": mid, "name": name, "joined": joined, "left": left,
                        "status_history": [{"from": joined, "status": status}]})
        if slots:
            deposits[mid] = slots

    ledger = {
        "schema_version": SCHEMA_VERSION,
        "group": {"id": group_id, "name": group_id, "kakao_pw_env": kakao_pw_env,
                  "dues_tiers": [{"from": months["first"], "tiers": dict(tiers)}],
                  "category_overrides": {}},
        "members": members,
        "dues": {"months": months, "deposits": deposits},
        "cashbook": cashbook,
        "reviews": reviews,
        "imports": [],
        "meta": {"converted_from": src.name, "converted_at": now.isoformat(timespec="seconds")},
    }
    check["deposit_slots"] = sum(len(s) for s in deposits.values())
    check["cashbook_rows"] = len(cashbook["entries"])
    check["member_columns"] = len(sheet_names)
    check["deposit_label_columns"] = labels  # member_columns 와 다르면 회원 열을 빠뜨린 것
    # 상태 이력은 "가입월부터 지금 상태" 한 줄로 만든다. 지금 회비와 다른 금액이 든 칸이 많은 회원은
    # 과거에 상태가 바뀐 것이므로 이전 후 status_history 를 손으로 보정한다 (명세 10장 6단계).
    check["members_with_other_due_slots"] = sum(
        1 for m in members
        if any(s.get("amount") != due_at(ledger, m, ym) for ym, s in deposits.get(m["id"], {}).items()))
    return ledger, check


def roster_and_tiers(groups_yml: str | Path, group: str) -> tuple[list[dict], dict[str, int]]:
    """config/groups.yml → (명단 [{name, status}], 회비 규칙 {상태: 금액}). 변환 때만 쓴다."""
    data = load_yaml(groups_yml)
    tiers = {**DEFAULT_DUES, **(data.get("dues") or {})}
    roster = [{"name": str(m["name"]).strip(), "status": str(m.get("status", "취직")).strip()}
              for m in data["groups"][group]["members"]]
    return roster, tiers
