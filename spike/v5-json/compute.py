"""V5 스파이크: 장부 JSON + 카카오뱅크 거래내역 -> 갱신된 장부 JSON.

SageLedger 의 파서/이름 매칭/지출 분류는 import 로 그대로 쓰고, planner.py 중 셀 좌표에 묶인
_plan_personal / _plan_year_rollover / _plan_transactions 의 '계산 규칙'만 월칸·행 리스트 기준으로 옮겼다.

    uv run python spike/v5-json/compute.py <ledger.json> <카카오뱅크.xlsx> <out.json> [--env .env]
"""
from __future__ import annotations

import argparse
import copy
import json
import math
import os
import sys
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from typing import Callable, Optional

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from SageLedger.config_loader import load_yaml  # noqa: E402
from SageLedger.kakao_parser import parse_kakaobank_transactions  # noqa: E402
from SageLedger.models import KakaoTransaction, Member  # noqa: E402
from SageLedger.name_matcher import match_member_deposits  # noqa: E402
from SageLedger.planner import categorize_expense  # noqa: E402

MemoResolver = Callable[[str, KakaoTransaction], str]


def _ym_idx(ym: str) -> int:
    y, m = ym.split("-")
    return int(y) * 12 + int(m) - 1


def _ym(idx: int) -> str:
    return f"{idx // 12:04d}-{idx % 12 + 1:02d}"


def _key_date(rec: dict):
    """planner 의 _as_date(셀값) 과 같은 비교 키: 날짜면 date, 아니면 원문."""
    if rec.get("date"):
        return date.fromisoformat(rec["date"][:10])
    return rec.get("date_raw")


def _signed(e: dict) -> int:
    return (e.get("amount") or 0) if e.get("kind") == "수입" else -(e.get("amount") or 0)


def ledger_balance(ledger: dict) -> int:
    """엑셀 합계 열 수식 =IF(E="수입",W(r-1)+S,W(r-1)-S) 과 같은 누적 잔액."""
    bal = ledger["cashbook"]["opening_balance"]
    for e in ledger["cashbook"]["entries"]:
        bal = e["balance_fixed"] if "balance_fixed" in e else bal + _signed(e)
    return bal


def compute(ledger: dict, transactions: list[KakaoTransaction], category_rules: dict,
            resolve_memo: Optional[MemoResolver] = None,
            source_file: Optional[str] = None) -> tuple[dict, dict]:
    """반환: (갱신된 장부 JSON, 실행 결과 요약). 입력 ledger 는 바꾸지 않는다."""
    L = copy.deepcopy(ledger)
    reviews: list[dict] = []
    notes: list[str] = []

    def review(when: Optional[datetime], name: str, amount: int, reason: str) -> None:
        reviews.append({"when": when.strftime("%Y-%m-%d %H:%M") if when else None,
                        "name": name, "amount": amount, "reason": reason})

    members = [Member(m["name"], int(m["monthly_due"]), tuple(m.get("aliases", ())))
               for m in L["members"] if m["active"]]
    matched, unmatched = match_member_deposits(transactions, members)
    for tx, reason in unmatched:
        review(tx.traded_at, "(미매칭)", tx.amount, reason)

    deposits_by_member: dict[str, list[KakaoTransaction]] = defaultdict(list)
    for member, tx in matched:
        deposits_by_member[member.name].append(tx)
    due_by_member = {m.name: m.monthly_due for m in members}

    monthly_written: dict[str, list] = {}  # 입금월 -> [합계, 마지막 입금일]
    memo_incomes: list[tuple[str, KakaoTransaction]] = []
    personal_written = _apply_dues(L["dues"], deposits_by_member, due_by_member,
                                   monthly_written, memo_incomes, review, notes)

    extra_incomes: list[tuple] = []
    for member_name, tx in memo_incomes:
        detail = (resolve_memo(member_name, tx) if resolve_memo else "").strip()
        if detail:
            extra_incomes.append((tx.traded_at.date(), "수입", "기타", detail, tx.amount))
        else:
            review(tx.traded_at, member_name, tx.amount, "회비 아닌 입금 (세부내역 미입력)")

    transaction_written = _apply_cashbook(L["cashbook"], transactions, category_rules,
                                          monthly_written, extra_incomes)

    L["reviews"] = reviews
    if transactions:
        L.setdefault("imports", []).append({
            "source_file": source_file or "", "first_tx": transactions[0].traded_at.isoformat(),
            "last_tx": transactions[-1].traded_at.isoformat(), "tx_count": len(transactions),
            "bank_balance": transactions[-1].balance})

    result = {
        "personal_written": personal_written,
        "transaction_written": transaction_written,
        "reviews": reviews,
        "notes": notes,
        "bank_balance": transactions[-1].balance if transactions else None,
        "ledger_balance": ledger_balance(L),
        "total_income": sum(t.income for t in transactions),
        "total_expense": sum(t.expense for t in transactions),
    }
    return L, result


