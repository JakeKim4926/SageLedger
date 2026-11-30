"""장부 JSON 에서 미납·월말 정산 요약·통계·웹 업로드 묶음을 만든다 (docs/spec.md 2.3, 4.4, 4.5).

웹은 계산하지 않으므로 화면에 필요한 값은 여기서 다 만든다.
"""
from __future__ import annotations

import json
from collections import defaultdict
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Optional

from .ledger import (
    due_at,
    is_member_in,
    running_balances,
    signed_amount,
    ym_from_index,
    ym_index,
    ym_of,
    ym_range,
)

# 웹 업로드 묶음 규격 버전 (contracts/bundle.schema.json). ledger.json 의 SCHEMA_VERSION 과 따로 올린다.
# 2: summary.unpaid[].months 가 개수 → 미납 달 목록 (S9 캡처 표의 정산 달 미납 칸, 2026-11-27)
# 3: 입금 칸마다 납부 시점 timing (S3 회원별 보기 정상·선납·지연, 2026-11-30)
BUNDLE_SCHEMA_VERSION = 3

BUNDLE_SCHEMA = Path(__file__).resolve().parents[1] / "contracts" / "bundle.schema.json"


def _member_months(ledger: dict, member: dict, through: str) -> list[str]:
    """회비를 내야 하는 달: 장부 첫 달·가입월 이후, 탈퇴월 전, through 까지."""
    start = ledger["dues"]["months"]["first"]
    if member.get("joined") and ym_index(member["joined"]) > ym_index(start):
        start = member["joined"]
    if ym_index(start) > ym_index(through):
        return []
    return [ym for ym in ym_range(start, through) if is_member_in(member, ym)]


def unpaid_months(ledger: dict, through: str) -> dict[str, list[str]]:
    """회원ID -> through 달까지 칸이 비어 있는 달."""
    out = {}
    for m in ledger["members"]:
        slots = ledger["dues"]["deposits"].get(m["id"], {})
        missing = [ym for ym in _member_months(ledger, m, through) if ym not in slots]
        if missing:
            out[m["id"]] = missing
    return out


def current_unpaid_through(as_of: datetime) -> str:
    """기준일이 속한 달은 아직 미납이 아니다 ("대기"). 그 전 달까지만 판정한다."""
    return ym_from_index(as_of.year * 12 + as_of.month - 1 - 1)


def _entries_in(ledger: dict, ym: str) -> list[tuple[dict, int]]:
    balances = running_balances(ledger)
    return [(e, b) for e, b in zip(ledger["cashbook"]["entries"], balances, strict=True)
            if (e.get("date") or "")[:7] == ym]


def month_summary(ledger: dict, month: Optional[str] = None,
                  site_url: Optional[str] = None) -> Optional[dict]:
    """월말 정산 요약. 대상 월 = 마지막으로 반영한 거래내역의 마지막 거래가 속한 달.

    month 를 주면 그 달로 만든다 (반영 기록이 없는 엑셀 이전 장부의 첫 요약, 4.4). 내보내기 시각은 없다.
    site_url 을 주면 장부 주소 줄을 넣는다. 그룹 비밀번호는 넣지 않는다 (PC 카톡 전송 때만 붙인다).
    """
    imports = ledger.get("imports") or []
    if month is None:
        if not imports:
            return None
        month = imports[-1]["last_tx"][:7]
    exported_at = None if not imports else imports[-1].get("exported_at")
    rows = _entries_in(ledger, month)
    income = sum(e["amount"] or 0 for e, _ in rows if e.get("kind") == "수입")
    expense = sum(e["amount"] or 0 for e, _ in rows if e.get("kind") == "지출")
    balance = _balance_at_end_of(ledger, month)

    names = {m["id"]: m["name"] for m in ledger["members"]}
    unpaid = [{"member_id": mid, "name": names[mid], "months": months}
              for mid, months in unpaid_months(ledger, month).items()]
    m = int(month[5:])
    # 문구에는 미납을 넣지 않는다 (미납은 캡처 이미지가 보여준다, 2026-11-30). unpaid 는 캡처용으로 남긴다
    link = f"자세한 장부는 아래 주소에서 볼 수 있어요.\n🔗 {site_url}\n\n" if site_url else ""
    text = (
        f"📢 {ledger['group']['name']} {m}월 장부 정리 완료됐어요!\n\n"
        f"💰 수입   {income:,}원\n"
        f"💸 지출   {expense:,}원\n"
        f"🏦 잔액   {balance:,}원\n\n"
        f"{link}"
        f"{m}월 한 달도 고생 많으셨습니다 🙌"
    )
    return {"month": month, "income": income, "expense": expense, "balance": balance,
            "unpaid": unpaid, "exported_at": exported_at, "text": text}


