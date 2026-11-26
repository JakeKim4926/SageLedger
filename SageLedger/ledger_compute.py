"""카카오뱅크 거래내역을 장부 JSON 에 반영한다 (docs/spec.md 3.1 P2).

규칙은 엑셀 시절 planner.py 와 같다. 셀 좌표 대신 월 키를 쓰고, 월회비는 그 달의 상태·회비 규칙으로 정한다.
- 입금액을 월회비 단위로 나눠 "마지막으로 채운 달 다음 빈 달"부터 채운다.
- 같은 (입금일, 금액) 칸은 다시 채우지 않는다.
- 월칸이 모자라면 12개월씩 늘린다.
- 새로 채운 입금은 입금월별 "회비 정산" 수입 행으로, 이자·캐시백·지출은 각자 행으로 기록한다.
"""
from __future__ import annotations

import copy
import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Callable, Optional

from .ledger import due_at, ledger_balance, ym_from_index, ym_index, ym_of
from .models import KakaoTransaction, Member
from .name_matcher import match_member_deposits

# 반영 중 사람에게 묻는 것 (docs/spec.md 3.1 P3). 모두 선택 사항이고, 없으면 검토(reviews)로 남긴다.
# 메모 'X' 입금(회비 아님)의 세부내역. 빈 문자열이면 검토로 남긴다.
MemoResolver = Callable[[str, KakaoTransaction], str]
# 이름으로 못 찾은 입금의 주인: (거래, 그 달 회원 목록, 사유) → 회원ID 또는 None(검토로 남김).
UnmatchedResolver = Callable[[KakaoTransaction, list[dict], str], Optional[str]]
# 분류 규칙에 안 걸리는 지출: 거래 → (분류, 다음부터 쓸 키워드) 또는 None(기본 분류).
CategoryResolver = Callable[[KakaoTransaction], Optional[tuple[str, str]]]

_EXPORTED_AT_RE = re.compile(r"_(\d{14})\d*\.xlsx?$", re.I)


@dataclass
class ApplyResult:
    personal_written: int = 0
    transaction_written: int = 0
    reviews: list[dict] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    bank_balance: Optional[int] = None
    ledger_balance: int = 0
    skipped: bool = False  # 이미 반영한 파일이라 아무것도 바꾸지 않음

    @property
    def changed(self) -> bool:
        """새로 채운 칸이나 행이 있는가. 없으면 호출하는 쪽은 저장·업로드를 건너뛴다 (명세 3.1)."""
        return self.personal_written > 0 or self.transaction_written > 0

    @property
    def balance_ok(self) -> bool:
        return self.bank_balance is None or self.bank_balance == self.ledger_balance


def exported_at_from_filename(name: str) -> Optional[str]:
    """카카오뱅크_거래내역_<계좌>_<YYYYMMDDHHMMSS..>.xlsx → 'YYYY-MM-DDTHH:MM:SS'."""
    m = _EXPORTED_AT_RE.search(name)
    if not m:
        return None
    return datetime.strptime(m.group(1), "%Y%m%d%H%M%S").isoformat()