def split_into_dues(txs, due: int, member_name: str, memo_incomes: list, review):
    """입금액을 월회비 단위로 등분 (planner._plan_personal 의 등분 규칙)."""
    chunks: list[tuple[date, int]] = []
    for tx in sorted(txs, key=lambda t: t.traded_at):
        if tx.amount % due != 0:
            if str(tx.memo).strip().upper() == "X":
                memo_incomes.append((member_name, tx))
            else:
                review(tx.traded_at, member_name, tx.amount,
                       f"월회비 {due:,}원의 배수가 아님 (등분 불가)")
            continue
        for _ in range(tx.amount // due):
            chunks.append((tx.traded_at.date(), due))
    return chunks


def _apply_dues(dues: dict, deposits_by_member, due_by_member, monthly_written,
                memo_incomes, review, notes) -> int:
    first = _ym_idx(dues["months"]["first"])
    last = _ym_idx(dues["months"]["last"])
    deposits = dues["deposits"]

    pending: list[tuple[str, list, list[int]]] = []
    for member_name, txs in deposits_by_member.items():
        if member_name not in deposits:
            review(None, member_name, 0, "개인 입금 내역 시트에 회원 열이 없음")
            continue
        slots = deposits[member_name]
        existing = {(_key_date(s), s.get("amount")) for s in slots.values()}
        filled = [i for i in range(first, last + 1) if _ym(i) in slots]
        last_filled = filled[-1] if filled else None
        # 합류 전/중간의 앞쪽 빈칸은 건너뛰고 마지막 기입 칸 다음부터 채운다.
        empty = [i for i in range(first, last + 1)
                 if _ym(i) not in slots and (last_filled is None or i > last_filled)]

        chunks = split_into_dues(txs, due_by_member[member_name], member_name,
                                 memo_incomes, review)
        to_write = [(d, a) for (d, a) in chunks if (d, a) not in existing]
        pending.append((member_name, to_write, empty))

    # 월칸이 모자라면 12개월 단위로 늘린다 (planner._plan_year_rollover 의 연수 계산).
    latest = max((d for _, tw, _ in pending for d, _ in tw), default=None)
    over_months = (latest.year * 12 + latest.month - 1 - last) if latest else 0
    short = max((len(tw) - len(er) for _, tw, er in pending), default=0)
    years = max(math.ceil(over_months / 12), math.ceil(short / 12), 0)
    new = list(range(last + 1, last + 1 + 12 * years))
    if years:
        dues["months"]["last"] = _ym(new[-1])
        notes.append(f"개인 입금 내역: {_ym(new[0])} ~ {_ym(new[-1])} 월칸 {len(new)}개 추가")

    written = 0
    for member_name, to_write, empty in pending:
        empty = empty + new
        if len(to_write) > len(empty):
            notes.append(
                f"{member_name}: 빈칸 부족 (필요 {len(to_write)}칸 / 남은 {len(empty)}칸). "
                f"넘치는 {len(to_write) - len(empty)}건은 검토로 분리.")
            for d, a in to_write[len(empty):]:
                review(datetime(d.year, d.month, d.day), member_name, a, "개인 입금 내역 빈칸 부족")
            to_write = to_write[:len(empty)]

        slots = deposits[member_name]
        for (d, a), i in zip(to_write, empty):
            slots[_ym(i)] = {"date": d.isoformat(), "amount": a}
            written += 1
            ym = f"{d.year:04d}-{d.month:02d}"
            dt = datetime(d.year, d.month, d.day)
            bucket = monthly_written.setdefault(ym, [0, dt])
            bucket[0] += a
            bucket[1] = max(bucket[1], dt)
        deposits[member_name] = dict(sorted(slots.items()))
    return written


def _apply_cashbook(cashbook: dict, transactions, category_rules, monthly_written,
                    extra_incomes) -> int:
    entries = cashbook["entries"]
    existing = {(_key_date(e), e.get("kind"), e.get("category"), e.get("amount"))
                for e in entries}

    new_entries: list[tuple] = []  # (date, 구분, 내역, 세부, 금액)
    for ym, (amount, maxd) in sorted(monthly_written.items()):
        y, m = ym.split("-")
        if (maxd.date(), "수입", "회비 정산", amount) not in existing:
            new_entries.append((maxd.date(), "수입", "회비 정산",
                                f"자동화 {int(y)}년 {int(m)}월 회비 정산", amount))

    for tx in sorted(transactions, key=lambda t: t.traded_at):
        if tx.transaction_type == "예금이자" and tx.income > 0:
            if (tx.traded_at.date(), "수입", "이자", tx.income) not in existing:
                new_entries.append((tx.traded_at.date(), "수입", "이자",
                                    f"자동화 카카오뱅크 예금이자 {tx.traded_at:%Y-%m-%d}", tx.income))

    for tx in sorted(transactions, key=lambda t: t.traded_at):
        if tx.expense > 0:
            summary = categorize_expense(tx.description, category_rules)
            if (tx.traded_at.date(), "지출", summary, tx.expense) not in existing:
                detail = f"자동화 {tx.description}" if tx.description else \
                         f"자동화 출금 {tx.traded_at:%Y-%m-%d}"
                new_entries.append((tx.traded_at.date(), "지출", summary, detail, tx.expense))

    for d, kind, summary, detail, amount in extra_incomes:
        if (d, kind, summary, amount) not in existing:
            new_entries.append((d, kind, summary, detail, amount))

    new_entries.sort(key=lambda e: e[0])

    prev_seq = entries[-1]["seq"] if entries else 0
    # planner 와 같은 규칙: 마지막 순번이 숫자가 아니면 (마지막 행 - 시작 행) 부터.
    seq = int(prev_seq) if isinstance(prev_seq, (int, float)) else len(entries) - 1
    for d, kind, summary, detail, amount in new_entries:
        seq += 1
        entries.append({"seq": seq, "date": d.isoformat(), "kind": kind, "category": summary,
                        "detail": detail, "amount": amount})
    return len(new_entries)


def _ask_memo(member_name: str, tx: KakaoTransaction) -> str:
    print(f"\n[기타 수입] {member_name} {tx.amount:,}원 (메모 X) - 회비 아닌 입금.")
    return input("  세부내역 입력 (빈칸=검토로 남김): ")


def main() -> None:
    p = argparse.ArgumentParser(description="장부 JSON + 카카오뱅크 거래내역 -> 장부 JSON")
    p.add_argument("ledger")
    p.add_argument("kakao")
    p.add_argument("out")
    p.add_argument("--env", default=".env")
    p.add_argument("--category-rules", default="config/category_rules.yml")
    a = p.parse_args()

    from dotenv import load_dotenv
    if Path(a.env).exists():
        load_dotenv(a.env)
    ledger = json.loads(Path(a.ledger).read_text(encoding="utf-8"))
    txs = parse_kakaobank_transactions(a.kakao, password=os.environ.get("KAKAO_PASSWORD") or None)
    new_ledger, result = compute(ledger, txs, load_yaml(a.category_rules),
                                 resolve_memo=_ask_memo, source_file=Path(a.kakao).name)
    Path(a.out).write_text(json.dumps(new_ledger, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"개인 입금 {result['personal_written']}칸, 입출금 {result['transaction_written']}행, "
          f"검토 {len(result['reviews'])}건, 잔액 장부 {result['ledger_balance']:,} / "
          f"은행 {result['bank_balance']:,}")


if __name__ == "__main__":
    main()