def _balance_at_end_of(ledger: dict, ym: str) -> int:
    """그 달까지의 마지막 행 잔액 (그 달 행이 없으면 이전 잔액)."""
    bal = ledger["cashbook"]["opening_balance"]
    for e, b in zip(ledger["cashbook"]["entries"], running_balances(ledger), strict=True):
        d = (e.get("date") or "")[:7]
        if d and ym_index(d) > ym_index(ym):
            break
        bal = b
    return bal


def stats(ledger: dict, through: str, unpaid_through: str) -> dict:
    """통계 페이지(4.5)용 월별 집계와 회원별 납부 현황.

    월별 수입·지출·잔액·납부 인원은 through 달(기준일이 속한 달)까지 만든다.
    회원별 미납 개월만 unpaid_through(그 전 달)까지 센다 — 이번 달은 "대기".
    """
    entries = ledger["cashbook"]["entries"]
    balances = running_balances(ledger)
    months_with_rows = sorted({e["date"][:7] for e in entries if e.get("date")})
    if not months_with_rows:
        return {"monthly": [], "members": []}

    agg: dict[str, dict] = defaultdict(lambda: {"income": 0, "expense": 0, "dues_income": 0,
                                                "interest": 0, "expense_by_category": {}})
    balance_end: dict[str, int] = {}
    for e, b in zip(entries, balances, strict=True):
        if not e.get("date"):
            continue
        ym, a = e["date"][:7], agg[e["date"][:7]]
        amount = e.get("amount") or 0
        if signed_amount(e) >= 0:
            a["income"] += amount
            if e.get("category") == "회비 정산":
                a["dues_income"] += amount
            elif e.get("category") == "이자":
                a["interest"] += amount
        else:
            a["expense"] += amount
            cat = e.get("category") or "기타"
            a["expense_by_category"][cat] = a["expense_by_category"].get(cat, 0) + amount
        balance_end[ym] = b

    deposits = ledger["dues"]["deposits"]
    monthly = []
    last_balance = ledger["cashbook"]["opening_balance"]
    for ym in ym_range(months_with_rows[0], through):
        last_balance = balance_end.get(ym, last_balance)
        due = [m for m in ledger["members"] if is_member_in(m, ym)
               and ym in _member_months(ledger, m, ym)]
        paid = [m for m in due if ym in deposits.get(m["id"], {})]
        monthly.append({"month": ym, **agg.get(ym, {"income": 0, "expense": 0, "dues_income": 0,
                                                   "interest": 0, "expense_by_category": {}}),
                        "balance_end": last_balance,
                        "members_due": len(due), "members_paid": len(paid)})

    unpaid = unpaid_months(ledger, unpaid_through)
    members = []
    for m in ledger["members"]:
        slots = deposits.get(m["id"], {})
        members.append({"member_id": m["id"], "paid_months": len(slots),
                        "total_paid": sum(s.get("amount") or 0 for s in slots.values()),
                        "unpaid_months": len(unpaid.get(m["id"], []))})
    return {"monthly": monthly, "members": members}


def _dues_segments(ledger: dict, member: dict, last: str) -> list[dict]:
    """월회비가 바뀌는 지점만 [{from, amount}] 로. 상태 이름은 넣지 않는다."""
    changes = sorted({member.get("joined") or ledger["dues"]["months"]["first"],
                      *(s["from"] for s in member["status_history"]),
                      *(t["from"] for t in ledger["group"]["dues_tiers"])}, key=ym_index)
    segments: list[dict] = []
    for ym in changes:
        if ym_index(ym) > ym_index(last):
            break
        amount = due_at(ledger, member, ym)
        if not segments or segments[-1]["amount"] != amount:
            segments.append({"from": ym, "amount": amount})
    return segments