def apply_transactions(
    ledger: dict,
    transactions: list[KakaoTransaction],
    category_rules: dict,
    source_file: str = "",
    resolve_memo: Optional[MemoResolver] = None,
    now: Optional[datetime] = None,
    resolve_unmatched: Optional[UnmatchedResolver] = None,
    resolve_category: Optional[CategoryResolver] = None,
) -> tuple[dict, ApplyResult]:
    """반영한 새 장부와 결과를 돌려준다. 입력 ledger 는 바꾸지 않는다."""
    exported_at = exported_at_from_filename(source_file) if source_file else None
    if source_file and any(i.get("file") == source_file for i in ledger.get("imports", [])):
        return ledger, ApplyResult(skipped=True, ledger_balance=ledger_balance(ledger),
                                   notes=[f"이미 반영한 파일입니다: {source_file}"])

    L = copy.deepcopy(ledger)
    result = ApplyResult()

    def review(when: Optional[datetime], name: str, amount: int, reason: str) -> None:
        result.reviews.append({"when": when.strftime("%Y-%m-%d %H:%M") if when else None,
                               "name": name, "amount": amount, "reason": reason})

    deposits_by_member = _match(L, transactions, review, resolve_unmatched)
    monthly_written: dict[str, list] = {}  # 입금월 -> [합계, 마지막 입금일]
    memo_incomes: list[tuple[str, KakaoTransaction]] = []
    result.personal_written = _apply_dues(L, deposits_by_member, monthly_written, memo_incomes,
                                          review, result.notes)

    extra_incomes: list[tuple] = []
    for member_name, tx in memo_incomes:
        detail = (resolve_memo(member_name, tx) if resolve_memo else "").strip()
        if detail:
            extra_incomes.append((tx.traded_at.date(), "수입", "기타", detail, tx.amount))
        else:
            review(tx.traded_at, member_name, tx.amount, "회비 아닌 입금 (세부내역 미입력)")

    overrides = L["group"].setdefault("category_overrides", {})

    def categorize(tx: KakaoTransaction) -> str:
        rules = _merged_rules(category_rules, overrides)
        found = _match_keyword(tx.description, rules)
        if found is None and resolve_category:
            answer = resolve_category(tx)
            if answer:
                category, keyword = answer
                if keyword:
                    overrides[keyword] = category  # 다음부터 자동 분류 (그룹 규칙)
                return category
        return found or str(rules.get("default_expense_category", "기타 지출"))

    result.transaction_written = _apply_cashbook(L["cashbook"], transactions, categorize,
                                                 monthly_written, extra_incomes)

    L["reviews"] = result.reviews
    if transactions:
        L.setdefault("imports", []).append({
            "file": source_file,
            "exported_at": exported_at,
            "imported_at": (now or datetime.now()).isoformat(timespec="seconds"),
            "first_tx": transactions[0].traded_at.isoformat(),
            "last_tx": transactions[-1].traded_at.isoformat(),
            "tx_count": len(transactions),
            "bank_balance": transactions[-1].balance,
        })
        result.bank_balance = transactions[-1].balance
    result.ledger_balance = ledger_balance(L)
    return L, result


def _merged_rules(category_rules: dict, overrides: dict) -> dict:
    """그룹별 키워드 규칙을 공통 규칙보다 먼저 본다 (같은 키워드는 그룹 규칙이 이긴다)."""
    base = category_rules.get("expense_keywords") or {}
    keywords = {**overrides, **{k: v for k, v in base.items() if k not in overrides}}
    return {**category_rules, "expense_keywords": keywords}


def _owner_key(tx: KakaoTransaction) -> str:
    return f"{tx.traded_at.isoformat()}|{tx.amount}|{tx.description}"


def _match_keyword(description: str, rules: dict) -> Optional[str]:
    """처음 걸리는 키워드의 분류. 없으면 None."""
    for keyword, category in (rules.get("expense_keywords") or {}).items():
        if keyword in (description or ""):
            return str(category)
    return None