def deposit_timing(ym: str, date: Optional[str]) -> Optional[str]:
    """납부 시점: 입금일의 달이 그 칸의 달(ym)과 같으면 on_time, 앞이면 early, 뒤면 late.

    입금일이 없으면(예전 장부에서 옮긴 기록) None.
    """
    if not date:
        return None
    paid = ym_index(date[:7])
    if paid == ym_index(ym):
        return "on_time"
    return "early" if paid < ym_index(ym) else "late"


def build_bundle(ledger: dict, rules_md: str, as_of: datetime,
                 avatars: frozenset[str] = frozenset(), summary_month: Optional[str] = None,
                 site_url: Optional[str] = None) -> dict:
    """웹에 올릴 묶음 (2.3). PC 전용 값과 회원 상태 이름은 넣지 않는다."""
    last_month = ledger["dues"]["months"]["last"]
    through = current_unpaid_through(as_of)
    rows = [e["date"][:7] for e in ledger["cashbook"]["entries"] if e.get("date")]
    stats_through = max([ym_of(as_of), *rows], key=ym_index)
    names = {m["id"]: m["name"] for m in ledger["members"]}
    balances = running_balances(ledger)
    imports = ledger.get("imports") or []
    last_import = imports[-1] if imports else None
    return {
        "schema_version": BUNDLE_SCHEMA_VERSION,
        "generated_at": as_of.isoformat(timespec="seconds"),
        "group": {"id": ledger["group"]["id"], "name": ledger["group"]["name"]},
        "members": [{"id": m["id"], "name": m["name"], "joined": m.get("joined"),
                     "left": m.get("left"), "dues": _dues_segments(ledger, m, last_month),
                     "has_avatar": m["id"] in avatars}
                    for m in ledger["members"]],
        "dues": {"months": ledger["dues"]["months"],
                 "deposits": {mid: {ym: {"date": s.get("date"), "amount": s.get("amount"),
                                         "timing": deposit_timing(ym, s.get("date"))}
                                    for ym, s in slots.items()}
                              for mid, slots in ledger["dues"]["deposits"].items()}},
        "cashbook": [{"seq": e.get("seq"), "date": e.get("date"), "kind": e.get("kind"),
                      "category": e.get("category"), "detail": e.get("detail"),
                      "amount": e.get("amount"), "balance": b}
                     for e, b in zip(ledger["cashbook"]["entries"], balances, strict=True)],
        "unpaid": [{"member_id": mid, "name": names[mid], "months": months}
                   for mid, months in unpaid_months(ledger, through).items()],
        "summary": month_summary(ledger, summary_month, site_url),
        "stats": stats(ledger, stats_through, through),
        "rules": rules_md,
        "review_count": len(ledger.get("reviews") or []),
        "last_import": ({"exported_at": last_import.get("exported_at"),
                         "last_tx": last_import["last_tx"],
                         "bank_balance": last_import.get("bank_balance")}
                        if last_import else None),
    }


@lru_cache(maxsize=1)
def _bundle_validator():
    from jsonschema import Draft202012Validator
    return Draft202012Validator(json.loads(BUNDLE_SCHEMA.read_text(encoding="utf-8")))


def validate_bundle(bundle: dict) -> None:
    """contracts/bundle.schema.json 에 맞지 않으면 ValueError (업로드 전 검증)."""
    errors = sorted(_bundle_validator().iter_errors(bundle), key=lambda e: list(e.path))
    if errors:
        # 값(이름·금액)이 터미널에 찍히지 않게 위치와 규칙 이름만 남긴다
        lines = [f"- {'/'.join(map(str, e.path)) or '(root)'}: {e.validator}" for e in errors[:10]]
        raise ValueError("업로드 묶음이 규격과 다릅니다:\n" + "\n".join(lines))