def _match(L: dict, transactions: list[KakaoTransaction], review,
           resolve_unmatched: Optional[UnmatchedResolver] = None) -> dict[str, list]:
    """일반입금을 그 거래 달에 회원인 사람과 매칭한다. 반환: 회원ID -> 거래 목록."""
    by_month: dict[str, list[KakaoTransaction]] = defaultdict(list)
    for tx in transactions:
        by_month[ym_of(tx.traded_at)].append(tx)

    def not_left(m: dict, ym: str) -> bool:
        # 가입월 전에 낸 입금도 그 회원 것이다 (가입월부터 칸을 채움). 탈퇴한 뒤의 입금만 제외.
        return not m.get("left") or ym_index(ym) < ym_index(m["left"])

    owners: dict[str, str] = L.setdefault("deposit_owners", {})  # 거래 키 -> 회원ID (PC 전용)
    deposits: dict[str, list[KakaoTransaction]] = defaultdict(list)
    for ym, txs in sorted(by_month.items()):
        active = [m for m in L["members"] if not_left(m, ym)]
        members = [Member(m["name"], 0) for m in active]
        id_by_name = {m["name"]: m["id"] for m in active}
        matched, unmatched = match_member_deposits(txs, members)
        active_ids = {m["id"] for m in active}
        for tx, reason in unmatched:
            # 예전에 사람이 정해 준 입금이면 같은 회원으로 (다시 묻지 않음). 겹친 파일을 다시 넣었을 때
            # 다른 답으로 다른 회원에게 또 채우는 일을 막는다. 이후 중복 칸은 회원별 판정이 거른다.
            key = _owner_key(tx)
            chosen = owners.get(key)
            if chosen is None and resolve_unmatched:
                chosen = resolve_unmatched(tx, active, reason)
                if chosen in active_ids:
                    owners[key] = chosen
            if chosen in active_ids:
                deposits[chosen].append(tx)
            else:
                review(tx.traded_at, "(미매칭)", tx.amount, reason)
        for member, tx in matched:
            deposits[id_by_name[member.name]].append(tx)
    return deposits


def _apply_dues(L: dict, deposits_by_member: dict, monthly_written: dict,
                memo_incomes: list, review, notes: list) -> int:
    dues = L["dues"]
    members = {m["id"]: m for m in L["members"]}
    first = ym_index(dues["months"]["first"])
    original_last = ym_index(dues["months"]["last"])

    def extend_to(idx: int) -> None:
        """월칸을 idx 까지 12개월 단위로 늘린다."""
        last = ym_index(dues["months"]["last"])
        while last < idx:
            last += 12
        dues["months"]["last"] = ym_from_index(last)

    written = 0
    for member_id, txs in deposits_by_member.items():
        member = members[member_id]
        slots = dues["deposits"].setdefault(member_id, {})
        # 이미 반영된 입금: 입금일별로 칸에 들어 있는 금액 합. 같은 날 입금은 이 합만큼 "이미 반영"으로 본다.
        # 칸 단위가 아니라 입금 단위로 판정해야, 상태·회비가 바뀐 뒤 겹친 파일을
        # 다시 넣어도 두 번 채우지 않는다.
        already: dict = defaultdict(int)
        for s in slots.values():
            already[_slot_date(s)] += s.get("amount") or 0
        filled = [ym_index(k) for k in slots]
        start = max(first, ym_index(member["joined"])) if member.get("joined") else first
        cursor = max(filled) + 1 if filled else start

        for tx in sorted(txs, key=lambda t: t.traded_at):
            d = tx.traded_at.date()
            if already[d] >= tx.amount:
                already[d] -= tx.amount
                continue
            plan, reason = _split(L, member, tx, cursor)
            if plan is None:
                if str(tx.memo).strip().upper() == "X":
                    memo_incomes.append((member["name"], tx))
                else:
                    review(tx.traded_at, member["name"], tx.amount, reason)
                continue
            # 새로 쓴 칸과 입금월이 모두 월칸 범위 안에 들도록
            extend_to(max(plan[-1][0], ym_index(ym_of(tx.traded_at))))
            for idx, amount in plan:
                d = tx.traded_at.date()
                slots[ym_from_index(idx)] = {"date": d.isoformat(), "amount": amount}
                written += 1
                bucket = monthly_written.setdefault(ym_of(d), [0, tx.traded_at])
                bucket[0] += amount
                bucket[1] = max(bucket[1], tx.traded_at)
            cursor = plan[-1][0] + 1
        dues["deposits"][member_id] = dict(sorted(slots.items()))

    if ym_index(dues["months"]["last"]) > original_last:
        added = ym_index(dues["months"]["last"]) - original_last
        notes.append(f"개인 입금 내역: {ym_from_index(original_last + 1)} ~ "
                     f"{dues['months']['last']} 월칸 {added}개 추가")
    return written


def _split(L: dict, member: dict, tx: KakaoTransaction, cursor: int):
    """입금을 cursor 달부터 그 달 회비 단위로 나눈다.

    반환: ([(월인덱스, 금액)], None). 못 나누면 (None, 검토 사유).
    """
    remaining = tx.amount
    plan: list[tuple[int, int]] = []
    idx = cursor
    while remaining > 0:
        if member.get("left") and idx >= ym_index(member["left"]):
            return None, f"탈퇴월({member['left']}) 이후까지 채워야 하는 입금"
        due = due_at(L, member, ym_from_index(idx))
        if remaining < due:
            return None, f"월회비 {due:,}원 단위로 나눠지지 않음"
        remaining -= due
        plan.append((idx, due))
        idx += 1
    if not plan:
        return None, "입금액이 0원"
    return plan, None


def _slot_date(slot: dict):
    if slot.get("date"):
        return date.fromisoformat(slot["date"][:10])
    return slot.get("date_raw")


def _apply_cashbook(cashbook: dict, transactions, categorize, monthly_written, extra_incomes) -> int:
    entries = cashbook["entries"]
    existing = {(_slot_date(e), e.get("kind"), e.get("category"), e.get("amount")) for e in entries}
    expense_left = Counter((_slot_date(e), e.get("amount")) for e in entries if e.get("kind") == "지출")

    new_entries: list[tuple] = []  # (일자, 구분, 내역, 세부, 금액)
    for ym, (amount, last_dt) in sorted(monthly_written.items()):
        y, m = ym.split("-")
        if (last_dt.date(), "수입", "회비 정산", amount) not in existing:
            new_entries.append((last_dt.date(), "수입", "회비 정산",
                                f"자동화 {int(y)}년 {int(m)}월 회비 정산", amount))

    ordered = sorted(transactions, key=lambda t: t.traded_at)
    for tx in ordered:
        if tx.transaction_type == "예금이자" and tx.income > 0:
            if (tx.traded_at.date(), "수입", "이자", tx.income) not in existing:
                new_entries.append((tx.traded_at.date(), "수입", "이자",
                                    f"자동화 카카오뱅크 예금이자 {tx.traded_at:%Y-%m-%d}", tx.income))
    for tx in ordered:
        if tx.transaction_type == "캐시백" and tx.income > 0:
            if (tx.traded_at.date(), "수입", "캐시백", tx.income) not in existing:
                new_entries.append((tx.traded_at.date(), "수입", "캐시백",
                                    f"자동화 {tx.description}", tx.income))
    for tx in ordered:
        if tx.expense > 0:
            # 이미 있는 지출은 (일자, 금액) 개수로 판정한다. 분류를 묻기 전에 걸러야
            # 재실행 때 같은 지출을 또 묻거나, 다른 답으로 두 번 기록하지 않는다.
            key = (tx.traded_at.date(), tx.expense)
            if expense_left[key] > 0:
                expense_left[key] -= 1
                continue
            detail = (f"자동화 {tx.description}" if tx.description
                      else f"자동화 출금 {tx.traded_at:%Y-%m-%d}")
            new_entries.append((tx.traded_at.date(), "지출", categorize(tx), detail, tx.expense))
    for d, kind, category, detail, amount in extra_incomes:
        if (d, kind, category, amount) not in existing:
            new_entries.append((d, kind, category, detail, amount))

    new_entries.sort(key=lambda e: e[0])
    prev_seq = entries[-1]["seq"] if entries else 0
    # planner 와 같은 규칙: 마지막 순번이 숫자가 아니면 (행 수 - 1) 부터.
    seq = int(prev_seq) if isinstance(prev_seq, (int, float)) else len(entries) - 1
    for d, kind, category, detail, amount in new_entries:
        seq += 1
        entries.append({"seq": seq, "date": d.isoformat(), "kind": kind, "category": category,
                        "detail": detail, "amount": amount})
    return len(new_entries)
